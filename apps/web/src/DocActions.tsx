import {
  can,
  expectedByWords,
  localToday,
  NOTE_KIND,
  RENEWAL_STOP_LABEL,
  RENEWAL_UNDER_WAY_LABEL,
  visibilityChoices,
  type DocumentTypeView,
  type DocumentView,
  type Role,
} from '@fdv/shared';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router';
import { api, ApiRequestError } from './api.js';
import { describeError, useApp } from './app-context.js';
import { essentialLabel } from './action-row.js';
import { AddToCollection, collectionsOffered } from './collections.js';
import { SharePanel } from './screens/Share.js';
import { VisibilityControl } from './screens/Visibility.js';
import { focusHeading } from './focus-on-move.js';
import { storedRole } from './session.js';
import { OutcomeNote } from './table-grid.js';
import {
  ErrorNote,
  MoveToTrashDialog,
  Sheet,
  TrashIcon,
  landmarkOf,
  OnTop,
  useSheetFocus,
} from './ui.js';
import { createUploadKeys, whileInProgress } from './upload-keys.js';
import { NeededAgainQuestion } from './no-longer-needed.js';
import { PrintFromRow } from './print-document.js';
import { RenewalSheet, renewalOfferedHere } from './renewal-under-way.js';
import { useFamilyZone } from './family-time.js';

/**
 * Quick actions on every document (5.4): a ⋯ beside each row in a list
 * offers what the document's own page offers, without going there first.
 * On a narrow screen it opens a sheet from the bottom; on a wide one, a menu
 * beside the ⋯.
 */

export type DocAction =
  | 'open'
  | 'download'
  | 'print'
  | 'read'
  | 'edit'
  | 'share'
  | 'visibility'
  | 'collect'
  | 'uncollect'
  | 'essential'
  | 'version'
  | 'renewal'
  | 'renewal_stop'
  | 'trash';

/** The collection a row is in, on that collection's page (5.15). */
export interface RowCollection {
  id: string;
  name: string;
  /** The reader made it and is in its audience: its maker may take things out (A18). */
  mayChange: boolean;
}

/** A document taken out of a collection from its row's ⋯ (0.9.0): what the page's toast says. */
export interface Removed {
  id: string;
  title: string;
}

/**
 * Who may change a document: whoever may change documents, and a teen only
 * their own, as the vault itself says (5.1). The document's page asks the
 * same question before it offers Move to the Trash.
 */
export function mayChange(
  role: Role,
  memberId: string | null | undefined,
  doc: Pick<DocumentView, 'owner_member_id'> & { caregiver?: true | undefined },
): boolean {
  // Seen only as its person's caregiver (0.9.0, H1b): read-only.
  if (doc.caregiver === true) return false;
  const mine = Boolean(memberId) && doc.owner_member_id === memberId;
  return can(role, 'document.edit') && (role !== 'teen' || mine);
}

/**
 * What the ⋯ offers for one document (A14), in order: only what would not
 * be refused. The vault decides regardless; this only decides what is
 * drawn. With no document yet (a search hit's is still on its way), Open.
 *
 * `collections`: collections are offered to this reader (5.15), so anything they can
 * see may go in one of theirs. `uncollect`: the row is in a collection the reader
 * may change, on that collection's page. `print`: the list offers Print
 * (the Documents table's ⋯, and a collection's: the owner's ask of 24 Nov
 * 2026), which goes beside Download, as on the document's page.
 * `renewal`: Renewal under way is offered (`offer`), as its page offers it,
 * or — under way already — its stop (`stop`), for whoever may change it.
 */
