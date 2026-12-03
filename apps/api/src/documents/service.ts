import {
  checkCaptureMetadata,
  effectiveVisibility,
  householdDateOrder,
  issuerCandidates,
  storedIssuerKey,
  mayChangeVisibilityAtAll,
  normaliseTags,
  NOTE_KIND,
  NOTE_MARK_CHARACTERS,
  noteConfirm,
  noteMatchWords,
  noteFirstWords,
  notePreview,
  notesPlainText,
  RECENTLY_OPENED_MAX,
  tagsProblem,
  PRIVATE_BY_DEFAULT,
  PRIVATE_TO_THEM,
  sentThroughWords,
  visibilityRefusal,
  type DetailProposal,
  type DetailSuggestions,
  RENEWAL_FIELDS,
  RENEWAL_UNDO_MINUTES,
  type RenewalField,
  type RenewalInput,
  type RenewalResult,
  type IssuerCount,
  type IssuerSuggestions,
  type KnownIssuer,
  type CaptureMetadata,
  type TagChangeResult,
  type TagSort,
  type TagView,
  type ProposalContext,
  type UploadStatus,
  type SearchHit as WireSearchHit,
  type NotesList,
} from '@fdv/shared';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PassThrough, Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { claimCreateKey, keepCreateKey, type CreateKey } from './create-once.js';
import {
  DecryptStream,
  decryptRange,
  noLongerNeededBinding,
  openBytes,
  sealBytes,
  EncryptStream,
  newKey,
  openPrivate,
  openVersionExtra,
  sealPrivate,
  sealVersionExtra,
  unwrapKey,
  wrapKey,
  type PrivateValues,
  type ScopeKeys,
} from '@fdv/crypto';
import {
  appendAudit,
  appendAuditMany,
  holdReminders,
  householdToday,
  releaseHeld,
  remindAgain,
  silenceReminders,
  typeEtag,
  withPrincipal,
  type Db,
  type Schema,
  type Visibility,
} from '@fdv/db';
import {
  belongsTo,
  checkExtra,
  sensitiveOf,
  deriveStatus,
  EXTRA_MAX_BYTES,
  HOUSEHOLD_OR_PERSON,
  TEEN_KEEPS_SENSITIVE,
  extraBytes,
  missingFields,
  NO_LONGER_NEEDED_REASON_MAX,
  OFFLINE_SET_MAX,
  periodic,
  remindingDateOptional,
  renewalExpectedDefault,
  renewalExpectedProblem,
  renewalOffered,
  renewalQuestion,
  renewalStillWaiting,
  teenOwnStart,
  yearlyReviewOffered,
  type DateValue,
  type DetailProblem,
  type DocumentAttributeView,
  type DocumentPage,
  type DocumentSort,
  type DocumentTypeView,
  type DividerAsk,
  type DocumentView,
  type NoLongerNeededView,
  type RenewalUnderWayView,
  type OfflineItem,
  type OfflineNote,
  type RequiredRules,
  type RequiredValues,
  type SealedPresence,
  type SortDirection,
  type Status,
  type TypeField,
  type VersionView,
  UPLOAD_KINDS,
  STORED_KINDS,
  claimedRecordFormat,
  recordByBytes,
  recordFileName,
  isRecordFormat,
  recordRefusedWords,
  recordNoPreviewWords,
  XML_MIME,
  JSON_MIME,
  DICOM_MIME,
  ZIP_MIME,
  withSealed,
  LOCATION_SORT_REFUSAL,
  type OriginalPlaceBulkResult,
} from '@fdv/shared';
import {
  touchedSince,
  placeColumns,
  placeOf,
  placeRefused,
  ownFolderIds,
  placeIsOwn,
  placeView,
  type PlacedFolder,
} from './original-place.js';
import { objectKey, readAll, type StorageAdapter } from '@fdv/storage';
import { sql, type Expression, type RawBuilder, type Selectable, type SqlBool } from 'kysely';
import type { Principal, RequestMeta } from '../auth/service.js';
import { STEP_UP_WINDOW_MS } from '../auth/step-up.js';
import { ApiError } from '../errors.js';
import type { VaultService } from '../vaults/service.js';
import type { ReminderService } from '../reminders/service.js';
import { proposalPool, type Proposals } from './proposal-pool.js';
import {
  changedSince,
  dateOf,
  derivedAsTheyAre,
  lastLine,
  putDerivedBack,
  renewalChange,
  storedDerived,
  storedFields,
  storedLine,
  storedRenewal,
  type PriorFields,
} from './renewal.js';
import { signSealedToken } from './sealed-token.js';
import {
  documentSensitive,
  liveLinksGiving,
  sensitiveStart,
  stillShared,
} from './sensitive-start.js';
import { openSealedText } from './sealed-text.js';
import { askerOf } from './visibility.js';
import { removableAtOnce, signsInHere } from './purge-rule.js';
import { documentTable } from './table.js';
import {
  andFilters,
  filterClauses,
  issuedBySql,
  statusAllowed,
  visibilitySql,
  type DocumentFilters,
} from './filters.js';
import { deleteTag, listTags, renameTag } from './tags.js';
import { allows, requireCapability } from '../authz.js';
import {
  canSee,
  FILE_REMOVED,
  PREVIEW_MAX_PAGES,
  PURGE_NOTICE_HOURS,
  seesLocation,
} from '@fdv/shared';

/**
 * Documents: the metadata rows and their immutable, encrypted versions.
 *
 * Access: every query is already tenant-scoped by RLS. On top of that, a
 * document is visible to a principal when its visibility is `household`,
 * or `adults` and the role is owner/adult, or `private` and the principal
 * *is* the owning member. That rule is applied in SQL to every read so a
 * forgotten check in one handler cannot leak a private document.
 *
 * Content: each version gets its own file key, wrapped by the scope key
 * that matches the document's visibility at upload time. Changing
 * visibility (1.6) rewraps those keys; the ciphertext never moves.
 */

export interface DocumentInput {
  type_key?: string | null | undefined;
  title?: string | null | undefined;
  owner_member_id?: string | null | undefined;
  /**
   * The household's (0.9.0): true clears the person, false makes it Not
   * sure yet unless a person is sent. Left out, a new document of a
   * household's kind is the household's, and an edit keeps it as it is.
   */
  household_owned?: boolean | undefined;
  /**
   * Sensitive (0.9.0, AIR2): null as its kind says, true or false. Left
   * out, kept as it is (a new document: as its kind says).
   */
  sensitive?: boolean | null | undefined;
  category?: string | null | undefined;
  visibility?: Visibility | undefined;
  issued?: DateValue | null | undefined;
  expires?: DateValue | null | undefined;
  identifier?: string | null | undefined;
  issued_by?: string | null | undefined;
  physical_location?: string | null | undefined;
  /**
   * Where the original is, as a folder of the caller's own cabinet (0.9.0,
   * C3): an edit only. Read into its names by `update` before the row is
   * held (`placeOf`), and written from there.
   */
  original_place?: { folder_id: string } | null | undefined;
  /**
   * The folder it came from, forgotten (0.9.0, C4): null alone, and an edit
   * only. It is written only as a document is filed from a batch's item.
   */
  source_folder?: null | undefined;
  is_essential?: boolean | undefined;
  tags?: string[] | undefined;
  notes?: string | null | undefined;
  extra?: Record<string, unknown> | undefined;
  /** The whole edit card saved (0.9.0): its newest version's details confirmed. */
  confirm_details?: true | undefined;
}

/** A list's query; any of several values, and dates, since V1 (`DocumentFilters`, filters.ts). */
export interface ListQuery extends DocumentFilters {
  /**
   * A person's id; or, with a column sort (R2), `none` for Not sure yet and
   * (0.9.0) `household` for the household's.
   */
  member_id?: string | undefined;
  category?: string | undefined;
  /** Who issued it: the filter chips (0.4.10), matched regardless of case. */
  issued_by?: string | undefined;
  type_key?: string | undefined;
  tag?: string | undefined;
  /** A detail tag's label (0.9.0, T1): every document with a "locker: …". */
  tag_label?: string | undefined;
  visibility?: Visibility | undefined;
  essential?: boolean | undefined;
  status?: string | undefined;
  deleted?: boolean | undefined;
  /** Only those an owner has asked to remove for good, or none of them (5.24). */
  purge_requested?: boolean | undefined;
  updated_since?: string | undefined;
  /** An older sort, or a column (R2, table.ts). */
  sort?: 'recent' | 'expiring' | 'alpha' | DocumentSort | undefined;
  /** R2, with a column sort: the direction, and the filters only the table has. */
  direction?: SortDirection | undefined;
  collection_id?: string | undefined;
  location?: string | undefined;
  /** In a place in a cabinet (0.9.0, C3): the whole path, or its leading part. */
  original_place?: string | undefined;
  /** Came from this folder, exactly, whatever the case (0.9.0, C4). */
  source_folder?: string | undefined;
  limit?: number | undefined;
  cursor?: string | undefined;
  /**
   * A cabinet's own conditions (0.9.0, C2: a folder's dividers and pins):
   * the cabinet's to set, never read from an address (the list's parser
   * gives no such key).
   */
  cabinet?: CabinetConditions | undefined;
}

/** Days, both included, either end open: a divider's. */
export interface DaySpan {
  from: string | null;
  to: string | null;
}

/** What a cabinet folder asks beside its question (0.9.0, C2). */
export interface CabinetConditions {
  /** Only these documents (a folder's pinned papers). */
  only?: string[] | undefined;
  /** Not these (a folder's pinned papers, listed apart from its dividers). */
  except?: string[] | undefined;
  /**
   * What one divider asks (by levels since 0.9.0-dev.90): the days a
   * paper is about within a year or range, or none of them, its kind, topic
   * or whose it is — and, for Everything else, none of the others.
   */
  divider?: DividerAsk | undefined;
}

export interface UploadInput {
  filename: string;
  mime: string;
  stream: Readable;
  idempotencyKey: string;
  /** True when the multipart parser cut the file off at the size limit. */
  truncated?: () => boolean;
  /**
   * Called once the file has arrived, before anything is committed: the
   * route's last chance to refuse the request (a field sent after the file).
   */
  finished?: () => Promise<void>;
}

/** What an upload is for: a new document (capture), or a new version of one. */
export type UploadTarget =
  { kind: 'capture'; metadata?: CaptureMetadata } | { kind: 'version'; documentId: string };

/** A try that holds its key: everything the stream and the commit need. */
interface Claim {
  key: string;
  nonce: string;
  documentId: string;
  /** A capture's new document, as it will be inserted. */
  values: Record<string, never>;
  scope: ReturnType<typeof scopeFor>;
  vaultId: string;
  adapter: StorageAdapter;
  scopeKeyId: string;
  fileKey: ReturnType<typeof newKey>;
  fileKeyWrapped: ReturnType<typeof wrapKey>;
  tempKey: string;
  /**
   * An Only me capture's details as sent, before they were sealed at the
   * claim: the commit makes its reminders from them (0.5.15, A62). Held in
   * this try's memory only — never written to upload_idempotency — and
   * gone with it.
   */
  details?: Record<string, unknown> | undefined;
}

/**
 * What one commit files (commitFiling): a file already encrypted and
 * stored, the document it goes in, and how its object is put where
 * versions are kept.
 */
interface Filing {
  documentId: string;
  /** A new document's columns, made at the commit; null for a version of one already there. */
  values: Record<string, never> | null;
  /** An Only me document's details as sent, before they were sealed: its reminders come from them. */
  details?: Record<string, unknown> | undefined;
  /** More for a new document's line in the activity log: an app's automatic filing (APP4). */
  createdDetail?: Record<string, unknown> | undefined;
  /**
   * The connected app whose file this is, when it acted as itself (APP8):
   * the version names the app as its uploader, and no person.
   */
  uploadedByApp?: string | null | undefined;
  /** Whom its file key is wrapped for: held to the document as it is at the commit. */
  scope: ReturnType<typeof scopeFor>;
  vaultId: string;
  fileKeyWrapped: Buffer;
  scopeKeyId: string;
  filename: string;
  mime: string;
  ext: string;
  bytes: number;
  sha256: Buffer;
  cipherBytes: number;
  cipherSha256: Buffer;
  /** Puts its object at `to`, where the version keeps it, and answers that key. */
  place: (to: string) => Promise<string>;
}

/**
 * An Only me document's notes and details opened for its owner — and why
 * it is no longer needed, when it is and says (0082), sealed where they are.
 */
type Opened = PrivateValues & { noLongerNeededReason?: string | null };

/** A replacement the reader sees (0082): its id and title. */
type Replacement = { id: string; title: string | null };

export type DocRow = {
  id: string;
  type_key: string | null;
  title: string | null;
  owner_member_id: string | null;
  /** The household's (0087): never with a person. */
  household_owned: boolean;
  /** Sensitive (0090): null as its kind says. */
  sensitive: boolean | null;
  category: string | null;
  visibility: Visibility;
  issued_on: string | null;
  issued_precision: 'day' | 'month' | 'year' | null;
  expires_on: string | null;
  expires_precision: 'day' | 'month' | 'year' | null;
  identifier: string | null;
  issued_by: string | null;
  physical_location: string | null;
  /** Its place in a cabinet (0104, C3): the names, and whose folder it is, while it is. */
  original_place: string[] | null;
  original_place_by: string | null;
  original_place_folder: string | null;
  /** When the place last changed (0104): `updated_since` asks it too. */
  place_changed_at: Date | null;
  /** The folder it came from (0105, C4): seen as the location is. */
  source_folder: string | null;
  is_essential: boolean;
  tags: string[];
  notes: string | null;
  extra: unknown;
  /** An Only me document's notes and details, sealed under its owner's key (0.5.8). */
  notes_sealed: Buffer | null;
  extra_sealed: Buffer | null;
  sealed_details: string[];
  /** The account that filed it; the view says only whether it was the caller's. */
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
  /** An owner asked to remove it for good, then (5.24): in the Trash only. */
  purge_requested_at: Date | null;
  /** When its note's words last changed, and whose sign-in changed them (0057, 5.35). */
  notes_updated_at: Date | null;
  notes_updated_by: string | null;
  /**
   * No longer needed (0082, 0.9.0): when, and whose sign-in marked it; why
   * (plain, or sealed on an Only me document); and what replaced it.
   */
  no_longer_needed_at: Date | null;
  no_longer_needed_by: string | null;
  no_longer_needed_reason: string | null;
  no_longer_needed_reason_sealed: Buffer | null;
  replaced_by: string | null;
  /**
   * Renewal under way (0135, 0.9.0-dev.105): the day the new one is
   * expected, and when and whose sign-in marked it.
   */
  renewal_expected_on: string | null;
  renewal_marked_at: Date | null;
  renewal_marked_by: string | null;
};

/**
 * What an edit did to a note's words (5.35): wrote one where there was
 * none, changed it, or took it away — or nothing, when the words are the
 * same (or were not sent). Only a change stamps the note and is audited.
 */
export function noteChange(
  before: string | null,
  after: string | null | undefined,
): 'added' | 'changed' | 'removed' | null {
  if (after === undefined || (after ?? null) === (before ?? null)) return null;
  if (before === null) return 'added';
  return after === null ? 'removed' : 'changed';
}

/** A note's stamp (0057): whoever is signed in, as the database's clock has it now. */
const noteStamp = (p: Principal) => ({
  notes_updated_at: sql<Date>`now()`,
  notes_updated_by: p.accountId,
});

const isoDate = (d: string | null): string | null => (d === null ? null : d.slice(0, 10));

const notFound = () => new ApiError(404, 'not_found', 'That document is not in the vault.');

/**
 * A note keeps no file (0.9.0, N1, 0078): asked before a byte is read, and
 * again as anything is filed, whatever files it — an upload, a capture, the
 * Inbox, a request's files.
 */
export const noFileOnNote = () =>
  new ApiError(
    422,
    'note_has_no_file',
    'A note keeps no file. Add the file as a document of its own, and link them if you like.',
  );

/** A note is a note, and a document never one (0.9.0, N1): its kind is not changed. */
const noteStaysNote = () =>
  new ApiError(
    422,
    'note_kind_fixed',
    'A note stays a note, and a document does not become one: make a new note instead.',
    { detail: 'type_key' },
  );

/**
 * Changed when a migration changes what documents say without anyone
 * editing them, and so without touching updated_at: every ETag handed out
 * before goes stale, and a write made from an older view is refused (412)
 * instead of putting back what the migration moved. 2: 0025 moved issuers
 * out of extra. 3: 0087 moved each bill's expiry to its due date, and made
 * the household's kinds' documents with nobody chosen the household's.
 */
const ETAG_EPOCH = 3;

export function etagOf(id: string, updatedAt: Date): string {
  const seed = `${id}:${updatedAt.toISOString()}:${ETAG_EPOCH}`;
  return `"${createHash('sha256').update(seed).digest('hex').slice(0, 16)}"`;
}

export type EffectiveType = Selectable<Schema['effective_document_type']>;

/** A type the caller's household has, by key; undefined when it has none of that key. */
export type TypeLookup = (key: string) => Promise<EffectiveType | undefined>;

/** A type's ETag (0.5.10), kept beside the schema since 0038: see @fdv/db. */
export { typeEtag };

/**
 * The caller's household's types, looked up in its own transaction: all of
 * them, in one query, the first time any is asked for — a page of twenty
 * kinds of document, or a phone's whole offline set, costs one query — and
 * kept for that transaction only, whichever part of the service asks.
 * Until 0.5.6 the types were kept for the life of the process, which was
 * right only while they were the same for every household and never
 * changed.
 *
 * A transaction that writes a type or a setting (types.ts, 0.5.10) forgets
 * them as it writes (`forgetTypes`), so whatever it asks next — the type it
 * answers with, a document filed under it — is the type as it now is, not
 * as it was when first asked (5.7 review).
 */
const typesOf = new WeakMap<Db, Promise<Map<string, EffectiveType>>>();

/** After a write to a type, a setting or the library: the next lookup asks the database again. */
export function forgetTypes(trx: Db): void {
  typesOf.delete(trx);
}

export function typeLookup(trx: Db): TypeLookup {
  return async (key) => {
    let all = typesOf.get(trx);
    if (!all) {
      all = trx
        .selectFrom('effective_document_type')
        .selectAll()
        .execute()
        .then((rows) => new Map(rows.map((t) => [t.key, t])));
      typesOf.set(trx, all);
    }
    return (await all).get(key);
  };
}

/**
 * A document's status, as its type in the household has it: the required
 * fields it has no value for make it Needs info, "Needs a passport number"
 * (0.5.7). Never a refusal: a document is saved without them (A7).
 *
 * An Only me document's notes and details are sealed (0.5.8), so what is
 * worked out from them is what was written down when its owner last wrote
 * them, while they were open: `sealed`.
 */
export function statusOf(
  type:
    | Pick<EffectiveType, 'key' | 'expiry_driver' | 'reminder_leads' | 'core' | 'fields'>
    | null
    | undefined,
  plain: RequiredValues & {
    owner_member_id: string | null;
    /** The household's (0087): needs nobody chosen. */
    household_owned?: boolean | undefined;
    expires: DateValue | null;
    /** Marked no longer needed (0082): said so, whatever its expiry. Every caller says. */
    no_longer_needed_at: Date | string | null;
    /** Its renewal under way (0135): Renewing, in place of its expiry. Every caller says. */
    renewal_expected_on: string | null;
  },
  sealed: SealedPresence | null | undefined,
  /**
   * Whether the reader may see where the original is kept (5.41): one who
   * may not is never told a document needs it — that it is not written
   * down is the household's to know.
   */
  location: boolean,
  /**
   * The household's today, on its own calendar (householdToday; the TZ
   * review): whether it has expired, or is due, is the family's day, never
   * the server's UTC one.
   */
  today: string,
): Status {
  const doc = withSealed(plain, sealed);
  return deriveStatus(
    {
      type: type
        ? { key: type.key, expiry_driver: type.expiry_driver, reminder_leads: type.reminder_leads }
        : null,
      owner_member_id: doc.owner_member_id,
      household_owned: plain.household_owned === true,
      expires: doc.expires,
      no_longer_needed: plain.no_longer_needed_at != null,
      renewal_expected:
        plain.renewal_expected_on == null ? null : String(plain.renewal_expected_on).slice(0, 10),
      missing: missingFields(
        type
          ? {
              key: type.key,
              expiry_driver: type.expiry_driver,
              core: type.core as RequiredRules['core'],
              fields: type.fields as RequiredRules['fields'],
            }
          : null,
        doc,
      ).filter((m) => location || m.key !== 'physical_location'),
    },
    today,
  );
}

/**
 * A row's status, as its view says it (`view`): from what is plain, and
 * what was written down of what is sealed — and, for a reader who may not
 * see where originals are kept, never that it needs one (`location`, 5.41).
 * The Documents table (R2) sorts and filters by exactly this, so the order
 * never disagrees with the words.
 */
export function rowStatus(
  type: Parameters<typeof statusOf>[0],
  row: Pick<
    DocRow,
    | 'owner_member_id'
    | 'household_owned'
    | 'issued_on'
    | 'issued_precision'
    | 'expires_on'
    | 'expires_precision'
    | 'identifier'
    | 'issued_by'
    | 'physical_location'
    | 'original_place'
    | 'tags'
    | 'notes'
    | 'extra'
    | 'notes_sealed'
    | 'sealed_details'
    | 'no_longer_needed_at'
    | 'renewal_expected_on'
  >,
  location: boolean,
  /** The household's today (householdToday). */
  today: string,
): Status {
  const day = (on: string | null, precision: string | null): DateValue | null =>
    on ? { date: isoDate(on) as string, precision: precision as DateValue['precision'] } : null;
  return statusOf(
    type,
    {
      ...row,
      issued: day(row.issued_on, row.issued_precision),
      expires: day(row.expires_on, row.expires_precision),
      extra: (row.extra ?? {}) as Record<string, unknown>,
    },
    sealedOf(row),
    location,
    today,
  );
}

/**
 * An Only me document `d` with words the index does not have: its pages'
 * text, its notes, its details (0.5.8) — sealed, or not reached yet by the
 * private.seal job (0033 keeps those out of the index as well). What the
 * second pass of search opens. A constant: never built from a request.
 */
export const HAS_PRIVATE_WORDS = `d.notes_sealed is not null or d.extra_sealed is not null
  or d.notes is not null or d.extra <> '{}'::jsonb
  or exists (select 1 from document_text_sealed s where s.document_id = d.id)`;

/**
 * What a document's own words are matched and ranked against, as `d` (5.41):
 * for somebody who may not see where originals are kept, the index without
 * the location's words — which alone have weight D (0058) — so that no word
 * of it finds a document, nor, left out with "-", hides one. Not the index's
 * own column, so their search reads the rows they may see one by one: a
 * viewer's few, at most a household's. Both passes of a search ask it.
 */
export function searchedWords(p: Pick<Principal, 'role'>) {
  return seesLocation(p.role) ? sql`d.search_tsv` : sql`ts_filter(d.search_tsv, '{a,b,c}')`;
}

/** What a row says of its sealed notes and details, without opening them (0.5.8). */
export const sealedOf = (row: {
  notes_sealed: Buffer | null;
  sealed_details: string[] | null;
}): SealedPresence => ({ notes: row.notes_sealed !== null, details: row.sealed_details ?? [] });

/** A detail refused: 422 invalid_extra, naming its key (0.5.7). */
const invalidExtra = (problem: DetailProblem) =>
  new ApiError(422, 'invalid_extra', problem.message, { detail: problem.key });

/**
 * A type as GET /document-types answers it: the old shape, and what 0.5.6
 * and 0.5.10 added. An expiry is required exactly when the type expires,
 * as a document's status has always worked it out (missingFields): its
 * rule says so, whatever a pack or a household once wrote in it (the 5.11
 * review; a visa said not required, and was).
 */
export function typeView(t: EffectiveType): DocumentTypeView {
  const core = { ...(t.core as NonNullable<DocumentTypeView['core']>) };
  core.expires = { ...core.expires, required: t.expiry_driver !== null };
  return {
    key: t.key,
    label: t.label,
    category: t.category,
    // The date reminders come from is always asked for (0.5.15): an older
    // phone requires it through this, as it requires any other field — but
    // for a built-in's the family adds only if there is one (0.9.0, H3).
    fields: ((t.fields ?? []) as TypeField[]).map((f) => ({
      ...f,
      required:
        f.required === true ||
        (f.key === t.remind_from && !remindingDateOptional(t.builtin ? t : null, f.key)),
    })),
    expiry_driver: t.expiry_driver,
    reminder_leads: t.reminder_leads,
    remind_from: t.remind_from,
    remind_leads: t.remind_leads,
    // The date it falls back on, for a document with none of that (H3).
    remind_fallback: t.remind_fallback,
    usually_essential: t.usually_essential,
    default_visibility: t.default_visibility,
    issued_by_label: t.issued_by_label,
    builtin: t.builtin,
    hidden: t.hidden,
    core,
    short_label: t.short_label,
    issuer_noun: t.issuer_noun,
    // Whom its documents usually belong to (0.9.0): a new one of the
    // household's kind is the household's.
    belongs_to: t.belongs_to,
    // Sensitive by default, as this household has it (0.9.0, AIR2).
    sensitive_default: t.sensitive_default,
    // Each paper its own document, never a renewal of the last (0.9.0).
    periodic: periodic(t),
    etag: typeEtag(t),
  };
}

/**
 * "This caller may see document `d`", as SQL on a row called `d`: the rule
 * every list keeps (`visibleTo`), for a subquery. The Trash is the
 * caller's to add or leave out.
 */
export const seenDocument = (p: Principal) => sql<boolean>`(d.visibility = 'household'
  or (d.visibility = 'adults' and ${p.seesAdults})
  or (d.visibility = 'private' and d.owner_member_id = ${p.memberId}::uuid))`;

/**
 * "This caller may read document `d`" (0.9.0, H1b): the rule every list
 * keeps (`seenDocument`), and its one exception — somebody's Only me
 * Medical papers, out of the Trash, for their caregiver while the database
 * says so (`caregiver_reads`, 0098). For reading and finding a document
 * only: a change, a link, a collection, a reminder or anything sent keeps
 * `seenDocument`, and the database refuses a write through a grant too.
 * `alias` is the row's name in the query: `d`, or `document`.
 */
export const readDocument = (p: Principal, alias: 'd' | 'document' | 'seen' = 'd') => {
  const t = sql.raw(alias);
  return sql<boolean>`(${t}.visibility = 'household'
  or (${t}.visibility = 'adults' and ${p.seesAdults})
  or (${t}.visibility = 'private'
      and (${t}.owner_member_id = ${p.memberId}::uuid
           or (${t}.deleted_at is null
               and caregiver_reads(${t}.owner_member_id, ${t}.type_key, ${t}.category)))))`;
};

/** `readDocument` for a paper the issuer filters ask about (0.9.0-dev.91), by its name in the query. */
export const seenBy =
  (p: Principal) =>
  (alias: string): RawBuilder<boolean> =>
    readDocument(p, alias as 'seen');

/** Whether the caller is given this row only as its person's caregiver: somebody else's Only me. */
export const byGrant = (
  p: Pick<Principal, 'memberId'>,
  row: { visibility: string; owner_member_id: string | null },
): boolean => row.visibility === 'private' && row.owner_member_id !== p.memberId;

