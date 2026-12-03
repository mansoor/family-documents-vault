import {
  autoTitle,
  belongsTo,
  can,
  dateReminderSentence,
  effectiveVisibility,
  formatDate,
  issuedByLabel,
  issuerFromFilename,
  issuerKey,
  ITEM_SURE,
  folderWords,
  looksSecret,
  secretTagWarning,
  TAGS_SEEN_NOTE,
  missingFields,
  NOTES_MAX,
  parseDateInput,
  REMIND_ONCE,
  reminderOf,
  reminderSentence,
  visibilityChoices,
  type BatchClash,
  type CaptureMetadata,
  type CollectionView,
  type CoreField,
  type DateOrder,
  type DocumentTypeView,
  type DocumentView,
  type IssuerSuggestions,
  type ItemSuggestion,
  type KnownIssuer,
  type RequiredValues,
  type Role,
  type Visibility,
  NOTE_KIND,
  HOUSEHOLD_MEMBER_FILTER,
  NOT_SURE_YET,
  THE_HOUSEHOLD,
  asItsKindSays,
  keepsOwnSensitive,
  localToday,
  PARENTS_KEEP_NOTE,
  parentsKeep,
  SENSITIVE_LABEL,
  SENSITIVE_MEANS,
  SENSITIVE_ONLY_ME_NOTE,
  stopSharingWords,
  sensitiveOf,
  sensitiveStartingVisibility,
  teenUploader,
  RECORD_ACCEPT,
  RECORD_FORMATS_NOTE,
} from '@fdv/shared';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { api, ApiRequestError, type DocumentInput, type Member } from '../api.js';
import { describeError, useApp, useLoad } from '../app-context.js';
import {
  andList,
  asksFor,
  blankInput,
  choicesOf,
  coreRule,
  DetailField,
  detailInputs,
  readDetail,
  useAttributes,
  type DetailInput,
} from '../details.js';
import {
  chipWords,
  SuggestedMark,
  SuggestionChip,
  useDetailSuggestions,
  useSuggestionsOffered,
} from '../suggestions.js';
import { CollectionSelect } from '../collections.js';
import { focusHeading } from '../focus-on-move.js';
import {
  Button,
  cameFromTheApp,
  ErrorNote,
  Field,
  Select,
  Switch,
  TextArea,
  TopBar,
  kindChoices,
} from '../ui.js';
import { LinksChoiceDialog, linksAsk, type LinksAsk } from './Visibility.js';
import { StillSharedDialog } from '../sensitive-confirm.js';
import { createUploadKeys, whileInProgress } from '../upload-keys.js';
import { EmailInLine } from '../mail-in.js';
import { familyZoneNow, localeReadsMonthFirst } from '../family-time.js';
import { mayChange } from '../DocActions.js';
import { DocPanes } from '../doc-panes.js';
import { useShellMode } from '../shell.js';
import { DocumentPages } from './Document.js';
import { storedRole } from '../session.js';
import { TagPicks } from '../tags.js';
import {
  bodyOf,
  draftOf,
  NoLongerNeededProperty,
  reasonTooLong,
  type NoLongerNeededDraft,
} from '../no-longer-needed.js';

/**
 * Said under the date an Only me document is reminded from (5.16b): the
 * vault opens that one sealed detail to remind its owner, and nothing else
 * (A62).
 */
export const ONLY_ME_REMINDING =
  'The vault can read this date, so it can remind you. Your other details stay sealed.';

/**
 * The order a numeric date is read in, from the browser's locale: 14/03 or
 * 03/14. Only a locale that writes the month first, then the day, then the
 * year (the US) reads 03/04 as March; year-first locales write dates as
 * 2031-03-14, and read a slashed date day first like most of the world.
 */
function dateOrder(): DateOrder {
  return localeReadsMonthFirst() ? 'mdy' : 'dmy';
}

/** The card's details as a capture sends them: only what the card asks. */
export function captureDetails(d: DocumentInput): CaptureMetadata {
  const out: CaptureMetadata = {};
  if (d.type_key !== undefined) out.type_key = d.type_key;
  if (d.title !== undefined) out.title = d.title;
  if (d.owner_member_id !== undefined) out.owner_member_id = d.owner_member_id;
  if (d.household_owned !== undefined) out.household_owned = d.household_owned;
  if (d.sensitive !== undefined) out.sensitive = d.sensitive;
  if (d.visibility !== undefined) out.visibility = d.visibility;
  if (d.issued !== undefined) out.issued = d.issued;
  if (d.expires !== undefined) out.expires = d.expires;
  if (d.identifier !== undefined) out.identifier = d.identifier;
  if (d.issued_by !== undefined) out.issued_by = d.issued_by;
  if (d.physical_location !== undefined) out.physical_location = d.physical_location;
  if (d.notes !== undefined) out.notes = d.notes;
  if (d.extra !== undefined) out.extra = d.extra;
  return out;
}

/**
 * "The household" as the card holds whose it is (0.9.0): never a person's
 * id. Sent as `household_owned`, with nobody.
 */
export const HOUSEHOLD_OWNER = HOUSEHOLD_MEMBER_FILTER;

/**
 * Whose a new document starts as, before anybody chooses (0.9.0): a kind
 * that is usually the household's, the household's — where the vault has
 * the household, and for anybody but a teen, whose are their own; any other,
 * `person` (the one adding it, or nobody yet).
 */
export function startingOwner(
  type: Pick<DocumentTypeView, 'belongs_to'> | null | undefined,
  person: string,
  household: boolean,
): string {
  return household && type && belongsTo(type) === 'household' ? HOUSEHOLD_OWNER : person;
}

/**
 * Who can see a new document before anybody chooses: its kind's default
 * (effectiveVisibility). A kind kept Only me by default is that only for
 * the filer's own document: for somebody else's, or nobody's yet, the
 * vault refuses it (PRIVATE_BY_DEFAULT), so the card starts at the
 * narrowest left, Adults only, wherever the filer may choose it. Never
 * wider: whichever of the kind and the person is chosen first (the 5.12
 * review).
 */
function startingVisibility(
  type: DocumentTypeView | undefined,
  role: Role,
  owner: string,
  me: string | undefined,
): Visibility {
  const v = effectiveVisibility({}, type, role);
  if (v !== 'private' || (owner !== '' && owner === me)) return v;
  return can(role, 'document.see_adults') ? 'adults' : 'household';
}

/**
 * Whether the person adding papers keeps their own sensitive ones to
 * themselves from the start (0.9.0, H1a; `keepsOwnSensitive`): a teen, or a
 * grown-up child, by their own date of birth and relationship as the
 * family has them, on the family's calendar.
 */
function keepsOwnSensitiveHere(
  me: Pick<Member, 'role' | 'date_of_birth' | 'relationship'> | undefined,
): boolean {
  if (!me) return false;
  return keepsOwnSensitive(
    { role: me.role ?? 'owner', date_of_birth: me.date_of_birth, relationship: me.relationship },
    localToday(familyZoneNow()),
  );
}

/**
 * Whether the person adding papers is a teen, as H1a counts one (0.9.0,
 * H3; `teenUploader`): their own vaccination record starts where their
 * parents can see it, never Only me.
 */
function teenHere(
  me: Pick<Member, 'role' | 'date_of_birth' | 'relationship'> | undefined,
): boolean {
  if (!me) return false;
  return teenUploader(
    { role: me.role ?? 'owner', date_of_birth: me.date_of_birth, relationship: me.relationship },
    localToday(familyZoneNow()),
  );
}

/**
 * Add: the phone's camera or a file picker (CAP-01 arrives with the mobile
 * app; the web PWA uses the camera input). Choose the file, fill the card,
 * then Save — or Skip, and fill it later. Nothing leaves the browser until
 * then, and then one request carries the file and its details (0.4.9), so
 * the document is filed complete, and for the right people, from the start.
 */