export function actionsFor(
  role: Role,
  memberId: string | null | undefined,
  doc:
    | (Pick<
        DocumentView,
        'owner_member_id' | 'visibility' | 'latest_version_id' | 'filed_by_me' | 'file_removed'
      > & { type_key?: string | null; caregiver?: true | undefined })
    | null,
  collections: {
    collections: boolean;
    uncollect: boolean;
    print?: boolean;
    renewal?: 'offer' | 'stop' | null | undefined;
  } = {
    collections: false,
    uncollect: false,
  },
): DocAction[] {
  const actions: DocAction[] = ['open'];
  if (!doc) return actions;
  // A file a restore found removed for good is none to open, download or
  // send (5.24, the review's W524-7).
  const hasFile = doc.latest_version_id !== null && doc.file_removed !== true;
  if (hasFile) actions.push('download');
  // Print, as its page offers it: to whoever may see it — a viewer and a
  // caregiver too — a document with no file printing the sheet of its
  // details, a note its words.
  if (collections.print === true) actions.push('print');
  // Somebody who can change nothing (a viewer) is given what they came
  // for: Open and Download. So is a caregiver, of a paper a grant gives
  // them (0.9.0, H1b): to read it, nothing more.
  if (!can(role, 'document.edit') || doc.caregiver === true) {
    if (hasFile && doc.caregiver === true) actions.push('read');
    return actions;
  }
  const changes = mayChange(role, memberId, doc);
  const mine = Boolean(memberId) && doc.owner_member_id === memberId;
  if (hasFile) actions.push('read');
  if (changes) actions.push('edit');
  // A link sends the file: with none yet, the vault has nothing to send.
  if (hasFile && can(role, 'document.share')) actions.push('share');
  // Only what may be chosen: making something Only me, or taking it back,
  // is its owner's alone; a teen's own, Only me or Everyone (A72).
  if (
    visibilityChoices({ role, mine, filedByMe: doc.filed_by_me === true }, doc.visibility).length >
    0
  ) {
    actions.push('visibility');
  }
  // Whoever may see it may put it in a collection of their own: it widens nothing.
  if (collections.collections) actions.push('collect');
  if (collections.collections && collections.uncollect) actions.push('uncollect');
  if (changes) actions.push('essential');
  // No longer needed (0.9.0) is a property, set with the details (Edit
  // details), not a menu's item: not a thing often done (the owner, 24 Oct).
  // A note has no file, nor ever a version (the N1 review).
  // A renewal under way (0.9.0-dev.105): marked, or stopped, as on its page.
  if (changes && collections.renewal === 'offer') actions.push('renewal');
  if (changes && collections.renewal === 'stop') actions.push('renewal_stop');
  if (changes && can(role, 'document.add') && doc.type_key !== NOTE_KIND) actions.push('version');
  if (changes) actions.push('trash');
  return actions;
}

function labelFor(action: DocAction, doc: DocumentView | null): string {
  switch (action) {
    case 'open':
      return 'Open';
    case 'download':
      return 'Download';
    case 'print':
      return 'Print';
    case 'read':
      return 'Read full size';
    case 'edit':
      return 'Edit details';
    case 'share':
      return 'Share a link';
    case 'visibility':
      return 'Visibility';
    case 'collect':
      return 'Add to a collection';
    case 'uncollect':
      return 'Remove from this collection';
    case 'essential':
      return essentialLabel(doc?.is_essential === true);
    case 'version':
      return 'Add a new version';
    case 'renewal':
      return RENEWAL_UNDER_WAY_LABEL;
    case 'renewal_stop':
      return RENEWAL_STOP_LABEL;
    case 'trash':
      return 'Move to the Trash';
  }
}

/**
 * The most the menu can be: an owner's thirteen items on a collection's
 * page, 44 px each, and its edges.
 */
const MENU_TALLEST = 13 * 44 + 18;
/** However little room there is, three items and a bit, so it is seen to scroll. */
const MENU_SHORTEST = 132;

/**
 * Where the menu sits on a wide screen: under the ⋯ with its right edge
 * lined up, or above it when there is not room for it below and there is
 * more above. It is never taller than the room on its side, so all of it
 * is on the screen, scrolling inside itself when it has to. A narrow
 * screen ignores this and shows a sheet from the bottom (styles.css).
 */
export function beside(button: HTMLElement | null): CSSProperties {
  if (!button) return {};
  const r = button.getBoundingClientRect();
  const high = window.innerHeight;
  const below = high - r.bottom - 8;
  const above = r.top - 8;
  const up = below < Math.min(MENU_TALLEST, high * 0.6) && above > below;
  const at: Record<string, string> = {
    '--menu-right': `${Math.max(8, window.innerWidth - r.right)}px`,
    '--menu-max': `${Math.max(MENU_SHORTEST, (up ? above : below) - 4)}px`,
  };
  if (up) at['--menu-bottom'] = `${high - r.top + 4}px`;
  else at['--menu-top'] = `${r.bottom + 4}px`;
  return at;
}