/**
 * A caregiver's look at a paper a grant gave them, written for the person
 * to read (0098): once a sitting, by the database, and only while the grant
 * gives it. Nothing for anybody else.
 */
export async function recordCaregiverLook(
  trx: Db,
  documentId: string,
  action: 'opened' | 'downloaded' | 'previewed',
): Promise<void> {
  await sql`select record_caregiver_view(${documentId}::uuid, ${action})`.execute(trx);
}

/**
 * The filter by a tag, as SQL on the document table (0.9.0, T1): the tag
 * whatever its case and spacing, keyed by the database on both sides (0073:
 * the stored `tag_keys`, and `fdv_tag_key` of what is asked) — never by
 * JavaScript, whose lower case is not the database's. A plain tag was kept
 * in lower case already, so it finds what it always did.
 */
export const tagFilter = (tag: string, alias = '') =>
  sql<boolean>`${sql.ref(`${alias}tag_keys`)} @> array[fdv_tag_key(${tag})]::text[]`;

/** Every document with a detail tag of this label, any value (0.9.0, T1). */
export const tagLabelFilter = (label: string, alias = '') =>
  sql<boolean>`${sql.ref(`${alias}tag_labels`)} @> array[fdv_tag_label_key(${label})]::text[]`;

/**
 * A document of kind `t` (a row called `t` with a `key`) the caller can
 * see: out of the Trash only, or at all.
 */
export const kindSeen = (p: Principal, outOfTrash: boolean) => sql<boolean>`exists (
  select 1 from document d
   where d.type_key = t.key ${outOfTrash ? sql`and d.deleted_at is null` : sql``}
     and ${seenDocument(p)})`;

/**
 * "This caller is given kind `t`", as SQL on a row called `t` (of
 * effective_document_type, or document_type) that is a built-in when
 * `builtin` says so: the rule `types()` keeps, and the Documents table's
 * kind sort with it (R2), so that neither names a kind the other does not.
 * A kind deleted while documents still use it is there only for whoever can
 * see one of them (0035). Somebody who files nothing is given the
 * built-ins, and of the household's own kinds those of the documents they
 * can see out of the Trash (0.5.10).
 */
export function kindGiven(p: Principal, builtin: RawBuilder<boolean>): RawBuilder<boolean> {
  const live = sql<boolean>`(t.deleted_at is null or ${kindSeen(p, false)})`;
  return allows(p, 'document.add')
    ? live
    : sql<boolean>`(${live} and (${builtin} or ${kindSeen(p, true)}))`;
}

/**
 * A document held for a reader that logs a look at it — a page viewed, a
 * file downloaded, a copy kept on a phone — before the log is (the I3
 * check, N1): the document first, then the log, as every writer takes them.
 * A document taken back into a batch's queue meanwhile (its Undo holds it
 * to delete it) is waited for, and then not there: nothing is given, and no
 * line is written about a document that has gone. Held so, the reader's
 * line is in the log before an Undo asks it, which then keeps the document.
 */
export async function holdForReading(trx: Db, documentId: string): Promise<void> {
  const held = await trx
    .selectFrom('document')
    .select('id')
    .where('id', '=', documentId)
    .forKeyShare()
    .executeTakeFirst();
  if (!held) throw notFound();
}

/** The most notes GET /notes lists at once (0.9.0, N1): the newest. */
export const NOTES_LIST_MAX = 500;

/** A version as a document's view counts them: newest first. */
interface VersionBrief {
  id: string;
  version_no: number;
  file_removed_at: Date | null;
  /** Its details still the version before's, not confirmed for it (0083). */
  details_unconfirmed: boolean;
}

/** How the API hands work to the worker. The server wires pg-boss; tests collect. */
/**
 * Puts a job on the worker's queue. `singletonKey` holds one job per key on
 * a queue that asks for it (page previews: one per version); a higher
 * `priority` is taken first.
 */
export type Enqueue = (
  name: string,
  data: Record<string, unknown>,
  options?: { singletonKey?: string; priority?: number },
) => Promise<void>;

export interface SearchQuery {
  q: string;
  member_id?: string | undefined;
  category?: string | undefined;
  issued_by?: string | undefined;
  limit?: number | undefined;
  /** V1: any of several people, kinds, categories, statuses and who-can-see, and dates. */
  filters?: DocumentFilters | undefined;
}

/** A search result: the shared wire type, with the rank the server always sends. */
export type SearchHit = WireSearchHit & { rank: number };

export class DocumentService {
  constructor(
    private readonly db: Db,
    private readonly keys: ScopeKeys,
    private readonly vaults: VaultService,
    private readonly maxUploadBytes: number,
    private readonly enqueue: Enqueue = async () => undefined,
    private readonly reminders: ReminderService | null = null,
    /** Signs the handle on the second pass of search; null disables it. */
    private readonly sealedKey: Uint8Array | null = null,
    /**
     * Signs the Documents table's page cursors (R2, `deriveCursorKey`): a
     * key of its own, made at start, when none is given.
     */
    private readonly cursorKey: Uint8Array = new Uint8Array(randomBytes(32)),
    /** Where a document's pages are proposed for: off the event loop, with a deadline (5.37). */
    private readonly proposals: Proposals = proposalPool,
  ) {}

  // ---------------------------------------------------------------- types

  /**
   * The household's types as they are in effect (0031): the built-ins with
   * its changes, and its own. A type hidden or archived is left out, unless
   * `all` — or a document the caller can see still uses it. App 0.2.0 keeps
   * this list to look a document's type up by key, offline, and builds its
   * search chips from it: a type gone from the list would cost that
   * document's Essential its expiry.
   *
   * Only documents the caller can see count, as everywhere else: a hidden
   * type kept in the list must not say that somebody's Only me document is
   * of that kind.
   *
   * Somebody who files nothing — a viewer, an accountant with a sign-in —
   * reads the built-ins, and of the household's own kinds only those of
   * the documents they can see (0.5.10, from the 5.7 review). Now that
   * adults name kinds ("Divorce proceedings"), the names say what the
   * family keeps, and a viewer is given documents, not the family. Everyone
   * who files documents is offered all of them, as the family always was.
   *
   * A kind deleted while others' documents still use it (0035) is there
   * only for whoever can see one of them, in the Trash too with `all`
   * (the 5.11 review): for anybody else it is gone, as their delete said.
   */
  async types(p: Principal, opts: { all?: boolean | undefined } = {}): Promise<DocumentTypeView[]> {
    return withPrincipal(this.db, p, async (trx) => {
      // Who is given which kind: kindGiven, the rule the Documents table's
      // kind sort keeps too (R2).
      let q = trx
        .selectFrom('effective_document_type as t')
        .selectAll('t')
        .where(kindGiven(p, sql<boolean>`t.builtin`))
        // The kind of a note (0.9.0, N1): the vault's, and never one to file a
        // paper as — listed only where a note the caller can see uses it, so
        // a client finds it by key, asked for all or not.
        .where((eb) => eb.or([eb('t.key', '<>', NOTE_KIND), kindSeen(p, false)]));
      if (!opts.all) {
        q = q.where((eb) => eb.or([eb('t.hidden', '=', false), kindSeen(p, true)]));
      }
      const rows = await q.orderBy('t.sort_order').orderBy('t.label').orderBy('t.key').execute();
      return rows.map(typeView);
    });
  }

  /**
   * The attributes a type can ask for: the vault's own and the household's
   * (0031). The library is for making kinds of document: somebody who files
   * nothing is given the vault's own only (0.5.10) — the household's are
   * named by the family — and of the household's, those a document they
   * can see has a value for (the 5.11 review). A kind they can read carries
   * its fields' names, but not a detail it has stopped asking for, which the
   * document keeps: without this, that detail had no name but its key.
   */
  async attributes(p: Principal): Promise<DocumentAttributeView[]> {
    return withPrincipal(this.db, p, async (trx) => {
      let q = trx
        .selectFrom('document_attribute as a')
        .select(['a.key', 'a.label', 'a.kind', 'a.choices', 'a.household_id']);
      if (!allows(p, 'document.add')) {
        const detailOf = sql<boolean>`exists (
          select 1 from document d
           where d.deleted_at is null and ${seenDocument(p)}
             and (d.extra ? a.key or a.key = any(coalesce(d.sealed_details, '{}'))))`;
        q = q.where((eb) => eb.or([eb('a.household_id', 'is', null), detailOf]));
      }
      const rows = await q.orderBy('label').orderBy('key').execute();
      return rows.map((r) => ({
        key: r.key,
        label: r.label,
        kind: r.kind,
        choices: r.choices,
        builtin: r.household_id === null,
      }));
    });
  }

  /**
   * A type the caller's household has — a built-in or its own — hidden or
   * not: a phone queues a scan against the list it had. The foreign key
   * from a document to its type is checked without row-level security, so
   * without this one household could file under another's `h_` key.
   *
   * A kind deleted while others' documents still use it (0035) is not on
   * the list either, as for the adult whose delete it was — except for a
   * document already filed under it (`held`, its type now), which keeps it.
   */
  private async typeOrThrow(key: string, trx: Db, held?: string | null) {
    const t = await typeLookup(trx)(key);
    if (!t || (t.deleted_at && t.key !== held))
      throw new ApiError(422, 'validation_failed', 'That kind of document is not on the list.');
    return t;
  }

  // ---------------------------------------------------------------- access

  /** The SQL predicate for "this principal may see this document". */
  private visibleTo(p: Principal) {
    return (eb: {
      or: (xs: Expression<SqlBool>[]) => Expression<SqlBool>;
      and: (xs: Expression<SqlBool>[]) => Expression<SqlBool>;
      <A extends string, B>(a: A, op: '=', b: B): Expression<SqlBool>;
    }) => {
      const clauses: Expression<SqlBool>[] = [eb('document.visibility', '=', 'household')];
      if (p.seesAdults) {
        clauses.push(eb('document.visibility', '=', 'adults'));
      }
      clauses.push(
        eb.and([
          eb('document.visibility', '=', 'private'),
          eb('document.owner_member_id', '=', p.memberId),
        ]),
      );
      return eb.or(clauses);
    };
  }

  /**
   * Who may move a document from one person to another.
   *
   * A private document never changes hands here: its file keys are
   * wrapped for its owner alone, and handing it over would either strand
   * them or need a rewrap nobody asked for. Make it visible first.
   *
   * And a document that belongs to somebody with their own sign-in is
   * theirs to hand over. Otherwise another adult could make themselves its
   * owner and then mark it "Only me" — taking it from the person it
   * belonged to, in a way their own activity log would not even show.
   */
  private async mayHandOver(
    trx: Db,
    p: Principal,
    current: { visibility: string; owner_member_id: string | null },
  ): Promise<void> {
    if (current.visibility === 'private') {
      throw new ApiError(
        422,
        'validation_failed',
        'A private document stays with the person it belongs to. Make it visible to the family before handing it to somebody else.',
      );
    }
    const from = current.owner_member_id;
    if (!from || from === p.memberId) return;
    const holder = await trx
      .selectFrom('account_household')
      .innerJoin('member', 'member.id', 'account_household.member_id')
      .select(['member.display_name'])
      .where('account_household.member_id', '=', from)
      .executeTakeFirst();
    if (holder) {
      throw new ApiError(
        403,
        'forbidden',
        `This belongs to ${holder.display_name}, who signs in themselves, so only they can hand it to somebody else.`,
      );
    }
  }

  private canWrite(p: Principal): void {
    requireCapability(p, 'document.edit');
  }

  /**
   * The ownership half of the teen rule: the matrix says a teen may change
   * documents, this says only their own. It applies to the trash as much
   * as to editing — being unable to correct a parent's council tax bill
   * but able to throw it away would be a strange kind of protection.
   */
  private mustOwnIfTeen(p: Principal, row: { owner_member_id: string | null }): void {
    if (p.role === 'teen' && row.owner_member_id !== p.memberId) {
      throw new ApiError(403, 'forbidden', 'You can only change your own documents.');
    }
  }

  private async fetch(
    trx: Db,
    p: Principal,
    id: string,
    includeDeleted = false,
    /** Hold the row until the transaction ends: an edit checked against what it holds. */
    lock = false,
  ): Promise<DocRow> {
    let q = trx
      .selectFrom('document')
      .selectAll()
      .where('id', '=', id)
      .where(this.visibleTo(p) as never);
    if (!includeDeleted) q = q.where('deleted_at', 'is', null);
    if (lock) q = q.forUpdate();
    const row = await q.executeTakeFirst();
    if (!row) throw notFound();
    return row;
  }

  /**
   * A document to read (0.9.0, H1b): as `fetch`, by the reading rule
   * (`readDocument`) — so a caregiver is given the Only me Medical papers a
   * grant gives them. Never for a change: those `fetch`.
   */
  private async fetchToRead(
    trx: Db,
    p: Principal,
    id: string,
    includeDeleted = false,
  ): Promise<DocRow> {
    let q = trx
      .selectFrom('document')
      .selectAll()
      .where('id', '=', id)
      .where(readDocument(p, 'document'));
    if (!includeDeleted) q = q.where('deleted_at', 'is', null);
    const row = await q.executeTakeFirst();
    if (!row) throw notFound();
    return row;
  }

  // ------------------------------------------------------ sealed (0.5.8)

  /**
   * An Only me document's notes and details, opened for its owner: only in
   * their own request for the document itself (and its edits), never in a
   * list. Null for anybody else, and for any other document.
   */
  private async opened(trx: Db, p: Principal, row: DocRow): Promise<Opened | null> {
    if (row.visibility !== 'private') return null;
    if (row.owner_member_id === p.memberId) return this.openRow(trx, p.householdId, row);
    // A caregiver's look at it (H1b): its details, which are the paper's —
    // never its notes, nor why it is no longer needed, which are its
    // person's own words.
    const opened = await this.openRow(trx, p.householdId, row);
    return { notes: null, extra: opened.extra };
  }

  /**
   * The details of the caller's own Only me documents, opened (0.9.0, C1: a
   * checklist matches a tax form by the tax year it keeps, and its owner may
   * see theirs): `sealed` is each one's `extra_sealed`, given only where the
   * document is Only me and the caller's own. One key unwrapped for all.
   */
  async ownSealedDetails(
    trx: Db,
    p: Principal,
    rows: ReadonlyArray<{ id: string; sealed: Buffer | null }>,
  ): Promise<Map<string, Record<string, unknown>>> {
    const out = new Map<string, Record<string, unknown>>();
    const own = rows.filter((r) => r.sealed !== null);
    if (own.length === 0) return out;
    const key = await this.keys.unwrap(trx, {
      householdId: p.householdId,
      kind: 'member',
      memberId: p.memberId,
    });
    for (const r of own) {
      try {
        out.set(
          r.id,
          openPrivate(key.key, r.id, { notes_sealed: null, extra_sealed: r.sealed }).extra,
        );
      } catch {
        // One that does not open is matched as one with no tax year.
      }
    }
    return out;
  }

  /**
   * What an Only me document's notes and details are: the sealed ones
   * opened, and any the private.seal job has not reached yet as they are.
   */
  private async openRow(trx: Db, householdId: string, row: DocRow): Promise<Opened> {
    const plain = { notes: row.notes, extra: (row.extra ?? {}) as Record<string, unknown> };
    if (!row.notes_sealed && !row.extra_sealed && !row.no_longer_needed_reason_sealed) return plain;
    const key = await this.keys.unwrap(trx, {
      householdId,
      kind: 'member',
      memberId: row.owner_member_id,
    });
    const sealed = openPrivate(key.key, row.id, row);
    return {
      notes: plain.notes ?? sealed.notes,
      extra: { ...sealed.extra, ...plain.extra },
      // Why it is no longer needed (0082), sealed where its notes are.
      ...(row.no_longer_needed_reason_sealed
        ? {
            noLongerNeededReason: openBytes(
              key.key,
              row.no_longer_needed_reason_sealed,
              noLongerNeededBinding(row.id),
            ).toString('utf8'),
          }
        : {}),
    };
  }

  /**
   * The columns that keep an Only me document's notes and details: sealed
   * under its owner's member key, the plain ones emptied, and which details
   * have a value written down while they are open (its Needs info).
   */
  private async sealFor(
    trx: Db,
    householdId: string,
    documentId: string,
    ownerMemberId: string | null,
    values: PrivateValues,
  ): Promise<Record<string, unknown>> {
    const key = await this.keys.unwrap(trx, {
      householdId,
      kind: 'member',
      memberId: ownerMemberId,
    });
    return sealedColumns(key.key, documentId, values);
  }

  // ---------------------------------------------------------------- views

  /**
   * A document as the API answers it. An Only me document's notes and
   * details are given only as `opened` (its owner's own request): in a list
   * they are null and empty, and `has_notes` says whether it has notes.
   */
  private async view(
    trx: Db,
    p: Principal,
    row: DocRow,
    typeOf: TypeLookup = typeLookup(trx),
    opened: Opened | null = null,
    /** Its versions, newest first, when a list has read them for the page. */
    known?: VersionBrief[],
    /** Who changed notes, by sign-in, when a list has read them for the page. */
    editors?: Map<string, string>,
    /** The replacements this reader sees, by id, when a list has read them (0082). */
    replacements?: Map<string, Replacement>,
    /**
     * In a list (0.9.0-dev.87): an Only me or an Essential note's words are
     * never given in one, whoever asks and however lately they confirmed.
     */
    listed = false,
    /**
     * Its words given whatever this session confirmed (0.9.0-dev.87): a
     * phone's Essentials, whose grant took the password again.
     */
    given = false,
  ): Promise<DocumentView> {
    const type = row.type_key ? await typeOf(row.type_key) : null;
    // A note whose words are behind "Confirm it's you" (0.9.0-dev.87): given
    // only where this session confirmed it's them within the last five
    // minutes, never in a list — its title, its date and the rest as any
    // document's. GET and PATCH /documents/{id} ask first, so they give them.
    const confirm = noteConfirm(row);
    const withheld = confirm !== null && !given && (listed || !(await confirmedLately(trx, p)));
    const versions = known ?? (await this.versionsOf(trx, [row.id])).get(row.id) ?? [];
    const named = editors ?? (await this.noteEditors(trx, p, [row]));
    const replacing = replacements ?? (await this.replacementsOf(trx, p, [row]));
    const issued = row.issued_on
      ? {
          date: isoDate(row.issued_on) as string,
          precision: row.issued_precision as DateValue['precision'],
        }
      : null;
    const expires = row.expires_on
      ? {
          date: isoDate(row.expires_on) as string,
          precision: row.expires_precision as DateValue['precision'],
        }
      : null;
    const plainExtra = (row.extra ?? {}) as Record<string, unknown>;
    // Only me: given only as opened, sealed or not yet.
    const onlyMe = row.visibility === 'private';
    return {
      id: row.id,
      type_key: row.type_key,
      title: row.title,
      owner_member_id: row.owner_member_id,
      household_owned: row.household_owned,
      // Its own choice, and all said with its kind's default as the
      // household has it now (0.9.0, AIR2).
      sensitive: row.sensitive,
      sensitive_effective: sensitiveOf(row, type),
      category: row.category,
      visibility: row.visibility,
      issued,
      expires,
      identifier: row.identifier,
      issued_by: row.issued_by,
      // Where the original is kept: the household's alone (5.41). A viewer,
      // limited or not, and a guest are answered null, whatever the row says.
      physical_location: seesLocation(p.role) ? row.physical_location : null,
      // Its place in a cabinet (0.9.0, C3): to the same people, on the same
      // terms; the folder's id only to whoever it is theirs.
      original_place: seesLocation(p.role)
        ? placeView(p, row, placeIsOwn(p, row) ? await ownFolderIds(trx, p) : undefined)
        : null,
      // The folder it came from (0.9.0, C4): the household's own filing,
      // to the same people, on the same terms.
      source_folder: seesLocation(p.role) ? (row.source_folder ?? null) : null,
      is_essential: row.is_essential,
      tags: row.tags,
      notes: withheld ? null : onlyMe ? (opened?.notes ?? null) : row.notes,
      // A caregiver is not told whether their person wrote a note on it.
      has_notes: byGrant(p, row) ? false : row.notes !== null || row.notes_sealed !== null,
      // A note with no title, named by its first words where its words are
      // given: never an Only me one's in a list, nor one
      // whose words are behind "Confirm it's you" (0.9.0-dev.87).
      ...(withheld
        ? { confirm_to_read: confirm }
        : noteName(row.type_key, row.title, onlyMe ? (opened?.notes ?? null) : row.notes)),
      // Who last changed its note's words, and when (5.35): the moment to
      // whoever sees the document, the name on the activity log's terms.
      // A caregiver is told nothing of their person's note: not when, nor by whom.
      notes_updated_at: byGrant(p, row) ? null : (row.notes_updated_at?.toISOString() ?? null),
      notes_updated_by_name:
        !byGrant(p, row) && row.notes_updated_by ? (named.get(row.notes_updated_by) ?? null) : null,
      extra: onlyMe ? (opened?.extra ?? {}) : plainExtra,
      // Worked out the same way whoever asks, and however it is asked:
      // from what is plain, and what was written down of what is sealed.
      // (rowStatus: as the Documents table sorts and filters by it, R2.)
      status: rowStatus(type, row, seesLocation(p.role), await householdToday(trx)),
      versions: versions.length,
      latest_version_id: versions[0]?.id ?? null,
      // Its newest version's details still the one before's (0.9.0, 0083).
      details_unconfirmed: versions[0]?.details_unconfirmed === true,
      created_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
      deleted_at: row.deleted_at?.toISOString() ?? null,
      // Whether the caller filed it: a teen changes who sees only the ones
      // they filed (A72). Their own fact, never who else did.
      filed_by_me: row.created_by !== null && row.created_by === p.accountId,
      // An owner's request to remove it for good, and from when it may be
      // (5.24): said to everybody who sees it in the Trash.
      purge_requested_at: row.purge_requested_at?.toISOString() ?? null,
      purge_allowed_from: row.purge_requested_at
        ? new Date(row.purge_requested_at.getTime() + PURGE_NOTICE_HOURS * 3_600_000).toISOString()
        : null,
      // Whether this caller, an owner, may remove it at once: by who filed it
      // (removableAtOnce), so the Trash offers exactly what the vault does.
      purge_at_once:
        row.deleted_at !== null &&
        p.role === 'owner' &&
        removableAtOnce(p, row, await signsInHere(trx, row.created_by)),
      // A restore from before its removal brought the record back, not the file.
      file_removed: versions[0]?.file_removed_at != null,
      no_longer_needed: this.noLongerNeededView(p, row, named, replacing, opened),
      // Its renewal under way (0135): when the new one is expected, and who
      // said so, on the activity log's terms.
      renewal_under_way: renewalView(row, named),
      // Seen only as its person's caregiver (0.9.0, H1b): read-only.
      ...(byGrant(p, row) ? { caregiver: true as const } : {}),
      etag: etagOf(row.id, row.updated_at),
    };
  }

  /**
   * What a document marked no longer needed says (0082, 0.9.0): when; who,
   * on the activity log's terms (`named`); why — an Only me one's opened
   * only in its owner's own look at it (`opened`), as its notes are; and
   * what replaced it, by its title only to a reader who sees it now
   * (`replacing`), and to anybody else neither its title nor its id.
   */
  private noLongerNeededView(
    p: Principal,
    row: DocRow,
    named: Map<string, string>,
    replacing: Map<string, Replacement>,
    opened: Opened | null,
  ): NoLongerNeededView | null {
    if (row.no_longer_needed_at == null) return null;
    const sealed = row.no_longer_needed_reason_sealed;
    let reason = row.no_longer_needed_reason;
    if (sealed && opened && row.owner_member_id === p.memberId) {
      reason = opened.noLongerNeededReason ?? null;
    }
    const seen = row.replaced_by ? replacing.get(row.replaced_by) : undefined;
    return {
      at: row.no_longer_needed_at.toISOString(),
      by_name: row.no_longer_needed_by ? (named.get(row.no_longer_needed_by) ?? null) : null,
      reason,
      // Why is its person's own word: a caregiver is not told there is one.
      has_reason: !byGrant(p, row) && (reason !== null || sealed !== null),
      replaced_by: row.replaced_by
        ? seen
          ? { id: seen.id, title: seen.title }
          : { id: null, title: null }
        : null,
    };
  }

  /**
   * The documents these replaced (0082) that this reader sees now, by id:
   * as every list keeps it (`seenDocument`, and the row rules for whoever is
   * restricted), and out of the Trash. One statement for a page; none when
   * nothing on it was replaced. One the reader may not see is left out, and
   * said as "another document".
   */
  private async replacementsOf(
    trx: Db,
    p: Principal,
    rows: ReadonlyArray<Pick<DocRow, 'replaced_by'>>,
  ): Promise<Map<string, Replacement>> {
    const ids = [
      ...new Set(rows.map((r) => r.replaced_by).filter((id): id is string => id != null)),
    ];
    const seen = new Map<string, Replacement>();
    if (ids.length === 0) return seen;
    const found = await sql<Replacement>`
      select d.id, d.title from document d
       where d.id = any(${ids}::uuid[]) and d.deleted_at is null and ${seenDocument(p)}`.execute(
      trx,
    );
    for (const r of found.rows) seen.set(r.id, r);
    return seen;
  }

  /**
   * The versions of these documents, newest first, by document: one
   * statement for a whole page. One a document was a statement a row, and
   * for a restricted viewer each statement works their grant out again (the
   * 5.32 review, P532-02).
   */
  private async versionsOf(trx: Db, ids: string[]): Promise<Map<string, VersionBrief[]>> {
    const found = new Map<string, VersionBrief[]>();
    if (ids.length === 0) return found;
    const rows = await trx
      .selectFrom('document_version')
      .select(['id', 'document_id', 'version_no', 'file_removed_at', 'details_unconfirmed'])
      .where('document_id', 'in', ids)
      .orderBy('document_id')
      .orderBy('version_no', 'desc')
      .execute();
    for (const r of rows) {
      const of = found.get(r.document_id) ?? [];
      of.push({
        id: r.id,
        version_no: r.version_no,
        file_removed_at: r.file_removed_at,
        details_unconfirmed: r.details_unconfirmed,
      });
      found.set(r.document_id, of);
    }
    return found;
  }

  /**
   * Who last changed these documents' notes, by sign-in, as the household
   * knows them (5.35): on the activity log's terms, as a version's uploader
   * (5.1) — a viewer, an outsider, is told nobody's name; somebody whose
   * sign-in was taken away is still named; somebody who has left is not.
   * One statement for a whole page, and none when there is nobody to name.
   */
  private async noteEditors(
    trx: Db,
    p: Principal,
    rows: Array<
      Pick<DocRow, 'notes_updated_by'> &
        Partial<Pick<DocRow, 'no_longer_needed_by' | 'renewal_marked_by'>>
    >,
  ): Promise<Map<string, string>> {
    const named = new Map<string, string>();
    // And who marked them no longer needed (0082), or their renewal under
    // way (0135), on the same terms.
    const ids = [
      ...new Set(
        rows
          .flatMap((r) => [
            r.notes_updated_by,
            r.no_longer_needed_by ?? null,
            r.renewal_marked_by ?? null,
          ])
          .filter((id): id is string => id !== null),
      ),
    ];
    if (ids.length === 0 || !allows(p, 'audit.read')) return named;
    const found = await sql<{ account_id: string; name: string }>`
      select ah.account_id, m.display_name as name
        from account_household ah
        join member m on m.id = ah.member_id
       where ah.household_id = ${p.householdId}::uuid
         and ah.account_id = any(${ids}::uuid[])
      union all
      select m.former_account_id as account_id, m.display_name as name
        from member m
       where m.household_id = ${p.householdId}::uuid
         and m.former_account_id = any(${ids}::uuid[])`.execute(trx);
    for (const r of found.rows) if (!named.has(r.account_id)) named.set(r.account_id, r.name);
    return named;
  }