export function AddScreen() {
  const { withToken, guarded, caps } = useApp();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [keys] = useState(createUploadKeys);
  const input = useRef<HTMLInputElement>(null);
  // A file chosen puts the card in the chooser's place, and Choose again the
  // chooser back in the card's: the focus goes with them, to the card's
  // heading or to the chooser, never to nowhere (R5's keyboard paths).
  const chooser = useRef<HTMLButtonElement>(null);
  const moved = useRef<'card' | 'chooser' | null>(null);
  useEffect(() => {
    const to = moved.current;
    moved.current = null;
    if (to === 'card') focusHeading();
    else if (to === 'chooser') chooser.current?.focus();
  }, [file]);
  // Arrived from a missing-document suggestion: it already knows what this
  // is and whose it is, so the card starts with both.
  const [params] = useSearchParams();
  const wanted = params.get('type');
  const forMember = params.get('member');
  const { data, error: loadError } = useLoad(async (t) => {
    const [types, members] = await Promise.all([api.documentTypes(t), api.members(t)]);
    return { types: types.items, members: members.items };
  }, []);
  // A kind hidden or archived is not offered for a new document, whatever
  // the link says (the vault still lists one in use, marked hidden).
  const hintType = data?.types.find((x) => x.key === wanted && !x.hidden)?.label ?? null;
  const hintMember = data?.members.find((m) => m.id === forMember)?.display_name ?? null;

  // The last try that failed: under which key, with what details, and —
  // once the vault has said it landed — the document it made.
  const lastTry = useRef<{ key: string; details: string; documentId?: string } | null>(null);

  /**
   * One capture, with the card's details or (Skip) without. A Save again
   * with the same details is a retry with the same key, answered with what
   * the first try made if it landed. A Save again after the card changed
   * asks first what became of the earlier try: if it landed, the new
   * details are put on that document (Only me included); if not, the file
   * goes afresh under a new key.
   */
  const save = async (chosen: File, details: CaptureMetadata | undefined) => {
    const sent = JSON.stringify(details ?? null);
    let key = keys.keyFor(chosen);
    const prior = lastTry.current?.key === key ? lastTry.current : null;
    let landed = prior?.documentId;
    if (prior && !landed && prior.details !== sent) {
      const status = await withToken((t) => api.uploadStatus(t, key)).catch((err: unknown) => {
        if (err instanceof ApiRequestError && err.status === 404) return null;
        throw err;
      });
      if (status?.state === 'in_progress') {
        throw new ApiRequestError(
          409,
          'upload_in_progress',
          'This upload is already on its way. Try again in a moment.',
          undefined,
          { retriable: true },
        );
      }
      if (status?.state === 'done') landed = status.document_id;
      else {
        // Nothing landed: the new details go with a new key.
        keys.saved();
        key = keys.keyFor(chosen);
      }
    }
    if (landed) {
      lastTry.current = { key, details: sent, documentId: landed };
      if (details && !(await putDetails(landed, details))) return;
      keys.saved();
      lastTry.current = null;
      // Just filed: its page offers where the paper goes (0.9.0, C3).
      void navigate(`/documents/${landed}`, { replace: true, state: { justFiled: true } });
      return;
    }
    lastTry.current = { key, details: sent };
    const r = await whileInProgress(() => withToken((t) => api.capture(t, chosen, key, details)));
    keys.saved();
    lastTry.current = null;
    if (r) {
      void navigate(`/documents/${r.document_id}`, { replace: true, state: { justFiled: true } });
    }
  };

  /**
   * The card's details, put on a document an earlier try made. Who can see
   * it and whose it is are changed in the order the vault allows: making
   * it Only me needs it to be yours first; giving an Only me document to
   * somebody else needs it un-private first. False when that was not
   * confirmed: nothing more is changed, and Save again tries again.
   */
  const putDetails = async (id: string, details: CaptureMetadata): Promise<boolean> => {
    const current = await withToken((t) => api.document(t, id));
    if (!current) return false;
    const { visibility, ...rest } = details;
    const type = data?.types.find((x) => x.key === rest.type_key);
    const fields: DocumentInput = { ...rest };
    // As a fresh capture would have: the type's category, and no expiry
    // for a type that has none.
    if (type) fields.category = type.category;
    if (rest.type_key !== undefined && !type?.expiry_driver) fields.expires = null;
    // What the card shows now is what the document keeps: a detail or a
    // note the first try put there that the card has since cleared, or no
    // longer asks for, is taken away. (On an Only me document the vault
    // seals what it writes, as it does for every edit.)
    const extra: Record<string, unknown> = { ...rest.extra };
    for (const key of Object.keys(current.extra)) {
      if (!(key in extra)) extra[key] = null;
    }
    if (Object.keys(extra).length > 0) fields.extra = extra;
    if (rest.notes === undefined && (current.notes || current.has_notes)) fields.notes = null;
    const move = visibility && visibility !== current.visibility ? visibility : null;
    if (move && move !== 'private') {
      // Out of Only me asks what opening it asks (5.4).
      if (!(await guarded((t) => api.setVisibility(t, id, move)))) return false;
    }
    // No If-Match: a visibility change just now moved the etag on.
    // The whole card, saved: the details are its version's own (0.9.0).
    await withToken((t) => api.updateDocument(t, id, { ...fields, confirm_details: true }));
    if (move === 'private') await withToken((t) => api.setVisibility(t, id, move));
    return true;
  };

  if (file && data) {
    const type = data.types.find((x) => x.key === wanted && !x.hidden);
    const me = data.members.find((m) => m.is_me);
    const suggested = data.members.find((m) => m.id === forMember);
    const owner = me?.role === 'teen' ? me : (suggested ?? me);
    const role = me?.role ?? 'owner';
    // A household's kind starts as the household's, unless somebody was asked for (0.9.0).
    const household = caps?.features.household_owner === true && role !== 'teen';
    const whose =
      role === 'teen' || suggested
        ? (owner?.id ?? '')
        : startingOwner(type, owner?.id ?? '', household);
    return (
      <ConfirmForm
        title="Is this right?"
        back="/"
        lede="Change anything that is wrong. Everything else can wait."
        fileName={file.name}
        types={data.types}
        members={data.members}
        initial={{
          typeKey: type?.key ?? '',
          title: type ? autoTitle(type, whose === HOUSEHOLD_OWNER ? null : owner) : '',
          owner: whose,
          // The kind's guess, not a choice: another kind moves it (0.9.0).
          ownerDefaulted: !suggested && role !== 'teen',
          personDefault: owner?.id ?? '',
          issuer: '',
          issued: '',
          expires: '',
          identifier: '',
          location: '',
          visibility: startingVisibility(type, role, whose, me?.id),
          notes: '',
          details: {},
        }}
        submitLabel="Save to the vault"
        onSubmit={(details) => save(file, captureDetails(details))}
        onSkip={() => save(file, undefined)}
        onChooseAgain={() => {
          moved.current = 'chooser';
          setFile(null);
        }}
      />
    );
  }

  return (
    <main className="page page-top">
      <TopBar title="Add a document" back="/" />
      {hintType ? (
        <p className="lede">
          Adding {aOrAn(hintType.toLowerCase())}
          {hintMember ? ` for ${hintMember}` : ''}. Take a photo or choose a file; the details are
          filled in for you on the next screen.
        </p>
      ) : (
        <p className="lede">
          Take a photo or choose a file. Then say what it is, or skip that and fill it in later.
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept={`image/*,application/pdf,.heic,.tiff,.docx,.xlsx,${RECORD_ACCEPT}`}
        capture="environment"
        aria-label="Choose a file"
        style={{ display: 'none' }}
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          // Cleared, so the same file can be chosen again.
          e.target.value = '';
          if (chosen) {
            moved.current = 'card';
            setFile(chosen);
          }
        }}
      />
      <ErrorNote message={loadError} />
      <Button ref={chooser} onClick={() => input.current?.click()} disabled={!data}>
        Take a photo or choose a file
      </Button>
      <p className="muted">PDFs, photos and scans (JPEG, PNG, HEIC, TIFF), Word and Excel files.</p>
      {/* Health records kept as they are (0.9.0, H5). */}
      <p className="muted">{RECORD_FORMATS_NOTE}</p>
      {/* Or by email (S4): where, from where, and confirming it. */}
      <EmailInLine />
    </main>
  );
}

function aOrAn(noun: string): string {
  return `${'aeiou'.includes(noun[0] ?? '') ? 'an' : 'a'} ${noun}`;
}

/**
 * Save found the document changed somewhere else since the card was filled
 * (409): what it holds now, as the card holds it, to be taken in.
 */
class ChangedElsewhere extends Error {
  constructor(readonly now: CardValues) {
    super('Someone else changed this document.');
    this.name = 'ChangedElsewhere';
  }
}

/** The document as the vault holds it now: it sends it with a 409 (0.5.7). */
function heldNow(err: ApiRequestError): DocumentView | null {
  try {
    const doc = JSON.parse(err.detail ?? '') as Partial<DocumentView> | null;
    return doc && typeof doc.id === 'string' && typeof doc.etag === 'string'
      ? (doc as DocumentView)
      : null;
  } catch {
    return null;
  }
}