export function DocActions(props: {
  documentId: string;
  /** The title as the row shows it. */
  title: string;
  /** The row's own copy. A search hit has none, so its menu fetches it on opening. */
  doc?: DocumentView;
  /** Something about it changed: the list is loaded again. */
  onChanged: () => void | Promise<unknown>;
  /** The row is on this collection's page (5.15): its maker may take it out from here. */
  collection?: RowCollection | undefined;
  /**
   * Taken out of `collection` from here (0.9.0): at once, no question — the
   * page says so in a toast with Undo, which puts it back.
   */
  onRemoved?: ((removed: Removed) => void) | undefined;
  /**
   * Where what the ⋯ has to say goes, when its row has no room for it (a
   * cell of a table): said by the list, not under the ⋯.
   */
  say?: ((words: string, failed?: boolean) => void) | undefined;
  /**
   * Moved to the Trash from here: the list says so (`useTrashedNote`), as
   * the row — and what it would have said — goes with it.
   */
  onTrashed?: ((title: string) => void) | undefined;
  /**
   * Print offered, beside Download (the owner's ask of 24 Nov 2026): the
   * Documents table's ⋯ and a collection's, on a phone as on a wide screen;
   * since 0.9.0-dev.102 Home's Recent and the cabinet's papers too.
   */
  print?: boolean | undefined;
  /**
   * The household's kinds, when the list has them: whether its paper may
   * have its renewal under way. Without them the ⋯ asks for them itself,
   * only for a paper that might.
   */
  types?: readonly DocumentTypeView[] | undefined;
}) {
  const { withToken, guarded, session, caps } = useApp();
  const navigate = useNavigate();
  const more = useRef<HTMLButtonElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const menuId = useId();
  const [menu, setMenu] = useState<{
    start: 'first' | 'last';
    at: CSSProperties;
    /** Where it is drawn: the end of the ⋯'s landmark, out of the row's sticky cell. */
    into: Element;
  } | null>(null);
  const [fetched, setFetched] = useState<{ doc: DocumentView | null; error: string | null }>({
    doc: null,
    error: null,
  });
  const [sheet, setSheet] = useState<
    'share' | 'visibility' | 'collect' | 'trash' | 'ask_again' | 'print' | 'renewal' | null
  >(null);
  // What the sheet holds is on its way: Escape leaves it open until it is done.
  const [sheetBusy, setSheetBusy] = useState(false);
  // Visibility was changed in the sheet, or it was put in a collection: the
  // list is loaded again when the sheet closes, not under it.
  const changedInSheet = useRef(false);
  // Moving to the Trash, or out of this collection: the row is on its way out.
  const [leaving, setLeaving] = useState(false);
  // Essential being turned on or off: not chosen again until the vault answers.
  const [toggling, setToggling] = useState(false);
  // The copy Essential was last saved to, and the ETags it has replaced.
  // Until the list is loaded again the row still has one of those, and
  // this is what is there now (5.4).
  const [saved, setSaved] = useState<{ doc: DocumentView; replaces: string[] } | null>(null);
  const [noteHere, setNoteHere] = useState<string | null>(null);
  const [errorHere, setErrorHere] = useState<string | null>(null);
  // Said under the ⋯; or, in a table's cell, by the list (`say`).
  const { say } = props;
  const note = say ? null : noteHere;
  const error = say ? null : errorHere;
  const setNote = (words: string | null) => {
    if (say) {
      if (words) say(words);
    } else setNoteHere(words);
  };
  const setError = (words: string | null) => {
    if (say) {
      if (words) say(words, true);
    } else setErrorHere(words);
  };
  const [keys] = useState(createUploadKeys);

  const drawn = props.doc ?? fetched.doc;
  const doc = saved && drawn && saved.replaces.includes(drawn.etag) ? saved.doc : drawn;
  const memberId = session.info?.member_id;
  const role = storedRole();
  const zone = useFamilyZone();
  // Its kind, for Renewal under way: the list's, or asked for once, and
  // only for a paper running out that whoever asks may change.
  const [askedTypes, setAskedTypes] = useState<readonly DocumentTypeView[] | null>(null);
  const types = props.types ?? askedTypes;
  const mayChangeIt = doc !== null && mayChange(role, memberId, doc);
  const mightRenew =
    mayChangeIt &&
    doc !== null &&
    !doc.renewal_under_way &&
    doc.expires !== null &&
    (doc.status.value === 'expired' || doc.status.value === 'expiring_soon');
  const needTypes = menu !== null && mightRenew && types === null;
  useEffect(() => {
    if (!needTypes) return;
    let gone = false;
    withToken((t) => api.documentTypes(t)).then(
      (r) => {
        if (!gone && r) setAskedTypes(r.items);
      },
      // Not known, not offered: the page still offers it.
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [needTypes, withToken]);
  const kind = doc?.type_key ? types?.find((t) => t.key === doc.type_key) : undefined;
  const renewal =
    doc === null
      ? null
      : doc.renewal_under_way
        ? 'stop'
        : renewalOfferedHere(doc, kind, mayChangeIt)
          ? 'offer'
          : null;
  const offered = actionsFor(role, memberId, doc, {
    collections: collectionsOffered(caps, role),
    uncollect: props.collection?.mayChange ?? false,
    print: props.print === true,
    renewal,
  });

  // A row that leaves its list takes its ⋯ with it. If focus was there, it
  // goes to what the list says about itself, which stays, not to nowhere.
  useLayoutEffect(() => {
    const row = more.current?.closest('li, tr');
    return () => {
      if (row?.contains(document.activeElement)) landing(row)?.focus();
    };
  }, []);

  const openMenu = (start: 'first' | 'last') => {
    setNote(null);
    setError(null);
    setMenu({ start, at: beside(more.current), into: landmarkOf(more.current) });
    if (props.doc) return;
    // A search hit has no version or ETag: what may be done with it is
    // decided on the document itself, as it is now.
    setFetched({ doc: null, error: null });
    // An Only me or an Essential note asks to confirm it's you first (0.9.0-dev.87).
    // Not confirmed: the menu closes, its button keeping the focus, rather
    // than waiting for ever.
    void guarded((t) => api.document(t, props.documentId)).then(
      (d) => {
        if (d) {
          setFetched({ doc: d, error: null });
          return;
        }
        setFetched({ doc: null, error: null });
        setMenu(null);
        more.current?.focus();
      },
      (err: unknown) => setFetched({ doc: null, error: describeError(err) }),
    );
  };

  const download = async () => {
    try {
      const versions = await withToken((t) => api.versions(t, props.documentId));
      const current = versions?.items[0];
      if (!current) return;
      // An Essential or an "only me" document may ask who is asking first.
      const blob = await guarded((t) => api.content(t, current.id));
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = current.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setError(describeError(err));
    }
  };

  const toggleEssential = async (d: DocumentView) => {
    const next = !d.is_essential;
    setToggling(true);
    try {
      // With the ETag of the copy it was drawn from: a change made since is
      // not quietly overwritten. Turning it off takes away the question
      // opening it asks, so the vault may ask that first (SEC-17).
      const result = await guarded((t) =>
        api.updateDocument(t, d.id, { is_essential: next }, d.etag),
      );
      setToggling(false);
      if (!result) return;
      setSaved((s) => ({ doc: result, replaces: [...(s?.replaces ?? []), d.etag] }));
      setNote(
        next ? `“${props.title}” is Essential now.` : `“${props.title}” is not Essential any more.`,
      );
      await props.onChanged();
    } catch (err) {
      setToggling(false);
      if (err instanceof ApiRequestError && err.status === 409) {
        // Changed somewhere else since the list was loaded. It is loaded
        // again, so the next try is made on what is there now.
        setSaved(null);
        setNote(
          `“${props.title}” was changed somewhere else, so it has been loaded again. Try again if it still needs changing.`,
        );
        await props.onChanged();
        return;
      }
      setError(describeError(err));
    }
  };

  const addVersion = async (chosen: File | undefined) => {
    if (!chosen) return;
    setError(null);
    setNote(`Adding a new version of “${props.title}”…`);
    try {
      const key = keys.keyFor(chosen);
      const made = await whileInProgress(() =>
        withToken((t) => api.upload(t, props.documentId, chosen, key)),
      );
      keys.saved();
      setNote(made ? `A new version of “${props.title}” was added.` : null);
      // No longer needed (0.9.0): asked whether it is needed again, never
      // made so by the new copy alone.
      if (made && doc?.no_longer_needed) setSheet('ask_again');
      await props.onChanged();
    } catch (err) {
      setNote(null);
      setError(describeError(err));
    }
  };

  /** The row leaves its list: moved to the Trash, or taken out of this collection (5.15). */
  const leave = async (go: (token: string) => Promise<unknown>, said?: () => void) => {
    setLeaving(true);
    try {
      await withToken(go);
      // The row goes when the list is loaded again, and its ⋯ with it, so
      // focus goes to the next row (or the one before) rather than nowhere:
      // to its own part, the button that opens it, or in search's Select
      // its box (5.15). The only row in its list leaves it to the list's
      // heading (landing).
      const row = more.current?.closest('li, tr');
      const neighbour = (
        row?.nextElementSibling ?? row?.previousElementSibling
      )?.querySelector<HTMLElement>('input.pick, button');
      flushSync(() => {
        setLeaving(false);
        setSheet(null);
      });
      neighbour?.focus();
      // Said by the list, politely: the focus stays where it went.
      said?.();
      await props.onChanged();
    } catch (err) {
      setLeaving(false);
      setSheet(null);
      setError(describeError(err));
    }
  };
  const remove = () =>
    leave(
      (t) => api.deleteDocument(t, props.documentId),
      () => props.onTrashed?.(props.title),
    );
  /**
   * Out of this collection (0.9.0): at once, by the vault's own call, as
   * Add to a collection puts it in — the page's toast says so, with Undo.
   * The document itself is untouched.
   */
  const uncollect = (collection: RowCollection) =>
    leave(
      (t) => api.removeFromCollection(t, collection.id, props.documentId),
      () => props.onRemoved?.({ id: props.documentId, title: props.title }),
    );

  /** "Stop: renewal not under way", at once, as its page stops it. */
  const stopRenewal = async (d: DocumentView) => {
    setError(null);
    try {
      const result = await withToken((t) => api.stopRenewal(t, d.id));
      if (!result) return;
      setSaved((s) => ({ doc: result, replaces: [...(s?.replaces ?? []), d.etag] }));
      setNote(`“${props.title}” is not renewing any more. Its reminders are back.`);
      await props.onChanged();
    } catch (err) {
      setError(describeError(err));
    }
  };

  const choose = (action: DocAction) => {
    setMenu(null);
    const at = `/documents/${props.documentId}`;
    switch (action) {
      case 'open':
        void navigate(at);
        return;
      case 'read':
        void navigate(`${at}/read`);
        return;
      case 'edit':
        void navigate(`${at}/confirm`);
        return;
      case 'download':
        void download();
        return;
      case 'essential':
        if (doc && !toggling) void toggleEssential(doc);
        return;
      case 'version':
        // Still inside the tap, so the browser lets the file chooser open.
        file.current?.click();
        return;
      case 'uncollect':
        if (props.collection && !leaving) void uncollect(props.collection);
        return;
      case 'renewal_stop':
        if (doc) void stopRenewal(doc);
        return;
      case 'renewal':
      case 'share':
      case 'visibility':
      case 'collect':
      case 'trash':
      case 'print':
        setSheet(action);
        return;
    }
  };

  const closeSheet = () => {
    setSheet(null);
    setSheetBusy(false);
    // After "I understand", Cancel, or a save with nothing to say. A search
    // hit made Only me can leave the results when they are loaded again,
    // and would take "Only you can open this" with it, unread; the vault
    // says that once (SEC-19).
    if (!changedInSheet.current) return;
    changedInSheet.current = false;
    void props.onChanged();
  };

  return (
    <>
      <button
        ref={more}
        type="button"
        className="more"
        aria-label={`Actions for “${props.title}”`}
        aria-haspopup="menu"
        aria-expanded={menu !== null}
        aria-controls={menu ? menuId : undefined}
        onClick={() => (menu ? setMenu(null) : openMenu('first'))}
        onKeyDown={(e) => {
          // As a menu button does: down opens at the top, up at the bottom.
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          openMenu(e.key === 'ArrowUp' ? 'last' : 'first');
        }}
      >
        <span aria-hidden="true">⋯</span>
      </button>
      <p className="notice status-line" role="status">
        {note}
      </p>
      <ErrorNote message={error} />
      <input
        ref={file}
        type="file"
        accept="image/*,application/pdf"
        hidden
        tabIndex={-1}
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          // Cleared, so the same file chosen again is a retry, not nothing.
          e.target.value = '';
          void addVersion(chosen);
        }}
      />
      {menu && (
        <ActionMenu
          id={menuId}
          label={`Actions for “${props.title}”`}
          title={props.title}
          items={offered.map((action) => ({
            action,
            label: labelFor(action, doc),
            waiting: action === 'essential' && toggling,
          }))}
          start={menu.start}
          at={menu.at}
          into={menu.into}
          waiting={!doc && !fetched.error}
          error={props.doc ? null : fetched.error}
          returnFocus={more}
          onChoose={choose}
          onClose={() => setMenu(null)}
        />
      )}
      {sheet === 'share' && (
        <Sheet
          label={`Share “${props.title}”`}
          busy={sheetBusy}
          returnFocus={more}
          onClose={closeSheet}
          className="share-sheet"
        >
          <SharePanel
            documentId={props.documentId}
            documentTitle={doc?.title ?? null}
            onlyMe={doc?.visibility === 'private'}
            sensitive={doc?.sensitive_effective === true}
            onClose={closeSheet}
            onBusy={setSheetBusy}
          />
        </Sheet>
      )}
      {sheet === 'visibility' && doc && (
        <Sheet
          label={`Visibility of “${props.title}”`}
          busy={sheetBusy}
          returnFocus={more}
          onClose={closeSheet}
        >
          <VisibilityControl
            documentId={props.documentId}
            current={doc.visibility}
            isMine={doc.owner_member_id !== null && doc.owner_member_id === memberId}
            filedByMe={doc.filed_by_me === true}
            note={doc.type_key === NOTE_KIND}
            onChanged={async () => {
              changedInSheet.current = true;
            }}
            onClose={closeSheet}
            onBusy={setSheetBusy}
          />
        </Sheet>
      )}
      {sheet === 'collect' && (
        <Sheet
          label={`Add “${props.title}” to a collection`}
          busy={sheetBusy}
          returnFocus={more}
          onClose={closeSheet}
        >
          <AddToCollection
            documentIds={[props.documentId]}
            what={`“${props.title}”`}
            onClose={closeSheet}
            onBusy={setSheetBusy}
            onAdded={() => {
              // What a collection holds has changed, and counts of it with it
              // (Home's tiles). Not on a collection's page, where nothing drawn
              // has: the row is in this collection already, and which others it
              // is in is shown nowhere here, so the page stays as it is.
              if (!props.collection) changedInSheet.current = true;
            }}
          />
        </Sheet>
      )}
      {sheet === 'ask_again' && doc && (
        <NeededAgainQuestion
          doc={doc}
          returnFocus={more}
          onAnswered={async (saved) => {
            setSheet(null);
            if (!saved) return;
            setSaved((s) => ({ doc: saved, replaces: [...(s?.replaces ?? []), doc.etag] }));
            setNote(`“${props.title}” is needed again: its reminders come back as its dates say.`);
            await props.onChanged();
          }}
        />
      )}
      {/* Its page's own sheet: "When do you expect the new one?" */}
      {sheet === 'renewal' && doc && (
        <RenewalSheet
          doc={doc}
          returnFocus={more}
          onCancel={() => setSheet(null)}
          onDone={async (result) => {
            setSheet(null);
            setSaved((s) => ({ doc: result, replaces: [...(s?.replaces ?? []), doc.etag] }));
            const by = result.renewal_under_way?.expected_on;
            setNote(
              `“${props.title}” is renewing${by ? `, ${expectedByWords(by, localToday(zone))}` : ''}.`,
            );
            await props.onChanged();
          }}
        />
      )}
      {/* Its page's own print: the same dialog, notice and questions. */}
      {sheet === 'print' && (
        <PrintFromRow
          documentId={props.documentId}
          returnFocus={more}
          onClose={() => setSheet(null)}
          onError={(words) => setError(words)}
        />
      )}
      {sheet === 'trash' && (
        <MoveToTrashDialog
          title={doc?.title ?? null}
          sensitive={doc?.sensitive_effective === true}
          backupDays={caps?.limits.backup_retain_days ?? null}
          busy={leaving}
          returnFocus={more}
          onConfirm={() => void remove()}
          onCancel={closeSheet}
        />
      )}
    </>
  );
}

