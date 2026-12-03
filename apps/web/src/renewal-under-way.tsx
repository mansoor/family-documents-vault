import {
  addDays,
  expectedByWords,
  localToday,
  RENEWAL_ADD_NEW_LABEL,
  RENEWAL_EXPECTED_QUESTION,
  RENEWAL_STILL_WAITING_LABEL,
  RENEWAL_STOP_LABEL,
  RENEWAL_UNDER_WAY_LABEL,
  renewalExpectedDefault,
  renewalExpectedProblem,
  renewalLatest,
  renewalOffered,
  type DocumentTypeView,
  type DocumentView,
} from '@fdv/shared';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { api } from './api.js';
import { describeError, useApp } from './app-context.js';
import { Toast, type ReviewToast } from './batch-review.js';
import { useFamilyZone } from './family-time.js';
import { NotNeededButton } from './no-longer-needed.js';
import { ErrorNote, OnTop, useSheetFocus } from './ui.js';

/**
 * Renewal under way (0.9.0-dev.105; the owner's decisions of 2 Dec 2026): a
 * paper whose new one has been applied for says Renewing, calmly, instead of
 * Expired or Expiring, until the new one comes. Marked from its page and
 * beside its expiry reminder on Needs attention, with the day the new one is
 * expected; on that day one reminder asks whether it has arrived — Add the
 * new one, Still waiting, or Not needed any more. Each change has an Undo.
 */

const named = (title: string | null) => title ?? 'A document with no name';

/** Whether its page offers Renewal under way: a paper running out or run out, to whoever may change it. */
export function renewalOfferedHere(
  doc: Pick<
    DocumentView,
    'type_key' | 'expires' | 'deleted_at' | 'no_longer_needed' | 'renewal_under_way' | 'status'
  >,
  type: Pick<DocumentTypeView, 'expiry_driver'> | null | undefined,
  mayChange: boolean,
): boolean {
  return (
    mayChange &&
    !doc.renewal_under_way &&
    (doc.status.value === 'expired' || doc.status.value === 'expiring_soon') &&
    renewalOffered(doc, type)
  );
}

/**
 * The sheet: "When do you expect the new one?", three months from today
 * unless they choose another day — or, while it is under way, the day it is
 * expected by now. `onDone` is given the document as the vault now has it.
 */
export function RenewalSheet(props: {
  doc: Pick<DocumentView, 'id' | 'title' | 'renewal_under_way'>;
  returnFocus: RefObject<HTMLElement | null>;
  onDone: (saved: DocumentView, was: string | null) => void | Promise<unknown>;
  onCancel: () => void;
}) {
  const { withToken } = useApp();
  const zone = useFamilyZone();
  const ids = useId();
  const box = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  useSheetFocus(box, {
    start: input,
    onEscape: props.onCancel,
    busy,
    returnFocus: props.returnFocus,
  });
  const today = localToday(zone);
  const was = props.doc.renewal_under_way?.expected_on ?? null;
  const [day, setDay] = useState(() => was ?? renewalExpectedDefault(today));
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (busy) return;
    const problem = renewalExpectedProblem(day, today);
    if (problem) {
      setError(problem);
      input.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await withToken((t) =>
        api.markRenewalUnderWay(t, props.doc.id, { expected_on: day }),
      );
      if (saved) await props.onDone(saved, was);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnTop>
      <div className="scrim" role="presentation">
        <section
          ref={box}
          className="card stack sheet renewal-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${ids}-h`}
          aria-describedby={`${ids}-what`}
          aria-busy={busy}
        >
          <h2 id={`${ids}-h`} style={{ fontSize: 20 }}>
            {RENEWAL_UNDER_WAY_LABEL}
          </h2>
          <p id={`${ids}-what`} className="muted">
            “{named(props.doc.title)}” will say Renewing until the new one comes. Nobody is reminded
            that it expires. On the day you expect it, we ask if it has arrived.
          </p>
          <div className="field">
            <label htmlFor={`${ids}-day`}>{RENEWAL_EXPECTED_QUESTION}</label>
            <input
              ref={input}
              id={`${ids}-day`}
              type="date"
              value={day}
              min={addDays(today, 1)}
              max={renewalLatest(today)}
              aria-invalid={error ? true : undefined}
              onChange={(e) => setDay(e.target.value)}
            />
          </div>
          <ErrorNote message={error} />
          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              aria-disabled={busy || undefined}
              onClick={() => void save()}
            >
              {busy ? 'Saving…' : was ? 'Save' : RENEWAL_UNDER_WAY_LABEL}
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              aria-disabled={busy || undefined}
              onClick={() => {
                if (!busy) props.onCancel();
              }}
            >
              Cancel
            </button>
          </div>
        </section>
      </div>
    </OnTop>
  );
}