/** The confirm card for a document already in the vault: its details, changed in place. */
export function ConfirmScreen() {
  const { id } = useParams<{ id: string }>();
  const { guarded, withToken, session } = useApp();
  // No longer needed, as the card holds it (0.9.0): null until it is changed
  // on the card, then as it was set there — saved with the details.
  const [unneeded, setUnneeded] = useState<{ on: boolean; draft: NoLongerNeededDraft } | null>(
    null,
  );
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Into Only me with links of one's own (5.41): asked here as "Who can see
  // this" asks it, and the save made again with the answer (the Phase 5
  // exit's third round, W1). Put away: nothing is saved, the card stays.
  const [stillShared, setStillShared] = useState<{
    links: number;
    id: string;
    done: () => void;
  } | null>(null);
  const [linksAsked, setLinksAsked] = useState<{
    ask: LinksAsk;
    answer: (ownLinks: 'end' | 'keep' | null) => void;
  } | null>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  // From 768 px its pages beside the card, as on its own page (0.9.0).
  const panes = useShellMode() !== 'phone';
  const {
    data,
    error: loadError,
    setData,
  } = useLoad(
    async (t) => {
      const [doc, types, members] = await Promise.all([
        api.document(t, id as string),
        api.documentTypes(t),
        api.members(t),
      ]);
      return { doc, types: types.items, members: members.items };
    },
    [id],
  );
  if (loadError)
    return (
      <main className="page page-top">
        <TopBar title="Is this right?" back={`/documents/${id as string}`} backInApp />
        <ErrorNote message={loadError} />
      </main>
    );
  if (!data)
    return (
      <main className="page page-top">
        <TopBar title="Is this right?" back={`/documents/${id as string}`} backInApp />
      </main>
    );
  const { doc, types, members } = data;
  // Set by whoever may change the document, as the vault decides (0.9.0).
  const mayMark = mayChange(storedRole(), session.info?.member_id, doc);
  const nln = unneeded ?? {
    on: doc.no_longer_needed !== null && doc.no_longer_needed !== undefined,
    draft: draftOf(doc.no_longer_needed ?? null),
  };
  /**
   * No longer needed, once the details are saved: marked (or why and what
   * replaced it changed), or needed again — only what the card changed.
   * Refused, the card stays with the vault's words, the details saved.
   */
  const saveUnneeded = async (saved: DocumentView): Promise<DocumentView> => {
    if (!mayMark || unneeded === null) return saved;
    const was = doc.no_longer_needed ?? null;
    if (unneeded.on) {
      const body = bodyOf(was, unneeded.draft);
      if (was && Object.keys(body).length === 0) return saved;
      return (await withToken((t) => api.markNoLongerNeeded(t, doc.id, body))) ?? saved;
    }
    if (!was) return saved;
    return (await withToken((t) => api.markNeededAgain(t, doc.id))) ?? saved;
  };
  const suggestedType = types.find(
    (t) => t.key === params.get('type') && !t.hidden && t.key !== NOTE_KIND,
  );
  const suggestedOwner = members.find((m) => m.id === params.get('member'));
  /** A document as the card holds it: its dates as a person writes them ("June 2027"). */
  const cardFor = (d: DocumentView): CardValues => {
    // What the document says: a person, the household's, or Not sure yet —
    // never whoever is signed in, which saving would make it (0.9.0).
    const owner = members.find((m) => m.id === d.owner_member_id);
    const whose = owner
      ? owner.id
      : d.household_owned === true
        ? HOUSEHOLD_OWNER
        : (suggestedOwner?.id ?? '');
    const typeKey = d.type_key ?? suggestedType?.key ?? '';
    const type = types.find((t) => t.key === typeKey);
    return {
      typeKey,
      title: d.title ?? '',
      owner: whose,
      issuer: d.issued_by ?? '',
      issued: d.issued ? formatDate(d.issued) : '',
      expires: d.expires ? formatDate(d.expires) : '',
      identifier: d.identifier ?? '',
      location: d.physical_location ?? '',
      visibility: d.visibility,
      // Its own request, so an Only me document's are open here (0.5.8).
      // Notes that are there but could not be opened are not offered to
      // be typed over.
      notes: d.notes ?? (d.has_notes ? null : ''),
      details: detailInputs(d.extra, type?.fields ?? []),
      // Whose it is, when the document says nobody: the card's own guess.
      ownerDefaulted: d.owner_member_id === null && d.household_owned !== true,
      // Its own choice, as it is kept (0.9.0, AIR2).
      sensitive: d.sensitive ?? null,
      // A name nobody typed — none, or the one the card would give it —
      // still follows the kind, the person, the issuer and the month.
      titleAutomatic:
        d.title === null ||
        (!!d.type_key &&
          !!type &&
          d.title ===
            autoTitle(
              type,
              members.find((m) => m.id === d.owner_member_id),
              { issued_by: d.issued_by ?? null, issued: d.issued },
            )),
    };
  };
  return (
    <>
      <ConfirmForm
        title="Is this right?"
        back={`/documents/${doc.id}`}
        backInApp
        lede="Change anything that is wrong. Everything else can wait."
        documentId={doc.id}
        versionId={doc.latest_version_id}
        filedByMe={doc.filed_by_me === true}
        types={types}
        members={members}
        initial={cardFor(doc)}
        submitLabel="Save to the vault"
        submitButton={saveButton}
        pages={
          panes ? <EditPages documentId={doc.id} title={doc.title ?? 'Needs a name'} /> : undefined
        }
        more={
          mayMark ? (
            <NoLongerNeededProperty
              doc={doc}
              on={nln.on}
              draft={nln.draft}
              onChange={(on, draft) => setUnneeded({ on, draft })}
            />
          ) : undefined
        }
        onSubmit={async (details) => {
          // Why is kept short: said before anything is saved.
          const tooLong = unneeded?.on ? reasonTooLong(unneeded.draft) : null;
          if (tooLong) throw new ApiRequestError(422, 'validation_failed', tooLong);
          // Only send visibility when it changed: the server rewraps keys for it.
          if (details.visibility === doc.visibility) delete details.visibility;
          // Out of Only me asks what opening it asks (5.4); not confirmed,
          // nothing is saved and the card stays.
          const send = (ownLinks?: 'end' | 'keep') =>
            guarded((t) =>
              api.updateDocument(
                t,
                doc.id,
                // The whole card, saved: the details are the newest version's own (0.9.0).
                {
                  ...details,
                  confirm_details: true,
                  ...(ownLinks ? { own_links: ownLinks } : {}),
                },
                doc.etag,
              ),
            );
          let saved: DocumentView | null;
          try {
            saved = await send();
          } catch (err) {
            // Into Only me with links of one's own: which way, first. Its
            // answer is the same save, with it; a refusal of that (the
            // household's rule) is said on the card.
            const ask = await linksAsk(err, withToken);
            if (ask) {
              const ownLinks = await new Promise<'end' | 'keep' | null>((answer) =>
                setLinksAsked({ ask, answer }),
              );
              setLinksAsked(null);
              if (!ownLinks) return;
              saved = await send(ownLinks);
            } else {
              if (!(err instanceof ApiRequestError && err.status === 409)) throw err;
              // The household's rule, said as the vault says it.
              if (err.code === 'only_me_not_shared') throw err;
              // Changed somewhere else since the card was filled: what it
              // holds now is taken in, what was typed is kept, and the next
              // Save is made on top of it.
              const now = heldNow(err) ?? (await withToken((t) => api.document(t, doc.id)));
              if (!now) throw err;
              setData({ doc: now, types, members });
              throw new ChangedElsewhere(cardFor(now));
            }
          }
          // Back to the document it was opened from, as Back is (the R5
          // review): the card leaves no step of its own behind, so the
          // document's Back still reaches the list. Opened afresh, the
          // document takes the card's place.
          if (!saved) return;
          try {
            saved = await saveUnneeded(saved);
          } catch (err) {
            // The details are saved: the card holds the document as it now
            // is, so the next Save is made on top of it.
            const now = saved;
            setData({ doc: now, types, members });
            throw err;
          }
          // Made sensitive while links outside the family still give it
          // (0.9.0, H1a): saved; now asked whether to keep them or end them.
          const shared = saved.warnings?.find((w) => w.code === 'sensitive_still_shared');
          if (shared?.links) {
            const links = shared.links;
            const id = saved.id;
            await new Promise<void>((done) => setStillShared({ links, id, done }));
            setStillShared(null);
          }
          if (cameFromTheApp()) void navigate(-1);
          else void navigate(`/documents/${saved.id}`, { replace: true });
        }}
      />
      {stillShared && (
        <StillSharedDialog
          links={stillShared.links}
          onEnd={async () => {
            const r = await withToken((t) => api.stopSharing(t, stillShared.id));
            return r ? stopSharingWords(r) : 'Nothing was changed.';
          }}
          onDone={stillShared.done}
        />
      )}
      {linksAsked && (
        <LinksChoiceDialog
          ask={linksAsked.ask}
          returnFocus={saveButton}
          onChoose={(ownLinks) => linksAsked.answer(ownLinks)}
          onCancel={() => linksAsked.answer(null)}
        />
      )}
    </>
  );
}

/**
 * A document's pages beside its card (0.9.0): asked for on their own, so
 * the card never waits for them nor fails with them — and an Essential's
 * still wait for "Confirm it's you", which the card never needs.
 */
function EditPages(props: { documentId: string; title: string }) {
  const { authVersion } = useApp();
  const { data, error, reload } = useLoad(
    async (t) => (await api.versions(t, props.documentId)).items,
    [props.documentId, authVersion],
  );
  if (error)
    return (
      <section className="doc-pages" aria-label={`Pages of ${props.title}`}>
        <ErrorNote message={error} />
      </section>
    );
  if (!data)
    return (
      <section className="doc-pages" aria-label={`Pages of ${props.title}`}>
        <p className="muted">Loading the pages…</p>
      </section>
    );
  const latest = data[0];
  return (
    <DocumentPages
      key={latest?.id ?? 'none'}
      documentId={props.documentId}
      title={props.title}
      version={latest}
      onDrawn={() => void reload()}
    />
  );
}

/** Everything the card holds, as typed. */
interface CardValues {
  typeKey: string;
  title: string;
  owner: string;
  /** Who issued it: the bank, the utility, the insurer, the country. */
  issuer: string;
  issued: string;
  expires: string;
  identifier: string;
  location: string;
  visibility: Visibility;
  /** Plain text, line breaks kept. Null: it has notes this card cannot open. */
  notes: string | null;
  /** The type's own details as the card holds them, by field key (5.10). */
  details: Record<string, DetailInput>;
  /** Whose it is was the card's guess, not the document's (5.37, decision 17). */
  ownerDefaulted?: boolean;
  /**
   * A new document's person while nobody has chosen (0.9.0): what whose it
   * is goes back to when another kind, a person's, is chosen. The card's
   * own `owner` otherwise.
   */
  personDefault?: string;
  /** The name is one nobody typed: it follows the details until somebody does. */
  titleAutomatic?: boolean;
  /**
   * Sensitive as the document (or a batch's default) says it (0.9.0, AIR2):
   * null or left out, as its kind says.
   */
  sensitive?: boolean | null;
}

/** Sensitive as the card's select holds it: '' as its kind says, `yes` or `no`. */
type SensitiveChoice = '' | 'yes' | 'no';
const sensitiveChoice = (v: boolean | null | undefined): SensitiveChoice =>
  v === true ? 'yes' : v === false ? 'no' : '';
const sensitiveValue = (c: SensitiveChoice): boolean | null =>
  c === 'yes' ? true : c === 'no' ? false : null;

/** How many issuers the card offers at once. */
const ISSUER_OFFERS = 5;
/** While the vault is still reading the pages, it is asked again this often… */
const PAGES_PENDING_EVERY_MS = 5_000;
/** …this many times: for up to a minute. */
const PAGES_PENDING_TRIES = 12;

/**
 * Who the card offers as the issuer (0.4.10), each as a question the person
 * answers with a tap — never filled in for them. For a document already in
 * the vault, who its pages say issued it first (asked again while the
 * vault is still reading them, as long as the field is empty); for a new
 * file, the household's issuers whose names are in the file's name; then
 * the household's issuers, those used for this type first.
 *
 * A vault that proposes from the pages (5.37) has already said who in its
 * proposal (`fromProposal`): then the older question is not asked.
 */