/** Said when a row's ⋯ moved its document to the Trash. */
export const trashedWords = (title: string) =>
  `“${title}” moved to the Trash. You can bring it back from there.`;

/**
 * What moving a document to the Trash from its row's ⋯ came to (the R5
 * list): said above the list as the Documents table says what an action on
 * many came to (R2's OutcomeNote) — politely, the focus staying on the next
 * row, where the ⋯ put it — until it is put away. A list's screen holds it:
 * the row, and its ⋯, are gone by then.
 */
export function useTrashedNote(): { note: ReactNode; onTrashed: (title: string) => void } {
  const [said, setSaid] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const onTrashed = useCallback((title: string) => setSaid(trashedWords(title)), []);
  const note =
    said === null ? null : (
      <OutcomeNote
        ref={ref}
        outcome={{ said, failedHead: null, failed: [], untouched: [] }}
        onDismiss={() => {
          flushSync(() => setSaid(null));
          // Its Dismiss gone with it: the page's heading, never nowhere.
          focusHeading();
        }}
      />
    );
  return { note, onTrashed };
}

/**
 * The menu itself. Focus starts on its first item (or its last, opened
 * with the up arrow), the arrows move between items, Tab stays inside,
 * and Escape or a tap outside closes it, giving focus back to the ⋯.
 */