/** What a toast's Undo puts back: the day it was expected by, or not under way (null). */
type RenewalToast = ReviewToast & { back: string | null; documentId: string };

/** The toast, its Undo and what it says, shared by every place that changes it. */
function useRenewalToast(onChanged: (saved: DocumentView) => void | Promise<unknown>) {
  const { withToken } = useApp();
  const zone = useFamilyZone();
  const [toast, setToast] = useState<RenewalToast | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const focus = useRef(false);
  useEffect(() => {
    if (!focus.current) return;
    focus.current = false;
    box.current?.focus();
  });
  const said = (text: string, documentId: string, back: string | null) => {
    focus.current = true;
    setToast({
      text,
      more: [],
      undo: { batchId: '', itemIds: [], until: null },
      busy: false,
      back,
      documentId,
    });
  };
  const undo = async () => {
    if (!toast || toast.busy) return;
    setToast({ ...toast, busy: true, more: [] });
    try {
      const today = localToday(zone);
      const back = toast.back;
      const saved = await withToken((t) =>
        back === null
          ? api.stopRenewal(t, toast.documentId)
          : api.markRenewalUnderWay(t, toast.documentId, {
              // A day gone by meanwhile: three months from today, as ever.
              expected_on: back > today ? back : renewalExpectedDefault(today),
            }),
      );
      if (!saved) return;
      setToast({ ...toast, text: 'Undone.', undo: null, busy: false });
      focus.current = true;
      await onChanged(saved);
    } catch (err) {
      setToast({ ...toast, more: [describeError(err)], busy: false });
    }
  };
  const view = toast ? (
    <Toast
      toast={toast}
      box={box}
      inline
      onUndo={() => void undo()}
      onDismiss={() => setToast(null)}
    />
  ) : null;
  return { said, view, zone };
}

/**
 * On a document's page, under its status: "Renewing, expected by 3 Mar",
 * who marked it, a new day and the stop — or, for a paper running out that
 * whoever may change it can mark, the action itself.
 */