  /**
   * Documents as every list of them gives them, for rows the caller's own
   * query has already found — the documents in a collection (5.14). An Only me
   * one's notes and details stay sealed, as in any list.
   */
  async listed(trx: Db, p: Principal, rows: DocRow[]): Promise<DocumentView[]> {
    const typeOf = typeLookup(trx);
    const versions = await this.versionsOf(
      trx,
      rows.map((r) => r.id),
    );
    const editors = await this.noteEditors(trx, p, rows);
    const replacing = await this.replacementsOf(trx, p, rows);
    return Promise.all(
      rows.map((r) =>
        this.view(trx, p, r, typeOf, null, versions.get(r.id) ?? [], editors, replacing, true),
      ),
    );
  }

  // ---------------------------------------------------------------- CRUD

  async create(p: Principal, input: DocumentInput, meta: RequestMeta): Promise<DocumentView> {
    this.canWrite(p);
    return withPrincipal(this.db, p, (trx) => this.createWithin(trx, p, input, meta));
  }

  /**
   * POST /documents under an Idempotency-Key (0.9.0-dev.45,
   * `features.idempotent_create`; see create-once.ts): the key is claimed,
   * the document made and the key given its id in one transaction. The same
   * request again is answered with what the first made, as the caller may
   * see it now — `document: null` when they may no longer see it (made Only
   * me by its person, kept to the adults from a teen), which the route
   * answers 404, telling nothing of it.
   */
  async createOnce(
    p: Principal,
    input: DocumentInput,
    meta: RequestMeta,
    once: CreateKey,
  ): Promise<{ document: DocumentView | null; replayed: boolean; status: number }> {
    this.canWrite(p);
    const done = await withPrincipal(this.db, p, async (trx) => {
      const claim = await claimCreateKey(trx, p, once);
      if (claim.kind === 'replay') return claim;
      const document = await this.createWithin(trx, p, input, meta);
      await keepCreateKey(trx, p, once.key, document.id, 201);
      return { kind: 'made' as const, document };
    });
    if (done.kind === 'made') return { document: done.document, replayed: false, status: 201 };
    if (!done.documentId) return { document: null, replayed: true, status: done.status };
    // As GET /documents/{id} would answer it now: the caller's rules today.
    const document = await this.get(p, done.documentId).catch((err: unknown) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    });
    return { document, replayed: true, status: done.status };
  }

  private async createWithin(
    trx: Db,
    p: Principal,
    input: DocumentInput,
    meta: RequestMeta,
  ): Promise<DocumentView> {
    // A teen's documents are their own, and only their own. Without
    // this, adding one without naming a person makes a family document
    // they are immediately unable to change — which is what the rule
    // says if nobody asks what "their own" means at the moment of
    // creation. Naming somebody else is refused for the same reason:
    // it would put the document out of their reach as they filed it.
    // Theirs from the start, so Only me — asked for, or their type's
    // default — is theirs to have, as a capture's is (0.5.10).
    if (
      p.role === 'teen' &&
      input.owner_member_id != null &&
      input.owner_member_id !== p.memberId
    ) {
      throw new ApiError(403, 'forbidden', 'You can only add documents that belong to you.');
    }
    if (p.role === 'teen' && input.household_owned === true) {
      throw new ApiError(403, 'forbidden', 'You can only add documents that belong to you.');
    }
    const whose = p.role === 'teen' ? { ...input, owner_member_id: p.memberId } : input;
    const values = await this.columns(
      trx,
      p,
      await this.sensitiveVisibility(trx, p, whose, await this.ownVisibility(trx, p, whose)),
      null,
    );
    const made: Record<string, unknown> = { ...values };
    // Written with a note: whoever filed it wrote it, now (5.35).
    if (made.notes != null) Object.assign(made, noteStamp(p));
    // Only me from the start: its notes and details are sealed as they
    // are written, and never kept plain (0.5.8). The id is minted here,
    // so they are sealed for this document and no other.
    const id = randomUUID();
    // The details as written, before they are sealed: the date its kind
    // reminds from may be one of them (0.5.15, A62).
    let details: Record<string, unknown> | undefined;
    if (made.visibility === 'private') {
      details = extraOf(made.extra);
      Object.assign(
        made,
        await this.sealFor(
          trx,
          p.householdId,
          id,
          (made.owner_member_id ?? null) as string | null,
          { notes: (made.notes ?? null) as string | null, extra: details },
        ),
      );
    }
    const row = await trx
      .insertInto('document')
      .values({
        id,
        household_id: p.householdId,
        created_by: p.accountId,
        updated_by: p.accountId,
        ...(made as Record<string, never>),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    await this.reminders?.regenerateDerived(trx, p.householdId, row.id, { details });
    await this.toldPrivate(trx, p, row);
    await appendAudit(trx, {
      householdId: p.householdId,
      actorAccountId: p.accountId,
      action: 'document.created',
      objectType: 'document',
      objectId: row.id,
      detail: { title: row.title, type_key: row.type_key },
      ip: meta.ip,
    });
    // Its words given back: the caller has just written them (0.9.0-dev.87),
    // an Essential note's too.
    const opened = await this.opened(trx, p, row);
    return this.view(
      trx,
      p,
      row,
      typeLookup(trx),
      opened,
      undefined,
      undefined,
      undefined,
      false,
      true,
    );
  }

  /**
   * A new document's visibility, for a role that cannot see Adults only
   * documents (a teen): never Adults only, whether asked for or left to
   * the type's default — their own document would vanish from them as they
   * filed it. Asking is refused. Left to the default, it is their Only me
   * (5.17c, the owner's decision; until then Everyone, viewers included),
   * as effectiveVisibility says for a capture: a teen's documents are
   * always their own. One that somehow is not stays Everyone, since Only me
   * is only ever the filer's own.
   */
  private async ownVisibility(trx: Db, p: Principal, input: DocumentInput): Promise<DocumentInput> {
    if (p.seesAdults) return input;
    if (input.visibility === 'adults') {
      throw new ApiError(403, 'forbidden', 'Only an adult can make a document adults-only.');
    }
    if (input.visibility !== undefined || !input.type_key) return input;
    const t = await this.typeOrThrow(input.type_key, trx);
    if (t.default_visibility !== 'adults') return input;
    const own = input.owner_member_id != null && input.owner_member_id === p.memberId;
    // Their own vaccination record is Everyone, where their parents see it
    // too (0.9.0, H3): `teenOwnStart`.
    return { ...input, visibility: own ? teenOwnStart('adults', t) : 'household' };
  }

  /**
   * A new document's visibility where nobody said one (0.9.0, H1a): Only
   * me when it is sensitive (its own choice, else its kind's) and the
   * caller's own, and their own sensitive papers start so — a teen's, a
   * grown-up child's (`keepsOwnSensitive`); never a teen's own vaccination
   * record (H3, `parentsKeep`). Asked for, it is as asked.
   */
  private async sensitiveVisibility(
    trx: Db,
    p: Principal,
    asked: DocumentInput,
    input: DocumentInput,
  ): Promise<DocumentInput> {
    if (asked.visibility !== undefined) return input;
    const kind = input.type_key ? await this.typeOrThrow(input.type_key, trx) : null;
    const base = input.visibility ?? kind?.default_visibility ?? 'household';
    const v = await sensitiveStart(trx, p, base, {
      sensitive: input.sensitive,
      kind,
      owner: input.household_owned === true ? null : input.owner_member_id,
    });
    return v === base ? input : { ...input, visibility: v };
  }

  /**
   * SEC-19: whoever makes a document Only me is told what that means, on
   * the card, before they save — so a document made private from the start
   * is recorded as told, as the visibility change records it.
   */
  private async toldPrivate(
    trx: Db,
    p: Principal,
    row: { id: string; visibility: Visibility; owner_member_id: string | null },
  ): Promise<void> {
    if (row.visibility !== 'private' || row.owner_member_id !== p.memberId) return;
    await trx
      .insertInto('private_notice')
      .values({ household_id: p.householdId, document_id: row.id, member_id: p.memberId })
      .onConflict((oc) => oc.doNothing())
      .execute();
  }

  async get(p: Principal, id: string): Promise<DocumentView> {
    return withPrincipal(this.db, p, async (trx) => {
      const row = await this.fetchToRead(trx, p, id, true);
      // A caregiver's look, for its person to read (H1b).
      if (byGrant(p, row)) await recordCaregiverLook(trx, row.id, 'opened');
      return this.view(trx, p, row, typeLookup(trx), await this.opened(trx, p, row));
    });
  }

  /**
   * The caller opened a document, its page or beside the list
   * (0.9.0-dev.102, POST /me/recently-opened): remembered for Home's Recent,
   * theirs alone. Only a document they may open now: anything else is the
   * 404 of a document that is not there. One in the Trash, or a note, is
   * not remembered, and nothing is said of it. Their newest 50 are kept.
   */
  async noteOpened(p: Principal, id: string): Promise<void> {
    await withPrincipal(this.db, p, async (trx) => {
      const row = await this.fetchToRead(trx, p, id, true);
      if (row.deleted_at || row.type_key === NOTE_KIND) return;
      // One of the person's opens at a time, from however many tabs: the
      // newest 50 are kept exactly, and two never wait on each other's rows.
      await sql`select pg_advisory_xact_lock(hashtextextended(${`recently-opened:${p.memberId}`}, 0))`.execute(
        trx,
      );
      await sql`
        insert into document_recent_open (household_id, member_id, document_id)
        values (${p.householdId}::uuid, ${p.memberId}::uuid, ${row.id}::uuid)
        on conflict (member_id, document_id) do update set opened_at = now()`.execute(trx);
      await sql`
        delete from document_recent_open
         where member_id = ${p.memberId}::uuid
           and document_id in (
             select document_id from document_recent_open
              where member_id = ${p.memberId}::uuid
              order by opened_at desc, document_id
              offset ${RECENTLY_OPENED_MAX})`.execute(trx);
    });
  }

  /**
   * The documents the caller opened most recently (0.9.0-dev.102, GET
   * /me/recently-opened), newest open first, each once: only those they
   * may open now, by the rule every list keeps, out of the Trash, and no
   * note — as every list gives them. Nobody is given anybody else's.
   */
  async recentlyOpened(p: Principal, limit: number): Promise<DocumentView[]> {
    return withPrincipal(this.db, p, async (trx) => {
      const rows = (await trx
        .selectFrom('document_recent_open as r')
        .innerJoin('document', 'document.id', 'r.document_id')
        .selectAll('document')
        .where('r.member_id', '=', p.memberId)
        .where(readDocument(p, 'document'))
        .where('document.deleted_at', 'is', null)
        .where(sql<boolean>`document.type_key is distinct from ${NOTE_KIND}`)
        .orderBy('r.opened_at', 'desc')
        .orderBy('r.document_id')
        .limit(limit)
        .execute()) as unknown as DocRow[];
      return this.listed(trx, p, rows);
    });
  }

  async update(
    p: Principal,
    id: string,
    input: DocumentInput,
    ifMatch: string | undefined,
    meta: RequestMeta,
  ) {
    this.canWrite(p);
    if (input.original_place !== undefined && !seesLocation(p.role)) {
      throw new ApiError(403, 'forbidden', LOCATION_SORT_REFUSAL, { detail: 'original_place' });
    }
    // The folder it came from (C4): the same household's fact.
    if (input.source_folder !== undefined && !seesLocation(p.role)) {
      throw new ApiError(403, 'forbidden', LOCATION_SORT_REFUSAL, { detail: 'source_folder' });
    }
    let drawNow: string | null = null;
    const view = await withPrincipal(this.db, p, async (trx) => {
      // Its place in a cabinet (0.9.0, C3): the caller's own folder, read
      // with its names and held before the document is (placeOf).
      const place =
        input.original_place === undefined
          ? undefined
          : input.original_place === null
            ? null
            : await placeOf(trx, p, input.original_place.folder_id);
      // Sensitive before and after (0.9.0, H1a): its own choice, or a kind
      // that is, may make it so.
      const was = await documentSensitive(trx, id);
      const done = await this.edit(trx, p, id, input, ifMatch, meta, place);
      drawNow = done.drawNow;
      // Its words given back (0.9.0-dev.87): the route asked to confirm it's
      // them first where the note asked, and a note that asked nothing — made
      // Essential just now, say — was the caller's to read already.
      const seen = await this.view(
        trx,
        p,
        done.row,
        typeLookup(trx),
        await this.opened(trx, p, done.row),
        undefined,
        undefined,
        undefined,
        false,
        true,
      );
      // Made sensitive while links outside the family still give it: the
      // edit is made, and the answer says so, for the client to ask whether
      // to keep them or end them (stop-sharing).
      if (!was && (await documentSensitive(trx, id))) {
        const links = (await liveLinksGiving(trx, id)).length;
        if (links > 0) return { ...seen, warnings: [stillShared({ links })] };
      }
      return seen;
    });
    if (drawNow) {
      await this.enqueue(
        PREVIEWS_JOB,
        { household_id: p.householdId, version_id: drawNow },
        { singletonKey: previewJobKey(drawNow), priority: 5 },
      ).catch(() => undefined);
    }
    return view;
  }

  /**
   * POST /documents/original-place (0.9.0, C3): one place in the caller's
   * cabinet for many documents — or none, cleared — as `LocationSheet` sets
   * them. The folder is read first and held for a share (`placeOf`), then
   * every document, held in id order (FOR UPDATE), and only then the
   * household's log, once, for a line a document: the order every writer
   * of many takes them in.
   *
   * Every one must be one the caller may see, out of the Trash (else 404,
   * nothing changed). Those that are not theirs to change — a teen's not
   * their own, a paper read as its person's caregiver — are left as they
   * are and named (`not_yours`); those already so are `unchanged`. Each one
   * changed is a `document.updated` line of `fields: ['original_place']`,
   * as an edit of one writes it: never the folder's names.
   */
  async setOriginalPlaces(
    p: Principal,
    documentIds: string[],
    folderId: string | null,
    meta: RequestMeta,
  ): Promise<OriginalPlaceBulkResult> {
    this.canWrite(p);
    if (!seesLocation(p.role)) {
      throw new ApiError(403, 'forbidden', LOCATION_SORT_REFUSAL, { detail: 'original_place' });
    }
    const ids = [...new Set(documentIds.map((i) => i.toLowerCase()))];
    if (ids.some((i) => !UUID.test(i))) throw notFound();
    return withPrincipal(this.db, p, async (trx) => {
      const place = folderId === null ? null : await placeOf(trx, p, folderId);
      const rows = (
        await sql<
          Pick<
            DocRow,
            | 'id'
            | 'visibility'
            | 'owner_member_id'
            | 'type_key'
            | 'category'
            | 'original_place'
            | 'original_place_by'
            | 'original_place_folder'
          >
        >`
          select d.id, d.visibility, d.owner_member_id, d.type_key, d.category,
                 d.original_place, d.original_place_by, d.original_place_folder
            from document d
           where d.id = any(${ids}::uuid[]) and d.deleted_at is null and ${readDocument(p)}
           order by d.id
             for update`.execute(trx)
      ).rows;
      if (rows.length !== ids.length) throw notFound();
      const to = placeColumns(place, p);
      const out: OriginalPlaceBulkResult = { changed: [], unchanged: [], not_yours: [] };
      for (const r of rows) {
        if (byGrant(p, r) || (p.role === 'teen' && r.owner_member_id !== p.memberId)) {
          out.not_yours.push(r.id);
        } else if (
          JSON.stringify(r.original_place) === JSON.stringify(to.original_place) &&
          r.original_place_by === to.original_place_by &&
          r.original_place_folder === to.original_place_folder
        ) {
          out.unchanged.push(r.id);
        } else {
          out.changed.push(r.id);
        }
      }
      if (out.changed.length > 0) {
        await trx
          .updateTable('document')
          .set({ ...to, updated_at: new Date(), updated_by: p.accountId })
          .where('id', 'in', out.changed)
          .execute()
          .catch(placeRefused);
        await appendAuditMany(
          trx,
          out.changed.map((id) => ({
            householdId: p.householdId,
            actorAccountId: p.accountId,
            action: 'document.updated',
            objectType: 'document',
            objectId: id,
            detail: { fields: ['original_place'] },
            ip: meta.ip,
          })),
        );
      }
      return out;
    });
  }

  /**
   * An edit in the caller's own transaction, as PATCH /documents/{id} makes
   * it (0.8.0, S1): a batch's item added as a new version of a document
   * carries the dates and number accepted with it, and its Undo puts them
   * back, each through the same checks, sealing, reminders and activity as
   * any edit. Nothing to draw comes of what they change.
   */
  async editWithin(
    trx: Db,
    p: Principal,
    id: string,
    input: Pick<DocumentInput, 'issued' | 'expires' | 'identifier' | 'issued_by'>,
    meta: RequestMeta,
    /** Its Undo putting dates back: a renewal under way is left as it is (putRenewalBack). */
    opts: { undoing?: boolean } = {},
  ): Promise<void> {
    this.canWrite(p);
    await this.edit(trx, p, id, input, undefined, meta, undefined, opts);
  }

  private async edit(
    trx: Db,
    p: Principal,
    id: string,
    input: DocumentInput,
    ifMatch: string | undefined,
    meta: RequestMeta,
    /** Its place in a cabinet, read already (C3): a folder, none, or left as it is. */
    place?: PlacedFolder | null,
    /**
     * An Undo putting back what a new version's dates changed: a renewal
     * under way is neither ended nor marked again by it — what the Undo
     * puts back is put back after (putRenewalBack), and only what the dates
     * ended. No line about it either way.
     */
    opts: { undoing?: boolean } = {},
  ): Promise<{ row: DocRow; drawNow: string | null }> {
    let drawNow: string | null = null;
    // The whole edit card saved (0.9.0, 0083): its newest version's details
    // confirmed — never by a one-field change (a chip, a tag, a note), nor
    // by anything that only puts details back.
    const { confirm_details: confirmDetails, ...rest } = input;
    input = rest;
    {
      // The row is held for every edit, and read as it is once held (5.9
      // review): details are checked against what it holds (16 KB at most);
      // an Only me document's notes and details are opened, merged and
      // sealed again here; and an edit that raced a move to Only me sees
      // the move — and seals — instead of writing plain text into it.
      const current = await this.fetch(trx, p, id, false, true);
      if (ifMatch && ifMatch !== etagOf(current.id, current.updated_at)) {
        throw new ApiError(
          409,
          'conflict',
          'Someone else changed this document. Reload and try again.',
          {
            detail: JSON.stringify(
              await this.view(trx, p, current, typeLookup(trx), await this.opened(trx, p, current)),
            ),
          },
        );
      }
      this.mustOwnIfTeen(p, current);
      const open =
        current.visibility === 'private' ? await this.openRow(trx, p.householdId, current) : null;
      const values: Record<string, unknown> = await this.columns(
        trx,
        p,
        input,
        open ? { ...current, ...open } : current,
      );
      if (place !== undefined) Object.assign(values, placeColumns(place, p));
      // Its note's words, compared as they are held open (5.35): only a
      // change stamps the note, and is said in the activity log — which is
      // what it was, never what it says. An Only me note is compared opened
      // and sealed again below, as every write of its owner's is.
      const notesChanged = noteChange(
        open ? open.notes : current.notes,
        'notes' in values ? (values.notes as string | null) : undefined,
      );
      if (notesChanged) Object.assign(values, noteStamp(p));
      // An Only me document's details as this edit leaves them, open: the
      // date its kind reminds from may be one of them (0.5.15, A62).
      let details: Record<string, unknown> | undefined;
      if (open) {
        details = 'extra' in values ? extraOf(values.extra) : open.extra;
        // Sealed on every write of its owner, while they are open — with
        // anything the private.seal job has not reached yet.
        Object.assign(
          values,
          await this.sealFor(trx, p.householdId, current.id, current.owner_member_id, {
            notes: 'notes' in values ? (values.notes as string | null) : open.notes,
            extra: details,
          }),
        );
      }
      let row = await trx
        .updateTable('document')
        .set({
          ...(values as Record<string, never>),
          updated_at: new Date(),
          updated_by: p.accountId,
        })
        .where('id', '=', id)
        .returningAll()
        .executeTakeFirstOrThrow()
        // A place the database refuses is said in words (C3).
        .catch(placeRefused);
      // Its renewal under way ends as its Expires date moves later, or is
      // taken away (0135): the new one is here — said by an edit, or by a
      // new version's dates used, which come through here.
      if (
        current.renewal_expected_on != null &&
        opts.undoing !== true &&
        input.expires !== undefined &&
        renewalArrived(current.expires_on, row.expires_on)
      ) {
        row = (await this.endRenewal(trx, p, id, 'expires', meta, {
          details,
        })) as unknown as typeof row;
      }
      // And as its kind becomes one with nothing to renew — a bill, a Will,
      // a note, a kind that does not expire: Renewing would be said of a
      // paper that no longer expires.
      if (
        row.renewal_expected_on != null &&
        opts.undoing !== true &&
        row.type_key !== current.type_key
      ) {
        const now = row.type_key ? await typeLookup(trx)(row.type_key) : undefined;
        const expires = dateValueOf(row.expires_on, row.expires_precision);
        if (!renewalOffered({ type_key: row.type_key, expires }, now ?? null)) {
          row = (await this.endRenewal(trx, p, id, 'kind', meta, {
            details,
          })) as unknown as typeof row;
        }
      }
      // Reminded again when the date they count back from may have moved:
      // its expiry, its kind, or the detail its kind reminds from, set or
      // taken away (0.5.15). Any other detail leaves them as they are.
      const remindsFrom = row.type_key
        ? ((await typeLookup(trx)(row.type_key))?.remind_from ?? null)
        : null;
      const dateEdited =
        input.extra !== undefined &&
        remindsFrom !== null &&
        remindsFrom !== 'expires' &&
        Object.prototype.hasOwnProperty.call(input.extra, remindsFrom);
      if (input.expires !== undefined || input.type_key !== undefined || dateEdited) {
        await this.reminders?.regenerateDerived(trx, p.householdId, id, { details });
      }
      // Moved to a kind a yearly review is not for (0.9.0, H3): its review
      // ends with the kind it was for, done with as a renewal's are.
      if (row.type_key !== current.type_key && !yearlyReviewOffered({ key: row.type_key })) {
        await trx
          .updateTable('reminder')
          .set({ status: 'resolved', acknowledged_by: p.accountId, acknowledged_at: new Date() })
          .where('document_id', '=', id)
          .where('review', '=', true)
          .where('status', 'in', ['scheduled', 'due', 'snoozed'])
          .execute();
      }
      if (current.type_key && row.type_key !== current.type_key) {
        await dropDeletedType(trx, current.type_key);
      }
      if (confirmDetails === true) await confirmNewest(trx, id);
      // What else it changed, by name; its note is a line of its own.
      const fields = Object.keys(input).filter((f) => f !== 'notes');
      // Whether it is sensitive, when that changed (0.9.0, AIR2): its own
      // choice, said in a word — the log says which, never why.
      const sensitive =
        row.sensitive === current.sensitive
          ? {}
          : {
              sensitive:
                row.sensitive === true ? 'yes' : row.sensitive === false ? 'no' : 'as_kind',
            };
      if (fields.length > 0 || !('notes' in input)) {
        await appendAudit(trx, {
          householdId: p.householdId,
          actorAccountId: p.accountId,
          action: 'document.updated',
          objectType: 'document',
          objectId: id,
          detail: { fields, ...sensitive },
          ip: meta.ip,
        });
      }
      if (notesChanged) {
        await appendAudit(trx, {
          householdId: p.householdId,
          actorAccountId: p.accountId,
          action: 'document.notes_changed',
          objectType: 'document',
          objectId: id,
          detail: { change: notesChanged },
          ip: meta.ip,
        });
      }
      // Becoming Essential: its current version's pages are drawn now, so
      // a phone can keep them for when there is no connection (0.4.12).
      if (row.is_essential && !current.is_essential) {
        const latest = await trx
          .updateTable('document_version')
          .set({ preview_state: 'queued', preview_requested_at: new Date() })
          .where('id', '=', (eb) =>
            eb
              .selectFrom('document_version')
              .select('id')
              .where('document_id', '=', id)
              .orderBy('version_no', 'desc')
              .limit(1),
          )
          .where('preview_state', 'in', ['none', 'failed'])
          .returning('id')
          .executeTakeFirst();
        drawNow = latest?.id ?? null;
      }
      return { row, drawNow };
    }
  }

  /**
   * POST /documents/{id}/renewal (0.9.0): what the newest version's pages
   * read, chosen by whoever may change it, made the document's details —
   * that version's own — as a renewal: the same way as a batch's file added
   * as a new version (S1, documents/renewal.ts): only what differs is
   * changed, through the edit every change goes through (reminders made
   * again from the new date, the activity log saying what changed), with
   * what it replaced kept on the version for an Undo, until
   * RENEWAL_UNDO_MINUTES on the database's clock. The open reminders were
   * resolved when the version was added (REM-08).
   *
   * Only on the document as the page loaded it (If-Match: 428 without it,
   * 409 conflict when it changed), and only while `version_id` is its newest
   * (409 version_changed), after its first; and not again while the last
   * one may still be undone (409 renewal_undo_open), whose Undo would lose
   * what it puts back. Nothing is saved otherwise.
   */
  async applyRenewal(
    p: Principal,
    id: string,
    input: RenewalInput,
    ifMatch: string | undefined,
    meta: RequestMeta,
  ): Promise<RenewalResult> {
    this.canWrite(p);
    return withPrincipal(this.db, p, async (trx) => {
      const current = await this.fetch(trx, p, id, false, true);
      this.mustOwnIfTeen(p, current);
      if (!ifMatch) {
        throw new ApiError(
          428,
          'precondition_required',
          'Send If-Match: the document as you last saw it.',
        );
      }
      if (ifMatch !== etagOf(current.id, current.updated_at)) {
        throw new ApiError(
          409,
          'conflict',
          'Someone else changed this document. Reload and try again.',
        );
      }
      const newest = await trx
        .selectFrom('document_version')
        .select([
          'id',
          'version_no',
          'details_unconfirmed',
          sql<boolean>`coalesce(renewal_undo_until > now(), false)`.as('undo_open'),
        ])
        .where('document_id', '=', current.id)
        .orderBy('version_no', 'desc')
        .limit(1)
        .forUpdate()
        .executeTakeFirst();
      if (!newest || newest.id !== input.version_id || newest.version_no < 2) {
        throw new ApiError(
          409,
          'version_changed',
          'This document has another newest version now. Reload and look again.',
        );
      }
      // Used once already, and still to be undone: a second would lose what
      // the first one's Undo puts back. Nothing is saved.
      if (newest.undo_open) {
        throw new ApiError(
          409,
          'renewal_undo_open',
          'These details were used just now. Undo that first, or change them with Edit.',
        );
      }
      const derived = await derivedAsTheyAre(trx, current.id);
      // Its renewal under way, for an Undo: these dates may end it (0135).
      const renewal =
        current.renewal_expected_on == null ? null : isoDate(current.renewal_expected_on);
      const sent: PriorFields = {};
      for (const k of RENEWAL_FIELDS) {
        if (input[k] !== undefined) Object.assign(sent, { [k]: input[k] });
      }
      const { edit, before } = renewalChange(
        {
          identifier: current.identifier,
          issued_by: current.issued_by,
          issued: dateOf(current.issued_on, current.issued_precision),
          expires: dateOf(current.expires_on, current.expires_precision),
        },
        sent,
      );
      if (Object.keys(edit).length > 0) await this.edit(trx, p, current.id, edit, undefined, meta);
      // Looked at and chosen: this version's own, whatever was the same.
      await confirmNewest(trx, current.id);
      const line = await lastLine(trx, p.householdId, current.id);
      const kept = await trx
        .updateTable('document_version')
        .set({
          renewal_prior: JSON.stringify({
            v: 1,
            fields: before,
            derived,
            line,
            by: p.accountId,
            unconfirmed: newest.details_unconfirmed,
            renewal,
          }),
          // On the database's clock, as a batch's Undo (0064).
          renewal_undo_until: sql<Date>`now() + make_interval(mins => ${RENEWAL_UNDO_MINUTES})`,
        })
        .where('id', '=', newest.id)
        .returning('renewal_undo_until')
        .executeTakeFirstOrThrow();
      const row = await this.fetch(trx, p, current.id);
      return {
        document: await this.view(trx, p, row, typeLookup(trx), await this.opened(trx, p, row)),
        undo_until: kept.renewal_undo_until ? kept.renewal_undo_until.toISOString() : null,
      };
    });
  }

  /**
   * POST /documents/{id}/renewal/undo (0.9.0): "Use these" taken back, by
   * whoever chose them, while it may be — the fields put back through the
   * edit every change goes through, its derived reminders each as it was,
   * and the version's details unconfirmed again if they were — as a batch's
   * new version is taken back (S1). Kept, and said so (409 renewal_kept),
   * when the document changed since, or another version was added; 409
   * renewal_not_undoable once the time is up, or with nothing to take back.
   */
  async undoRenewal(
    p: Principal,
    id: string,
    versionId: string,
    meta: RequestMeta,
  ): Promise<DocumentView> {
    this.canWrite(p);
    return withPrincipal(this.db, p, async (trx) => {
      const current = await this.fetch(trx, p, id, false, true);
      this.mustOwnIfTeen(p, current);
      const newest = await trx
        .selectFrom('document_version')
        .select([
          'id',
          'renewal_prior',
          sql<boolean>`coalesce(renewal_undo_until > now(), false)`.as('in_time'),
        ])
        .where('document_id', '=', current.id)
        .orderBy('version_no', 'desc')
        .limit(1)
        .forUpdate()
        .executeTakeFirst();
      if (!newest || newest.id !== versionId) {
        throw new ApiError(
          409,
          'renewal_kept',
          'A newer version was added since, so these details stay as they are.',
        );
      }
      const raw = newest.renewal_prior as Record<string, unknown> | null;
      const fields = raw && raw.v === 1 ? storedFields(raw.fields) : null;
      if (!raw || !fields || !newest.in_time || raw.by !== p.accountId) {
        throw new ApiError(
          409,
          'renewal_not_undoable',
          'This can no longer be undone. Change the details with Edit instead.',
        );
      }
      if (await changedSince(trx, p.householdId, current.id, storedLine(raw.line))) {
        throw new ApiError(
          409,
          'renewal_kept',
          'This document was changed since, so these details stay as they are.',
        );
      }
      if (Object.keys(fields).length > 0) {
        await this.edit(trx, p, current.id, fields, undefined, meta, undefined, { undoing: true });
      }
      await putDerivedBack(trx, current.id, storedDerived(raw.derived));
      // Its renewal under way as it was, when these dates ended it (0135).
      await this.putRenewalBack(trx, p, current.id, storedRenewal(raw.renewal), meta);
      await trx
        .updateTable('document_version')
        .set({
          details_unconfirmed: raw.unconfirmed === true,
          renewal_prior: null,
          renewal_undo_until: null,
        })
        .where('id', '=', newest.id)
        .execute();
      const row = await this.fetch(trx, p, current.id);
      return this.view(trx, p, row, typeLookup(trx), await this.opened(trx, p, row));
    });
  }

  /** ORG-08: soft delete, recoverable for 30 days. */
  async softDelete(p: Principal, id: string, meta: RequestMeta): Promise<void> {
    this.canWrite(p);
    await withPrincipal(this.db, p, async (trx) => {
      this.mustOwnIfTeen(p, await this.fetch(trx, p, id));
      await trx
        .updateTable('document')
        .set({ deleted_at: new Date(), updated_at: new Date(), updated_by: p.accountId })
        .where('id', '=', id)
        .execute();
      await this.reminders?.regenerateDerived(trx, p.householdId, id);
      await appendAudit(trx, {
        householdId: p.householdId,
        actorAccountId: p.accountId,
        action: 'document.deleted',
        objectType: 'document',
        objectId: id,
        ip: meta.ip,
      });
    });
  }

  async restore(p: Principal, id: string, meta: RequestMeta): Promise<DocumentView> {
    this.canWrite(p);
    return withPrincipal(this.db, p, async (trx) => {
      // Held while it is decided (5.24): an owner asking to remove it for
      // good meanwhile is either cancelled here and said so, or waits; one
      // removing it is waited for, and it is then not there.
      const row = await this.fetch(trx, p, id, true, true);
      this.mustOwnIfTeen(p, row);
      if (!row.deleted_at) {
        return this.view(trx, p, row, typeLookup(trx), await this.opened(trx, p, row));
      }
      // Out of the Trash, and any owner's request to remove it for good
      // with it (5.24): that is how whoever filed it keeps it. Only while it
      // is still in the Trash, as the row is when this has it: removed for
      // good meanwhile, it is not there; brought back by somebody else, it
      // is answered as it is.
      const restored = await trx
        .updateTable('document')
        .set({
          deleted_at: null,
          purge_requested_at: null,
          purge_requested_by: null,
          updated_at: new Date(),
          updated_by: p.accountId,
        })
        .where('id', '=', id)
        .where('deleted_at', 'is not', null)
        .returningAll()
        .executeTakeFirst();
      if (!restored) {
        const now = await this.fetch(trx, p, id, true);
        return this.view(trx, p, now, typeLookup(trx), await this.opened(trx, p, now));
      }
      // In the Trash it had no reminders, and types.regenerate passes it by:
      // they are made here, in its owner's own request, from what their
      // key opens (0.5.15, A62).
      const opened = await this.opened(trx, p, restored);
      await this.reminders?.regenerateDerived(trx, p.householdId, id, {
        details: opened?.extra,
      });
      await appendAudit(trx, {
        householdId: p.householdId,
        actorAccountId: p.accountId,
        action: 'document.restored',
        objectType: 'document',
        objectId: id,
        ...(row.purge_requested_at ? { detail: { cancelled_purge: true } } : {}),
        ip: meta.ip,
      });
      return this.view(trx, p, restored, typeLookup(trx), opened);
    });
  }

  /**
   * POST /documents/{id}/no-longer-needed (0082, 0.9.0): kept, but no
   * longer needed — an EAD card a green card made unnecessary. Whoever may
   * change it marks it (a teen only their own; never a viewer or a guest),
   * with why (`reason`, at most 200 characters, sealed on an Only me
   * document where its notes are) and what replaced it (`replaced_by`, a
   * document they can see, out of the Trash — any other is refused as one
   * not in the vault, whether it is there or not).
   *
   * Its open reminders are resolved as it is marked, with no word to
   * anybody, and none is made while it stays so. Asked again while marked,
   * its reason and replacement are changed, and when and by whom it was
   * marked stay as they were.
   */
  async markNoLongerNeeded(
    p: Principal,
    id: string,
    input: { reason?: string | null | undefined; replaced_by?: string | null | undefined },
    meta: RequestMeta,
  ): Promise<DocumentView> {
    this.canWrite(p);
    return withPrincipal(this.db, p, async (trx) => {
      const current = await this.fetch(trx, p, id, false, true);
      this.mustOwnIfTeen(p, current);
      // Left out, each is kept as it is; null (or a blank reason) takes it
      // away (the review, M1): asked again by somebody who cannot see what
      // replaced it, or from a page loaded before it was marked, what they
      // did not touch stays — never wiped by a field they were not shown.
      const reason =
        input.reason === undefined ? undefined : input.reason?.trim() ? input.reason.trim() : null;
      if (reason && [...reason].length > NO_LONGER_NEEDED_REASON_MAX) {
        throw new ApiError(
          422,
          'validation_failed',
          `Keep why to ${NO_LONGER_NEEDED_REASON_MAX} characters.`,
          { detail: 'reason' },
        );
      }
      let replacedBy: string | null | undefined =
        input.replaced_by === undefined ? undefined : null;
      if (input.replaced_by) {
        const notThere = () =>
          new ApiError(422, 'validation_failed', 'That document is not in the vault.', {
            detail: 'replaced_by',
          });
        if (!UUID.test(input.replaced_by)) throw notThere();
        const target = await trx
          .selectFrom('document as d')
          .select('d.id')
          .where('d.id', '=', input.replaced_by)
          .where('d.deleted_at', 'is', null)
          .where(seenDocument(p))
          .executeTakeFirst();
        if (!target) throw notThere();
        if (target.id === current.id) {
          throw new ApiError(422, 'validation_failed', 'A document cannot replace itself.', {
            detail: 'replaced_by',
          });
        }
        replacedBy = target.id;
      }
      // Why, where its notes are: sealed under its owner's key on an Only me
      // document, plain on any other.
      const why =
        reason === undefined
          ? {}
          : current.visibility === 'private'
            ? {
                no_longer_needed_reason: null,
                no_longer_needed_reason_sealed: reason
                  ? sealBytes(
                      (
                        await this.keys.unwrap(trx, {
                          householdId: p.householdId,
                          kind: 'member',
                          memberId: current.owner_member_id,
                        })
                      ).key,
                      Buffer.from(reason, 'utf8'),
                      noLongerNeededBinding(current.id),
                    )
                  : null,
              }
            : { no_longer_needed_reason: reason, no_longer_needed_reason_sealed: null };
      // Its renewal under way ends with it (0135): what it held comes back,
      // and is silenced with the rest as it is marked, below.
      if (current.renewal_expected_on != null) {
        const opened = await this.opened(trx, p, current);
        await this.endRenewal(trx, p, current.id, 'no_longer_needed', meta, {
          details: opened?.extra,
        });
      }
      const already = current.no_longer_needed_at !== null;
      const row = (await trx
        .updateTable('document')
        .set({
          // As themselves, now (the database holds them to it).
          ...(already
            ? {}
            : { no_longer_needed_at: sql<Date>`now()`, no_longer_needed_by: p.accountId }),
          ...why,
          ...(replacedBy === undefined ? {} : { replaced_by: replacedBy }),
          updated_at: new Date(),
          updated_by: p.accountId,
        })
        .where('id', '=', current.id)
        .returningAll()
        .executeTakeFirstOrThrow()) as DocRow;
      if (!already) await silenceReminders(trx, current.id, p.accountId);
      await appendAudit(trx, {
        householdId: p.householdId,
        actorAccountId: p.accountId,
        // Never why, nor what replaced it: neither is every reader's.
        ...(already
          ? { action: 'document.updated', detail: { fields: ['no_longer_needed'] } }
          : { action: 'document.no_longer_needed' }),
        objectType: 'document',
        objectId: current.id,
        ip: meta.ip,
      });
      return this.view(trx, p, row, typeLookup(trx), await this.opened(trx, p, row));
    });
  }

  /**
   * DELETE /documents/{id}/no-longer-needed (0082): needed again, by
   * whoever may change it. What the marking resolved comes back as its date
   * warrants now (remindAgain); what was done with before stays done. One
   * that is needed already is answered as it is.
   */
  async markNeededAgain(p: Principal, id: string, meta: RequestMeta): Promise<DocumentView> {
    this.canWrite(p);
    return withPrincipal(this.db, p, async (trx) => {
      const current = await this.fetch(trx, p, id, false, true);
      this.mustOwnIfTeen(p, current);
      if (current.no_longer_needed_at === null) {
        return this.view(trx, p, current, typeLookup(trx), await this.opened(trx, p, current));
      }
      // The moment it was marked, to the microsecond: what the marking resolved.
      const marked = await sql<{ at: string }>`
        select no_longer_needed_at::text as at from document where id = ${current.id}::uuid`.execute(
        trx,
      );
      const row = (await trx
        .updateTable('document')
        .set({
          no_longer_needed_at: null,
          no_longer_needed_by: null,
          no_longer_needed_reason: null,
          no_longer_needed_reason_sealed: null,
          replaced_by: null,
          updated_at: new Date(),
          updated_by: p.accountId,
        })
        .where('id', '=', current.id)
        .returningAll()
        .executeTakeFirstOrThrow()) as DocRow;
      // An Only me document's date may be one of its sealed details: opened
      // here, in its owner's own request (0.5.15, A62).
      const opened = await this.opened(trx, p, row);
      await remindAgain(trx, p.householdId, row.id, marked.rows[0]?.at as string, {
        details: opened?.extra,
      });
      await appendAudit(trx, {
        householdId: p.householdId,
        actorAccountId: p.accountId,
        action: 'document.needed_again',
        objectType: 'document',
        objectId: row.id,
        ip: meta.ip,
      });
      return this.view(trx, p, row, typeLookup(trx), opened);
    });
  }

  /**
   * POST /documents/{id}/renewal-under-way (0135, 0.9.0-dev.105): the new
   * one applied for, and expected by `expected_on` — a day after today and
   * within two years, three months from today when left out — or, asked
   * with `still_waiting`, a month on from the day it was expected (or from
   * today, once that has gone by). By whoever may change it (a teen only
   * their own), on a paper that expires: an Expires date, a kind that has
   * one, out of the Trash and not no longer needed.
   *
   * Marked, its reminders made from its dates are held (holdReminders) and
   * none is made while it stays so; one reminder asks on the expected day
   * whether the new one has arrived. Asked again, only the day moves — and
   * the question with it; when and by whom it was marked stay as they were.
   */
  async markRenewalUnderWay(
    p: Principal,
    id: string,
    input: { expected_on?: string | undefined; still_waiting?: boolean | undefined },
    meta: RequestMeta,
  ): Promise<DocumentView> {
    this.canWrite(p);
    if (input.expected_on !== undefined && input.still_waiting === true) {
      throw new ApiError(422, 'validation_failed', 'Send a day, or Still waiting, not both.', {
        detail: 'still_waiting',
      });
    }
    return withPrincipal(this.db, p, async (trx) => {
      const current = await this.fetch(trx, p, id, false, true);
      this.mustOwnIfTeen(p, current);
      if (current.no_longer_needed_at) {
        throw new ApiError(
          409,
          'no_longer_needed',
          'This document is no longer needed. Mark it needed again first.',
        );
      }
      const type = current.type_key ? await typeLookup(trx)(current.type_key) : undefined;
      const expires = dateValueOf(current.expires_on, current.expires_precision);
      if (!renewalOffered({ type_key: current.type_key, expires }, type ?? null)) {
        throw new ApiError(
          422,
          'validation_failed',
          'Only a paper with an Expires date can have its renewal under way.',
          { detail: 'expires' },
        );
      }
      const today = await householdToday(trx);
      const already =
        current.renewal_expected_on == null
          ? null
          : String(current.renewal_expected_on).slice(0, 10);
      if (input.still_waiting === true && already === null) {
        throw new ApiError(
          409,
          'renewal_not_under_way',
          'This paper’s renewal is not under way. Mark it first.',
        );
      }
      const expected =
        input.still_waiting === true && already !== null
          ? renewalStillWaiting(already, today)
          : (input.expected_on ?? renewalExpectedDefault(today));
      const problem = renewalExpectedProblem(expected, today);
      if (problem) {
        throw new ApiError(422, 'validation_failed', problem, { detail: 'expected_on' });
      }
      if (already === expected) {
        return this.view(trx, p, current, typeLookup(trx), await this.opened(trx, p, current));
      }
      const row = (await trx
        .updateTable('document')
        .set({
          renewal_expected_on: expected,
          // As themselves, now (the database holds them to it); a new day
          // alone keeps who marked it, and when.
          ...(already === null
            ? { renewal_marked_at: sql<Date>`now()`, renewal_marked_by: p.accountId }
            : {}),
          updated_at: new Date(),
          updated_by: p.accountId,
        })
        .where('id', '=', current.id)
        .returningAll()
        .executeTakeFirstOrThrow()) as DocRow;
      if (already === null) await holdReminders(trx, current.id);
      await askOnExpectedDay(trx, p, current.id, expected, today, type?.label ?? null);
      await appendAudit(trx, {
        householdId: p.householdId,
        actorAccountId: p.accountId,
        ...(already === null
          ? { action: 'document.renewal_under_way', detail: { expected_on: expected } }
          : {
              action: 'document.renewal_expected_changed',
              detail: {
                expected_on: expected,
                ...(input.still_waiting === true ? { still_waiting: true } : {}),
              },
            }),
        objectType: 'document',
        objectId: current.id,
        ip: meta.ip,
      });
      return this.view(trx, p, row, typeLookup(trx), await this.opened(trx, p, row));
    });
  }

  /**
   * DELETE /documents/{id}/renewal-under-way (0135): "Stop: renewal not
   * under way", by whoever may change it. Its held reminders come back as
   * they were, as its date warrants now (releaseHeld), and the expected
   * day's question is done with. One not under way is answered as it is.
   */
  async stopRenewal(p: Principal, id: string, meta: RequestMeta): Promise<DocumentView> {
    this.canWrite(p);
    return withPrincipal(this.db, p, async (trx) => {
      const current = await this.fetch(trx, p, id, false, true);
      this.mustOwnIfTeen(p, current);
      if (current.renewal_expected_on == null) {
        return this.view(trx, p, current, typeLookup(trx), await this.opened(trx, p, current));
      }
      // An Only me document's date may be one of its sealed details: opened
      // here, in its owner's own request (0.5.15, A62).
      const opened = await this.opened(trx, p, current);
      const row = await this.endRenewal(trx, p, current.id, 'stopped', meta, {
        details: opened?.extra,
      });
      return this.view(trx, p, row, typeLookup(trx), opened);
    });
  }

  /**
   * A renewal under way ended, in the caller's transaction (0135): by hand
   * (`stopped`), by its Expires date moved later or taken away (`expires`),
   * or as it is marked no longer needed (`no_longer_needed`). The document
   * says so first; then its question is done with and its held reminders
   * come back (releaseHeld), and the activity log says it ended. The row as
   * it is now.
   */
  private async endRenewal(
    trx: Db,
    p: Principal,
    id: string,
    why: 'stopped' | 'expires' | 'kind' | 'no_longer_needed',
    meta: RequestMeta,
    opts: { details?: Record<string, unknown> | undefined } = {},
  ): Promise<DocRow> {
    const row = (await trx
      .updateTable('document')
      .set({
        renewal_expected_on: null,
        renewal_marked_at: null,
        renewal_marked_by: null,
        updated_at: new Date(),
        updated_by: p.accountId,
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirstOrThrow()) as DocRow;
    await trx
      .updateTable('reminder')
      .set({ status: 'resolved', acknowledged_by: p.accountId, acknowledged_at: new Date() })
      .where('document_id', '=', id)
      .where('renewal', '=', true)
      .where('status', 'in', ['scheduled', 'due', 'snoozed'])
      .execute();
    // Marked no longer needed next: what comes back is silenced with the
    // rest as it is marked (markNoLongerNeeded).
    await releaseHeld(trx, p.householdId, id, opts);
    await appendAudit(trx, {
      householdId: p.householdId,
      actorAccountId: p.accountId,
      action: 'document.renewal_ended',
      objectType: 'document',
      objectId: id,
      detail: { why },
      ip: meta.ip,
    });
    return row;
  }

  /**
   * A renewal under way put back as an Undo found it (0135): a new
   * version's details used, and taken back, while its renewal was under way
   * (applyRenewal, a batch's new version). Marked again as the one undoing,
   * now, with the day it was expected by — or, when that has gone by, the
   * day Still waiting would give — its reminders held again. Not under way
   * then (`expectedOn` null): nothing of its dates is left waiting. Nothing
   * when it is under way still — the Undo's edit neither ends it nor marks
   * it again — or again already. Activity says an Undo put it back.
   */
  async putRenewalBack(
    trx: Db,
    p: Principal,
    id: string,
    expectedOn: string | null,
    meta: RequestMeta,
  ): Promise<void> {
    const now = await this.fetch(trx, p, id, false, true);
    if (now.renewal_expected_on != null) return;
    // An Only me document's date may be one of its sealed details (A62).
    const opts = { details: (await this.opened(trx, p, now))?.extra };
    const type = now.type_key ? await typeLookup(trx)(now.type_key) : undefined;
    const offered = renewalOffered(
      { type_key: now.type_key, expires: dateValueOf(now.expires_on, now.expires_precision) },
      type ?? null,
    );
    if (expectedOn === null || now.no_longer_needed_at || !offered) {
      const held = await trx
        .selectFrom('reminder')
        .select('id')
        .where('document_id', '=', id)
        .where('held', '=', true)
        .limit(1)
        .executeTakeFirst();
      if (held) await releaseHeld(trx, p.householdId, id, opts);
      return;
    }
    const today = await householdToday(trx);
    const expected = expectedOn > today ? expectedOn : renewalStillWaiting(expectedOn, today);
    await trx
      .updateTable('document')
      .set({
        renewal_expected_on: expected,
        renewal_marked_at: sql<Date>`now()`,
        renewal_marked_by: p.accountId,
      })
      .where('id', '=', id)
      .execute();
    await holdReminders(trx, id);
    await askOnExpectedDay(trx, p, id, expected, today, type?.label ?? null);
    await appendAudit(trx, {
      householdId: p.householdId,
      actorAccountId: p.accountId,
      action: 'document.renewal_under_way',
      objectType: 'document',
      objectId: id,
      // Said as an Undo's, not as a new marking.
      detail: { expected_on: expected, undone: true },
      ip: meta.ip,
    });
  }

  async list(
    p: Principal,
    q: ListQuery,
  ): Promise<{ items: DocumentView[]; next_cursor: string | null; has_more: boolean }> {
    // The table's additions (R2) go with a column sort: here, with an older
    // sort or none, they are refused rather than quietly left out.
    const tableOnly = [
      q.direction !== undefined && 'direction',
      (q.collection_id !== undefined || q.collection_ids !== undefined) && 'collection_id',
      q.location !== undefined && 'location',
      q.original_place !== undefined && 'original_place',
      q.source_folder !== undefined && 'source_folder',
      (q.member_id === 'none' || q.member_ids?.includes('none') === true) && 'member_id=none',
      (q.member_id === 'household' || q.member_ids?.includes('household') === true) &&
        'member_id=household',
    ].filter((x): x is string => x !== false);
    if (tableOnly.length > 0) {
      throw new ApiError(
        422,
        'validation_failed',
        'That goes with a sort by a column: title, kind, person, issued, expires, status, visibility, collections or location.',
        { detail: tableOnly.join(', ') },
      );
    }
    const limit = Math.min(Math.max(q.limit ?? 50, 1), 200);
    return withPrincipal(this.db, p, async (trx) => {
      let query = trx.selectFrom('document').selectAll().where(readDocument(p, 'document'));
      query = q.deleted
        ? query.where('deleted_at', 'is not', null)
        : query.where('deleted_at', 'is', null);
      if (q.member_id) query = query.where('owner_member_id', '=', q.member_id);
      if (q.category) query = query.where('category', '=', q.category);
      if (q.type_key) query = query.where('type_key', '=', q.type_key);
      // Only me is the caller's own, never a paper read through a grant (C2 review).
      if (q.visibility) query = query.where(visibilitySql([q.visibility], 'document') as never);
      if (q.essential !== undefined) query = query.where('is_essential', '=', q.essential);
      if (q.purge_requested !== undefined) {
        query = query.where('purge_requested_at', q.purge_requested ? 'is not' : 'is', null);
      }
      // A tag whatever its case, and a detail tag's label (0.9.0, T1, 0073).
      if (q.tag) query = query.where(tagFilter(q.tag));
      if (q.tag_label) query = query.where(tagLabelFilter(q.tag_label));
      if (q.issued_by) {
        // As written, or as the household names the same issuer (0.9.0-dev.91).
        query = query.where(issuedBySql(q.issued_by, seenBy(p), 'document') as never);
      }
      // Changed since, or its place in a cabinet changed since (C3: a
      // folder renamed is nobody's edit, and a phone's copy still catches up).
      if (q.updated_since) query = query.where(touchedSince(q.updated_since));
      // Any of several, and the days (V1).
      for (const clause of filterClauses(q, 'document', seenBy(p))) {
        query = query.where(clause as never);
      }

      const sort = q.sort ?? 'recent';
      if (sort === 'alpha') query = query.orderBy('title').orderBy('id');
      else if (sort === 'expiring') query = query.orderBy(sql`expires_on nulls last`).orderBy('id');
      else query = query.orderBy('updated_at', 'desc').orderBy('id');

      if (q.cursor) {
        const c = decodeCursor(q.cursor);
        if (sort === 'recent') {
          query = query.where(sql<boolean>`(updated_at, id) < (${new Date(c.k)}, ${c.id}::uuid)`);
        } else if (sort === 'alpha') {
          query = query.where(sql<boolean>`(title, id) > (${c.k}, ${c.id}::uuid)`);
        } else {
          query = query.where(
            sql<boolean>`(coalesce(expires_on, 'infinity'::date), id) > (${c.k}::date, ${c.id}::uuid)`,
          );
        }
      }
      const rows = (await query.limit(limit + 1).execute()) as unknown as DocRow[];
      const page = rows.slice(0, limit);
      const typeOf = typeLookup(trx);
      // An Only me document's notes and details stay sealed in a list
      // (0.5.8): `has_notes` says whether it has notes, and its status was
      // worked out when its owner last wrote them.
      const versions = await this.versionsOf(
        trx,
        page.map((r) => r.id),
      );
      const editors = await this.noteEditors(trx, p, page);
      const replacing = await this.replacementsOf(trx, p, page);
      const items = await Promise.all(
        page.map((r) =>
          this.view(trx, p, r, typeOf, null, versions.get(r.id) ?? [], editors, replacing, true),
        ),
      );
      const shown = statusAllowed(q, q.status);
      const filtered = items.filter((d) => shown(d.status.value));
      const last = page[page.length - 1];
      const next =
        rows.length > limit && last
          ? encodeCursor(
              sort === 'recent'
                ? { k: last.updated_at.toISOString(), id: last.id }
                : sort === 'alpha'
                  ? { k: last.title ?? '', id: last.id }
                  : { k: isoDate(last.expires_on) ?? 'infinity', id: last.id },
            )
          : null;
      return { items: filtered, next_cursor: next, has_more: rows.length > limit };
    });
  }

  /**
   * The caller's notes (0.9.0, N1, GET /notes): the notes they may see, as
   * every list of documents gives them, newest first, each with its first
   * words. An Only me note is in its owner's list alone — the rule every
   * list keeps (`visibleTo`).
   *
   * An Only me note and an Essential one (0.9.0-dev.87) are listed by their
   * title and their date alone: their words are behind "Confirm it's you"
   * (GET /documents/{id} asks), so none of them is given here — no first
   * words — and `q` never finds one by them. `confirm_to_read` says which
   * confirmation reading them asks.
   *
   * `q` finds within the rest, whatever its case: in a note's name, or its
   * words as written, matched by the database. Nothing is parsed but the
   * start of each note, for its preview.
   */
  async notes(
    p: Principal,
    q: { q?: string | undefined; deleted?: boolean | undefined; limit?: number | undefined },
  ): Promise<NotesList> {
    const limit = Math.min(Math.max(q.limit ?? NOTES_LIST_MAX, 1), NOTES_LIST_MAX);
    const words = noteMatchWords(q.q);
    return withPrincipal(this.db, p, async (trx) => {
      let base = trx
        .selectFrom('document')
        .selectAll()
        .where(this.visibleTo(p) as never)
        .where('type_key', '=', NOTE_KIND);
      base = q.deleted
        ? base.where('deleted_at', 'is not', null)
        : base.where('deleted_at', 'is', null);
      if (words) {
        const like = `%${words.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
        // Its name, or its words without their marks: "ann first" finds
        // `**Ann** first`.
        const flat = (column: 'title' | 'notes') =>
          // A no-break space is a space here: Chrome
          // writes a run of typed spaces with them.
          sql<string>`lower(regexp_replace(regexp_replace(coalesce(${sql.ref(column)}, ''), ${NOTE_MARK_CHARACTERS}, '', 'g'), '[\\s\\u00a0\\u2007\\u202f]+', ' ', 'g'))`;
        base = base.where((eb) =>
          eb.or([
            eb(flat('title'), 'like', like),
            // Never by the words of one that asks first (0.9.0-dev.87).
            eb.and([
              eb('visibility', '<>', 'private'),
              eb('is_essential', '=', false),
              eb(flat('notes'), 'like', like),
            ]),
          ]),
        );
      }
      const rows = (await base
        .orderBy('updated_at', 'desc')
        .orderBy('id')
        .limit(limit + 1)
        .execute()) as unknown as DocRow[];
      const kind = await typeLookup(trx)(NOTE_KIND);
      return {
        items: rows.slice(0, limit).map((r) => {
          const confirm = noteConfirm(r);
          return {
            id: r.id,
            title: r.title,
            preview: confirm ? '' : notePreview(r.notes),
            visibility: r.visibility,
            is_essential: r.is_essential,
            sensitive: r.sensitive,
            sensitive_effective: sensitiveOf(r, kind),
            confirm_to_read: confirm,
            owner_member_id: r.owner_member_id,
            tags: r.tags,
            updated_at: r.updated_at.toISOString(),
            notes_updated_at: r.notes_updated_at?.toISOString() ?? null,
            deleted_at: r.deleted_at?.toISOString() ?? null,
          };
        }),
        truncated: rows.length > limit,
      };
    });
  }

  /**
   * GET /documents sorted by a column (Phase 6, R2): the Documents table.
   * What the caller may see, as every list of documents gives it, filtered,
   * sorted and a page at a time (table.ts); with how many there are in all,
   * and the collections each is in.
   */
  async table(p: Principal, q: ListQuery & { sort: DocumentSort }): Promise<DocumentPage> {
    return withPrincipal(this.db, p, (trx) =>
      documentTable(trx, p, q, (rows) => this.listed(trx, p, rows), this.cursorKey),
    );
  }

  /**
   * GET /tags (tags.ts): the tags on what the caller can see, each counted,
   * most used first — or, `sort: 'recent'`, most recently put on one first.
   */
  async tags(
    p: Principal,
    q: { q?: string | undefined; limit?: number | undefined; sort?: TagSort | undefined },
  ): Promise<TagView[]> {
    return listTags(this.db, p, q);
  }

  /** POST /tags/rename (0.9.0, T1, tags.ts): on the documents the caller may change. */
  async renameTag(
    p: Principal,
    input: { from: string; to: string; merge?: boolean | undefined },
    meta: RequestMeta,
  ): Promise<TagChangeResult> {
    return renameTag(this.db, p, input, meta);
  }

  /** POST /tags/delete (0.9.0, T1, tags.ts): off the documents the caller may change. */
  async deleteTag(
    p: Principal,
    input: { tag: string },
    meta: RequestMeta,
  ): Promise<TagChangeResult> {
    return deleteTag(this.db, p, input, meta);
  }

  /**
   * GET /issuers: who issued the household's documents, as far as the
   * caller can see them — the filter chips, and the card's "the household's
   * previous issuers first" (0.4.10). An issuer is as telling as a title, so
   * the rule is exactly the one tags() keeps: an issuer seen only on
   * somebody else's Only me or Adults only document is not there, and does
   * not count. One spelling per issuer, the one used most: one issuer by its
   * key and the household's "Same as" list since 0.9.0-dev.91, so a chip
   * counts what its Who issued it filter lists.
   */
  async issuers(
    p: Principal,
    f: {
      q?: string | undefined;
      type_key?: string | undefined;
      member_id?: string | undefined;
      category?: string | undefined;
    },
  ): Promise<IssuerCount[]> {
    return withPrincipal(this.db, p, async (trx) =>
      (await this.knownIssuers(trx, p, f))
        // For a type, only who has issued that type before: a passport card
        // offering "From Barclays?" helps nobody.
        .filter((k) => !f.type_key || (k.typeKeys ?? []).includes(f.type_key))
        .map((k) => ({ issued_by: k.value, count: k.count })),
    );
  }

  private async knownIssuers(
    trx: Db,
    p: Principal,
    f: {
      q?: string | undefined;
      type_key?: string | undefined;
      member_id?: string | undefined;
      category?: string | undefined;
    },
  ): Promise<KnownIssuer[]> {
    const prefix = f.q?.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
    const r = await sql<{ value: string; count: number; type_keys: string[]; for_type: number }>`
      select mode() within group (order by d.issued_by) as value,
             count(*)::int as count,
             array_remove(array_agg(distinct d.type_key), null) as type_keys,
             count(*) filter (where d.type_key = ${f.type_key ?? null})::int as for_type
        from document d
       where d.deleted_at is null
         and d.issued_by is not null
         and (d.visibility = 'household'
           or (d.visibility = 'adults' and ${p.seesAdults})
           or (d.visibility = 'private' and d.owner_member_id = ${p.memberId}::uuid))
         ${f.member_id ? sql`and d.owner_member_id = ${f.member_id}::uuid` : sql``}
         ${f.category ? sql`and d.category = ${f.category}` : sql``}
         ${prefix ? sql`and d.issued_by ilike ${`${prefix}%`}` : sql``}
       -- One issuer by its key and the household's "Same as" list (0.9.0-dev.91),
       -- so a chip counts what its filter lists; as written where it has no key.
       group by coalesce(
         (select ia.to_key from issuer_alias ia
           where ia.household_id = d.household_id and ia.from_key = d.issuer_key),
         d.issuer_key, lower(btrim(d.issued_by)))
       order by for_type desc, count desc, value
       limit 50`.execute(trx);
    return r.rows.map((row) => ({ value: row.value, count: row.count, typeKeys: row.type_keys }));
  }

  /**
   * GET /documents/{id}/issuer-suggestions: who probably issued it, going
   * by the words on its latest pages and the household's own issuers —
   * offered as a question ("From Barclays?"), never filled in (0.4.10).
   * Worked out now, in memory, and never kept: a private document's text is
   * opened only here, in its owner's own request, as the second search pass
   * opens it. 'pending' while the pages have not been read yet.
   */
  async issuerSuggestions(p: Principal, id: string): Promise<IssuerSuggestions> {
    this.canWrite(p);
    return withPrincipal(this.db, p, async (trx) => {
      const doc = await this.fetch(trx, p, id);
      this.mustOwnIfTeen(p, doc);
      const read = await this.pagesText(trx, p, doc);
      if (read.state !== 'ready') return { state: read.state, items: [] };
      const { text } = read;

      const known = await this.knownIssuers(trx, p, { type_key: doc.type_key ?? undefined });
      // Whose name is on the letter is never who sent it.
      const members = await trx.selectFrom('member').select('display_name').execute();
      const household = await trx
        .selectFrom('household')
        .select('name')
        .where('id', '=', p.householdId)
        .executeTakeFirst();
      const people = [
        ...members.map((m) => m.display_name),
        ...(household ? [household.name] : []),
      ];
      const found = issuerCandidates(text.slice(0, 60_000), {
        known,
        typeKey: doc.type_key,
        people,
      });
      return {
        state: 'ready',
        items: found.map((c) => ({
          value: c.value,
          source: c.source === 'page' ? 'page' : 'known',
        })),
      };
    });
  }

  /**
   * GET /documents/{id}/suggestions (5.37): what its pages propose for the
   * fields it has no value for — its kind, whose it is, its dates, its
   * number and who issued it — each with a confidence, by `proposeDetails`,
   * from the household's kinds, the family's names and the issuers the
   * caller can see. Offered, never filled in (A44): nothing is written, and
   * nothing is kept — not the text, not the proposal — and neither is ever
   * logged. Only for whoever may change the document: a viewer, limited or
   * not, and a guest are refused as for any edit, and a teen is answered
   * only for their own. 'pending' while the pages are being read.
   *
   * The proposal is made on the proposal thread, after the transaction
   * (N537P-01): a page that takes longer than its deadline, or finds the
   * thread busy, is answered 'unavailable' — never a 500 — and the API
   * answers everybody else meanwhile.
   */
  async detailSuggestions(p: Principal, id: string): Promise<DetailSuggestions> {
    this.canWrite(p);
    const asked = await withPrincipal(
      this.db,
      p,
      async (
        trx,
      ): Promise<
        | {
            state: 'ready';
            text: string;
            versionId: string;
            ctx: ProposalContext;
            renewal: ProposalContext | null;
            held: RenewalField[];
          }
        | { state: 'pending' | 'unavailable' }
      > => {
        const doc = await this.fetch(trx, p, id);
        this.mustOwnIfTeen(p, doc);
        const read = await this.pagesText(trx, p, doc);
        if (read.state !== 'ready') return { state: read.state };

        // The household's kinds as it keeps them now; a hidden one is never proposed.
        const kinds = await trx
          .selectFrom('effective_document_type')
          .selectAll()
          .where('deleted_at', 'is', null)
          .execute();
        // The family by the names the household knows them by: never a guest,
        // who owns no document (5.34).
        const family = await trx
          .selectFrom('member')
          .select(['id', 'display_name'])
          .where('kind', '=', 'family')
          .execute();
        const household = await trx
          .selectFrom('household')
          .select('name')
          .where('id', '=', p.householdId)
          .executeTakeFirst();
        const profile = await trx
          .selectFrom('household_profile')
          .select('country')
          .where('household_id', '=', p.householdId)
          .executeTakeFirst();
        const day = (on: string | null, precision: string | null): DateValue | null =>
          on
            ? { date: isoDate(on) as string, precision: precision as DateValue['precision'] }
            : null;
        const ctx: ProposalContext = {
          types: kinds.map(typeView),
          people: family.map((m) => ({ id: m.id, name: m.display_name })),
          issuers: await this.knownIssuers(trx, p, { type_key: doc.type_key ?? undefined }),
          household: household?.name ?? null,
          current: {
            type_key: doc.type_key,
            owner_member_id: doc.owner_member_id,
            issued: day(doc.issued_on, doc.issued_precision),
            expires: day(doc.expires_on, doc.expires_precision),
            identifier: doc.identifier,
            issued_by: doc.issued_by,
          },
          // 03/04/2031 as the household writes dates: the US month first.
          dateOrder: householdDateOrder(profile?.country),
        };
        // A version after the first (0.9.0): its pages read again for the
        // fields a renewal changes, whatever the document holds now — only
        // those it has a value for; an empty one is the proposal's.
        const held = RENEWAL_FIELDS.filter((f) => {
          const v = ctx.current?.[f];
          return v !== null && v !== undefined && (typeof v !== 'string' || v.trim() !== '');
        });
        const renewal =
          read.versionNo > 1 && held.length > 0
            ? {
                ...ctx,
                current: {
                  type_key: doc.type_key,
                  owner_member_id: doc.owner_member_id,
                },
              }
            : null;
        return {
          state: 'ready',
          text: read.text,
          versionId: read.versionId,
          ctx,
          renewal,
          held: [...held],
        };
      },
    );
    if (asked.state !== 'ready') return { state: asked.state, version_id: null, proposal: {} };
    const proposal = await this.proposals.propose(asked.text, asked.ctx);
    if (!proposal) return { state: 'unavailable', version_id: null, proposal: {} };
    let renewal: DetailProposal | undefined;
    if (asked.renewal) {
      const read = await this.proposals.propose(asked.text, asked.renewal);
      if (read) {
        renewal = {};
        for (const f of asked.held) if (read[f]) Object.assign(renewal, { [f]: read[f] });
      }
    }
    return {
      state: 'ready',
      version_id: asked.versionId,
      proposal,
      ...(renewal ? { renewal } : {}),
    };
  }

  /**
   * The words on a document's newest version, for this request alone: from
   * the search index, or — an Only me document's — opened under its
   * owner's key, only ever in its owner's own request, as the second search
   * pass opens them (2.5). Never kept opened. 'pending' while the worker
   * has not read the pages yet; 'unavailable' when there is nothing to read.
   */
  private async pagesText(
    trx: Db,
    p: Principal,
    doc: DocRow,
  ): Promise<
    | { state: 'ready'; text: string; versionId: string; versionNo: number }
    | { state: 'pending' | 'unavailable' }
  > {
    const version = await trx
      .selectFrom('document_version')
      .select(['id', 'version_no', 'ocr_status', 'wrapped_by_scope'])
      .where('document_id', '=', doc.id)
      .orderBy('version_no', 'desc')
      .executeTakeFirst();
    if (!version) return { state: 'unavailable' };
    let text: string | null = null;
    if (doc.visibility === 'private') {
      // Its owner's, and nobody else's, whatever let them this far.
      if (doc.owner_member_id !== p.memberId) throw notFound();
      const sealed = await trx
        .selectFrom('document_text_sealed')
        .select('content_cipher')
        .where('version_id', '=', version.id)
        .executeTakeFirst();
      if (sealed) {
        const key = await this.keys.unwrapById(trx, version.wrapped_by_scope);
        text = openSealedText(key, sealed.content_cipher);
      }
    } else {
      const plain = await trx
        .selectFrom('document_text')
        .select('content')
        .where('version_id', '=', version.id)
        .executeTakeFirst();
      text = plain?.content ?? null;
    }
    if (text === null)
      return { state: version.ocr_status === 'pending' ? 'pending' : 'unavailable' };
    return {
      state: 'ready',
      text: text.slice(0, PAGES_TEXT_MAX),
      versionId: version.id,
      versionNo: version.version_no,
    };
  }

  /** Counts by member and by category, for the home screen tiles (ORG-02). */
  async counts(p: Principal) {
    return withPrincipal(this.db, p, async (trx) => {
      const base = trx
        .selectFrom('document')
        .where(readDocument(p, 'document'))
        .where('deleted_at', 'is', null);
      const byMember = await base
        .select(['owner_member_id', sql<number>`count(*)::int`.as('count')])
        .groupBy('owner_member_id')
        .execute();
      const byCategory = await base
        .select(['category', sql<number>`count(*)::int`.as('count')])
        .groupBy('category')
        .execute();
      return {
        by_member: byMember.map((r) => ({ member_id: r.owner_member_id, count: r.count })),
        by_category: byCategory.map((r) => ({ category: r.category, count: r.count })),
      };
    });
  }

  // ---------------------------------------------------------------- versions

  async versions(p: Principal, documentId: string): Promise<VersionView[]> {
    return withPrincipal(this.db, p, async (trx) => {
      const doc = await this.fetchToRead(trx, p, documentId, true);
      // Who added each version, by the name the household knows them by
      // (5.1) — on the activity log's terms: a viewer, an outsider, is not
      // told what the family has been doing. Somebody whose sign-in was
      // taken away is still named (former_account_id); somebody who has
      // left the household is not.
      const named = allows(p, 'audit.read');
      const rows = await trx
        .selectFrom('document_version')
        .leftJoin('account_household', (j) =>
          j
            .onRef('account_household.account_id', '=', 'document_version.uploaded_by')
            .on('account_household.household_id', '=', p.householdId),
        )
        .leftJoin('member', 'member.id', 'account_household.member_id')
        .leftJoin('member as former', (j) =>
          j
            .onRef('former.former_account_id', '=', 'document_version.uploaded_by')
            .on('former.household_id', '=', p.householdId),
        )
        // A version that came in through a request (5.23), as the reader is
        // given the file it was and its request: the request's reviewers
        // alone (0044, 0047). Anybody else is told who filed it.
        .leftJoin('incoming_file', 'incoming_file.version_id', 'document_version.id')
        .leftJoin('upload_request', 'upload_request.id', 'incoming_file.request_id')
        .selectAll('document_version')
        .select([
          'member.display_name as uploaded_by_name',
          'former.display_name as former_name',
          'upload_request.id as request_id',
          'upload_request.recipient_label as request_label',
          // Its request removed once it had ended (0106, RQ): the file
          // keeps whom it was for.
          'incoming_file.request_removed_at',
          'incoming_file.request_label as kept_request_label',
        ])
        .where('document_version.document_id', '=', documentId)
        .orderBy('document_version.version_no', 'desc')
        .execute();
      // A version a connected app acting as itself added (0.9.0, APP8): the
      // app, by its name and nothing else of it, is who added it.
      const appIds = [
        ...new Set(rows.flatMap((r) => (r.uploaded_by_app ? [r.uploaded_by_app] : []))),
      ];
      const appNames = new Map(
        appIds.length === 0
          ? []
          : (
              await sql<{ id: string; name: string }>`
                select id, name from connected_app_names(${appIds}::uuid[])`.execute(trx)
            ).rows.map((a) => [a.id, a.name] as const),
      );
      // Each older version's own details (0.9.0, 0083), as the document's
      // are given: an Only me one's kind's details opened only in its
      // owner's own request — nobody else is given that document at all.
      // Its owner's, or its person's caregiver's (H1b): a paper's details
      // are the paper's. Nobody else is given an Only me document at all.
      const own = doc.visibility === 'private';
      const key =
        own && rows.some((r) => r.extra_sealed !== null)
          ? (
              await this.keys.unwrap(trx, {
                householdId: p.householdId,
                kind: 'member',
                memberId: doc.owner_member_id,
              })
            ).key
          : null;
      return rows.map((r, i) => ({
        ...versionView(r),
        uploaded_by_name: !named
          ? null
          : r.uploaded_by_app
            ? (appNames.get(r.uploaded_by_app) ?? null)
            : (r.uploaded_by_name ?? r.former_name ?? null),
        ...(r.uploaded_by_app ? { uploaded_by_app: true } : {}),
        sent_through: !named
          ? null
          : r.request_id
            ? sentThroughWords(r.request_label)
            : r.request_removed_at
              ? sentThroughWords(r.kept_request_label)
              : null,
        details: r.details_kept_at
          ? {
              issued: dateValueOf(r.issued_on, r.issued_precision),
              expires: dateValueOf(r.expires_on, r.expires_precision),
              identifier: r.identifier,
              issued_by: r.issued_by,
              extra:
                doc.visibility === 'private'
                  ? own
                    ? // Anything private.seal has not reached yet (a restore), as it is.
                      {
                        ...(key ? openVersionExtra(key, r.id, r.extra_sealed) : {}),
                        ...extraOf(r.extra),
                      }
                    : {}
                  : extraOf(r.extra),
              kept_at: r.details_kept_at.toISOString(),
            }
          : null,
        // The current version's are the document's; an older one's were
        // kept from 0.9.0 on, and nothing is guessed for one before.
        details_kept: i === 0 || r.details_kept_at !== null,
        details_unconfirmed: r.details_unconfirmed,
      }));
    });
  }

  /**
   * Adds a version to a document: sniffs the type, encrypts under a fresh
   * file key wrapped by the document's scope key, stores, records. A retry
   * with the same Idempotency-Key returns the version the first try made.
   */
  async upload(
    p: Principal,
    documentId: string,
    input: UploadInput,
    meta: RequestMeta,
  ): Promise<VersionView> {
    return (await this.accept(p, { kind: 'version', documentId }, input, meta)).version;
  }

  /**
   * CAP-05: one file in, one document out, with the card's details if they
   * were sent (0.4.9), or as Needs info if not. The document and its first
   * version are made together, at the commit, so an upload that fails
   * leaves no empty document behind (CAP-13), and the file is wrapped for
   * the people the details say from its first byte.
   */
  async capture(
    p: Principal,
    input: UploadInput,
    meta: RequestMeta,
    metadata?: CaptureMetadata,
  ): Promise<{ document_id: string; version_id: string; replayed: boolean }> {
    const target: UploadTarget = metadata ? { kind: 'capture', metadata } : { kind: 'capture' };
    const { version, replayed } = await this.accept(p, target, input, meta);
    return { document_id: version.document_id, version_id: version.id, replayed };
  }

  /**
   * Every upload, a capture or a new version, is reserve-then-commit on its
   * Idempotency-Key:
   *
   *  1. Claim, under a lock on the key: a pending row naming the account,
   *     the kind of request, the document and a nonce for this try. A key
   *     that is done is answered with what it made, but only to the account
   *     that made it, for the same request, while they can still see it;
   *     any other use of the key is refused without saying what it made. A
   *     key pending for less than 15 minutes is another try still running.
   *  2. Stream the bytes, encrypted, to a temporary object for this try.
   *  3. Commit, in one transaction: the claim is still this try's, the
   *     document (for a capture) and the version are made, the key is done.
   *
   * A try that fails deletes its temporary object and its claim, so the
   * same key works again and nothing is left behind.
   */
  async accept(
    p: Principal,
    target: UploadTarget,
    input: UploadInput,
    meta: RequestMeta,
  ): Promise<{ version: VersionView; replayed: boolean }> {
    this.canWrite(p);
    if (!UUID.test(input.idempotencyKey)) {
      throw new ApiError(
        422,
        'validation_failed',
        'Idempotency-Key must be a UUID, written like 123e4567-e89b-42d3-a456-426614174000.',
      );
    }
    const claimed = await this.claim(p, target, input.idempotencyKey);
    if ('replay' in claimed) return { version: claimed.replay, replayed: true };
    const c = claimed;

    // The real type is detected from the bytes as they flow (CAP-03), and
    // the plaintext hash is computed on the way in; the adapter verifies
    // the ciphertext on the way out.
    // A health record kept as it is too (0.9.0, H5): a person adds it here.
    const sniffer = sniffStream(input.mime, input.filename, { records: true });
    const plainHash = createHash('sha256');
    let plainBytes = 0;
    const counted = new PassThrough();
    counted.on('data', (chunk: Buffer) => {
      plainHash.update(chunk);
      plainBytes += chunk.length;
      if (plainBytes > this.maxUploadBytes) counted.destroy(tooLarge());
    });
    const enc = new EncryptStream(c.fileKey);

    let put;
    let mime: string;
    let ext: string;
    const storing = c.adapter.put(c.tempKey, enc);
    const flowing = pipeline(input.stream, sniffer.stream, counted, enc);
    try {
      const [stored, , detected] = await Promise.all([storing, flowing, sniffer.detected]);
      put = stored;
      ({ mime, ext } = detected);
      // Cut off at the size limit on the way in: what arrived is not the file.
      if (input.truncated?.()) throw tooLarge();
      await input.finished?.();
    } catch (err) {
      // Stop the bytes and let the write finish failing before cleaning up:
      // a refusal that comes early (a type the vault does not take) would
      // otherwise leave a temporary object written after it was deleted.
      enc.destroy();
      await Promise.allSettled([storing, flowing]);
      await this.release(p, c);
      if (err instanceof ApiError) throw err;
      throw storageUnreachable((err as Error).message);
    }
    const sha256 = plainHash.digest();

    const moved: { to: string | null } = { to: null };
    let version: VersionView;
    try {
      version = await withPrincipal(this.db, p, async (trx) => {
        await lockKey(trx, p.householdId, c.key);
        const still = await trx
          .selectFrom('upload_idempotency')
          .select('idempotency_key')
          .where('idempotency_key', '=', c.key)
          .where('state', '=', 'pending')
          .where('claim_nonce', '=', c.nonce)
          .executeTakeFirst();
        // Another try took the key over while this one was slow: it wins.
        if (!still) throw uploadInProgress();

        const row = await this.commitFiling(
          trx,
          p,
          {
            documentId: c.documentId,
            values: target.kind === 'capture' ? c.values : null,
            details: c.details,
            scope: c.scope,
            vaultId: c.vaultId,
            fileKeyWrapped: c.fileKeyWrapped,
            scopeKeyId: c.scopeKeyId,
            // A record ends as what it is (the H5 review): invoice.html kept as XML is invoice.xml.
            filename: recordFileName(input.filename, mime),
            mime,
            ext,
            bytes: plainBytes,
            sha256,
            cipherBytes: put.bytes,
            cipherSha256: Buffer.from(put.sha256, 'hex'),
            place: async (to) => {
              moved.to = to;
              return moveObject(c.adapter, c.tempKey, to);
            },
          },
          meta,
        );
        await trx
          .updateTable('upload_idempotency')
          .set({
            state: 'done',
            document_id: c.documentId,
            version_id: row.id,
            temp_key: null,
            temp_vault_id: null,
          })
          .where('idempotency_key', '=', c.key)
          .execute();
        return versionView(row);
      });
    } catch (err) {
      await this.release(p, c, moved.to);
      throw err;
    }

    // Enrichment runs after the version is committed and visible. A queue
    // hiccup must not fail an upload that is already safely stored.
    await this.enqueue('version.process', {
      household_id: p.householdId,
      version_id: version.id,
    }).catch(() => undefined);
    return { version, replayed: false };
  }

  /**
   * The commit every file goes through on its way in: an upload's (above)
   * and, since 5.23, a file sent through a request and filed by its
   * reviewer (`fileIncoming`). In the caller's transaction: the document is
   * made (a capture's details, as checked) or, for a new version, locked
   * and asked again — still there, still the caller's to see and change,
   * still wrapped for the same people; then its version is numbered, its
   * object put where versions are kept, and both written down. What may
   * need saying about the object if the transaction fails is the caller's.
   */
  private async commitFiling(
    trx: Db,
    p: Principal,
    f: Filing,
    meta: RequestMeta,
  ): Promise<Selectable<Schema['document_version']>> {
    // The document as it is, for a new version: its details are the
    // outgoing version's, frozen onto it below (0083).
    let now: DocRow | null = null;
    if (f.values === null) {
      // The document's row, locked before anything is read from it:
      // version numbers, and who it is wrapped for, cannot change under
      // this commit. Making it private takes the same lock (visibility.ts).
      await trx
        .selectFrom('document')
        .select('id')
        .where('id', '=', f.documentId)
        .forUpdate()
        .execute();
      // The file was encrypted for the document as it was when the
      // upload began. If it has since been made private, or moved to
      // somebody else, that key is the wrong one — and the uploader may
      // no longer be allowed to see it at all. Ask again, under the lock.
      now = await this.fetch(trx, p, f.documentId);
      this.mustOwnIfTeen(p, now);
      // Made a note while the file came (it cannot be: 0078 holds it too).
      if (now.type_key === NOTE_KIND) throw noFileOnNote();
      const is = scopeFor(now, p.householdId);
      if (f.scope.kind !== is.kind || f.scope.memberId !== is.memberId) {
        throw new ApiError(
          409,
          'document_changed',
          'This document’s visibility changed while the file was uploading. Try again.',
          { retriable: true },
        );
      }
    } else {
      if ((f.values as Record<string, unknown>).type_key === NOTE_KIND) throw noFileOnNote();
      // Filed with a note, plain or sealed: whoever filed it wrote it, as
      // this commit's clock has it (5.35) — the claim's ran earlier.
      const noted =
        (f.values as Record<string, unknown>).notes != null ||
        (f.values as Record<string, unknown>).notes_sealed != null;
      const row = await trx
        .insertInto('document')
        .values({
          id: f.documentId,
          household_id: p.householdId,
          // Whoever filed it, never null: 5.24's "removable at once" asks it.
          created_by: p.accountId,
          updated_by: p.accountId,
          ...f.values,
          ...(noted ? noteStamp(p) : {}),
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      await this.reminders?.regenerateDerived(trx, p.householdId, row.id, {
        details: f.details,
      });
      await this.toldPrivate(trx, p, row);
      await appendAudit(trx, {
        householdId: p.householdId,
        actorAccountId: p.accountId,
        action: 'document.created',
        objectType: 'document',
        objectId: row.id,
        detail: { title: row.title, type_key: row.type_key, ...f.createdDetail },
        ip: meta.ip,
      });
    }

    const last = await trx
      .selectFrom('document_version')
      .select(sql<number>`coalesce(max(version_no), 0)`.as('n'))
      .where('document_id', '=', f.documentId)
      .executeTakeFirstOrThrow();
    const versionNo = Number(last.n) + 1;
    // The version it replaces keeps its own details, as they are now (0.9.0).
    if (versionNo > 1 && now) await this.freezeOutgoing(trx, p.householdId, now);
    const storageKey = await f.place(
      objectKey({
        householdId: p.householdId,
        documentId: f.documentId,
        versionNo,
        name: randomBytes(8).toString('hex'),
        ext: f.ext,
      }),
    );

    const row = await trx
      .insertInto('document_version')
      .values({
        household_id: p.householdId,
        document_id: f.documentId,
        version_no: versionNo,
        filename: f.filename,
        mime: f.mime,
        byte_size: f.bytes,
        sha256: f.sha256,
        cipher_bytes: f.cipherBytes,
        cipher_sha256: f.cipherSha256,
        storage_key: storageKey,
        vault_id: f.vaultId,
        file_key_wrapped: f.fileKeyWrapped,
        wrapped_by_scope: f.scopeKeyId,
        // A connected app acting as itself (APP8) is its uploader: no person.
        uploaded_by: f.uploadedByApp ? null : p.accountId,
        uploaded_by_app: f.uploadedByApp ?? null,
        // Starting from the version before's details, until somebody
        // confirms them for this one (0.9.0, 0083).
        details_unconfirmed: versionNo > 1,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    await trx
      .updateTable('document')
      .set({ updated_at: new Date(), updated_by: p.accountId })
      .where('id', '=', f.documentId)
      .execute();
    // REM-08: the user renewed and scanned it; do not also ask them to
    // dismiss a notification.
    if (versionNo > 1)
      await this.reminders?.resolveOpen(trx, p.householdId, f.documentId, p.accountId);
    await appendAudit(trx, {
      householdId: p.householdId,
      actorAccountId: p.accountId,
      action: 'document.version_added',
      objectType: 'document',
      objectId: f.documentId,
      // Filed automatically from an app (APP4): its first file is said with it.
      detail: { version_no: versionNo, mime: f.mime, bytes: f.bytes, ...f.createdDetail },
      ip: meta.ip,
    });
    return row;
  }

  /**
   * The version a new one replaces keeps its own details (0.9.0, 0083): the
   * document's dates, number, issuer and kind's details as they are, frozen
   * onto it — an Only me document's kind's details sealed under its owner's
   * key, bound to the version, as the document's are. The document's row
   * stays the current version's. Its "Use these" can no longer be undone.
   */
  private async freezeOutgoing(trx: Db, householdId: string, doc: DocRow): Promise<void> {
    const outgoing = await trx
      .selectFrom('document_version')
      .select(['id', 'details_kept_at'])
      .where('document_id', '=', doc.id)
      .orderBy('version_no', 'desc')
      .limit(1)
      .executeTakeFirst();
    if (!outgoing || outgoing.details_kept_at !== null) return;
    let kept: { extra: string; extra_sealed: Buffer | null };
    if (doc.visibility === 'private') {
      const open = await this.openRow(trx, householdId, doc);
      const key = await this.keys.unwrap(trx, {
        householdId,
        kind: 'member',
        memberId: doc.owner_member_id,
      });
      kept = { extra: '{}', extra_sealed: sealVersionExtra(key.key, outgoing.id, open.extra) };
    } else {
      kept = { extra: JSON.stringify(extraOf(doc.extra)), extra_sealed: null };
    }
    await trx
      .updateTable('document_version')
      .set({
        details_kept_at: new Date(),
        issued_on: doc.issued_on,
        issued_precision: doc.issued_precision,
        expires_on: doc.expires_on,
        expires_precision: doc.expires_precision,
        identifier: doc.identifier,
        issued_by: doc.issued_by,
        ...kept,
        renewal_prior: null,
        renewal_undo_until: null,
      })
      .where('id', '=', outgoing.id)
      .execute();
  }

  /**
   * The newest version the current one again (0.9.0, 0083), when the one
   * after it was taken back (a batch's Undo, S1): its details are the
   * document's again, put back by that Undo, so none are kept on it.
   */
  async currentAgain(trx: Db, documentId: string): Promise<void> {
    await trx
      .updateTable('document_version')
      .set({
        details_kept_at: null,
        issued_on: null,
        issued_precision: null,
        expires_on: null,
        expires_precision: null,
        identifier: null,
        issued_by: null,
        extra: '{}',
        extra_sealed: null,
      })
      .where('id', '=', (eb) =>
        eb
          .selectFrom('document_version')
          .select('id')
          .where('document_id', '=', documentId)
          .orderBy('version_no', 'desc')
          .limit(1),
      )
      .execute();
  }

  /**
   * Files a file sent through a request (5.23), in the reviewer's own
   * transaction, through the commit every upload goes through: as a new
   * document, its details checked as a capture's are (the person, the kind,
   * Only me for one's own only), or as a new version of a document the
   * reviewer may see and change — as adding a version asks, a teen's own
   * only. The file is never encrypted again: its key is unwrapped from the
   * key it came in under and wrapped for the document, as a visibility
   * change rewraps a version's (visibility.ts), and its object copied to
   * where versions are kept, checked against what was stored. The copy is
   * named in `placed`, for the caller to remove if its transaction fails.
   * The version's OCR, page count and previews are the caller's to queue,
   * once it has committed.
   */
  async fileIncoming(
    trx: Db,
    p: Principal,
    input: {
      target:
        | {
            kind: 'capture';
            metadata: CaptureMetadata;
            /**
             * The folder it came from, as its batch's item kept it (0.9.0,
             * C4): kept on the new document. None for a request's file.
             */
            sourceFolder?: string | null;
            /**
             * More for its line in the activity log: filed automatically
             * from a connected app (APP4), `{ app, app_id, auto: true }`.
             */
            auditDetail?: Record<string, unknown>;
          }
        | { kind: 'version'; documentId: string };
      /** The connected app whose file this is, when it acted as itself (APP8). */
      uploadedByApp?: string | null;
      file: {
        filename: string;
        mime: string;
        bytes: number;
        sha256: Buffer;
        cipherBytes: number;
        cipherSha256: Buffer;
        storageKey: string;
        vaultId: string;
        fileKey: Buffer;
      };
      placed: { key: string | null };
    },
    meta: RequestMeta,
  ): Promise<Selectable<Schema['document_version']>> {
    this.canWrite(p);
    const { target, file } = input;
    const ext = ACCEPTED[file.mime];
    if (!ext)
      throw new ApiError(415, 'unsupported_type', 'That kind of file cannot be filed here.');
    let documentId: string;
    let scope: ReturnType<typeof scopeFor>;
    let values: Record<string, never> | null = null;
    if (target.kind === 'version') {
      // A document the caller cannot see is not there; one in the Trash
      // takes no new version, as an upload's.
      const doc = await this.fetch(trx, p, target.documentId);
      this.mustOwnIfTeen(p, doc);
      if (doc.type_key === NOTE_KIND) throw noFileOnNote();
      documentId = doc.id;
      scope = scopeFor(doc, p.householdId);
    } else {
      documentId = randomUUID();
      values = await this.captureColumns(trx, p, target.metadata);
      // Where it came from (C4): the household's own filing, kept as the
      // item had it; only by whoever sees where originals are kept.
      if (target.sourceFolder && seesLocation(p.role)) {
        values = { ...values, source_folder: target.sourceFolder } as Record<
          string,
          unknown
        > as Record<string, never>;
      }
      scope = scopeFor(
        {
          visibility: (values.visibility as Visibility | undefined) ?? 'household',
          owner_member_id: (values.owner_member_id as string | null | undefined) ?? null,
        },
        p.householdId,
      );
    }
    const scopeKey = await this.keys.unwrap(trx, scope);
    let details: Record<string, unknown> | undefined;
    if (values && scope.kind === 'member') {
      // Only me from its first moment, its notes and details too (0.5.8).
      details = extraOf(values.extra);
      values = {
        ...values,
        ...sealedColumns(scopeKey.key, documentId, {
          notes: (values.notes as string | null | undefined) ?? null,
          extra: details,
        }),
      } as Record<string, unknown> as Record<string, never>;
    }
    const adapter = await this.vaults.adapterById(trx, file.vaultId);
    return this.commitFiling(
      trx,
      p,
      {
        documentId,
        values,
        details,
        ...(target.kind === 'capture' && target.auditDetail
          ? { createdDetail: target.auditDetail }
          : {}),
        uploadedByApp: input.uploadedByApp ?? null,
        scope,
        vaultId: file.vaultId,
        fileKeyWrapped: wrapKey(file.fileKey, scopeKey.key, `version:${documentId}`),
        scopeKeyId: scopeKey.id,
        filename: file.filename,
        mime: file.mime,
        ext,
        bytes: file.bytes,
        sha256: file.sha256,
        cipherBytes: file.cipherBytes,
        cipherSha256: file.cipherSha256,
        place: async (to) => {
          input.placed.key = to;
          const put = await adapter.put(to, await adapter.get(file.storageKey));
          // The bytes kept are the bytes that came in, or nothing is filed.
          if (put.sha256 !== file.cipherSha256.toString('hex')) {
            throw storageUnreachable('the copy of a file sent in did not match what was stored');
          }
          return to;
        },
      },
      meta,
    );
  }

  /** Step 1 of accept(): the key is this try's, or it is answered or refused. */
  private async claim(
    p: Principal,
    target: UploadTarget,
    key: string,
  ): Promise<{ replay: VersionView } | Claim> {
    const nonce = randomUUID();
    // A stale try's temporary object, deleted once the takeover is committed.
    const leftovers: { key: string; vaultId: string }[] = [];
    const out = await withPrincipal(this.db, p, async (trx) => {
      await lockKey(trx, p.householdId, key);
      // A document the caller cannot see is not there, whatever the key.
      const doc = target.kind === 'version' ? await this.fetch(trx, p, target.documentId) : null;
      // A note keeps no file (0.9.0, N1): refused before a byte is read.
      if (doc?.type_key === NOTE_KIND) throw noFileOnNote();
      const row = await trx
        .selectFrom('upload_idempotency')
        .selectAll()
        .where('idempotency_key', '=', key)
        .executeTakeFirst();
      if (row) {
        const same =
          row.account_id === p.accountId &&
          row.request_kind === target.kind &&
          (target.kind === 'capture' || row.document_id === target.documentId);
        if (!same) throw keyReused();
        if (row.state === 'done') {
          const visible = await this.fetch(trx, p, row.document_id as string).then(
            () => true,
            () => false,
          );
          if (!visible) throw keyReused();
          const v = await trx
            .selectFrom('document_version')
            .selectAll()
            .where('id', '=', row.version_id as string)
            .executeTakeFirstOrThrow();
          return { replay: versionView(v) };
        }
        if (Date.now() - row.claimed_at.getTime() < CLAIM_FRESH_MS) throw uploadInProgress();
        if (row.temp_key && row.temp_vault_id) {
          leftovers.push({ key: row.temp_key, vaultId: row.temp_vault_id });
        }
      }

      // What the bytes will be encrypted for.
      let documentId: string;
      let scope: ReturnType<typeof scopeFor>;
      let values: Record<string, never> = {};
      if (doc) {
        // A new copy replaces the document and settles its reminders, which
        // is changing it: a teen may do that to their own documents only.
        this.mustOwnIfTeen(p, doc);
        documentId = doc.id;
        scope = scopeFor(doc, p.householdId);
      } else {
        // The id is minted now, so the file key is wrapped for it.
        documentId = randomUUID();
        values = await this.captureColumns(
          trx,
          p,
          target.kind === 'capture' ? (target.metadata ?? {}) : {},
        );
        scope = scopeFor(
          {
            visibility: (values.visibility as Visibility | undefined) ?? 'household',
            owner_member_id: (values.owner_member_id as string | null | undefined) ?? null,
          },
          p.householdId,
        );
      }
      const active = await this.vaults.activeAdapter(trx, p.householdId);
      const scopeKey = await this.keys.unwrap(trx, scope);
      let details: Record<string, unknown> | undefined;
      if (!doc && scope.kind === 'member') {
        // Only me from its first byte, its notes and details too (0.5.8):
        // sealed under the key its file is wrapped with, its owner's. The
        // details as sent go on in this try's memory, for its reminders.
        details = extraOf(values.extra);
        values = {
          ...values,
          ...sealedColumns(scopeKey.key, documentId, {
            notes: (values.notes as string | null | undefined) ?? null,
            extra: details,
          }),
        } as Record<string, unknown> as Record<string, never>;
      }
      const fileKey = newKey();
      const tempKey = `${p.householdId}/${documentId}/incoming/${key.toLowerCase()}.${nonce}.enc`;
      const claimRow = {
        account_id: p.accountId,
        state: 'pending' as const,
        request_kind: target.kind,
        document_id: target.kind === 'version' ? documentId : null,
        version_id: null,
        claim_nonce: nonce,
        claimed_at: new Date(),
        temp_key: tempKey,
        temp_vault_id: active.vaultId,
      };
      // Taking over a stale claim: the nightly sweep may have deleted it
      // meanwhile, in which case it is simply made again.
      const taken = row
        ? await trx
            .updateTable('upload_idempotency')
            .set(claimRow)
            .where('idempotency_key', '=', key)
            .executeTakeFirst()
        : null;
      if (!taken || Number(taken.numUpdatedRows) === 0) {
        await trx
          .insertInto('upload_idempotency')
          .values({ idempotency_key: key, household_id: p.householdId, ...claimRow })
          .execute();
      }
      return {
        key,
        nonce,
        documentId,
        values,
        scope,
        vaultId: active.vaultId,
        adapter: active.adapter,
        scopeKeyId: scopeKey.id,
        fileKey,
        fileKeyWrapped: wrapKey(fileKey, scopeKey.key, `version:${documentId}`),
        tempKey,
        details,
      } satisfies Claim;
    });
    for (const l of leftovers) await this.dropObject(p, l).catch(() => undefined);
    return out;
  }

  /**
   * What a captured document starts as: the card's details, checked by the
   * rules the phone checks before it queues a scan (checkCaptureMetadata),
   * then as POST /documents checks them. Untitled when the card was
   * skipped; a teen's own. Runs inside the claim, so a refusal claims
   * nothing and the same key works again.
   *
   * A kind the household does not have is not a refusal (the 5.11 review):
   * a phone queues a scan against the list it had, takes a 422 as final,
   * and a kind can be deleted now while the phone is offline — the scan
   * could never be filed. It is filed with no kind, everything else as
   * sent, and its details kept where the library has the field (see
   * `looseDetails`). The same for a key that was never the household's:
   * another household's is not seen here, so nothing says it exists.
   */
  private async captureColumns(
    trx: Db,
    p: Principal,
    sent: CaptureMetadata,
  ): Promise<Record<string, never>> {
    // A paper is never filed as a note (0.9.0, N1).
    if (sent.type_key === NOTE_KIND) throw noFileOnNote();
    // Through the claim's own transaction: a second connection taken while
    // holding one could empty the pool under enough captures at once.
    // Whose it may be: somebody of the family — a guest owns no document
    // (5.34), and the database refuses one too (0056).
    const members = await trx
      .selectFrom('member')
      .select('id')
      .where('kind', '=', 'family')
      .execute();
    // The household's own types and the built-ins, as it has them; hidden
    // ones too, since a phone queues a scan against the list it had. Not
    // one deleted while others' documents still use it (0035): that is
    // gone, as for the adult whose delete it was.
    const types = await trx
      .selectFrom('effective_document_type')
      .select(['key', 'expiry_driver', 'default_visibility', 'fields', 'sensitive_default'])
      .where('deleted_at', 'is', null)
      .execute();
    let metadata = sent;
    let loose: Record<string, unknown> | null = null;
    if (sent.type_key != null && !types.some((t) => t.key === sent.type_key)) {
      const { extra, ...rest } = sent;
      const owner = sent.owner_member_id ?? (p.role === 'teen' ? p.memberId : null);
      metadata = {
        ...rest,
        type_key: null,
        // Its kind's default went with it, and may have been Only me: left
        // unsaid, it is for as few people as its filer may choose.
        visibility:
          sent.visibility ??
          (owner === p.memberId ? 'private' : p.seesAdults ? 'adults' : 'household'),
      };
      loose = extra ?? null;
    }
    // The details are checked against the type named, as the phone checks
    // them before it queues the scan (0.5.7).
    const named = types.find((t) => t.key === metadata.type_key);
    const namedFields = named
      ? await this.withChoices(trx, (named.fields ?? []) as TypeField[])
      : [];
    const problem = checkCaptureMetadata(metadata, {
      me: { member_id: p.memberId, role: p.role },
      members,
      types: types.map(({ key, expiry_driver, default_visibility }) => ({
        key,
        expiry_driver,
        default_visibility,
        ...(key === named?.key ? { fields: namedFields } : {}),
      })),
    });
    if (problem) {
      throw new ApiError(
        problem.status,
        problem.field === 'extra'
          ? 'invalid_extra'
          : problem.status === 403
            ? 'forbidden'
            : 'validation_failed',
        problem.message,
        { detail: problem.key ?? problem.field },
      );
    }
    const input: DocumentInput = { title: null, ...metadata };
    if (p.role === 'teen') input.owner_member_id = p.memberId;
    // Decided here, so the file is wrapped for exactly the people the
    // document will be for (never Adults only for a teen).
    const kind = types.find((t) => t.key === metadata.type_key);
    input.visibility = effectiveVisibility(metadata, kind, p.role);
    // Left unsaid, a teen's or a grown-up child's own sensitive paper
    // starts as Only me (0.9.0, H1a).
    if (metadata.visibility === undefined || metadata.visibility === null) {
      input.visibility = await sensitiveStart(trx, p, input.visibility, {
        sensitive: metadata.sensitive,
        kind: metadata.type_key ? (kind ?? null) : null,
        owner: metadata.household_owned === true ? null : input.owner_member_id,
      });
    }
    const out = await this.columns(trx, p, input, null);
    if (loose) {
      const kept = await looseDetails(trx, loose);
      if (Object.keys(kept).length > 0) {
        (out as Record<string, unknown>).extra = JSON.stringify(kept);
      }
    }
    return out;
  }

  /**
   * A failed try: its temporary object, the object it may have moved into
   * place, and its claim — only while the claim is still this try's.
   */
  private async release(p: Principal, c: Claim, moved: string | null = null): Promise<void> {
    await c.adapter.delete(c.tempKey).catch(() => undefined);
    await withPrincipal(this.db, p, async (trx) => {
      // A commit whose answer was lost still holds this lock until it ends.
      await lockKey(trx, p.householdId, c.key);
      if (moved) {
        // Only if no version points at it: a commit that did happen, with
        // the answer lost on the way back, must keep its file.
        const used = await trx
          .selectFrom('document_version')
          .select('id')
          .where('storage_key', '=', moved)
          .executeTakeFirst();
        if (!used) await c.adapter.delete(moved).catch(() => undefined);
      }
      await trx
        .deleteFrom('upload_idempotency')
        .where('idempotency_key', '=', c.key)
        .where('state', '=', 'pending')
        .where('claim_nonce', '=', c.nonce)
        .execute();
    }).catch(() => undefined);
  }

  private async dropObject(p: Principal, at: { key: string; vaultId: string }) {
    const adapter = await withPrincipal(this.db, p, (trx) =>
      this.vaults.adapterById(trx, at.vaultId),
    );
    await adapter.delete(at.key);
  }

  /**
   * GET /uploads/{key}: what became of one of the caller's own uploads.
   * Someone else's key, a key never seen, and a try that failed or died
   * all look the same: not found.
   */
  async uploadStatus(p: Principal, key: string): Promise<UploadStatus> {
    if (!UUID.test(key)) throw unknownUpload();
    return withPrincipal(this.db, p, async (trx) => {
      const row = await trx
        .selectFrom('upload_idempotency')
        .select(['state', 'document_id', 'version_id', 'claimed_at'])
        .where('idempotency_key', '=', key)
        .where('account_id', '=', p.accountId)
        .executeTakeFirst();
      if (!row) throw unknownUpload();
      if (row.state === 'done' && row.document_id && row.version_id) {
        const visible = await this.fetch(trx, p, row.document_id).then(
          () => true,
          () => false,
        );
        if (!visible) throw unknownUpload();
        return { state: 'done', document_id: row.document_id, version_id: row.version_id };
      }
      if (row.state === 'pending' && Date.now() - row.claimed_at.getTime() < CLAIM_FRESH_MS) {
        return { state: 'in_progress', since: row.claimed_at.toISOString() };
      }
      throw unknownUpload();
    });
  }

  /**
   * FND-01: one query over titles, identifiers, tags, notes and the OCR text
   * of every version, ranked, with a highlighted snippet.
   *
   * Private documents' text, notes and details are sealed and have no
   * index, so they are not searched here. `sealed_pending` says how many
   * of the caller's own documents were left unopened and hands out a token
   * for the second pass (FND-08); a client that ignores it still works.
   */
  async search(
    p: Principal,
    q: SearchQuery,
  ): Promise<{
    items: SearchHit[];
    sealed_pending: { count: number; token?: string };
  }> {
    const limit = Math.min(Math.max(q.limit ?? 25, 1), 100);
    const adultsOk = p.seesAdults;
    const words = searchedWords(p);
    return withPrincipal(this.db, p, async (trx) => {
      const rows = await sql<{
        document_id: string;
        title: string | null;
        type_key: string | null;
        category: string | null;
        owner_member_id: string | null;
        household_owned: boolean;
        sensitive: boolean | null;
        expires_on: string | null;
        expires_precision: DateValue['precision'] | null;
        issued_by: string | null;
        issued_on: string | null;
        issued_precision: DateValue['precision'] | null;
        identifier: string | null;
        physical_location: string | null;
        original_place: string[] | null;
        tags: string[];
        notes: string | null;
        extra: Record<string, unknown> | null;
        notes_sealed_present: boolean;
        sealed_details: string[];
        no_longer_needed_at: Date | null;
        renewal_expected_on: string | null;
        words_shown: boolean;
        words_asked: boolean;
        details_text: string;
        rank: number;
        snippet: string;
        matched_in: 'title' | 'content';
        visibility: string;
      }>`
        with query as (select websearch_to_tsquery('simple', ${q.q}) as tsq),
        doc_hits as (
          select d.id, ts_rank(${words}, query.tsq) * 2 as rank,
                 -- The details' words, and the notes, are shown where the
                 -- index has them (0032, 0033): never an Only me document's.
                 ts_headline('simple',
                   coalesce(d.title, '') || ' ' || coalesce(d.issued_by, '') || ' ' ||
                   coalesce(d.identifier, '') || ' ' ||
                   case when d.visibility in ('household', 'adults')
                        then fdv_details_text(d.extra) || ' ' ||
                             -- Never an Essential note's words (0.9.0-dev.87).
                             case when d.type_key is not distinct from ${NOTE_KIND} and d.is_essential
                                  then '' else coalesce(d.notes, '') end
                        else '' end,
                   query.tsq, 'MaxFragments=1, MaxWords=18, MinWords=6, StartSel=<em>, StopSel=</em>') as snippet,
                 'title'::text as matched_in
          from document d, query
          where d.deleted_at is null and ${words} @@ query.tsq
        ),
        text_hits as (
          select t.document_id as id, max(ts_rank(t.tsv, query.tsq)) as rank,
                 (array_agg(ts_headline('simple', t.content, query.tsq,
                   'MaxFragments=1, MaxWords=18, MinWords=6, StartSel=<em>, StopSel=</em>')
                   order by t.created_at desc))[1] as snippet,
                 'content'::text as matched_in
          from document_text t, query
          where t.tsv @@ query.tsq
          group by t.document_id
        ),
        hits as (
          select id, max(rank) as rank,
                 (array_agg(snippet order by rank desc))[1] as snippet,
                 (array_agg(matched_in order by rank desc))[1] as matched_in
          from (select * from doc_hits union all select * from text_hits) u
          group by id
        )
        select d.id as document_id, d.title, d.type_key, d.category, d.owner_member_id,
               d.household_owned, d.sensitive,
               d.expires_on, d.expires_precision, d.issued_by, d.issued_on, d.issued_precision,
               d.identifier, d.physical_location, d.original_place, d.tags, d.notes, d.extra,
               d.notes_sealed is not null as notes_sealed_present, d.sealed_details,
               d.no_longer_needed_at, d.renewal_expected_on,
               d.visibility in ('household', 'adults') as words_shown,
               -- A note whose words are behind "Confirm it's you" (0.9.0-dev.87).
               (d.type_key is not distinct from ${NOTE_KIND}
                and (d.visibility = 'private' or d.is_essential)) as words_asked,
               case when d.visibility in ('household', 'adults')
                    then fdv_details_text(d.extra) else '' end as details_text,
               h.rank, h.snippet, h.matched_in, d.visibility
        from hits h join document d on d.id = h.id
        where d.deleted_at is null
          and (d.visibility = 'household'
               or (d.visibility = 'adults' and ${adultsOk})
               or (d.visibility = 'private'
                   and (d.owner_member_id = ${p.memberId}::uuid
                        -- Found by its person's caregiver too (H1b).
                        or caregiver_reads(d.owner_member_id, d.type_key, d.category))))
          ${q.member_id ? sql`and d.owner_member_id = ${q.member_id}::uuid` : sql``}
          ${q.category ? sql`and d.category = ${q.category}` : sql``}
          ${q.issued_by ? sql`and ${issuedBySql(q.issued_by, seenBy(p))}` : sql``}
          ${andFilters(q.filters ?? {}, 'd', seenBy(p))}
        order by h.rank desc, d.updated_at desc
        limit ${limit}`.execute(trx);

      // A snippet from a document's own words shows its note as plain text
      // (5.35): the index takes a note's words as written, marks and all,
      // but a snippet is read by a person — "Blue on Mondays", not
      // "**Blue** on *Mondays*". The same words as above, the note's
      // without its marks, in one statement for the page.
      const withNotes = rows.rows.filter(
        (r) => r.matched_in === 'title' && r.words_shown && !r.words_asked && r.notes !== null,
      );
      const snippets = new Map<string, string>();
      if (withNotes.length > 0) {
        const words = withNotes.map((r) =>
          [
            r.title ?? '',
            r.issued_by ?? '',
            r.identifier ?? '',
            r.details_text,
            notesPlainText(r.notes),
          ].join(' '),
        );
        const lit = await sql<{ n: number; snippet: string }>`
          select n::int as n,
                 ts_headline('simple', t, websearch_to_tsquery('simple', ${q.q}),
                   'MaxFragments=1, MaxWords=18, MinWords=6, StartSel=<em>, StopSel=</em>') as snippet
            from unnest(${words}::text[]) with ordinality as u(t, n)`.execute(trx);
        for (const s of lit.rows) {
          const r = withNotes[s.n - 1];
          if (r) snippets.set(r.document_id, s.snippet);
        }
      }

      const items: SearchHit[] = [];
      const typeOf = typeLookup(trx);
      const today = await householdToday(trx);
      for (const r of rows.rows) {
        const type = r.type_key ? await typeOf(r.type_key) : null;
        const expires = r.expires_on
          ? {
              date: isoDate(r.expires_on) as string,
              precision: r.expires_precision as DateValue['precision'],
            }
          : null;
        const issued = r.issued_on
          ? {
              date: isoDate(r.issued_on) as string,
              precision: r.issued_precision as DateValue['precision'],
            }
          : null;
        const sensitive = sensitiveOf(r, type);
        items.push({
          document_id: r.document_id,
          title: r.title,
          // Not a sensitive note's first words either: they are its
          // words; nor an Only me or an Essential one's (0.9.0-dev.87).
          ...noteName(
            r.type_key,
            r.title,
            r.words_shown && !sensitive && !r.words_asked ? r.notes : null,
          ),
          type_key: r.type_key,
          category: r.category,
          owner_member_id: r.owner_member_id,
          household_owned: r.household_owned,
          // Its own choice, and all said (0.9.0, AIR2), as a document's view.
          sensitive: r.sensitive,
          sensitive_effective: sensitive,
          issued_by: r.issued_by,
          issued,
          expires,
          tags: r.tags,
          status: statusOf(
            type,
            { ...r, issued, expires },
            { notes: r.notes_sealed_present, details: r.sealed_details },
            seesLocation(p.role),
            today,
          ),
          // A sensitive paper's words are never shown in a snippet, nor
          // marked (0.9.0, H1a): its title alone says what was found.
          // Nor an Only me or an Essential note's (0.9.0-dev.87).
          snippet: sensitive || r.words_asked ? '' : (snippets.get(r.document_id) ?? r.snippet),
          matched_in: r.matched_in,
          rank: Number(r.rank),
          // Found only as its person's caregiver (H1b), as a list says it
          // (the C2 review): worked out from the row, no look written.
          ...(byGrant(p, r) ? { caregiver: true as const } : {}),
        });
      }
      // A status asked for (V1) is worked out, not stored: the hits are narrowed to it here.
      const allowed = statusAllowed(q.filters ?? {}, undefined);
      const asked = items.filter((h) => allowed(h.status.value));
      items.length = 0;
      items.push(...asked);
      // How much of the caller's own words this pass could not look inside:
      // their Only me documents' pages, notes and details (0.5.8). Counted
      // by document, not by version: it is documents the person thinks in,
      // and it is what the second pass will search.
      const sealed = await sql<{ n: number }>`
        select count(*)::int as n
          from document d
         where d.owner_member_id = ${p.memberId}::uuid
           and d.visibility = 'private'
           and d.deleted_at is null
           -- A note's words are never searched before it is confirmed to be
           -- them (0.9.0-dev.87); its title is, in this pass.
           and d.type_key is distinct from ${NOTE_KIND}
           and (${sql.raw(HAS_PRIVATE_WORDS)})`.execute(trx);
      const count = sealed.rows[0]?.n ?? 0;
      if (count === 0 || !this.sealedKey) return { items, sealed_pending: { count } };
      return {
        items,
        sealed_pending: {
          count,
          token: await signSealedToken(this.sealedKey, {
            sid: p.sessionId,
            hid: p.householdId,
            mid: p.memberId,
            q: q.q,
            member_id: q.member_id,
            category: q.category,
            issued_by: q.issued_by?.trim(),
            limit,
            filters: q.filters,
          }),
        },
      };
    });
  }

  /**
   * Which fresh credential, if any, opening this version asks for (SEC-17):
   * anything marked "only me" asks to open a document only you can see,
   * and an Essential asks to open an Essential (0.4.12). One small query,
   * so the answer costs a download nothing it would not have paid anyway.
   */
  async stepUpFor(p: Principal, versionId: string): Promise<SensitiveAction | null> {
    return withPrincipal(this.db, p, async (trx) => {
      // By the reading rule: an Only me paper its person's caregiver opens
      // asks what it asks its person (H1b).
      const row = await trx
        .selectFrom('document_version')
        .innerJoin('document', 'document.id', 'document_version.document_id')
        .select(['document.visibility', 'document.is_essential', 'document.owner_member_id'])
        .where('document_version.id', '=', versionId)
        .where(readDocument(p, 'document'))
        .executeTakeFirst();
      // A missing version, and one the caller may not see, are both a 404
      // further down. Asking for a credential first would answer "it is
      // there, and it is private" to somebody who must not know.
      if (!row) return null;
      return sensitiveAction(row);
    });
  }

  /** The same question for a whole document: before a link to it is made. */
  async stepUpForDocument(p: Principal, documentId: string): Promise<SensitiveAction | null> {
    return withPrincipal(this.db, p, async (trx) => {
      const row = await trx
        .selectFrom('document')
        .select(['visibility', 'is_essential', 'owner_member_id'])
        .where('id', '=', documentId)
        .executeTakeFirst();
      if (!row || !canSee(p, row)) return null;
      return sensitiveAction(row);
    });
  }

  /**
   * Which confirmation reading or saving this note's words asks first
   * (0.9.0-dev.87): an Only me note `open_private_document`, an Essential one
   * `open_essential`, as opening a document's file asks; null for anything
   * else — a document, any other note, one the caller cannot see (a 404
   * further down, never "it is there, and it asks"). Sensitive alone never
   * asks. In the Trash too: its words are as much its words there.
   */
  async stepUpForNote(
    p: Principal,
    documentId: string,
    /** A change, not a read: one the caller may not make is refused, never asked first. */
    forChange = false,
  ): Promise<SensitiveAction | null> {
    if (forChange && !allows(p, 'document.edit')) return null;
    return withPrincipal(this.db, p, async (trx) => {
      const row = await trx
        .selectFrom('document')
        .select(['type_key', 'visibility', 'is_essential', 'owner_member_id'])
        .where('id', '=', documentId)
        .executeTakeFirst();
      if (!row || !canSee(p, row)) return null;
      // A teen changes only their own: the rest is refused, not asked.
      if (forChange && p.role === 'teen' && row.owner_member_id !== p.memberId) return null;
      return noteConfirm(row);
    });
  }

  /**
   * The question a change asks when it takes one away (5.4). Turning
   * Essential off asks what opening an Essential asks, and taking a
   * document out of "only me" asks what opening it asks: otherwise one tap
   * from a session left unlocked removes the question, and the download
   * after it is not asked (SEC-17). Adding a check asks nothing. A change
   * that would be refused anyway, and a document the caller cannot see,
   * are answered as they were, never with a question first.
   */
  async stepUpToLoosen(
    p: Principal,
    documentId: string,
    change: { visibility?: Visibility | undefined; is_essential?: boolean | undefined },
  ): Promise<SensitiveAction | null> {
    const unhides = change.visibility !== undefined && change.visibility !== 'private';
    const unmarks = change.is_essential === false;
    if (!unhides && !unmarks) return null;
    if (change.visibility !== undefined && !mayChangeVisibilityAtAll(p.role)) return null;
    if (change.is_essential !== undefined && !allows(p, 'document.edit')) return null;
    return withPrincipal(this.db, p, async (trx) => {
      const row = await trx
        .selectFrom('document')
        .select(['visibility', 'is_essential', 'owner_member_id', 'created_by'])
        .where('id', '=', documentId)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();
      if (!row || !canSee(p, row)) return null;
      // A teen may change only their own: the rest is refused, not asked.
      if (p.role === 'teen' && row.owner_member_id !== p.memberId) return null;
      // A visibility change that will be refused is refused, not asked
      // (A72: a teen's own that they filed, between Only me and Everyone, is
      // asked as anybody's is).
      if (
        change.visibility !== undefined &&
        visibilityRefusal(askerOf(p, row), row.visibility, change.visibility)
      ) {
        return null;
      }
      // Only its owner can see a private document, so only they are asked.
      if (unhides && row.visibility === 'private') return 'open_private_document';
      if (unmarks && row.is_essential) return 'open_essential';
      return null;
    });
  }

  /**
   * The cached, encrypted thumbnail, decrypted on the way out. Null until
   * the worker has run.
   */
  async thumbnail(p: Principal, versionId: string): Promise<{ bytes: Buffer } | null> {
    const ctx = await withPrincipal(this.db, p, async (trx) => {
      const v = await trx
        .selectFrom('document_version')
        .selectAll()
        .where('id', '=', versionId)
        .executeTakeFirst();
      if (!v) throw notFound();
      // Visibility first: a document this person may not see is a 404. Its
      // person's caregiver sees it (H1b), and their look is written down.
      const doc = await this.fetchToRead(trx, p, v.document_id, true);
      if (v.file_removed_at) throw fileRemoved();
      if (!v.thumbnail_key) return null;
      if (byGrant(p, doc)) await recordCaregiverLook(trx, doc.id, 'previewed');
      const scopeKey = await this.keys.unwrapById(trx, v.wrapped_by_scope);
      return {
        key: v.thumbnail_key,
        fileKey: unwrapKey(v.file_key_wrapped, scopeKey, `version:${v.document_id}`),
        adapter: await this.vaults.adapterById(trx, v.vault_id),
      };
    });
    if (!ctx) return null;
    const dec = new DecryptStream(ctx.fileKey);
    const [, plain] = await Promise.all([
      pipeline(await ctx.adapter.get(ctx.key), dec),
      readAll(dec),
    ]);
    return { bytes: plain };
  }

  /**
   * The Essentials this person's phone may keep (0.4.13), complete: what is
   * not here is to be removed from the phone. The same rule as
   * `mayKeepOffline` in @fdv/shared, as SQL: Essentials the person can see,
   * not in the bin, with a file; teens only their own; viewers none; the
   * person's own Only me ones only with `includePrivate`.
   */
  async offlineEssentials(
    p: Principal,
    includePrivate: boolean,
  ): Promise<{ items: OfflineItem[]; truncated: boolean }> {
    if (p.role === 'viewer') return { items: [], truncated: false };
    return withPrincipal(this.db, p, async (trx) => {
      let q = trx
        .selectFrom('document')
        .selectAll('document')
        .where(this.visibleTo(p) as never)
        .where('document.is_essential', '=', true)
        .where('document.deleted_at', 'is', null)
        .where((eb) =>
          eb.exists(
            eb
              .selectFrom('document_version')
              .select('document_version.id')
              .whereRef('document_version.document_id', '=', 'document.id'),
          ),
        );
      if (p.role === 'teen') q = q.where('document.owner_member_id', '=', p.memberId);
      if (!includePrivate) q = q.where('document.visibility', '<>', 'private');
      const rows = await q
        .orderBy('document.id')
        .limit(OFFLINE_SET_MAX + 1)
        .execute();
      const kept = rows.slice(0, OFFLINE_SET_MAX);
      const items: OfflineItem[] = [];
      for (const row of kept) {
        const v = await trx
          .selectFrom('document_version')
          .select(['id', 'mime', 'page_count', 'preview_pages', 'preview_state', 'file_removed_at'])
          .where('document_id', '=', row.id)
          .orderBy('version_no', 'desc')
          .limit(1)
          .executeTakeFirstOrThrow();
        // Its file was removed for good, and only its record came back with a
        // restore (5.24): nothing to keep, so a phone removes its copy, as it
        // does an Essential removed for good (the 4.10 rule).
        if (v.file_removed_at) continue;
        items.push({
          document: await this.view(trx, p, row),
          version: {
            id: v.id,
            mime: v.mime,
            page_count: v.page_count,
            preview_pages: isRecordFormat(v.mime)
              ? 0
              : v.preview_state === 'ready' ||
                  v.preview_state === 'unsupported' ||
                  v.preview_state === 'failed'
                ? (v.preview_pages ?? 0)
                : null,
            preview_state: v.preview_state,
          },
          private: row.visibility === 'private',
        });
      }
      return { items, truncated: rows.length > OFFLINE_SET_MAX };
    });
  }

  /**
   * The Essential notes a phone may keep (0.9.0-dev.87), words and all: by
   * the rule its Essentials are kept by (`mayKeepOffline`) — owners and
   * adults all they see, a teen their own, a viewer none, an Only me one (its
   * owner's alone) only when the grant includes them. The grant, which took
   * the password again, is what confirmed it's them; it is asked by the
   * caller (`OfflineService.set`).
   */
  async offlineNotes(
    p: Principal,
    includePrivate: boolean,
  ): Promise<{ notes: OfflineNote[]; truncated: boolean }> {
    if (p.role === 'viewer') return { notes: [], truncated: false };
    return withPrincipal(this.db, p, async (trx) => {
      let q = trx
        .selectFrom('document')
        .selectAll('document')
        .where(this.visibleTo(p) as never)
        .where('document.type_key', '=', NOTE_KIND)
        .where('document.is_essential', '=', true)
        .where('document.deleted_at', 'is', null);
      if (p.role === 'teen') q = q.where('document.owner_member_id', '=', p.memberId);
      if (!includePrivate) q = q.where('document.visibility', '<>', 'private');
      const rows = await q
        .orderBy('document.id')
        .limit(OFFLINE_SET_MAX + 1)
        .execute();
      const typeOf = typeLookup(trx);
      const notes: OfflineNote[] = [];
      for (const row of rows.slice(0, OFFLINE_SET_MAX)) {
        const opened = await this.opened(trx, p, row);
        notes.push({
          document: await this.view(
            trx,
            p,
            row,
            typeOf,
            opened,
            [],
            undefined,
            undefined,
            false,
            true,
          ),
          private: row.visibility === 'private',
        });
      }
      return { notes, truncated: rows.length > OFFLINE_SET_MAX };
    });
  }

  /**
   * Whether this version is one the person's phone may keep: visible to
   * them (anything else is the same 404 as a version that does not exist),
   * and the current version of an Essential in their set (an older version,
   * or a document outside the set, is a 404 too).
   */
  async offlineVersion(
    p: Principal,
    versionId: string,
    includePrivate: boolean,
  ): Promise<{ documentId: string }> {
    return withPrincipal(this.db, p, async (trx) => {
      const v = await trx
        .selectFrom('document_version')
        .select(['id', 'document_id'])
        .where('id', '=', versionId)
        .executeTakeFirst();
      if (!v) throw notFound();
      const doc = await this.fetch(trx, p, v.document_id); // visibility, and not in the bin
      const latest = await trx
        .selectFrom('document_version')
        .select(['id', 'file_removed_at'])
        .where('document_id', '=', doc.id)
        .orderBy('version_no', 'desc')
        .limit(1)
        .executeTakeFirstOrThrow();
      const inSet =
        p.role !== 'viewer' &&
        latest.file_removed_at === null &&
        doc.is_essential &&
        (p.role !== 'teen' || doc.owner_member_id === p.memberId) &&
        (doc.visibility !== 'private' || includePrivate);
      if (!inSet || latest.id !== v.id) throw notFound();
      return { documentId: doc.id };
    });
  }

  /**
   * One page of a version, as the vault drew it (0.4.12): a JPEG,
   * decrypted on the way out, and audited as `document.viewed`.
   *
   * Visibility comes first, and a version the caller may not see is the
   * same 404 as one that does not exist; the route has asked for a fresh
   * credential, where one is due, before this is reached. Pages not drawn
   * yet are queued once and answered `preview_pending`; a file the vault
   * cannot draw, or a page past what it drew, is `no_preview`.
   */
  async page(
    p: Principal,
    versionId: string,
    page: number,
    meta: RequestMeta,
    // A phone filling its offline copies is not somebody reading: the
    // offline route records that once per version itself (0.4.13).
    opts: { audit?: boolean } = {},
  ): Promise<Buffer> {
    const outcome = await withPrincipal(this.db, p, async (trx) => {
      const v = await trx
        .selectFrom('document_version')
        .selectAll()
        .where('id', '=', versionId)
        .executeTakeFirst();
      if (!v) throw notFound();
      // The reading rule: its person's caregiver too (H1b).
      const doc = await this.fetchToRead(trx, p, v.document_id, true);
      // Its record came back with a restore, its file did not (5.24).
      if (v.file_removed_at) throw fileRemoved();
      // A health record kept as it is (0.9.0, H5): never drawn, nor queued.
      if (isRecordFormat(v.mime)) return { kind: 'none', why: 'record', mime: v.mime } as const;
      if (v.preview_state === 'unsupported') return { kind: 'none', why: 'kind' } as const;
      if (v.preview_state === 'failed') return { kind: 'none', why: 'failed' } as const;
      const known = v.preview_state === 'ready' ? v.preview_pages : v.page_count;
      if (page > PREVIEW_MAX_PAGES || (known !== null && page > known)) {
        return { kind: 'none', why: 'page' } as const;
      }
      if (v.preview_state !== 'ready') {
        // Queued once; queued again only if that job seems to have been lost.
        const lost =
          v.preview_state === 'queued' &&
          (!v.preview_requested_at ||
            Date.now() - new Date(v.preview_requested_at).getTime() > PREVIEW_REQUEUE_MS);
        if (v.preview_state === 'none' || lost) {
          await trx
            .updateTable('document_version')
            .set({ preview_state: 'queued', preview_requested_at: new Date() })
            .where('id', '=', v.id)
            .execute();
          return { kind: 'pending', queue: true } as const;
        }
        return { kind: 'pending', queue: false } as const;
      }
      const scopeKey = await this.keys.unwrapById(trx, v.wrapped_by_scope);
      const fileKey = unwrapKey(v.file_key_wrapped, scopeKey, `version:${v.document_id}`);
      const adapter = await this.vaults.adapterById(trx, v.vault_id);
      if (byGrant(p, doc)) await recordCaregiverLook(trx, doc.id, 'previewed');
      if (opts.audit !== false) {
        await holdForReading(trx, v.document_id);
        await appendAudit(trx, {
          householdId: p.householdId,
          actorAccountId: p.accountId,
          action: 'document.viewed',
          objectType: 'document',
          objectId: v.document_id,
          detail: { version_id: v.id, page },
          ip: meta.ip,
        });
      }
      return { kind: 'ready', key: `${v.storage_key}.p${page}.enc`, fileKey, adapter } as const;
    });
    if (outcome.kind === 'pending') {
      if (outcome.queue) {
        // Somebody is waiting for this one: ahead of drawing done in advance.
        await this.enqueue(
          PREVIEWS_JOB,
          { household_id: p.householdId, version_id: versionId },
          { singletonKey: previewJobKey(versionId), priority: 10 },
        ).catch(() => undefined);
      }
      throw new ApiError(
        404,
        'preview_pending',
        'The preview is being made. Try again in a moment.',
        { retriable: true, retryAfter: 3 },
      );
    }
    if (outcome.kind === 'none') {
      throw new ApiError(
        404,
        'no_preview',
        outcome.why === 'record'
          ? recordNoPreviewWords(outcome.mime)
          : outcome.why === 'kind'
            ? "There's no preview for this kind of file. You can save a copy to open it."
            : outcome.why === 'failed'
              ? "The vault couldn't draw this file's pages. You can save a copy to open it."
              : "There's no preview of this page. You can save a copy to open it.",
      );
    }
    const dec = new DecryptStream(outcome.fileKey);
    const [, plain] = await Promise.all([
      pipeline(await outcome.adapter.get(outcome.key), dec),
      readAll(dec),
    ]);
    return plain;
  }

  /** Version metadata for a principal allowed to see its document; no audit, no bytes. */
  async versionMeta(p: Principal, versionId: string): Promise<VersionView> {
    return withPrincipal(this.db, p, async (trx) => {
      const v = await trx
        .selectFrom('document_version')
        .selectAll()
        .where('id', '=', versionId)
        .executeTakeFirst();
      if (!v) throw notFound();
      await this.fetchToRead(trx, p, v.document_id, true);
      return versionView(v);
    });
  }

  /**
   * Streams plaintext. With a range, only the covering chunks are fetched
   * and decrypted. Every call is audited (SEC-05).
   */
  async content(
    p: Principal,
    versionId: string,
    range: { start: number; end: number } | null,
    meta: RequestMeta,
  ): Promise<{
    stream: Readable;
    version: VersionView;
    total: number;
    range: { start: number; end: number } | null;
  }> {
    const { version, adapter, fileKey } = await withPrincipal(this.db, p, async (trx) => {
      const v = await trx
        .selectFrom('document_version')
        .selectAll()
        .where('id', '=', versionId)
        .executeTakeFirst();
      if (!v) throw notFound();
      // The reading rule: its person's caregiver too (H1b).
      const doc = await this.fetchToRead(trx, p, v.document_id, true);
      // Its record came back with a restore, its file did not (5.24): said
      // so, and no download is written down that could not happen.
      if (v.file_removed_at) throw fileRemoved();
      if (byGrant(p, doc)) await recordCaregiverLook(trx, doc.id, 'downloaded');
      const scopeKey = await this.keys.unwrapById(trx, v.wrapped_by_scope);
      const fileKey = unwrapKey(v.file_key_wrapped, scopeKey, `version:${v.document_id}`);
      const adapter = await this.vaults.adapterById(trx, v.vault_id);
      await holdForReading(trx, v.document_id);
      await appendAudit(trx, {
        householdId: p.householdId,
        actorAccountId: p.accountId,
        action: 'document.downloaded',
        objectType: 'document',
        objectId: v.document_id,
        detail: { version_no: v.version_no, range: range ? `${range.start}-${range.end}` : null },
        ip: meta.ip,
      });
      return { version: v, adapter, fileKey };
    });

    const total = Number(version.byte_size);
    if (range) {
      const end = Math.min(range.end, total - 1);
      if (range.start > end || range.start < 0) {
        throw new ApiError(416, 'range_not_satisfiable', 'That part of the file does not exist.');
      }
      const plain = await decryptRange(fileKey, total, { start: range.start, end }, async (s, e) =>
        readAll(await adapter.get(version.storage_key, { start: s, end: e })),
      );
      return {
        stream: Readable.from([plain]),
        version: versionView(version),
        total,
        range: { start: range.start, end },
      };
    }
    const cipher = await adapter.get(version.storage_key);
    const dec = new DecryptStream(fileKey);
    cipher.on('error', (e) => dec.destroy(e));
    return { stream: cipher.pipe(dec), version: versionView(version), total, range: null };
  }

  /**
   * A version's bytes for a connected app (0.9.0, APP2): its key opened in
   * the vault's own transaction, which has already been given the version
   * by the database's rule for that app (readAsApp). The bytes stream after
   * the transaction ends; with a range, only the covering chunks.
   */
  async appVersionBytes(
    trx: Db,
    v: {
      storage_key: string;
      vault_id: string;
      wrapped_by_scope: string;
      file_key_wrapped: Buffer;
      document_id: string;
      byte_size: string | number;
    },
  ): Promise<(range: { start: number; end: number } | null) => Promise<Readable>> {
    const scopeKey = await this.keys.unwrapById(trx, v.wrapped_by_scope);
    const fileKey = unwrapKey(v.file_key_wrapped, scopeKey, `version:${v.document_id}`);
    const adapter = await this.vaults.adapterById(trx, v.vault_id);
    const total = Number(v.byte_size);
    return async (range) => {
      if (range) {
        const plain = await decryptRange(fileKey, total, range, async (s, e) =>
          readAll(await adapter.get(v.storage_key, { start: s, end: e })),
        );
        return Readable.from([plain]);
      }
      const cipher = await adapter.get(v.storage_key);
      const dec = new DecryptStream(fileKey);
      cipher.on('error', (e) => dec.destroy(e));
      return cipher.pipe(dec);
    };
  }

  /**
   * One page of a version as the vault drew it, for a connected app's link
   * (0.9.0, APP3): asked in the vault's own transaction, once the link and
   * the app's read rule have been checked. Its key is opened here; the
   * bytes are read after the transaction ends. Pages not drawn yet are
   * `pending` (and asked for once, as the family's own reading asks); a
   * file the vault cannot draw, or a page past those drawn, `none`.
   */
  async appPage(
    trx: Db,
    householdId: string,
    v: {
      id: string;
      document_id: string;
      storage_key: string;
      vault_id: string;
      wrapped_by_scope: string;
      file_key_wrapped: Buffer;
      mime: string;
      preview_state: string;
      preview_pages: number | null;
      preview_requested_at: Date | null;
      file_removed_at: Date | null;
    },
    page: number,
  ): Promise<{ kind: 'ready'; read: () => Promise<Buffer> } | { kind: 'pending' | 'none' }> {
    if (v.file_removed_at || isRecordFormat(v.mime)) return { kind: 'none' };
    if (v.preview_state === 'unsupported' || v.preview_state === 'failed') return { kind: 'none' };
    if (page > PREVIEW_MAX_PAGES) return { kind: 'none' };
    if (v.preview_state !== 'ready') {
      const lost =
        v.preview_state === 'queued' &&
        (!v.preview_requested_at ||
          Date.now() - new Date(v.preview_requested_at).getTime() > PREVIEW_REQUEUE_MS);
      if (v.preview_state === 'none' || lost) {
        await trx
          .updateTable('document_version')
          .set({ preview_state: 'queued', preview_requested_at: new Date() })
          .where('id', '=', v.id)
          .execute();
        await this.enqueue(
          PREVIEWS_JOB,
          { household_id: householdId, version_id: v.id },
          { singletonKey: previewJobKey(v.id), priority: 10 },
        ).catch(() => undefined);
      }
      return { kind: 'pending' };
    }
    if (page > (v.preview_pages ?? 0)) return { kind: 'none' };
    const scopeKey = await this.keys.unwrapById(trx, v.wrapped_by_scope);
    const fileKey = unwrapKey(v.file_key_wrapped, scopeKey, `version:${v.document_id}`);
    const adapter = await this.vaults.adapterById(trx, v.vault_id);
    const key = `${v.storage_key}.p${page}.enc`;
    return {
      kind: 'ready',
      read: async () => {
        const dec = new DecryptStream(fileKey);
        const [, plain] = await Promise.all([pipeline(await adapter.get(key), dec), readAll(dec)]);
        return plain;
      },
    };
  }

  /**
   * A connected app's document moved to the Trash, as its person would
   * (0.9.0, APP3): in the vault's own transaction, once the app's read
   * rule and its own-ness have been checked and the document held. Its
   * reminders go as any document's in the Trash do. The caller writes the
   * activity line.
   */
  async appTrash(
    trx: Db,
    householdId: string,
    id: string,
    /** Its person's sign-in; null for an app acting as itself (APP8). */
    accountId: string | null,
  ): Promise<void> {
    await trx
      .updateTable('document')
      .set({ deleted_at: new Date(), updated_at: new Date(), updated_by: accountId })
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .execute();
    await this.reminders?.regenerateDerived(trx, householdId, id);
  }

  // ---------------------------------------------------------------- helpers

  private async columns(trx: Db, p: Principal, input: DocumentInput, current: DocRow | null) {
    const out: Record<string, unknown> = {};
    let type: EffectiveType | null = null;
    if (input.type_key !== undefined) {
      // A note stays a note, and nothing else becomes one (0.9.0, N1).
      if (
        current &&
        input.type_key !== current.type_key &&
        (current.type_key === NOTE_KIND || input.type_key === NOTE_KIND)
      ) {
        throw noteStaysNote();
      }
      if (input.type_key === null) {
        out.type_key = null;
      } else {
        const t = await this.typeOrThrow(input.type_key, trx, current?.type_key);
        type = t;
        out.type_key = t.key;
        if (input.category === undefined && !current?.category) out.category = t.category;
        if (input.visibility === undefined && !current) out.visibility = t.default_visibility;
        if (input.is_essential === undefined && !current && t.usually_essential)
          out.is_essential = true;
      }
    }
    if (input.title !== undefined) out.title = input.title?.trim() || null;
    if (input.category !== undefined) out.category = input.category;
    // The household's, or a person's, never both (0.9.0, 0087). Somebody
    // chosen clears the household; the household chosen clears the person.
    // Null alone — all an older client can send — leaves the household's
    // the household's: only `household_owned: false` makes one Not sure yet.
    // A teen's documents are their own: never the household's (as a capture's, capture.ts).
    if (input.household_owned === true && p.role === 'teen') {
      throw new ApiError(403, 'forbidden', 'You can only add documents that belong to you.');
    }
    if (input.household_owned === true && input.owner_member_id != null) {
      throw new ApiError(422, 'validation_failed', HOUSEHOLD_OR_PERSON, {
        detail: 'household_owned',
      });
    }
    const owner = input.household_owned === true ? null : input.owner_member_id;
    if (owner !== undefined) {
      if (current && owner !== current.owner_member_id) {
        await this.mayHandOver(trx, p, current);
      }
      if (owner !== null) {
        const m = await trx
          .selectFrom('member')
          .select('id')
          .where('id', '=', owner)
          .executeTakeFirst();
        if (!m) throw new ApiError(422, 'validation_failed', 'That person is not in the family.');
      }
      out.owner_member_id = owner;
    }
    if (owner) out.household_owned = false;
    else if (input.household_owned !== undefined) out.household_owned = input.household_owned;
    else if (!current) {
      // A new document with nobody chosen: the household's when its kind
      // usually is (a bill, the deeds), else Not sure yet, as before.
      const key = input.type_key ?? null;
      const kind = type ?? (key ? await this.typeOrThrow(key, trx) : null);
      out.household_owned = belongsTo(kind) === 'household';
    }
    // Sensitive (0.9.0, AIR2): null as its kind says, true or false; left
    // out — all an older client can do — kept as it is. Whoever may change
    // the document may change it, but a teen only towards sensitive: a
    // choice of theirs that leaves the paper not sensitive, all said
    // with the kind it will have, is refused (as the household's is).
    if (input.sensitive !== undefined) {
      const was = current?.sensitive ?? null;
      if (p.role === 'teen' && input.sensitive !== was) {
        const key = input.type_key !== undefined ? input.type_key : (current?.type_key ?? null);
        const kind = type ?? (key ? await typeLookup(trx)(key) : null);
        if (!sensitiveOf({ sensitive: input.sensitive }, kind)) {
          throw new ApiError(403, 'forbidden', TEEN_KEEPS_SENSITIVE, {
            detail: 'sensitive',
          });
        }
      }
      out.sensitive = input.sensitive;
    }
    if (input.visibility !== undefined) {
      if (current !== null) {
        throw new ApiError(
          500,
          'internal_error',
          'Visibility changes must go through the visibility service.',
        );
      }
      out.visibility = input.visibility;
    }
    // Only me is for the person a document belongs to, and theirs to ask
    // for — whether the request says so or the type's default does (5.7
    // review). A kind of document private by default never files somebody
    // else's document, or nobody's, as Only me: the same check a capture
    // makes (checkCaptureMetadata), in the same words.
    if (!current && out.visibility === 'private') {
      const owner = (out.owner_member_id ?? null) as string | null;
      if (owner !== p.memberId) {
        throw new ApiError(
          422,
          'validation_failed',
          input.visibility === 'private' ? PRIVATE_TO_THEM : PRIVATE_BY_DEFAULT,
          { detail: 'visibility' },
        );
      }
    }
    if (input.issued !== undefined) {
      out.issued_on = input.issued?.date ?? null;
      out.issued_precision = input.issued?.precision ?? null;
    }
    if (input.expires !== undefined) {
      out.expires_on = input.expires?.date ?? null;
      out.expires_precision = input.expires?.precision ?? null;
    }
    if (input.identifier !== undefined) out.identifier = input.identifier?.trim() || null;
    // As typed, spaces tidied: "Barclays", not "barclays" — it is shown.
    if (input.issued_by !== undefined) {
      out.issued_by = input.issued_by?.trim().replace(/\s+/g, ' ') || null;
      // Its issuer key beside it (0.9.0-dev.91, 0129): what the cabinet, the
      // dividers and the Who issued it filter compare, written here with it,
      // so every create, edit, renewal, capture and filing keeps them in step.
      out.issuer_key = storedIssuerKey(out.issued_by as string | null);
    }
    if (input.physical_location !== undefined)
      out.physical_location = input.physical_location?.trim() || null;
    // The folder it came from (C4): only ever forgotten here, never written.
    if (input.source_folder !== undefined) out.source_folder = null;
    if (input.is_essential !== undefined) out.is_essential = input.is_essential;
    // Tidied, each once whatever its case, a detail tag's value as written
    // (0.9.0, T1, @fdv/shared tags.ts); too long, or too many, said plainly.
    if (input.tags !== undefined) {
      const problem = tagsProblem(input.tags);
      if (problem) throw new ApiError(422, 'validation_failed', problem, { detail: 'tags' });
      out.tags = normaliseTags(input.tags);
    }
    if (input.notes !== undefined) out.notes = input.notes?.trim() || null;
    if (input.extra !== undefined) {
      // Checked against the type it will have — the one sent, or the one it
      // has — as the caller's household has it, hidden or not (0.5.7).
      const key = input.type_key !== undefined ? input.type_key : (current?.type_key ?? null);
      if (key && !type) type = await this.typeOrThrow(key, trx, current?.type_key);
      const fields = type ? await this.withChoices(trx, (type.fields ?? []) as TypeField[]) : [];
      const held = (current?.extra ?? {}) as Record<string, unknown>;
      const checked = checkExtra(input.extra, fields, held);
      if ('problem' in checked) throw invalidExtra(checked.problem);
      if (!current) {
        out.extra = JSON.stringify(checked.set);
      } else if (current.visibility === 'private') {
        // Sealed (0.5.8): merged here, into what its owner's edit opened,
        // under the lock update() holds, and sealed again there.
        const merged: Record<string, unknown> = { ...held, ...checked.set };
        for (const k of checked.remove) delete merged[k];
        out.extra = JSON.stringify(merged);
      } else if (Object.keys(checked.set).length > 0 || checked.remove.length > 0) {
        // A merge, in one statement: a key this edit did not send is left
        // as it is, even if another edit changed it a moment ago.
        out.extra = sql`(extra || ${JSON.stringify(checked.set)}::jsonb) - ${checked.remove}::text[]`;
      }
    }
    return out as Partial<Record<keyof DocRow, unknown>> as Record<string, never>;
  }

  /**
   * A type's fields with the answers each choice field offers: its own, or
   * else the attribute library's for its key (0031), so a choice is always
   * checked against something.
   */
  private async withChoices(trx: Db, fields: TypeField[]): Promise<TypeField[]> {
    const bare = fields.filter((f) => f.kind === 'choice' && !f.choices?.length).map((f) => f.key);
    if (bare.length === 0) return fields;
    const library = await trx
      .selectFrom('document_attribute')
      .select(['key', 'choices'])
      .where('key', 'in', bare)
      .execute();
    return fields.map((f) =>
      bare.includes(f.key)
        ? { ...f, choices: library.find((a) => a.key === f.key)?.choices ?? [] }
        : f,
    );
  }
}

/**
 * An Only me document's notes and details as their columns keep them
 * (0.5.8): sealed under its owner's member key, which details have a value,
 * and the plain columns empty.
 */
function sealedColumns(key: Buffer, documentId: string, values: PrivateValues) {
  return { ...sealPrivate(key, documentId, values), notes: null, extra: '{}' };
}

/** The details as `columns()` hands them over: JSON text, or nothing sent. */
/**
 * A captured document's details, sent for a kind the household no longer
 * has (captureColumns): each kept where the library has a field of its key
 * — every field a kind asks for is one — and its value reads as that
 * field's kind; any other is left out rather than the scan refused, since
 * the phone checked them against the kind it had. Another household's
 * fields are not seen here.
 */
async function looseDetails(
  trx: Db,
  sent: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const keys = Object.keys(sent);
  if (keys.length === 0) return {};
  const library = await trx
    .selectFrom('document_attribute')
    .select(['key', 'label', 'kind', 'choices'])
    .where('key', 'in', keys)
    .execute();
  const kept: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(sent)) {
    const field = library.find((a) => a.key === key);
    if (!field) continue;
    const checked = checkExtra({ [key]: value }, [
      { key, label: field.label, kind: field.kind, choices: field.choices ?? [] },
    ]);
    if ('set' in checked) Object.assign(kept, checked.set);
  }
  return extraBytes(kept) <= EXTRA_MAX_BYTES ? kept : {};
}

/**
 * A kind deleted while documents still used it (0035), gone for good once
 * none does: when the last of them is filed under another kind, or removed
 * for good (5.24). Quietly: its delete was said in the log when it was
 * made. The row is held first, so two documents leaving it at once cannot
 * each see the other still there.
 */
export async function dropDeletedType(trx: Db, key: string): Promise<void> {
  const deleted = await trx
    .selectFrom('document_type')
    .select('key')
    .where('key', '=', key)
    .where('deleted_at', 'is not', null)
    .forUpdate()
    .executeTakeFirst();
  if (!deleted) return;
  await trx
    .deleteFrom('document_type')
    .where('key', '=', key)
    .where(sql<boolean>`not exists (select 1 from document d where d.type_key = ${key})`)
    .execute();
  forgetTypes(trx);
}

/**
 * The expected day's question (0135): "Has the new passport arrived?" — the
 * document's own reminder, one open at most, moved to the day when there is
 * one already (Still waiting), made otherwise. Due at once on a day already
 * here; otherwise waiting for it, as any reminder.
 */
async function askOnExpectedDay(
  trx: Db,
  p: Principal,
  documentId: string,
  expected: string,
  today: string,
  kindLabel: string | null,
): Promise<void> {
  const status = expected <= today ? 'due' : 'scheduled';
  const note = renewalQuestion(kindLabel);
  const open = await trx
    .selectFrom('reminder')
    .select('id')
    .where('document_id', '=', documentId)
    .where('renewal', '=', true)
    .where('status', 'in', ['scheduled', 'due', 'snoozed'])
    .forUpdate()
    .executeTakeFirst();
  if (open) {
    await trx
      .updateTable('reminder')
      .set({ fire_at: expected, status, snoozed_until: null, note })
      .where('id', '=', open.id)
      .execute();
    return;
  }
  await trx
    .insertInto('reminder')
    .values({
      household_id: p.householdId,
      document_id: documentId,
      kind: 'manual',
      renewal: true,
      fire_at: expected,
      note,
      status,
      created_by: p.accountId,
    })
    .execute();
}

/**
 * A document's renewal under way, as every reader is told it (0135): the day
 * the new one is expected, when it was marked, and who marked it on the
 * activity log's terms (`named`). Null while none is.
 */
function renewalView(
  row: Pick<DocRow, 'renewal_expected_on' | 'renewal_marked_at' | 'renewal_marked_by'>,
  named: Map<string, string>,
): RenewalUnderWayView | null {
  if (row.renewal_expected_on == null || row.renewal_marked_at == null) return null;
  return {
    expected_on: String(row.renewal_expected_on).slice(0, 10),
    at: new Date(row.renewal_marked_at).toISOString(),
    by_name: row.renewal_marked_by ? (named.get(row.renewal_marked_by) ?? null) : null,
  };
}

function extraOf(v: unknown): Record<string, unknown> {
  const parsed: unknown = typeof v === 'string' ? JSON.parse(v) : v;
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

function scopeFor(doc: Pick<DocRow, 'visibility' | 'owner_member_id'>, householdId: string) {
  switch (doc.visibility) {
    case 'household':
      return { householdId, kind: 'household' as const };
    case 'adults':
      return { householdId, kind: 'adults' as const };
    case 'private':
      return { householdId, kind: 'member' as const, memberId: doc.owner_member_id };
  }
}

/** Its newest version's details confirmed for it: no longer the version before's. */
export async function confirmNewest(trx: Db, documentId: string): Promise<void> {
  await trx
    .updateTable('document_version')
    .set({ details_unconfirmed: false })
    .where('id', '=', (eb) =>
      eb
        .selectFrom('document_version')
        .select('id')
        .where('document_id', '=', documentId)
        .orderBy('version_no', 'desc')
        .limit(1),
    )
    .where('details_unconfirmed', '=', true)
    .execute();
}

function versionView(v: {
  id: string;
  document_id: string;
  version_no: number;
  filename: string;
  mime: string;
  byte_size: string | number;
  sha256: Buffer;
  page_count: number | null;
  ocr_status: string;
  uploaded_at: Date;
  preview_state: string;
  preview_pages: number | null;
  file_removed_at: Date | null;
}): VersionView {
  return {
    id: v.id,
    document_id: v.document_id,
    version_no: v.version_no,
    filename: v.filename,
    mime: v.mime,
    byte_size: Number(v.byte_size),
    sha256: v.sha256.toString('hex'),
    page_count: v.page_count,
    ocr_status: v.ocr_status,
    uploaded_at: v.uploaded_at.toISOString(),
    // Known once drawn, or known that it never will be; null until then. A
    // health record kept as it is is never drawn (H5): none, from the start.
    preview_pages: isRecordFormat(v.mime)
      ? 0
      : v.preview_state === 'ready' ||
          v.preview_state === 'unsupported' ||
          v.preview_state === 'failed'
        ? (v.preview_pages ?? 0)
        : null,
    // Never opened by the vault, and downloaded only (0.9.0, H5).
    ...(isRecordFormat(v.mime) ? { stored_as_is: true } : {}),
    // A restore from before its removal brought the record back, not the file (5.24).
    file_removed: v.file_removed_at !== null,
  };
}

/** A date as a version's columns keep it. */
/**
 * Whether an edit to Expires says the renewed paper has come (0135): moved
 * to a later day, or taken away. An earlier day, or the same, leaves its
 * renewal under way.
 */
function renewalArrived(before: string | null, after: string | null): boolean {
  if (after == null) return true;
  if (before == null) return true;
  return String(after).slice(0, 10) > String(before).slice(0, 10);
}

function dateValueOf(on: string | null, precision: string | null): DateValue | null {
  return on
    ? { date: isoDate(on) as string, precision: (precision ?? 'day') as DateValue['precision'] }
    : null;
}

/** Its record came back with a restore; its file had been removed for good (5.24). */
const fileRemoved = () => new ApiError(410, 'file_removed', FILE_REMOVED);

/** The step-up opening a document asks for: "only me" first, then Essentials. */
/**
 * Whether this session confirmed it's them within the last five minutes
 * (0.9.0-dev.87), as step-up counts it: an Only me or an Essential note's
 * words are given only then, outside GET and PATCH /documents/{id}, which ask.
 */
async function confirmedLately(trx: Db, p: Principal): Promise<boolean> {
  const row = await trx
    .selectFrom('session')
    .select('verified_at')
    .where('id', '=', p.sessionId)
    .executeTakeFirst();
  const at = row?.verified_at ? new Date(row.verified_at).getTime() : 0;
  return Date.now() - at <= STEP_UP_WINDOW_MS;
}

export type SensitiveAction = 'open_private_document' | 'open_essential';
function sensitiveAction(d: { visibility: string; is_essential: boolean }): SensitiveAction | null {
  if (d.visibility === 'private') return 'open_private_document';
  return d.is_essential ? 'open_essential' : null;
}

/** The worker's job for page previews (its JOBS.renderPreviews), one per version at a time. */
const PREVIEWS_JOB = 'version.previews';
const previewJobKey = (versionId: string) => `previews:${versionId}`;
/**
 * A page asked for this long after its job was queued queues it again, in
 * case the job was lost. The queue drops the new one while the first is
 * still waiting or being drawn, so asking again never draws twice.
 */
const PREVIEW_REQUEUE_MS = 2 * 60 * 1000;

/** What is read of a document's words for a suggestion: its first pages say who and what it is. */
const PAGES_TEXT_MAX = 60_000;

const encodeCursor = (c: { k: string; id: string }) =>
  Buffer.from(JSON.stringify(c)).toString('base64url');
function decodeCursor(s: string): { k: string; id: string } {
  try {
    const c = JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as { k: string; id: string };
    if (typeof c.k !== 'string' || typeof c.id !== 'string') throw new Error();
    return c;
  } catch {
    throw new ApiError(422, 'validation_failed', 'That page cursor is not valid.');
  }
}

/**
 * CAP-03: the formats the vault accepts. Detected from the bytes, not the
 * name. The scanner folder (S3) takes the same, from @fdv/shared. A health
 * record kept as it is (0.9.0, H5) is filed from a batch's item as it came.
 */
const ACCEPTED: Readonly<Record<string, string>> = STORED_KINDS;

/** Word and Excel: zips inside, taken at what the browser said they are, as ever. */
const OFFICE_TYPES = new Set(Object.keys(UPLOAD_KINDS).filter((m) => m.includes('openxmlformats')));

/** What a sniff takes: since H5, the health record formats too, where a person adds them. */
export interface SniffOptions {
  /**
   * XML, JSON, DICOM and ZIP kept as they are (`RECORD_KINDS`): a single
   * add, a new version, a person's batch item. Never a computer's key.
   */
  records?: boolean;
}

/** Leading white space, a UTF-8 byte-order mark among it (`\s` takes U+FEFF too). */
const LEADING = /^\s*/;

/**
 * Whether the first bytes are a record's (H5): a DICOM image's `DICM` at
 * 128, a ZIP's `PK` signature, or the start of UTF-8 text that is XML (`<`)
 * or JSON (`{` or `[`). Compared, never parsed; the rest of a text file is
 * checked as UTF-8 as it flows (sniffStream).
 */
export function recordHeadFits(mime: string, head: Buffer, found: string | undefined): boolean {
  if (mime === DICOM_MIME) {
    return head.length >= 132 && head.subarray(128, 132).toString('latin1') === 'DICM';
  }
  if (mime === ZIP_MIME) {
    // A zip's local header, an empty zip's end, or a spanned zip's marker.
    return (
      head.length >= 4 &&
      head[0] === 0x50 &&
      head[1] === 0x4b &&
      ((head[2] === 3 && head[3] === 4) ||
        (head[2] === 5 && head[3] === 6) ||
        (head[2] === 7 && head[3] === 8))
    );
  }
  if (mime !== XML_MIME && mime !== JSON_MIME) return false;
  // Text: nothing file-type knows but XML, and UTF-8 as far as it reaches.
  if (found !== undefined && found !== XML_MIME) return false;
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(head, { stream: true });
  } catch {
    return false;
  }
  const first = text.replace(LEADING, '').charAt(0);
  return mime === XML_MIME ? first === '<' : first === '{' || first === '[';
}

/**
 * A pass-through that inspects the first bytes as they flow and resolves
 * `detected` once it has seen enough (or the stream ended). It never stops
 * the flow: breaking out of an async iterator would destroy the upload.
 * A batch's items are told apart the same way (I1): the kinds a single add
 * takes, and no others.
 *
 * A health record (H5, `records`) must be what it says it is — by its
 * type, or for a type that says nothing its name — and its bytes bear it
 * out: DICOM and ZIP by their signatures, XML and JSON as UTF-8 text from
 * the first byte to the last, `detected` resolving only once the last has
 * passed. Nothing is unzipped or parsed.
 */
export function sniffStream(declaredMime: string, filename: string, opts: SniffOptions = {}) {
  const SNIFF_BYTES = 4100;
  let head: Buffer = Buffer.alloc(0);
  let settling: Promise<void> | null = null;
  let resolve!: (v: { mime: string; ext: string }) => void;
  let reject!: (e: Error) => void;
  const detected = new Promise<{ mime: string; ext: string }>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  detected.catch(() => undefined); // observed again by the caller

  const declared = declaredMime.split(';')[0]?.trim() || '';
  const claimed = opts.records ? claimedRecordFormat(declaredMime, filename) : null;
  // XML or JSON: every byte read as UTF-8 as it passes, and the answer held
  // until the last has.
  const utf8 =
    claimed === XML_MIME || claimed === JSON_MIME
      ? new TextDecoder('utf-8', { fatal: true })
      : null;
  let utf8Bad = false;
  let held: { mime: string; ext: string } | null = null;
  const detail = (found: string | undefined) =>
    `detected ${found ?? 'unknown'}, declared ${declaredMime}, name ${filename}`;

  const settle = () =>
    (settling ??= (async () => {
      const { fileTypeFromBuffer } = await import('file-type');
      const found = await fileTypeFromBuffer(head);
      const foundMime = found?.mime;
      // A zip file-type knows for Word or Excel stays what it is, whatever
      // it was sent as or called.
      if (foundMime && OFFICE_TYPES.has(foundMime)) {
        resolve({ mime: foundMime, ext: UPLOAD_KINDS[foundMime] as string });
        return;
      }
      // A record, where one may be: what it says it is, if its first bytes
      // bear it out; or, said as nothing and named as nothing, what its bytes
      // are — a DICOM image (`DICM` at 128) or a plain ZIP (the H5 review: a
      // hospital CD's IM00001). A Word or Excel file sent as one stays it:
      // claimedRecordFormat and recordByBytes take nothing sent as Office.
      const record = claimed ?? (opts.records ? recordByBytes(declaredMime, foundMime) : null);
      if (record) {
        if (!recordHeadFits(record, head, foundMime)) {
          reject(
            new ApiError(415, 'unsupported_type', recordRefusedWords(record), {
              detail: detail(foundMime),
            }),
          );
          return;
        }
        const got = { mime: record, ext: ACCEPTED[record] as string };
        if (utf8) held = got;
        else resolve(got);
        return;
      }
      // What its bytes are, and nothing else. A file file-type does not
      // know — an SVG, a drawing script, text — is refused whatever it was
      // sent as: what the browser said never makes a file a picture or a
      // PDF. A zip it cannot tell for Word or Excel is taken as the one it
      // was sent as, those two alone (read only by the vault's own Word
      // reader, never drawn); sent as anything else, it is refused.
      // A PDF with a little before its header — which poppler reads, and
      // the worker's own check (drawnKindOf) takes — is a PDF when it was
      // sent as one: `%PDF-` within its first 1 KiB. Nothing else sent is
      // believed.
      const leadingPdf =
        foundMime === undefined &&
        declared === 'application/pdf' &&
        head.subarray(0, 1024).includes('%PDF-', 0, 'latin1');
      const mime = leadingPdf
        ? 'application/pdf'
        : foundMime === 'application/zip'
          ? OFFICE_TYPES.has(declared)
            ? declared
            : undefined
          : foundMime;
      const ext = mime ? UPLOAD_KINDS[mime] : undefined;
      if (!mime || !ext) {
        reject(
          new ApiError(
            415,
            'unsupported_type',
            opts.records
              ? 'That kind of file cannot be stored here. PDFs, photos and scans are fine. So are Word and Excel files, and health records kept as they are (XML, JSON, DICOM, ZIP).'
              : 'That kind of file cannot be stored here. PDFs, photos and scans are fine.',
            { detail: detail(foundMime) },
          ),
        );
        return;
      }
      resolve({ mime, ext });
    })());

  const stream = new PassThrough({
    transform(chunk: Buffer, _enc, cb) {
      if (head.length < SNIFF_BYTES) head = Buffer.concat([head, chunk]).subarray(0, SNIFF_BYTES);
      if (utf8 && !utf8Bad) {
        try {
          utf8.decode(chunk, { stream: true });
        } catch {
          utf8Bad = true;
        }
      }
      if (head.length >= SNIFF_BYTES) void settle();
      cb(null, chunk);
    },
    flush(cb) {
      void settle().then(() => {
        if (utf8 && !utf8Bad) {
          try {
            // A character cut off at the very end is not text either.
            utf8.decode();
          } catch {
            utf8Bad = true;
          }
        }
        if (held) {
          if (utf8Bad) {
            reject(
              new ApiError(415, 'unsupported_type', recordRefusedWords(held.mime), {
                detail: `not UTF-8, declared ${declaredMime}, name ${filename}`,
              }),
            );
          } else {
            resolve(held);
          }
        }
        cb();
      }, cb);
    },
  });
  return { stream, detected };
}

async function moveObject(
  adapter: {
    kind: string;
    get: (k: string) => Promise<Readable>;
    put: (k: string, s: Readable) => Promise<unknown>;
    delete: (k: string) => Promise<void>;
  },
  from: string,
  to: string,
): Promise<string> {
  // Both adapters re-put and delete; the local adapter's put is a verified
  // copy, and S3 copies server-side in a later iteration. Cheap enough at
  // household scale, and it keeps the key layout honest.
  await adapter.put(to, await adapter.get(from));
  await adapter.delete(from);
  return to;
}

/** Upload keys are UUIDs, written the usual way: 8-4-4-4-12 hex digits. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A pending claim younger than this is a try that is still running. */
const CLAIM_FRESH_MS = 15 * 60_000;

/** One try at a time per key, in one household. */
const lockKey = (trx: Db, householdId: string, key: string) =>
  sql`select pg_advisory_xact_lock(hashtextextended(${`${householdId}:${key.toLowerCase()}`}, 0))`.execute(
    trx,
  );

// None of these says what a key made: it may be somebody else's upload.
const keyReused = () =>
  new ApiError(
    409,
    'idempotency_key_reused',
    'That upload key was already used for something else.',
  );

const uploadInProgress = () =>
  new ApiError(
    409,
    'upload_in_progress',
    'This upload is already on its way. Trying again in a moment.',
    {
      retriable: true,
      retryAfter: 5,
    },
  );

const unknownUpload = () => new ApiError(404, 'not_found', 'That upload is not known here.');

const tooLarge = () => new ApiError(413, 'too_large', 'That file is too big for this vault.');

const storageUnreachable = (detail: string) =>
  new ApiError(
    503,
    'storage_unreachable',
    "We can't reach where your files are kept. Your file was not saved; try again.",
    { detail, retriable: true, retryAfter: 30 },
  );

/**
 * `note_name` for a note with no title (0.9.0, N1, the re-check): its first
 * words, from words the reader is given — nothing for anything else.
 */
function noteName(
  typeKey: string | null,
  title: string | null,
  words: string | null,
): { note_name?: string } {
  if (typeKey !== NOTE_KIND || title?.trim()) return {};
  const name = noteFirstWords(words);
  return name ? { note_name: name } : {};
}