function useIssuerOffers(opts: {
  fileName: string | undefined;
  documentId: string | undefined;
  typeKey: string;
  /** False once the field has a value: nothing more is asked for. */
  wanted: boolean;
  /** Who the pages propose (5.37): given, the pages are not asked again here. */
  fromProposal?: string | null | undefined;
}): string[] {
  const { fileName, typeKey, wanted, fromProposal } = opts;
  // With the pages' proposal in hand, the older question is not asked.
  const documentId = fromProposal === undefined ? opts.documentId : undefined;
  const { withToken } = useApp();
  const [household, setHousehold] = useState<KnownIssuer[]>([]);
  const [fromPages, setFromPages] = useState<IssuerSuggestions['items']>([]);
  const pagesSettled = useRef(false);
  const pagesTries = useRef(0);

  useEffect(() => {
    let cancelled = false;
    withToken((t) => api.issuers(t, typeKey ? { type_key: typeKey } : {}))
      .then((r) => {
        if (!cancelled && r) {
          setHousehold(r.items.map((i) => ({ value: i.issued_by, count: i.count })));
        }
      })
      // An offer, not a need: the card works without it.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [typeKey, withToken]);

  useEffect(() => {
    if (!documentId || !wanted || pagesSettled.current) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      try {
        const r = await withToken((t) => api.issuerSuggestions(t, documentId));
        if (stopped || !r) return;
        if (r.state === 'ready') {
          pagesSettled.current = true;
          setFromPages(r.items);
        } else if (r.state === 'unavailable') {
          pagesSettled.current = true;
        } else if (pagesTries.current < PAGES_PENDING_TRIES) {
          pagesTries.current += 1;
          timer = setTimeout(() => void ask(), PAGES_PENDING_EVERY_MS);
        }
      } catch {
        // Likewise: without its pages, the household's issuers are offered.
      }
    };
    void ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [documentId, wanted, withToken]);

  const inName = fileName ? issuerFromFilename(fileName, household).map((c) => c.value) : [];
  const seen = new Set<string>();
  const offers: string[] = [];
  for (const value of [
    ...(fromProposal ? [fromProposal] : []),
    ...fromPages.map((s) => s.value),
    ...inName,
    ...household.map((k) => k.value),
  ]) {
    const key = issuerKey(value);
    if (!value.trim() || seen.has(key)) continue;
    seen.add(key);
    offers.push(value);
  }
  return offers.slice(0, ISSUER_OFFERS);
}

/** The details a batch's item card marks with where they came from (I2). */
export type CardMarkField =
  'type_key' | 'owner_member_id' | 'issued_by' | 'issued' | 'expires' | 'identifier';

/**
 * Where a detail on the card came from, beside its label and heard with it
 * (I2): "suggested · 92%" — "· unsure" under the bar a Ready item needs —
 * or "from the batch". The prototype's marks.
 */
function CardMark(props: {
  field: CardMarkField;
  mark: ItemSuggestion<unknown>;
  /** The folder the item came from (S2), for a mark that is the folder's. */
  folder?: string | null | undefined;
  /** Who sent it, as the card says (R1), for a mark learned from their earlier papers. */
  sender?: string | null | undefined;
  /** The connected app that sent it (0.9.0, APP1), for a mark that is the app's. */
  app?: string | null | undefined;
}) {
  const { mark } = props;
  // What the connected app that sent it said (APP1): "from Acme Money", as a
  // batch's choice is said, with no how-sure.
  if (mark.from === 'app') {
    return (
      <span className="mark-batch mark-app">
        from <bdi>{props.app ?? 'the app'}</bdi>
      </span>
    );
  }
  // From the folder's name alone (S2): "suggested from the folder ‘Passports/Ahmed’", unsure.
  if (mark.from === 'folder') {
    return (
      <>
        <span
          className="mark-sugg mark-folder"
          {...(props.folder ? { title: folderWords(props.folder) } : {})}
        >
          suggested from the folder
          {props.folder ? (
            <>
              {' '}
              ‘<bdi>{props.folder}</bdi>’
            </>
          ) : null}
        </span>
        <span className="mark-unsure">unsure</span>
      </>
    );
  }
  if (mark.from === 'batch' || mark.confidence === null || mark.cue === null) {
    return <span className="mark-batch">from the batch</span>;
  }
  if (mark.local_ai === true) {
    // The local AI on the household's own server suggested it (0.9.0, R4): never sure.
    return (
      <>
        <span
          className="mark-sugg mark-local-ai"
          title="Suggested by the local AI that runs on your own server, beside the vault’s rules"
        >
          suggested by the local AI
        </span>
        <span className="mark-unsure">unsure</span>
      </>
    );
  }
  // Unsure as the level says it: only what the pages alone say (the I2
  // review), or the uploader's own rules (I4).
  const sure =
    mark.from === 'pages' || mark.from === 'learned'
      ? (ITEM_SURE as Record<string, number>)[props.field]
      : undefined;
  // The folder says the same (S2): said beside the pages' mark; and the
  // connected app that sent it (APP1).
  const agrees = (
    <>
      {mark.folder === true && props.folder ? (
        <span className="mark-sugg mark-folder" title={folderWords(props.folder)}>
          and the folder ‘<bdi>{props.folder}</bdi>’
        </span>
      ) : null}
      {mark.app === true && props.app ? (
        <span className="mark-sugg mark-app">
          and <bdi>{props.app}</bdi>
        </span>
      ) : null}
    </>
  );
  if (mark.from === 'learned' && mark.shape === true) {
    // Proposed, or made surer, by the uploader's earlier papers of this
    // sender's layout (R1): "learned from your earlier papers from Northgate".
    return (
      <>
        <span
          className="mark-sugg mark-shape"
          title="Learned from the papers like this one you accepted before, from the same sender"
        >
          {/* One run of text: the sender's name in it, wrapped as words are. */}
          <span>
            suggested · learned from your earlier papers from{' '}
            {props.sender ? <bdi>{props.sender}</bdi> : 'this sender'}
          </span>
        </span>
        {agrees}
        {sure !== undefined && mark.confidence < sure && (
          <span className="mark-unsure">unsure</span>
        )}
      </>
    );
  }
  if (mark.from === 'learned') {
    // Proposed, or made surer, by the uploader's own earlier choices (I4).
    return (
      <>
        <span className="mark-sugg" title="Learned from your earlier choices for who sent it">
          suggested · learned from your earlier choices
        </span>
        {agrees}
        {sure !== undefined && mark.confidence < sure && (
          <span className="mark-unsure">unsure</span>
        )}
      </>
    );
  }
  if (mark.model === true) {
    // The vault's reading model suggested this kind (0.9.0, R2): never sure.
    return (
      <>
        <span
          className="mark-sugg mark-model"
          title="Suggested by the small reading model that runs on this server, beside the vault’s rules"
        >
          suggested by the vault’s reading model · {Math.round(mark.confidence * 100)}%
        </span>
        {agrees}
        {sure !== undefined && mark.confidence < sure && (
          <span className="mark-unsure">unsure</span>
        )}
      </>
    );
  }
  return (
    <>
      <SuggestedMark confidence={mark.confidence} cue={mark.cue} />
      {agrees}
      {sure !== undefined && mark.confidence < sure && <span className="mark-unsure">unsure</span>}
    </>
  );
}

export function ConfirmForm(props: {
  title: string;
  back: string;
  /** Back is the browser's Back when come to within the app (TopBar's `backInApp`). */
  backInApp?: boolean;
  lede: string;
  /** The file this card is about, when it has not been sent yet. */
  fileName?: string;
  /** Shown with the file: a batch's item's first page, and what it duplicates (I1). */
  aside?: ReactNode;
  /** The document this card is about, when it is already in the vault. */
  documentId?: string;
  /** Its newest version: the pages proposed from must be that version's (5.37). */
  versionId?: string | null;
  /** Whether the reader filed that document (a teen changes who sees only those: A72). */
  filedByMe?: boolean;
  types: DocumentTypeView[];
  members: Member[];
  initial: CardValues;
  submitLabel: string;
  /** The Save button, for a question over the card to give focus back to. */
  submitButton?: RefObject<HTMLButtonElement | null>;
  /**
   * A batch's item (Phase 6, I1): the card also asks for a collection, tags
   * and Essential, which the single add leaves to the document's page —
   * each starting from the batch's default.
   */
  extras?: {
    /** The collections the person may put documents in. */
    collections: ReadonlyArray<Pick<CollectionView, 'id' | 'name' | 'shared_outside'>>;
    collectionId: string;
    /** As typed: a comma between tags. */
    tags: string;
    essential: boolean;
  };
  /**
   * Who can see a new document before anybody chooses, for a kind and a
   * person: the kind's default (startingVisibility), unless the card says
   * otherwise — a batch's, never wider than the batch chose (I1).
   */
  startVisibility?: (type: DocumentTypeView | undefined, owner: string) => Visibility;
  /**
   * Where each detail the card starts from came from (a batch's item, I2):
   * read from the pages, with how sure, or the batch's. A detail changed on
   * the card loses its mark.
   */
  marks?: Partial<Record<CardMarkField, ItemSuggestion<unknown>>>;
  /**
   * The folder a batch's item came from (0.8.0, S2): a mark that is the
   * folder's says so ("suggested from the folder ‘Passports/Ahmed’"); the
   * tags it ticked on the card are said under Tags while they are there, and
   * the others its name proposes are offered beside them.
   */
  folder?: {
    path: string;
    /** Ticked as the card starts (`extras.tags` holds them). */
    ticked: readonly string[];
    /** Offered: one used more narrowly than this would be, or a new one. */
    offered: ReadonlyArray<{ value: string; existing: boolean }>;
  } | null;
  /**
   * The connected app that sent a batch's item (0.9.0, APP1): a mark that is
   * the app's says so ("from Acme Money"); the tags it gave are offered under
   * Tags, as a folder's are, and never ticked.
   */
  app?: {
    name: string;
    offered: ReadonlyArray<{ value: string; existing: boolean }>;
  } | null;
  /**
   * Where the pages confidently disagree with the batch (I2): both said, the
   * batch's on the card, and the pages' one press away.
   */
  clashes?: readonly BatchClash[];
  /**
   * The review queue's item (I3): the card as the left pane of two — no page
   * of its own (no top bar, no lede), Enter accepting from any field where
   * Enter means nothing else (not a text area, not a button), the hint
   * beside the button, and the queue's own actions (Skip, Remove) beside it.
   */
  pane?: {
    /** What Enter does, said on the button: "Enter". */
    hint: string;
    /** Skip and Remove: after the submit button, in its row. */
    actions: ReactNode;
    /**
     * Something else is the likelier choice (0.8.0, S1: Discard this copy of
     * a file already in the vault): the submit button is a quiet one.
     */
    quietSubmit?: boolean;
    /** What Enter does instead of the submit button (S1, the review W2: Discard this copy). */
    enter?: () => void;
    /**
     * Beside the submit button (0.8.0, S1): "Add as a new version of …" the
     * first of `to`, which files the item into that document with the
     * card's dates and number as read — only those given; a blank one keeps
     * the document's. With more than one, "or another…" shows the rest, a
     * button each.
     */
    version?: {
      to: ReadonlyArray<{ id: string; title: string }>;
      onAdd: (
        documentId: string,
        fields: Pick<DocumentInput, 'issued' | 'expires' | 'identifier'>,
      ) => Promise<void>;
    };
  };
  /**
   * A document already in the vault (0.9.0): what else of its own the card
   * sets, with its details, under them — No longer needed. Saved with them.
   */
  more?: ReactNode;
  /**
   * Its pages, beside the card (0.9.0, the owner's ask of 29 Oct 2026): the
   * card in the details' place, the line between them and the pages as on
   * the document's own page. Given only where there is room for two panes.
   */
  pages?: ReactNode;
  /** Throws to keep the card open with the vault's words. */
  onSubmit: (details: DocumentInput, extra?: { collection_id: string | null }) => Promise<void>;
  /** Save without details: offered for a new document only. */
  onSkip?: () => Promise<void>;
  onChooseAgain?: () => void;
}) {
  const { types, members, initial } = props;
  const { caps } = useApp();
  // What Sensitive protects (0.9.0, H1a), where the vault has it: a teen's
  // or a grown-up child's own sensitive paper starts as Only me, and the
  // card says why.
  const protects = caps?.features.sensitive_protects === true;
  const keeps = protects && keepsOwnSensitiveHere(members.find((m) => m.is_me));
  // But a teen's own vaccination record stays where their parents see it (H3).
  const teenAdding = protects && teenHere(members.find((m) => m.is_me));
  /** Who can see it, with that rule on top of `v`, for a kind, a person and a Sensitive choice. */
  const withSensitive = (
    v: Visibility,
    t: DocumentTypeView | undefined,
    o: string,
    s: SensitiveChoice,
  ): Visibility =>
    sensitiveStartingVisibility(v, {
      sensitive: sensitiveOf({ sensitive: sensitiveValue(s) }, t ?? null),
      own: o !== '' && o === members.find((m) => m.is_me)?.id,
      keeps,
      parentsKept: teenAdding && parentsKeep(t),
    });
  // What the document held when the card was filled, which Save compares
  // with: moved on when Save finds it changed somewhere else since.
  const [base, setBase] = useState(initial);
  const [typeKey, setTypeKey] = useState(initial.typeKey);
  const [title, setTitle] = useState(initial.title);
  // The name follows the type, the person, the issuer and the month until
  // somebody types one.
  const [titleTyped, setTitleTyped] = useState(
    initial.title !== '' && !props.fileName && initial.titleAutomatic !== true,
  );
  // Whose it is, chosen by somebody: the card's own guess is not a choice (decision 17).
  const [ownerChosen, setOwnerChosen] = useState(initial.ownerDefaulted !== true);
  const [owner, setOwner] = useState(initial.owner);
  const [issuer, setIssuer] = useState(initial.issuer);
  const [issued, setIssued] = useState(initial.issued);
  const [expires, setExpires] = useState(initial.expires);
  const [identifier, setIdentifier] = useState(initial.identifier);
  const [location, setLocation] = useState(initial.location);
  // A new one starts as Only me where H1a's rule says so.
  const [visibility, setVisibility] = useState<Visibility>(() =>
    props.fileName
      ? withSensitive(
          initial.visibility,
          types.find((t) => t.key === initial.typeKey),
          initial.owner,
          sensitiveChoice(initial.sensitive),
        )
      : initial.visibility,
  );
  // Until somebody chooses who can see a new one, it follows the kind and
  // the person, as startingVisibility says.
  const [visibilityChosen, setVisibilityChosen] = useState(false);
  const [notes, setNotes] = useState(initial.notes ?? '');
  // Sensitive (0.9.0, AIR2): as its kind says, yes or no.
  const [sensitive, setSensitive] = useState<SensitiveChoice>(sensitiveChoice(initial.sensitive));
  // A batch's item (I1): its collection, its tags and Essential.
  const [collectionId, setCollectionId] = useState(props.extras?.collectionId ?? '');
  const [tags, setTags] = useState(props.extras?.tags ?? '');
  // The tags as typed now, each in lower case: what the folder's offers and hint follow (S2).
  const tagsTyped = new Set(
    tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean),
  );
  const [essential, setEssential] = useState(props.extras?.essential ?? false);
  // The type's own details, by field key. A key stays when the type
  // changes, so a field the next type shares keeps what was typed.
  const [detailValues, setDetailValues] = useState<Record<string, DetailInput>>(initial.details);
  // Once Save has waited for them, the fields it waited for say so.
  const [waited, setWaited] = useState(false);
  // Said when whose it is makes Only me wider (the I2 review, W-I2-7).
  const [widened, setWidened] = useState('');
  // The marks of the details changed on the card (I2): changed, a detail is the person's own.
  const [unmarked, setUnmarked] = useState<ReadonlySet<CardMarkField>>(() => new Set());
  const unmark = (field: CardMarkField) =>
    setUnmarked((was) => (was.has(field) ? was : new Set([...was, field])));
  const markOf = (field: CardMarkField) => {
    const mark = props.marks?.[field];
    // Who sent it, as the card starts: what a mark learned from their papers names (R1).
    const sender = props.marks?.issued_by?.value;
    return mark && !unmarked.has(field) ? (
      <CardMark
        field={field}
        mark={mark}
        folder={props.folder?.path}
        sender={typeof sender === 'string' ? sender : null}
        app={props.app?.name}
      />
    ) : undefined;
  };
  // The field Save could not read, marked until it is changed.
  const [unread, setUnread] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Save, for the focus to come back to.
  const ownSave = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const saveButton = props.submitButton ?? ownSave;
  // A question over the card put away while the card was still saving —
  // the links question (5.41) — leaves the focus nowhere: in a browser it
  // goes before the card is done, while Save is still switched off. Once
  // the card is done and nothing has the focus, Save takes it back (the
  // Phase 5 exit's fourth round, W3).
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) {
      const at = document.activeElement;
      if (!at || at === document.body) saveButton.current?.focus();
    }
    wasBusy.current = busy;
  }, [busy, saveButton]);

  const type = types.find((t) => t.key === typeKey);
  const me = members.find((m) => m.is_me);
  const myRole = me?.role ?? 'owner';
  const kindStart =
    props.startVisibility ??
    ((t: DocumentTypeView | undefined, o: string) => startingVisibility(t, myRole, o, me?.id));
  // And H1a's rule on top (0.9.0): Only me for the adder's own sensitive paper.
  const startVisibility = (
    t: DocumentTypeView | undefined,
    o: string,
    s: SensitiveChoice = sensitive,
  ): Visibility => withSensitive(kindStart(t, o), t, o, s);
  // It starts as Only me by that rule now, nobody having chosen: the card says why.
  const sensitiveOnlyMe =
    Boolean(props.fileName) &&
    !visibilityChosen &&
    visibility === 'private' &&
    keeps &&
    owner !== '' &&
    owner === me?.id &&
    sensitiveOf({ sensitive: sensitiveValue(sensitive) }, type ?? null);
  // A teen's own vaccination record starts where their parents see it (H3): the card says why.
  const parentsKeptNote =
    Boolean(props.fileName) &&
    !visibilityChosen &&
    visibility !== 'private' &&
    teenAdding &&
    parentsKeep(type) &&
    owner !== '' &&
    owner === me?.id;
  /** Sensitive chosen on the card: a new one's start follows it, nobody having chosen. */
  const chooseSensitive = (v: SensitiveChoice) => {
    setSensitive(v);
    if (props.fileName && !visibilityChosen) setVisibility(startVisibility(type, owner, v));
  };
  const teen = myRole === 'teen';
  // A teen cannot see Adults only documents, their own included.
  const adultsOnlyAllowed = !teen;
  // The household as whose it is (0.9.0): where the vault has it, for
  // anybody but a teen, whose documents are their own.
  const householdOffered =
    caps?.features.household_owner === true && (!teen || owner === HOUSEHOLD_OWNER);
  // Whose a new one goes back to when a person's kind is chosen, nobody having chosen.
  const personDefault =
    initial.personDefault ?? (initial.owner === HOUSEHOLD_OWNER ? '' : initial.owner);
  // A teen files their own documents, and may change who can see one
  // already in the vault only if they filed it, between Only me and
  // Everyone (A72).
  const people = teen ? members.filter((m) => m.is_me) : members;
  // Sensitive (0.9.0, AIR2): where the vault has it. A teen may make a paper
  // sensitive, never not: No is not theirs to choose, unless it is so now.
  const sensitiveOffered = caps?.features.sensitive_documents === true;
  const sensitiveChoices: Array<{ value: SensitiveChoice; label: string }> = [
    { value: '', label: asItsKindSays(type) },
    { value: 'yes', label: 'Yes' },
    ...(!teen || sensitiveChoice(base.sensitive) === 'no'
      ? [{ value: 'no' as const, label: 'No' }]
      : []),
  ];
  const visibilityLocked =
    teen &&
    !props.fileName &&
    visibilityChoices(
      {
        role: myRole,
        mine: base.owner !== '' && base.owner === me?.id,
        filedByMe: props.filedByMe === true,
      },
      base.visibility,
    ).length === 0;
  const person = members.find((m) => m.id === owner);
  const editing = !props.fileName;
  const expiresShown = Boolean(type?.expiry_driver) || (editing && expires !== '');
  const issuerLabel = issuedByLabel(type);

  const order = dateOrder();

  // What the vault requires of this type, by the vault's own rule
  // (missingFields, @fdv/shared): everything it would find missing from a
  // document with nothing in it. So an expiry date is required for every
  // type that expires, as the document would then say it needs one.
  const required = new Set(missingFields(type, {}).map((m) => m.key));
  // The fixed fields as the type asks for them (0.5.6): its own label
  // ('Passport number', not 'Number'), whether it is shown, whether Save
  // waits for it. One a document already has a value for is shown for
  // editing whatever the type says now, so nothing is kept out of reach.
  const shows = (key: CoreField, had: string | null) =>
    coreRule(type, key).shown || (editing && Boolean(had?.trim()));
  const asks = (key: CoreField) => required.has(key);
  const word = (key: CoreField, fallback: string) => coreRule(type, key).label ?? fallback;
  const issuerShown = shows('issued_by', base.issuer);
  const issuedShown = shows('issued', base.issued);
  const identifierShown = shows('identifier', base.identifier);
  const locationShown = shows('physical_location', base.location);
  // Notes that are there but could not be opened are never typed over.
  const notesShown = base.notes !== null && shows('notes', base.notes);
  const issuedLabel = word('issued', 'Issued');
  const expiresLabel = word('expires', 'Expires');
  const identifierLabel = word('identifier', 'Number');
  const locationLabel = word('physical_location', 'Where the original is kept');
  const notesLabel = word('notes', 'Notes');

  // Then the type's own fields, each with the input its kind asks for.
  const ownFields = (type?.fields ?? []).filter(asksFor);
  const library = useAttributes(ownFields.some((f) => f.kind === 'choice' && !f.choices?.length));
  const detailId = (key: string) => `f-x-${key}`;

  /** A required switch left alone says no, as it shows (and is sent so). */
  const answerOf = (f: { required?: boolean }, now: DetailInput | undefined) =>
    now ?? (f.required === true ? false : null);
  /**
   * What Save waits for, in the card's order: what the vault would find
   * missing from the document as the card holds it (A7), by the same rule,
   * so the card and the document never disagree. A field the card has no
   * input for is not waited for.
   */
  const held: RequiredValues = {
    issued_by: issuer,
    issued: issued.trim() ? parseDateInput(issued, { order }) : null,
    expires: expires.trim() ? parseDateInput(expires, { order }) : null,
    identifier,
    physical_location: location,
    notes,
    extra: Object.fromEntries(
      ownFields.map((f) => [
        f.key,
        f.kind === 'yes_no' ? answerOf(f, detailValues[f.key]) : detailValues[f.key],
      ]),
    ),
  };
  const needed = new Set(missingFields(type, held).map((m) => m.key));
  const missing = [
    { key: 'issued_by', id: 'f-issuer', label: issuerLabel, shown: issuerShown },
    { key: 'issued', id: 'f-issued', label: issuedLabel, shown: issuedShown },
    { key: 'expires', id: 'f-expires', label: expiresLabel, shown: expiresShown },
    { key: 'identifier', id: 'f-number', label: identifierLabel, shown: identifierShown },
    { key: 'physical_location', id: 'f-location', label: locationLabel, shown: locationShown },
    ...ownFields.map((f) => ({ key: f.key, id: detailId(f.key), label: f.label, shown: true })),
    { key: 'notes', id: 'f-notes', label: notesLabel, shown: notesShown },
  ]
    .filter((f) => f.shown && needed.has(f.key))
    .map(({ id, label }) => ({ id, label }));
  /**
   * Marked once Save has waited for it, until it is filled; or once Save
   * could not read it, until it is changed.
   */
  const invalid = (id: string) => unread === id || (waited && missing.some((m) => m.id === id));
  /** A field changed: if Save could not read it, it is not marked any more. */
  const changed = (id: string) => setUnread((was) => (was === id ? null : was));

  // What the pages propose (5.37), on the Edit card of a document already
  // in the vault: a chip under each empty field, filling it only on a tap.
  const suggests = useSuggestionsOffered() && editing && Boolean(props.documentId);
  const proposal =
    useDetailSuggestions(props.documentId, suggests, { versionId: props.versionId ?? null })
      ?.proposal ?? null;
  // Its dates, its number and its issuer were read for one kind: another
  // kind chosen, and they are not offered (the review).
  const readFor = proposal?.type_key?.value ?? base.typeKey;
  const kindFits = typeKey === '' || typeKey === readFor;
  const offers = useIssuerOffers({
    fileName: props.fileName,
    documentId: props.documentId,
    typeKey,
    wanted: issuer.trim() === '',
    fromProposal: suggests ? ((kindFits ? proposal?.issued_by?.value : null) ?? null) : undefined,
  });
  /** A chip for one proposed field, under it, while that field is empty. */
  const chip = (
    field: 'type_key' | 'owner_member_id' | 'issued' | 'expires' | 'identifier',
    empty: boolean,
    name: string,
    pick: () => void,
  ) => {
    const p = proposal?.[field];
    const forKind = field === 'issued' || field === 'expires' || field === 'identifier';
    if (forKind && !kindFits) return null;
    const words = proposal && p && empty ? chipWords(field, proposal, types, members) : null;
    if (!words || !p) return null;
    return (
      <div className="pills" role="group" aria-label={`What the pages say: ${name}`}>
        <SuggestionChip label={words} confidence={p.confidence} cue={p.cue} onPick={pick} />
      </div>
    );
  };

  /** The name nobody typed, from what the card says now and what just changed. */
  const nameFor = (
    next: {
      type?: DocumentTypeView | null;
      who?: Member | null;
      issuer?: string;
      issued?: string;
    } = {},
  ): string => {
    const t = next.type !== undefined ? next.type : type;
    if (!t) return '';
    const when = next.issued ?? issued;
    return autoTitle(t, next.who !== undefined ? next.who : person, {
      issued_by: next.issuer ?? issuer,
      issued: when.trim() ? parseDateInput(when, { order: dateOrder() }) : null,
    });
  };
  const retitle = (next: Parameters<typeof nameFor>[0]) => {
    if (!titleTyped) setTitle(nameFor(next));
  };
  const chooseIssuer = (v: string) => {
    setIssuer(v);
    unmark('issued_by');
    retitle({ issuer: v });
  };
  const chooseType = (v: string) => {
    setTypeKey(v);
    unmark('type_key');
    // Another type asks for other things: nothing is marked until
    // Save has waited for them.
    setWaited(false);
    const t = types.find((x) => x.key === v);
    retitle({ type: t ?? null });
    // A new document's whose it is follows the kind while nobody has
    // chosen (0.9.0): a bill the household's, a passport the person's.
    let who = owner;
    if (props.fileName && !ownerChosen && householdOffered && !teen) {
      who = t ? startingOwner(t, personDefault, true) : personDefault;
      if (who !== owner) {
        setOwner(who);
        retitle({ type: t ?? null, who: members.find((m) => m.id === who) ?? null });
      }
    }
    // A new document takes the type's default; an existing one keeps
    // who can see it until somebody chooses otherwise.
    if (t && props.fileName) {
      setVisibility(startVisibility(t, who));
      setVisibilityChosen(false);
    }
  };
  const chooseOwner = (v: string) => {
    setOwner(v);
    setOwnerChosen(true);
    unmark('owner_member_id');
    retitle({ who: members.find((m) => m.id === v) ?? null });
    let next = visibility;
    if (props.fileName && !visibilityChosen && (type || props.startVisibility)) {
      // Nobody has chosen yet: the kind's default, for this person.
      next = startVisibility(type, v);
    } else if (visibility === 'private' && v !== me?.id) {
      // Only me is for your own documents.
      next = adultsOnlyAllowed ? 'adults' : 'household';
    }
    setVisibility(next);
    // Made wider by whose it is: said, never done silently (the I2 review).
    if (visibility === 'private' && next !== 'private') {
      setWidened(
        `Visibility is now ${next === 'adults' ? 'Adults only' : 'Everyone'}: Only me is for your own documents.`,
      );
    }
  };

  /**
   * The document as it is now, after somebody else changed it while the
   * card was open: what they changed is taken in, wherever this card left
   * it as it was; what was typed here is kept. Save compares with it next.
   */
  const takeIn = (now: CardValues) => {
    const kept =
      <T,>(was: T, then: T) =>
      (typed: T) =>
        typed === was ? then : typed;
    setTypeKey(kept(base.typeKey, now.typeKey));
    setTitle(kept(base.title, now.title));
    setOwner(kept(base.owner, now.owner));
    setIssuer(kept(base.issuer, now.issuer));
    setIssued(kept(base.issued, now.issued));
    setExpires(kept(base.expires, now.expires));
    setIdentifier(kept(base.identifier, now.identifier));
    setLocation(kept(base.location, now.location));
    setVisibility(kept(base.visibility, now.visibility));
    setNotes(kept(base.notes ?? '', now.notes ?? ''));
    setDetailValues((typed) => {
      const out = { ...typed };
      for (const key of new Set([...Object.keys(base.details), ...Object.keys(now.details)])) {
        const was = base.details[key];
        const left = blankInput(typed[key]) ? blankInput(was) : typed[key] === was;
        if (!left) continue;
        const then = now.details[key];
        if (then === undefined) delete out[key];
        else out[key] = then;
      }
      return out;
    });
    setBase(now);
    setWaited(false);
    setUnread(null);
  };

  const run = async (act: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await act();
    } catch (err) {
      if (err instanceof ChangedElsewhere) {
        takeIn(err.now);
        setError(
          'Someone else changed this document while you had it open. Their changes are on the card now, and yours are kept: check it, then save again.',
        );
      } else {
        setError(describeError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  /** The card's words for what went wrong, with the place on the field it is about. */
  const refuse = (message: string, id: string) => {
    setError(message);
    document.getElementById(id)?.focus();
  };
  /** A value Save could not read: said, marked, and the place on it. */
  const unreadable = (message: string, id: string) => {
    setUnread(id);
    refuse(message, id);
  };

  /**
   * Save: the dates and details read as the vault keeps them, then — unless
   * `anyway` — every required field given (Save waits, and says which are
   * missing; A7). Skip for now never waits.
   */
  const submit = async (anyway: boolean) => {
    // A new document sends an expiry only for a type that expires; editing
    // sends it once it is changed, so clearing the field clears the date. A
    // date the edit card did not change is not sent: it keeps how it was
    // written (June 2027 stays a month).
    const sendExpiry = editing ? expires.trim() !== base.expires.trim() : expiresShown;
    const sendIssued = issuedShown && (!editing || issued.trim() !== base.issued.trim());
    const exp = sendExpiry && expires ? parseDateInput(expires, { order }) : null;
    const iss = sendIssued && issued ? parseDateInput(issued, { order }) : null;
    if (sendExpiry && expires && !exp) {
      unreadable('The expiry date: try 14 Mar 2031, March 2031, or just 2031.', 'f-expires');
      return;
    }
    if (sendIssued && issued && !iss) {
      unreadable('The issue date: try 14 Mar 2021, March 2021, or just 2021.', 'f-issued');
      return;
    }
    // Only the details that changed are sent: an edit merges them (0.5.7),
    // so one the card did not change — an Only me document's included — is
    // left exactly as it is kept.
    const extra: Record<string, unknown> = {};
    for (const f of ownFields) {
      const now = detailValues[f.key];
      const was = base.details[f.key];
      if (f.kind === 'yes_no') {
        const answer = answerOf(f, now);
        if (answer !== null && answer !== (was ?? null)) extra[f.key] = answer;
        continue;
      }
      if ((now ?? '') === (was ?? '')) continue;
      const read = readDetail({ ...f, choices: choicesOf(f, library) }, now, order);
      if ('message' in read) {
        unreadable(read.message, detailId(f.key));
        return;
      }
      if (read.value !== null) extra[f.key] = read.value;
      else if (editing && !blankInput(was)) extra[f.key] = null;
    }
    const [first] = missing;
    if (!anyway && first) {
      setWaited(true);
      const them = missing.length === 1 ? 'it' : 'them';
      refuse(
        `Still needed: ${andList(missing.map((m) => m.label))}. ${
          props.onSkip
            ? `Fill ${them} in, or skip for now.`
            : `Fill ${them} in, or ${props.pane ? 'accept' : 'save'} without ${them}.`
        }`,
        first.id,
      );
      return;
    }
    const household = owner === HOUSEHOLD_OWNER;
    const details: DocumentInput = {
      type_key: typeKey || null,
      title: title.trim() || null,
      owner_member_id: household ? null : owner || null,
      // Said either way where the vault has it: Not sure yet is a choice too (0.9.0).
      ...(householdOffered ? { household_owned: household } : {}),
      // A new one's, nobody having chosen, before the vault has said what it
      // does (its capabilities): left to the vault, whose own default knows
      // H1a's rule — never a guess made without it.
      ...(props.fileName && caps === null && !visibilityChosen ? {} : { visibility }),
    };
    // Sensitive, only where the vault has it and only when the card changed
    // it (0.9.0, AIR2): what was kept, or a batch's default, is left as it is.
    if (sensitiveOffered && sensitive !== sensitiveChoice(base.sensitive)) {
      details.sensitive = sensitiveValue(sensitive);
    }
    // A field the card does not show is left as it is.
    if (issuerShown) details.issued_by = issuer.trim() || null;
    if (identifierShown) details.identifier = identifier.trim() || null;
    if (locationShown) details.physical_location = location.trim() || null;
    if (sendIssued) details.issued = iss;
    if (sendExpiry) details.expires = exp;
    // Sealed as it is written on an Only me document (0.5.8).
    if (notesShown && notes !== (base.notes ?? '')) details.notes = notes.trim() || null;
    if (Object.keys(extra).length > 0) details.extra = extra;
    if (type) details.category = type.category;
    if (props.extras) {
      details.tags = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      details.is_essential = essential;
      await run(() => props.onSubmit(details, { collection_id: collectionId || null }));
      return;
    }
    await run(() => props.onSubmit(details));
  };

  /**
   * Added as a new version of a document (0.8.0, S1): what the card says of
   * the new paper — its dates and number, read as Save reads them — and only
   * those given; a blank one keeps what the document has.
   */
  const addAsVersion = async (documentId: string) => {
    const version = props.pane?.version;
    if (!version) return;
    const exp = expiresShown && expires.trim() ? parseDateInput(expires, { order }) : null;
    const iss = issuedShown && issued.trim() ? parseDateInput(issued, { order }) : null;
    if (expiresShown && expires.trim() && !exp) {
      unreadable('The expiry date: try 14 Mar 2031, March 2031, or just 2031.', 'f-expires');
      return;
    }
    if (issuedShown && issued.trim() && !iss) {
      unreadable('The issue date: try 14 Mar 2021, March 2021, or just 2021.', 'f-issued');
      return;
    }
    const fields: Pick<DocumentInput, 'issued' | 'expires' | 'identifier'> = {};
    if (iss) fields.issued = iss;
    if (exp) fields.expires = exp;
    if (identifierShown && identifier.trim()) fields.identifier = identifier.trim();
    await run(() => version.onAdd(documentId, fields));
  };
  // "or another match…" (S1): every other near match, a button each, shown
  // and put away again by the same button (the review, W4).
  const [otherVersions, setOtherVersions] = useState(false);

  /**
   * A confident disagreement between the pages and the batch (I2): both
   * said, under the field, and the other one press away. The batch's is on
   * the card until somebody chooses.
   */
  const clashBox = (field: 'type_key' | 'owner_member_id') => {
    const c = props.clashes?.find((x) => x.field === field);
    if (!c) return null;
    const now = field === 'type_key' ? typeKey : owner;
    const nameOf = (v: string) =>
      field === 'type_key'
        ? (types.find((t) => t.key === v)?.label ?? 'another kind')
        : (members.find((m) => m.id === v)?.display_name ?? 'somebody else');
    const pages = nameOf(c.pages.value);
    const batch = nameOf(c.batch);
    const usePages = now !== c.pages.value;
    const id = field === 'type_key' ? 'f-type' : 'f-who';
    // Somebody else's, on a card that is Only me: the button says it widens it.
    const widens =
      field === 'owner_member_id' &&
      visibility === 'private' &&
      (usePages ? c.pages.value : c.batch) !== me?.id;
    const wider = adultsOnlyAllowed ? 'Adults only' : 'Everyone';
    const use = usePages ? pages : batch;
    const said = widens
      ? `Use ${use}: Only me is for your own, so ${wider}`
      : usePages
        ? `Use ${pages}, as the pages say`
        : `Use ${batch}, as the batch says`;
    return (
      <div className="clash-box" role="group" aria-label="The pages and the batch disagree">
        <p>
          The batch says <strong>{batch}</strong>; the pages say <strong>{pages}</strong>{' '}
          <SuggestedMark confidence={c.pages.confidence} cue={c.pages.cue} />
        </p>
        <Button
          kind="quiet"
          onClick={() => {
            const v = usePages ? c.pages.value : c.batch;
            if (field === 'type_key') chooseType(v);
            else chooseOwner(v);
            document.getElementById(id)?.focus();
          }}
        >
          {said}
        </Button>
      </div>
    );
  };

  // The promise, under the date it is about and heard with it (5.16b):
  // Expires's in its own words, as always; a date field its kind reminds
  // from, with the 'once' line, and on an Only me document, what the vault
  // can read of it.
  const reminder = reminderSentence(type);
  const reminding = type ? reminderOf(type) : null;
  const dateNote = (f: { key: string; label: string }) => {
    if (!reminding || reminding.from !== f.key || reminding.from === 'expires') return undefined;
    const promise = dateReminderSentence(f.label, reminding.leads);
    return promise ? (
      <>
        <p>{promise}</p>
        <p>{REMIND_ONCE}</p>
        {visibility === 'private' && <p>{ONLY_ME_REMINDING}</p>}
      </>
    ) : undefined;
  };

  /**
   * Enter accepts from any field (I3): a box, a list, a switch — not a text
   * area, where it starts a line, nor a button or a link, which it presses.
   * A list that is open has the key itself; one that says it is open
   * (`aria-expanded`) is left alone too. Never while a key is held with it,
   * nor while a word is being composed.
   */
  const enterAccepts = (e: ReactKeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.nativeEvent.isComposing) return;
    const at = e.target as HTMLElement;
    // Held down, Enter repeats: it accepts once, never the next card it
    // opens, and the one after (the I3 review, W-I3-1). Only a press made on
    // this card — a fresh keydown, not a repeat of one before it — accepts.
    if (e.repeat) {
      if (at instanceof HTMLInputElement || at instanceof HTMLSelectElement) e.preventDefault();
      return;
    }
    // A box or a list only: a text area starts a line, a button or a link is pressed.
    if (!(at instanceof HTMLInputElement || at instanceof HTMLSelectElement)) return;
    if (at instanceof HTMLInputElement && ['button', 'submit', 'reset', 'file'].includes(at.type)) {
      return;
    }
    if (at.getAttribute('aria-expanded') === 'true') return;
    e.preventDefault();
    if (busy) return;
    if (props.pane?.enter) props.pane.enter();
    else formRef.current?.requestSubmit();
  };

  const form = (
    <>
      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          void submit(false);
        }}
        onKeyDown={props.pane ? enterAccepts : undefined}
        className="stack"
        noValidate
      >
        <Select
          id="f-type"
          label="What it is"
          value={typeKey}
          onChange={chooseType}
          mark={markOf('type_key')}
          options={[
            { value: '', label: 'Not sure yet' },
            // A kind hidden or archived is not offered for a new document;
            // one already filed under it keeps it (the 5.12 review). Under
            // their categories' headings (0.9.0-dev.106).
            ...kindChoices(
              types
                // A note is written, not filed: never a kind to choose (the N1 review).
                .filter((t) => t.key !== NOTE_KIND)
                .filter((t) => !t.hidden || t.key === base.typeKey || t.key === typeKey),
            ),
          ]}
        />
        {chip('type_key', typeKey === '', 'what it is', () => {
          if (typeKey !== '' || !proposal?.type_key) return;
          chooseType(proposal.type_key.value);
          document.getElementById('f-type')?.focus();
        })}
        {clashBox('type_key')}
        <Field
          id="f-title"
          label="Name"
          value={title}
          onChange={(v) => {
            setTitle(v);
            setTitleTyped(v !== '');
          }}
          required={false}
          placeholder={type ? nameFor() : "Aisha's passport"}
        />
        <Select
          id="f-who"
          label="Whose it is"
          value={owner}
          onChange={chooseOwner}
          mark={markOf('owner_member_id')}
          options={
            householdOffered
              ? [
                  { value: HOUSEHOLD_OWNER, label: THE_HOUSEHOLD },
                  ...people.map((m) => ({ value: m.id, label: m.display_name })),
                  { value: '', label: NOT_SURE_YET },
                ]
              : [
                  { value: '', label: NOT_SURE_YET },
                  ...people.map((m) => ({ value: m.id, label: m.display_name })),
                ]
          }
        />
        {chip(
          'owner_member_id',
          (owner === '' || !ownerChosen) &&
            proposal?.owner_member_id?.value !== owner &&
            people.some((m) => m.id === proposal?.owner_member_id?.value),
          'whose it is',
          () => {
            if ((owner !== '' && ownerChosen) || !proposal?.owner_member_id) return;
            chooseOwner(proposal.owner_member_id.value);
            document.getElementById('f-who')?.focus();
          },
        )}
        {clashBox('owner_member_id')}
        {issuerShown && (
          <Field
            id="f-issuer"
            label={issuerLabel}
            value={issuer}
            onChange={chooseIssuer}
            required={false}
            requiredMark={asks('issued_by')}
            mark={markOf('issued_by')}
            invalid={invalid('f-issuer')}
          />
        )}
        {issuerShown && issuer.trim() === '' && offers.length > 0 && (
          <div className="pills" role="group" aria-label="Who it might be from">
            {offers.map((name) => {
              const pages = proposal?.issued_by?.value === name ? proposal.issued_by : null;
              return (
                <button
                  key={name}
                  type="button"
                  className={pages ? 'pill pill-sugg' : 'pill'}
                  onClick={() => {
                    chooseIssuer(name);
                    // The chips go once the field is filled: keep the place on the field.
                    document.getElementById('f-issuer')?.focus();
                  }}
                >
                  {pages ? (
                    <>
                      <span className="pill-sugg-value">{`From ${name}?`}</span>{' '}
                      <SuggestedMark confidence={pages.confidence} cue={pages.cue} />
                    </>
                  ) : (
                    `From ${name}?`
                  )}
                </button>
              );
            })}
          </div>
        )}
        {issuedShown && (
          <Field
            id="f-issued"
            label={issuedLabel}
            value={issued}
            onChange={(v) => {
              setIssued(v);
              changed('f-issued');
              unmark('issued');
              retitle({ issued: v });
            }}
            required={false}
            requiredMark={asks('issued')}
            mark={markOf('issued')}
            invalid={invalid('f-issued')}
            placeholder="14 Mar 2021"
            hint="A date, a month (March 2021) or a year"
          />
        )}
        {issuedShown &&
          chip('issued', issued.trim() === '', issuedLabel.toLowerCase(), () => {
            const d = proposal?.issued?.value;
            if (!d) return;
            const v = formatDate(d);
            // Only an empty field: what was typed is never written over.
            setIssued((was) => (was.trim() === '' ? v : was));
            changed('f-issued');
            if (issued.trim() === '') retitle({ issued: v });
            document.getElementById('f-issued')?.focus();
          })}
        {expiresShown && (
          <Field
            id="f-expires"
            label={expiresLabel}
            value={expires}
            onChange={(v) => {
              setExpires(v);
              changed('f-expires');
              unmark('expires');
            }}
            required={false}
            requiredMark={asks('expires')}
            mark={markOf('expires')}
            invalid={invalid('f-expires')}
            placeholder="14 Mar 2031"
            hint="A date, a month (March 2031) or a year"
            note={reminder ?? undefined}
          />
        )}
        {expiresShown &&
          chip('expires', expires.trim() === '', expiresLabel.toLowerCase(), () => {
            const d = proposal?.expires?.value;
            if (!d) return;
            const v = formatDate(d);
            setExpires((was) => (was.trim() === '' ? v : was));
            changed('f-expires');
            document.getElementById('f-expires')?.focus();
          })}
        {identifierShown && (
          <Field
            id="f-number"
            label={identifierLabel}
            value={identifier}
            onChange={(v) => {
              setIdentifier(v);
              unmark('identifier');
            }}
            required={false}
            requiredMark={asks('identifier')}
            mark={markOf('identifier')}
            invalid={invalid('f-number')}
          />
        )}
        {identifierShown &&
          chip('identifier', identifier.trim() === '', identifierLabel.toLowerCase(), () => {
            const v = proposal?.identifier?.value;
            if (!v) return;
            setIdentifier((was) => (was.trim() === '' ? v : was));
            document.getElementById('f-number')?.focus();
          })}
        {locationShown && (
          <Field
            id="f-location"
            label={locationLabel}
            value={location}
            onChange={setLocation}
            required={false}
            requiredMark={asks('physical_location')}
            invalid={invalid('f-location')}
            placeholder="Bedroom safe, top shelf"
          />
        )}
        {ownFields.map((f) => (
          <DetailField
            key={f.key}
            id={detailId(f.key)}
            field={f}
            choices={choicesOf(f, library)}
            value={detailValues[f.key]}
            invalid={invalid(detailId(f.key))}
            note={dateNote(f)}
            onChange={(v) => {
              setDetailValues((was) => ({ ...was, [f.key]: v }));
              changed(detailId(f.key));
            }}
          />
        ))}
        {notesShown && (
          <TextArea
            id="f-notes"
            label={notesLabel}
            value={notes}
            maxLength={NOTES_MAX}
            onChange={setNotes}
            requiredMark={asks('notes')}
            invalid={invalid('f-notes')}
            hint={
              visibility === 'private'
                ? 'Sealed with the document, so only you can read them.'
                : undefined
            }
          />
        )}
        {props.extras && (
          <>
            {props.extras.collections.length > 0 && (
              <CollectionSelect
                id="f-collection"
                collections={props.extras.collections}
                value={collectionId}
                onChange={setCollectionId}
                role={myRole}
              />
            )}
            {/* The tags used most recently, and those that fit, as pills (0.9.0-dev.103). */}
            <TagPicks id="f-tags" value={tags} onChange={setTags} busy={busy}>
              {(describedBy) => (
                <Field
                  id="f-tags"
                  label="Tags"
                  value={tags}
                  onChange={setTags}
                  required={false}
                  placeholder="house, car"
                  hint={(() => {
                    // The folder's tags still on the card, as typed now (S2): said, and no more once removed.
                    const still = (props.folder?.ticked ?? []).filter((t) =>
                      tagsTyped.has(t.toLowerCase()),
                    );
                    return props.folder && still.length > 0
                      ? `A comma between tags. ${still.join(', ')}: ${folderWords(props.folder.path)}.`
                      : 'A comma between tags.';
                  })()}
                  // Who sees them, and a tag that looks like a secret, said (0.9.0, T1).
                  note={(() => {
                    const secret = tags.split(',').find((t) => looksSecret(t));
                    return (
                      <>
                        <p>{TAGS_SEEN_NOTE}</p>
                        {secret && <p className="status-warn">{secretTagWarning(secret)}</p>}
                      </>
                    );
                  })()}
                  describedBy={describedBy}
                />
              )}
            </TagPicks>
            {(() => {
              // Tags the folder's name proposes and the card does not tick (S2):
              // offered, made only if accepted with them.
              const offered = (props.folder?.offered ?? []).filter(
                (t) => !tagsTyped.has(t.value.toLowerCase()),
              );
              if (offered.length === 0) return null;
              return (
                <div className="pills folder-tags" role="group" aria-label="Tags from the folder">
                  {offered.map((t) => {
                    const what = t.existing
                      ? 'a tag from the folder name'
                      : 'a new tag from the folder name';
                    return (
                      <button
                        key={t.value}
                        type="button"
                        className="pill pill-sugg"
                        aria-label={`Add the tag ${t.value}: ${what}`}
                        onClick={() =>
                          setTags((was) =>
                            was.trim() ? `${was.replace(/,\s*$/, '')}, ${t.value}` : t.value,
                          )
                        }
                      >
                        <span className="pill-sugg-value">
                          + <bdi>{t.value}</bdi>
                        </span>{' '}
                        <span className="mark-sugg">
                          {t.existing ? 'tag from the folder name' : 'new tag from the folder name'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
            {(() => {
              // Tags the connected app gave (APP1): offered as a folder's are,
              // never ticked, made only if accepted with them.
              const app = props.app;
              const offered = (app?.offered ?? []).filter(
                (t) => !tagsTyped.has(t.value.toLowerCase()),
              );
              if (!app || offered.length === 0) return null;
              return (
                <div
                  className="pills folder-tags"
                  role="group"
                  aria-label={`Tags from ${app.name}`}
                >
                  {offered.map((t) => {
                    const what = `${t.existing ? 'a tag' : 'a new tag'} from ${app.name}`;
                    return (
                      <button
                        key={t.value}
                        type="button"
                        className="pill pill-sugg"
                        aria-label={`Add the tag ${t.value}: ${what}`}
                        onClick={() =>
                          setTags((was) =>
                            was.trim() ? `${was.replace(/,\s*$/, '')}, ${t.value}` : t.value,
                          )
                        }
                      >
                        <span className="pill-sugg-value">
                          + <bdi>{t.value}</bdi>
                        </span>{' '}
                        <span className="mark-sugg">
                          {t.existing ? 'tag' : 'new tag'} from <bdi>{app.name}</bdi>
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
            <Switch
              id="f-essential"
              label="Essential"
              checked={essential}
              onChange={setEssential}
            />
          </>
        )}
        <p role="status" className="visually-hidden">
          {widened}
        </p>
        <div className="field" role="group" aria-label="Visibility">
          <span className="field-label">Visibility</span>
          <div className="pills">
            {(
              [
                ['household', 'Everyone'],
                ['adults', 'Adults only'],
                ['private', 'Only me'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                className={`pill${visibility === v ? ' pill-on' : ''}`}
                aria-pressed={visibility === v}
                disabled={
                  (v === 'private' && owner !== me?.id) ||
                  (v === 'adults' && !adultsOnlyAllowed) ||
                  (visibilityLocked && v !== visibility)
                }
                onClick={() => {
                  setVisibility(v);
                  setVisibilityChosen(true);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {visibility === 'private' && (
            <span className="muted">
              Only you can open this. Nobody can open it after you, unless you leave a key.
            </span>
          )}
          {sensitiveOnlyMe && (
            <span className="muted sensitive-only-me" role="note">
              {SENSITIVE_ONLY_ME_NOTE}
            </span>
          )}
          {parentsKeptNote && (
            <span className="muted parents-keep" role="note">
              {PARENTS_KEEP_NOTE}
            </span>
          )}
        </div>
        {sensitiveOffered && (
          <Select
            id="f-sensitive"
            label={SENSITIVE_LABEL}
            value={sensitive}
            onChange={(v) => chooseSensitive(v as SensitiveChoice)}
            options={sensitiveChoices}
            hint={SENSITIVE_MEANS}
          />
        )}
        {props.more}
        <ErrorNote message={error} />
        {props.pane ? (
          <div className="row review-actions">
            <button
              ref={saveButton}
              type="submit"
              className={props.pane.quietSubmit ? 'btn btn-quiet' : 'btn btn-primary'}
              disabled={busy}
              {...(props.pane.enter ? {} : { 'aria-keyshortcuts': 'Enter' })}
            >
              {busy ? 'Saving…' : props.submitLabel}
              {!props.pane.enter && (
                <kbd className="key-hint" aria-hidden="true">
                  {props.pane.hint}
                </kbd>
              )}
            </button>
            {props.pane.version?.to[0] && (
              <button
                type="button"
                className="btn btn-quiet btn-version"
                disabled={busy}
                onClick={() => void addAsVersion(props.pane?.version?.to[0]?.id as string)}
              >
                Add as a new version of {props.pane.version.to[0].title}
              </button>
            )}
            {props.pane.version && props.pane.version.to.length > 1 && (
              <>
                <button
                  type="button"
                  className="btn btn-link"
                  aria-expanded={otherVersions}
                  aria-controls="other-versions"
                  onClick={() => setOtherVersions((open) => !open)}
                >
                  or another match…
                </button>
                {otherVersions && (
                  <ul
                    id="other-versions"
                    className="other-versions"
                    aria-label="Or add it to another"
                  >
                    {props.pane.version.to.slice(1).map((d) => (
                      <li key={d.id}>
                        <button
                          type="button"
                          className="btn btn-quiet btn-small"
                          disabled={busy}
                          onClick={() => void addAsVersion(d.id)}
                        >
                          Add as a new version of {d.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {props.pane.actions}
          </div>
        ) : (
          <Button ref={saveButton} type="submit" disabled={busy}>
            {busy ? 'Saving…' : props.submitLabel}
          </Button>
        )}
        {props.onSkip ? (
          <Button
            kind="quiet"
            disabled={busy}
            onClick={() => void run(props.onSkip as () => Promise<void>)}
          >
            Skip for now
          </Button>
        ) : (
          // A document already in the vault has no Skip: once Save has
          // waited, what was changed can still be kept, and the document
          // says what it needs (A7).
          waited &&
          missing.length > 0 && (
            <Button kind="quiet" disabled={busy} onClick={() => void submit(true)}>
              {props.pane
                ? missing.length === 1
                  ? 'Accept without it'
                  : 'Accept without them'
                : missing.length === 1
                  ? 'Save without it'
                  : 'Save without them'}
            </Button>
          )
        )}
      </form>
    </>
  );
  // The review queue's item: the card is the left pane, its page the queue's (I3).
  if (props.pane) return form;
  // A document's: the card beside its pages, as the review queue's is.
  if (props.pages)
    return (
      <main className="page page-top doc-panes">
        <TopBar title={props.title} back={props.back} backInApp={props.backInApp === true} />
        <DocPanes
          details={
            <section id="doc-details" className="doc-details" aria-label="The details">
              <p className="lede">{props.lede}</p>
              {props.aside}
              {form}
            </section>
          }
          pages={props.pages}
        />
      </main>
    );
  return (
    <main className="page page-top">
      <TopBar title={props.title} back={props.back} backInApp={props.backInApp === true} />
      <p className="lede">{props.lede}</p>
      {props.fileName ? (
        <p className="muted card-file">
          {props.fileName}
          {props.onChooseAgain ? (
            <>
              {' · '}
              <Button kind="link" onClick={props.onChooseAgain} disabled={busy}>
                Choose another file
              </Button>
            </>
          ) : null}
        </p>
      ) : null}
      {props.aside}
      {form}
    </main>
  );
}