function ActionMenu(props: {
  id: string;
  label: string;
  title: string;
  /** `waiting`: already on its way, so not chosen again until it is done. */
  items: Array<{ action: DocAction; label: string; waiting: boolean }>;
  start: 'first' | 'last';
  at: CSSProperties;
  into: Element;
  /** A search hit's document is still on its way. */
  waiting: boolean;
  error: string | null;
  returnFocus: RefObject<HTMLElement | null>;
  onChoose: (action: DocAction) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  useSheetFocus(box, { start, onEscape: props.onClose, returnFocus: props.returnFocus });
  const startAt = props.start === 'last' ? props.items.length - 1 : 0;

  const move = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const at = items.findIndex((item) => item === document.activeElement);
    const last = items.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: at < last ? at + 1 : 0,
      ArrowUp: at > 0 ? at - 1 : last,
      Home: 0,
      End: last,
    };
    const to = moves[e.key];
    if (to === undefined) return;
    e.preventDefault();
    items[to]?.focus();
  };

  return (
    <OnTop into={props.into}>
      <div
        className="menu-layer"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onClose();
        }}
      >
        <div ref={box} className="menu-box" style={props.at}>
          <p className="menu-title">{props.title}</p>
          <div id={props.id} role="menu" aria-label={props.label} onKeyDown={move}>
            {props.items.map((item, i) => (
              <button
                key={item.action}
                ref={i === startAt ? start : undefined}
                type="button"
                role="menuitem"
                className={`menu-item${item.action === 'trash' ? ' menu-item-danger' : ''}`}
                aria-disabled={item.waiting || undefined}
                onClick={() => {
                  if (!item.waiting) props.onChoose(item.action);
                }}
              >
                {item.action === 'trash' && <TrashIcon />}
                {item.label}
              </button>
            ))}
          </div>
          {props.waiting && (
            <p className="muted menu-wait" role="status">
              Seeing what you can do with it…
            </p>
          )}
          <ErrorNote message={props.error} />
        </div>
      </div>
    </OnTop>
  );
}

/**
 * Where focus goes when a row leaves its list with focus in it: the line
 * that says what the list holds, when it has one, or its heading. Both stay
 * when the row goes, and say where the person is.
 */
function landing(row: Element): HTMLElement | null {
  const place = row.closest('section, main');
  const at =
    place?.querySelector<HTMLElement>('[data-landing]') ??
    place?.querySelector<HTMLElement>('h2, h1') ??
    null;
  if (at && !at.hasAttribute('tabindex')) at.tabIndex = -1;
  return at;
}