export function RenewalLine(props: {
  doc: DocumentView;
  type: Pick<DocumentTypeView, 'expiry_driver'> | null | undefined;
  mayChange: boolean;
  onChanged: (saved: DocumentView) => void | Promise<unknown>;
}) {
  const { doc } = props;
  const { withToken } = useApp();
  const { said, view, zone } = useRenewalToast(props.onChanged);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const r = doc.renewal_under_way ?? null;
  const offered = renewalOfferedHere(doc, props.type, props.mayChange);
  if (!r && !offered && !view) return null;
  const today = localToday(zone);

  const stop = async () => {
    if (busy || !r) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await withToken((t) => api.stopRenewal(t, doc.id));
      if (!saved) return;
      await props.onChanged(saved);
      said('Its renewal is not under way. Its reminders are back.', doc.id, r.expected_on);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="renewal-line stack">
      {view}
      {r && (
        <p>
          <strong>Renewing, {expectedByWords(r.expected_on, today)}.</strong>{' '}
          <span className="muted">
            Nobody is reminded that it expires.{r.by_name ? ` Marked by ${r.by_name}.` : ''}
          </span>
        </p>
      )}
      {props.mayChange && (r || offered) && (
        <div className="row">
          <button
            ref={opener}
            type="button"
            className={r ? 'btn-link' : 'btn btn-quiet btn-small'}
            onClick={() => setOpen(true)}
          >
            {r ? 'Change the day' : RENEWAL_UNDER_WAY_LABEL}
          </button>
          {r && (
            <button
              type="button"
              className="btn-link"
              aria-disabled={busy || undefined}
              onClick={() => void stop()}
            >
              {busy ? 'Stopping…' : RENEWAL_STOP_LABEL}
            </button>
          )}
        </div>
      )}
      <ErrorNote message={error} />
      {open && (
        <RenewalSheet
          doc={doc}
          returnFocus={opener}
          onCancel={() => setOpen(false)}
          onDone={async (saved, was) => {
            setOpen(false);
            await props.onChanged(saved);
            const by = saved.renewal_under_way?.expected_on;
            said(
              was
                ? `The new one is now ${by ? expectedByWords(by, today) : 'expected later'}.`
                : `Marked renewal under way, ${by ? expectedByWords(by, today) : ''}.`,
              doc.id,
              was,
            );
          }}
        />
      )}
    </div>
  );
}

/**
 * "Renewal under way", beside a reminder that its paper expires (Needs
 * attention). Marked, the reminder leaves the list, and the page says so
 * (`onDone`'s words); the paper's own page takes it back (Stop).
 */
export function RenewalUnderWayButton(props: {
  documentId: string;
  title: string | null;
  onDone: (words: string) => void | Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const zone = useFamilyZone();
  return (
    <>
      <button
        ref={button}
        type="button"
        className="btn btn-quiet btn-small"
        aria-label={`${RENEWAL_UNDER_WAY_LABEL}: “${named(props.title)}”`}
        onClick={() => setOpen(true)}
      >
        {RENEWAL_UNDER_WAY_LABEL}
      </button>
      {open && (
        <RenewalSheet
          doc={{ id: props.documentId, title: props.title, renewal_under_way: null }}
          returnFocus={button}
          onCancel={() => setOpen(false)}
          onDone={async (saved) => {
            setOpen(false);
            const by = saved.renewal_under_way?.expected_on;
            await props.onDone(
              `“${named(props.title)}” is renewing${by ? `, ${expectedByWords(by, localToday(zone))}` : ''}. Its page can stop it.`,
            );
          }}
        />
      )}
    </>
  );
}

/**
 * The expected day's reminder, "Has the new passport arrived?": Add the new
 * one (its page's history, where a new version is added), Still waiting (a
 * month on) and Not needed any more — in place of a snooze and Done. Only
 * Add the new one for whoever may not change it.
 */
export function RenewalAnswers(props: {
  documentId: string;
  title: string | null;
  ownerMemberId: string | null;
  mayChange: boolean;
  onDone: () => void | Promise<unknown>;
}) {
  const { withToken } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wait = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await withToken((t) =>
        api.markRenewalUnderWay(t, props.documentId, { still_waiting: true }),
      );
      if (saved) await props.onDone();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Link className="btn btn-quiet btn-small" to={`/documents/${props.documentId}#history`}>
        {RENEWAL_ADD_NEW_LABEL}
      </Link>
      {props.mayChange && (
        <>
          <button
            type="button"
            className="btn btn-quiet btn-small"
            aria-disabled={busy || undefined}
            aria-label={`${RENEWAL_STILL_WAITING_LABEL}: “${named(props.title)}”, ask again in a month`}
            onClick={() => void wait()}
          >
            {busy ? 'Saving…' : RENEWAL_STILL_WAITING_LABEL}
          </button>
          <NotNeededButton
            documentId={props.documentId}
            title={props.title}
            ownerMemberId={props.ownerMemberId}
            onDone={props.onDone}
          />
        </>
      )}
      <ErrorNote message={error} />
    </>
  );
}
