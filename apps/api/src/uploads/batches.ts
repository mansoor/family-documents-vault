import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { PassThrough } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import {
  DecryptStream,
  EncryptStream,
  itemAppHintsBinding,
  itemFolderBinding,
  itemPriorBinding,
  itemProposalsBinding,
  newKey,
  openBytes,
  sealBytes,
  unwrapKey,
  wrapKey,
  type ScopeKeys,
} from '@fdv/crypto';
import { appendAudit, withPrincipal, type Db, householdZone } from '@fdv/db';
import {
  ACCEPT_READY_MAX,
  ACCEPT_UNDO_MINUTES,
  untouchedAccept,
  type AcceptReadySkip,
  type BatchAcceptReadyInput,
  type BatchAcceptReadyResult,
  type BatchLevel,
  type BatchLevelCounts,
  type BatchUndoInput,
  type BatchUndoResult,
  type UndoKept,
  BATCH_MAX_FILES,
  BATCH_NAME_MAX,
  batchVisibility,
  can,
  normaliseTags,
  tagsProblem,
  deviceBatchName,
  dropFileName,
  INCOMING_KEEP_DAYS,
  localToday,
  incomingFileName,
  itemFolder,
  levelItem,
  appFilesItself,
  folderMatcher,
  type FolderSuggestion,
  lockInEffect,
  suspensionInEffect,
  PREVIEW_MAX_PAGES,
  PRIVATE_TO_THEM,
  TEEN_KEEPS_SENSITIVE,
  refusalFor,
  seesLocation,
  isLearned,
  issuerMatchKey,
  NUMBER_SEPARATORS,
  numberKey,
  RENEWALS_MAX,
  storedExpiryLabels,
  storedLearnedClash,
  storedLocalAi,
  type StoredLocalAi,
  periodic,
  storedPaper,
  storedProposal,
  VERSION_ACCEPT_FIELDS,
  type BatchAccepted,
  type BatchRenewal,
  type BatchAcceptInput,
  type BatchCounts,
  type BatchDefaults,
  type BatchDetail,
  type BatchDuplicate,
  type BatchInput,
  type BatchItemView,
  type BatchReadFailure,
  type BatchReadState,
  type BatchView,
  type BatchWaitingCounts,
  type CaptureMetadata,
  type DetailProposal,
  type IncomingPreviewState,
  type ItemProposals,
  type Proposed,
  type BatchLearning,
  type LearnedClash,
  type PaperReading,
  type LevelKind,
  type LevelInput,
  type Visibility,
  NOTE_KIND,
  storedAppHints,
  type AppHints,
  type AppLevelInput,
} from '@fdv/shared';
import { deleteAll, readAll, StorageError, type StorageAdapter } from '@fdv/storage';
import { sql } from 'kysely';
import { z } from 'zod';
import type { Principal, RequestMeta } from '../auth/service.js';
import type { CollectionService } from '../collections/service.js';
import {
  kindGiven,
  kindSeen,
  seenDocument,
  sniffStream,
  typeView,
  type DocumentService,
  type Enqueue,
  confirmNewest,
} from '../documents/service.js';
import { holdDocumentRows, ownedObjects, versionObjects } from '../documents/purge.js';
import { sensitiveStart } from '../documents/sensitive-start.js';
import {
  changedSince,
  dateOf,
  derivedAsTheyAre,
  lastLine,
  putDerivedBack,
  REMINDER_OPEN,
  renewalChange,
  storedDerived,
  storedRenewal,
  storedFields,
  storedLine,
  type DerivedReminder,
  type PriorFields,
} from '../documents/renewal.js';
import { ApiError } from '../errors.js';
import { confirmedByAccept } from '../reading-check/filing.js';
import type { VaultService } from '../vaults/service.js';
import { incomingPreviewKey } from './incoming.js';
import { forgetLearned, learnedOf, learnFromAccept, unlearnAccept } from './learning.js';

/**
 * Many documents at once (Phase 6, I1).
 *
 * Somebody who may add documents makes a batch — a name, and defaults
 * that fill only what is blank (the owner's decision Q4) — and sends its
 * files to it one request at a time, up to BATCH_MAX_FILES. Each file is an
 * item: an incoming file (0044, 0047) that names its batch, not a request,
 * encrypted from its first byte under the uploader's own member key, its
 * pages drawn by the worker one at a time a household (`batch.previews`).
 * It waits in the uploader's Inbox until they accept it — filed as a
 * document through the commit every upload goes through
 * (DocumentService.fileIncoming), with every detail the single add's card
 * takes, and a collection — or remove it, which removes its bytes as a
 * refused file's are. What nobody decides is removed with its batch, 30
 * days after the batch was made, by the worker's daily sweep.
 *
 * Who: only the uploader (Q3). The database keeps a batch and its items to
 * the member who made them, while they may add documents (0062): another
 * adult, an owner, a teen, a viewer and a guest are given nothing — no
 * batch, no item, no count. Until an item is accepted there is no line in
 * the activity log either: filed, it is a document's lines, as any new
 * document's are. A viewer or a guest is refused (403), as adding is.
 *
 * Duplicates by SHA-256: of a document the uploader can see — never one
 * they cannot, which would say another person's Only me document exists —
 * or of another of their own items waiting, sent before it. Worked out as
 * it is asked, so a document made Only me since is no longer named.
 *
 * Read and proposed for (I2): the worker reads each item once its pages are
 * drawn, and seals what its words propose under the item's own key. Each
 * item's level, tags, clashes and what its card starts from are worked out
 * here, as it is asked, for the uploader alone (`levelItem`): from what the
 * pages proposed, the batch's defaults as they are now and the kinds as
 * they are now — so a default or a kind changed re-levels every item, and
 * nothing is read again. An accept takes what it is sent, and the batch's
 * defaults for what is not: never a proposal nobody chose.
 *
 * Duplicates as versions (0.8.0, S1): an item the same file as a document
 * the uploader can see says so, and is most likely discarded. One that is
 * probably the same paper, or its renewal — judged on what its pages
 * proposed alone, under the uploader's own rules, as it is asked: the same
 * kind and number, or the same kind, person and issuer — names the
 * documents of theirs they may change (`renewals`), and may be added to one
 * as its new version (`into_document_id`): through the commit every
 * version goes through (DocumentService.fileIncoming), its dates and number
 * through the edit every change goes through, and taken back as Accept all
 * Ready's are — the version, never the document (0067). Nothing of a match
 * is stored; only what an Undo needs, sealed (`prior_sealed`).
 *
 * The order every decision takes its locks in, as a file sent in does
 * (incoming.ts): the uploader's own membership (shared), the batch, the
 * item, then the document and its collection, and the activity log last.
 */

/** The worker's job (apps/worker/src/queue.ts JOBS.batchPreviews): the names match. */
export const BATCH_PREVIEWS_JOB = 'batch.previews';
/** One queued and one being drawn a household: a batch of 200 never starves the rest. */
export const batchPreviewsKey = (householdId: string) => `batch-previews:${householdId}`;
/** The worker's job for a version's page count, thumbnail and OCR. */
const VERSION_PROCESS_JOB = 'version.process';
/** And the leftovers of a removal the vault finishes (purge.leftovers). */
const PURGE_LEFTOVERS_JOB = 'purge.leftovers';

const DAY = 864e5;

/** An upload whose bytes have stopped arriving this long ago holds no place in its batch. */
const UPLOAD_FRESH_MS = 15 * 60_000;

const defaultsBody = z
  .object({
    owner_member_id: z.string().uuid().nullable(),
    type_key: z.string().min(1).max(64).nullable(),
    visibility: z.enum(['household', 'adults', 'private']).nullable(),
    physical_location: z.string().max(500).nullable(),
    collection_id: z.string().uuid().nullable(),
    // Tidied first, then held to a document's caps, in words (T1 review, L3).
    tags: z.array(z.string().max(400)).max(500),
    is_essential: z.boolean(),
    // Sensitive (0.9.0, AIR2): null as each kind says.
    sensitive: z.boolean().nullable(),
  })
  .partial()
  .strict();

export const batchBody = z
  .object({
    name: z.string().max(200).nullable(),
    defaults: defaultsBody,
  })
  .partial()
  .strict();

export interface BatchUpload {
  filename: string;
  /**
   * The uploader's Idempotency-Key for this file, when they sent one: a
   * file sent again after its answer was lost is answered with the item it
   * made, not made twice (the I1 review).
   */
  idempotencyKey?: string;
  /** What the browser said it is: only Word and Excel are taken at its word, as a single add's. */
  mime: string;
  /**
   * A health record kept as it is may be this item (0.9.0, H5): a person's
   * upload; never a computer's key, which sends scans.
   */
  records?: boolean;
  stream: Readable;
  /** True when the multipart parser cut the file off at the size limit. */
  truncated: () => boolean;
  /** Once the file has arrived: the route's last chance to refuse (anything sent after it). */
  finished: () => Promise<void>;
  /**
   * Asked inside the transaction that makes its row, after the uploader is
   * held, and again in the one that finishes it: a computer's key still
   * live (0.8.0, D1), held until each commits.
   */
  stillAllowed?: (trx: Db) => Promise<void>;
  /**
   * Asked in the transaction that finishes it, once its bytes are all here
   * and before it is waiting: a computer's day's room, and its last sending
   * noted (0.8.0, D1). A refusal here removes it as any other.
   */
  arrived?: (trx: Db, bytes: number) => Promise<void>;
  /**
   * Asked in the transaction that makes its row, once it is made: a
   * connected app's send (0.9.0, APP1) is tied to its item there, and its
   * hints sealed under the item's own key, beside its proposals.
   */
  made?: (trx: Db, item: { id: string; fileKey: Buffer }) => Promise<void>;
  /**
   * The plain bytes' SHA-256, as they are counted on the way in: a
   * connected app's send is answered with it, and its replay compared
   * (APP1). Told once the file has arrived whole.
   */
  hashed?: (sha256: Buffer) => void;
  /**
   * Where the file was under the folder it was added from (0.8.0, S2): the
   * web's `relative_path`, a scanner folder's subfolder, a computer's
   * watched folder (D1's `relative_path`). Its folders are kept — the file's
   * own name dropped when it is the last segment, each segment tidied, at
   * most FOLDER_SEGMENTS_MAX of them (`itemFolder`) — sealed under the
   * item's own key with its row, and suggest its details to its uploader
   * alone. Null or absent: it came from no folder.
   */
  relativePath?: string | null;
  /**
   * Refuse an uploader whose sign-in is paused too, not only locked, in
   * both transactions (0.9.0, APP5): a connected app's file, which lands in
   * somebody's Inbox with nobody there to see it.
   */
  paused?: boolean;
}

const notHere = () => new ApiError(404, 'not_found', 'That batch is not here.');
const noItem = () => new ApiError(404, 'not_found', 'That file is not waiting in this batch.');
const decidedAlready = () =>
  new ApiError(409, 'already_decided', 'This file has been accepted or removed already.');
const refused = () => new ApiError(403, 'forbidden', refusalFor('document.add'));
const inProgress = () =>
  new ApiError(
    409,
    'upload_in_progress',
    'This file is already on its way. Trying again in a moment.',
    {
      retriable: true,
      retryAfter: 5,
    },
  );
const busy = () =>
  new ApiError(503, 'busy', 'The vault was busy just then. Try again.', {
    retriable: true,
    retryAfter: 1,
  });
const tooLarge = () => new ApiError(413, 'too_large', 'That file is too big for this vault.');
/** The file's stream ended before the file did (the D1 review, F1): nothing is kept of it. */
const incomplete = () =>
  new ApiError(400, 'upload_incomplete', 'The file did not arrive whole. Send it again.', {
    retriable: true,
  });
const storageUnreachable = (detail: string) =>
  new ApiError(
    503,
    'storage_unreachable',
    "We can't reach where your files are kept. That file was not saved; try it again.",
    { detail, retriable: true, retryAfter: 30 },
  );
const invalid = (message: string, detail: string) =>
  new ApiError(422, 'validation_failed', message, { detail });

/** Why a document Accept all Ready filed is kept, in words (I3). */
const UNDO_KEPT: Readonly<Record<UndoKept, string>> = {
  too_late: `More than ${ACCEPT_UNDO_MINUTES} minutes have passed, so it stays a document. Move it to the Trash from Documents if it should not be there.`,
  not_undoable: 'It was not filed by Accept all Ready, or it has been taken back already.',
  changed:
    'It stays a document: since it was filed, somebody changed it, made a link to it, added a copy or moved it to the Trash.',
  not_found: 'That file is not in this batch.',
  failed: 'It could not be taken back just then, so it is still a document. Try again.',
};

/** Why a version added from a batch is kept, in words (S1): the document was there before. */
const VERSION_KEPT: Readonly<Record<UndoKept, string>> = {
  too_late: `More than ${ACCEPT_UNDO_MINUTES} minutes have passed, so it stays the document’s newest version.`,
  not_undoable: UNDO_KEPT.not_undoable,
  changed:
    'It stays the document’s newest version: since it was added, somebody changed the document, added another version, used a link to it or moved it to the Trash.',
  not_found: UNDO_KEPT.not_found,
  failed:
    'It could not be taken back just then, so it is still a version of the document. Try again.',
};

/**
 * An item taken back (I3, S1): waiting again, its decision gone, undrawn and
 * unread — to be drawn and read again by the worker (its new object is set
 * beside this).
 */
const WAITING_AGAIN = {
  state: 'received',
  decided_by: null,
  decided_at: null,
  document_id: null,
  version_id: null,
  undo_until: null,
  object_removed_at: null,
  preview_state: 'none',
  preview_requested_at: null,
  preview_pages: null,
  read_state: 'waiting',
  read_failure: null,
  read_started_at: null,
  read_attempts: 0,
  read_not_before: null,
  // Its waits on the vault, from an earlier read, go too: counted from
  // nought, it is not given up as not reachable early (I2's rules).
  read_waits: 0,
  read_waited_since: null,
} as const;

/** Every page there could be of an item: PREVIEW_MAX_PAGES of them, drawn or not. */
const pageKeys = (storageKey: string) =>
  Array.from({ length: PREVIEW_MAX_PAGES }, (_, i) => incomingPreviewKey(storageKey, i + 1));

interface BatchRow {
  id: string;
  name: string | null;
  created_at: Date;
  ends_at: Date;
  default_owner_member_id: string | null;
  default_type_key: string | null;
  default_visibility: Visibility | null;
  default_physical_location: string | null;
  default_collection_id: string | null;
  default_tags: string[];
  default_essential: boolean;
  /** Sensitive (0090): null, as each kind says. */
  default_sensitive: boolean | null;
}

interface ItemRow {
  id: string;
  batch_id: string | null;
  batch_name: string | null;
  batch_created_at: Date;
  original_name: string | null;
  mime: string | null;
  byte_size: string | number | null;
  sha256: Buffer | null;
  received_at: Date | null;
  state: string;
  read_state: string | null;
  read_failure: string | null;
  proposals_sealed: Buffer | null;
  folder_sealed: Buffer | null;
  file_key_wrapped: Buffer;
  wrapped_by_scope: string;
  preview_state: string;
  preview_pages: number | null;
  document_id: string | null;
  document_seen: boolean | null;
  /** From an email whose sender the mailbox's check could not vouch for (0069, S4). */
  sender_unverified: boolean;
  /** Accepted as a new version of a document there before (0067, S1). */
  as_version: boolean;
  /** Sent by a connected app (0109, APP1): its batch's app. */
  app_id: string | null;
}

/** An item waiting, as a decision reads it. */
interface WaitingRow {
  id: string;
  state: string;
  original_name: string | null;
  mime: string | null;
  byte_size: string | number | null;
  sha256: Buffer | null;
  cipher_bytes: string | number | null;
  cipher_sha256: Buffer | null;
  storage_key: string;
  vault_id: string;
  file_key_wrapped: Buffer;
  wrapped_by_scope: string;
  preview_state: string;
  preview_pages: number | null;
  /** Where it came from (S2), sealed under its own key: kept on the document it becomes (C4). */
  folder_sealed: Buffer | null;
}

/**
 * What an accept learns from (I4): the card as it started, and whether its
 * pages were read; and the page's reading the worker sealed with its
 * proposal (0.9.0, R1), for the sender's layout.
 */
interface LearnFrom {
  read: boolean;
  proposals: ItemProposals | null;
  paper: PaperReading | null;
  /** Its level as it was accepted: an item at Check was looked at (R1, W2). */
  level: string | null;
}

/** Where a filing put its copy of the file: removed if its transaction fails. */
interface Placed {
  key: string | null;
  vaultId: string | null;
}

/** What one item filed became. */
interface Filed {
  file: { id: string; storage_key: string; vault_id: string };
  documentId: string;
  versionId: string;
  warnings: string[];
  /** Filed by Accept all Ready: until when it may be taken back. */
  undoUntil: Date | null;
}

const BATCH_COLUMNS = [
  'b.id',
  'b.name',
  'b.created_at',
  'b.ends_at',
  'b.default_owner_member_id',
  'b.default_type_key',
  'b.default_visibility',
  'b.default_physical_location',
  'b.default_collection_id',
  'b.default_tags',
  'b.default_essential',
  'b.default_sensitive',
] as const;

export interface BatchOptions {
  /** A batch's removal, held once it is fenced and before its rows go (the I1 review): for the races. */
  betweenRemoval?: (batchId: string) => Promise<void>;
  /** Told of each item whose sealed proposal is opened (the I2 review): for the tests. */
  opened?: (itemId: string) => void;
  /** An Undo, held once it holds the item and the document, before it changes them (I3): for the races. */
  undoHeld?: (itemId: string) => Promise<void>;
  /** An accept, held once it has taught its first step (the I4 review, I4-5): for the races. */
  learnTaught?: (itemId: string) => Promise<void>;
}

export class BatchService {
  constructor(
    private readonly db: Db,
    private readonly keys: ScopeKeys,
    private readonly vaults: VaultService,
    private readonly documents: DocumentService,
    private readonly collections: CollectionService,
    private readonly maxUploadBytes: number,
    private readonly enqueue: Enqueue = async () => undefined,
    private readonly opts: BatchOptions = {},
  ) {}

  /** The most one file may be: a single add's limit (FDV_MAX_UPLOAD_BYTES). */
  get fileLimit(): number {
    return this.maxUploadBytes;
  }

  /** Only whoever may add documents: a viewer or a guest is refused, as adding is. */
  private mayAdd(p: Principal): void {
    if (!can(p.role, 'document.add')) throw refused();
  }

  /**
   * The uploader as they are now, held until the change commits: a role
   * changed, a sign-in taken away or locked (5.28) waits for it, and it for
   * them. One who can no longer add documents is refused as anybody else
   * who cannot.
   */
  private async stillAdds(trx: Db, p: Principal, opts: { paused?: boolean } = {}): Promise<void> {
    const me = await trx
      .selectFrom('account_household')
      .select(['role', 'suspended_at', 'suspended_until', 'suspend_reason'])
      .where('account_id', '=', p.accountId)
      .where('household_id', '=', p.householdId)
      .forShare()
      .executeTakeFirst();
    if (!me || !can(me.role, 'document.add') || lockInEffect(me)) throw refused();
    // Paused too (after a restore), for what nobody is there to see: a
    // connected app's file landing in somebody's Inbox, or filed with
    // nobody looking (0.9.0, APP5) — under the row's own lock.
    if (opts.paused && suspensionInEffect(me)) throw refused();
    // The database answers this transaction as the role it was asked with.
    if (me.role !== p.role) throw busy();
  }

  // ------------------------------------------------------------- batches

  /** POST /batches: a batch of the caller's own, with its defaults. */
  async create(p: Principal, input: BatchInput, _meta: RequestMeta): Promise<BatchDetail> {
    this.mayAdd(p);
    const id = await withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p);
      const defaults = await this.checkedDefaults(trx, p, input.defaults ?? {}, null);
      const now = new Date();
      const row = await trx
        .insertInto('intake_batch')
        .values({
          household_id: p.householdId,
          created_by: p.accountId,
          member_id: p.memberId,
          name: nameOf(input.name),
          ...defaults,
          created_at: now,
          ends_at: new Date(now.getTime() + INCOMING_KEEP_DAYS * DAY),
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      return row.id;
    });
    return this.get(p, id);
  }

  /**
   * A computer's batch for the day a file arrives (0.8.0, D1), on the
   * household's calendar: "From <computer>, <date>", made by its first file
   * that day, with no defaults — or, for an Idempotency-Key the computer
   * sent with a file before, the batch that file went into, so a file sent
   * again after midnight is still answered with the item it made. As its
   * person, who must still be able to add documents; the database lets a
   * batch name only a live computer of its own member (0070).
   */
  async deviceBatch(
    p: Principal,
    device: { id: string; name: string },
    idempotencyKey: string,
    now: Date = new Date(),
  ): Promise<string> {
    this.mayAdd(p);
    return withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p);
      const prior = await trx
        .selectFrom('incoming_file as f')
        .innerJoin('intake_batch as b', 'b.id', 'f.batch_id')
        .select('b.id')
        .where('b.device_id', '=', device.id)
        .where('f.idempotency_key', '=', idempotencyKey)
        .executeTakeFirst();
      if (prior) return prior.id;
      const household = await trx
        .selectFrom('household')
        .select('timezone')
        .executeTakeFirstOrThrow();
      const day = localToday(householdZone(household.timezone), now);
      const today = () =>
        trx
          .selectFrom('intake_batch')
          .select('id')
          .where('device_id', '=', device.id)
          .where('device_day', '=', day)
          .executeTakeFirst();
      const found = await today();
      if (found) return found.id;
      const made = await trx
        .insertInto('intake_batch')
        .values({
          household_id: p.householdId,
          created_by: p.accountId,
          member_id: p.memberId,
          name: nameOf(deviceBatchName(device.name, day)),
          device_id: device.id,
          device_day: day,
          created_at: now,
          ends_at: new Date(now.getTime() + INCOMING_KEEP_DAYS * DAY),
        })
        .onConflict((oc) => oc.constraint('intake_batch_device_day_key').doNothing())
        .returning('id')
        .executeTakeFirst();
      if (made) return made.id;
      // Made just now by another of its files, which committed first.
      const meanwhile = await today();
      if (!meanwhile) throw busy();
      return meanwhile.id;
    });
  }

  /**
   * A computer's batch for the day, removed if nothing is in it — not even
   * a file on its way (the D1 review, F8): its first file was refused. Held
   * first, so a file another request is putting in it has committed, and is
   * counted, before this looks.
   */
  async dropIfEmpty(p: Principal, batchId: string): Promise<void> {
    await withPrincipal(this.db, p, async (trx) => {
      const held = await trx
        .selectFrom('intake_batch')
        .select('id')
        .where('id', '=', batchId)
        // A computer's, or a connected app's (0.9.0, APP1).
        .where((eb) => eb.or([eb('device_id', 'is not', null), eb('app_id', 'is not', null)]))
        .forUpdate()
        .executeTakeFirst();
      if (!held) return;
      const any = await trx
        .selectFrom('incoming_file')
        .select('id')
        .where('batch_id', '=', batchId)
        .limit(1)
        .executeTakeFirst();
      if (!any) await trx.deleteFrom('intake_batch').where('id', '=', batchId).execute();
    });
  }

  /**
   * GET /batches: the caller's own batches, newest first. Nobody else's,
   * ever. Their counts are counted by the database (the I1 review): a
   * duplicate, as an item's page says one — of a document the caller can
   * see out of the Trash, or of one of their own items waiting, sent before
   * it — found once an item, never item against item.
   */
  async list(p: Principal, opts: { levels?: boolean } = {}): Promise<BatchView[]> {
    this.mayAdd(p);
    return withPrincipal(this.db, p, async (trx) => {
      const batches = await trx
        .selectFrom('intake_batch as b')
        .select(BATCH_COLUMNS)
        .orderBy('b.created_at', 'desc')
        .orderBy('b.id')
        .execute();
      if (batches.length === 0) return [];
      const ids = batches.map((b) => b.id);
      // Every batch of theirs is here, so their waiting items are too: an
      // item sent after another with the same bytes is ranked after it.
      const counted = await sql<{
        batch_id: string;
        items: string;
        waiting: string;
        accepted: string;
        removed: string;
        duplicates: string;
      }>`
        select w.batch_id,
               count(*) filter (where w.state <> 'rejected') as items,
               count(*) filter (where w.state = 'received') as waiting,
               count(*) filter (where w.state = 'accepted') as accepted,
               count(*) filter (where w.state = 'rejected') as removed,
               count(*) filter (
                 where w.state = 'received' and w.sha256 is not null
                   and (w.nth > 1
                        or exists (select 1
                                     from document_version v
                                     join document d on d.id = v.document_id
                                    where v.household_id = ${p.householdId}::uuid
                                      and v.sha256 = w.sha256
                                      and d.deleted_at is null
                                      and ${seenDocument(p)}))
               ) as duplicates
          from (select f.batch_id, f.state, f.sha256,
                       row_number() over (partition by f.state, f.sha256
                                          order by f.received_at, f.id) as nth
                  from incoming_file f
                 where f.batch_id = any(${ids}::uuid[])
                   and f.requester_member_id = ${p.memberId}::uuid
                   and f.state in ('received', 'accepted', 'rejected')) w
         group by w.batch_id`.execute(trx);
      const by = new Map(counted.rows.map((c) => [c.batch_id, c]));
      // Each batch's levels, asked for (I3): what each waiting item's pages
      // proposed is opened to level it, as the batch's own page does.
      const levels = opts.levels ? levelsOf(await this.itemsOf(trx, p, ids)) : null;
      return batches.map((b) => {
        const c = by.get(b.id);
        const view = this.view(p, b, {
          items: Number(c?.items ?? 0),
          waiting: Number(c?.waiting ?? 0),
          accepted: Number(c?.accepted ?? 0),
          removed: Number(c?.removed ?? 0),
          duplicates: Number(c?.duplicates ?? 0),
        });
        return levels ? { ...view, levels: levels.get(b.id) ?? noLevels() } : view;
      });
    });
  }

  /**
   * GET /batches/counts: how many of the caller's own items wait, every
   * batch of theirs together — the sum of `counts.waiting` over GET
   * /batches, as the Inbox counts it, in one count: no batch listed, no
   * item opened. A file sent through a request is not an item, and
   * nobody else's is counted, an owner included (Q3): the batch is joined
   * so the database's rule for batches holds here too.
   */
  async counts(p: Principal): Promise<BatchWaitingCounts> {
    this.mayAdd(p);
    return withPrincipal(this.db, p, async (trx) => {
      const row = await trx
        .selectFrom('incoming_file as f')
        .innerJoin('intake_batch as b', 'b.id', 'f.batch_id')
        .where('f.requester_member_id', '=', p.memberId)
        .where('f.state', '=', 'received')
        .select((eb) => eb.fn.countAll<string>().as('waiting'))
        .executeTakeFirstOrThrow();
      return { waiting: Number(row.waiting) };
    });
  }

  /** GET /batches/{id}: one of the caller's batches, and its items not removed, oldest first. */
  async get(p: Principal, id: string): Promise<BatchDetail> {
    this.mayAdd(p);
    return withPrincipal(this.db, p, async (trx) => {
      const b = await this.batch(trx, id);
      const items = await this.itemsOf(trx, p, [b.id]);
      // And how many were removed: the queue's Done says so (I3).
      const removed = await trx
        .selectFrom('incoming_file')
        .select((eb) => eb.fn.countAll<string>().as('n'))
        .where('batch_id', '=', b.id)
        .where('state', '=', 'rejected')
        .executeTakeFirstOrThrow();
      return { ...this.view(p, b, { ...countsOf(items), removed: Number(removed.n) }), items };
    });
  }

  /** PATCH /batches/{id}: its name and defaults, each as sent; what is not sent stays. */
  async update(p: Principal, id: string, input: BatchInput, _meta: RequestMeta) {
    this.mayAdd(p);
    await withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p);
      const b = await this.batch(trx, id, true);
      const defaults = await this.checkedDefaults(trx, p, input.defaults ?? {}, b);
      const set = {
        ...(input.name !== undefined ? { name: nameOf(input.name) } : {}),
        ...defaults,
      };
      // Nothing sent: nothing changes.
      if (Object.keys(set).length === 0) return;
      await trx.updateTable('intake_batch').set(set).where('id', '=', b.id).execute();
    });
    return this.get(p, id);
  }

  /**
   * DELETE /batches/{id}: what is undecided in it removed, its bytes and
   * pages as a refused file's are; and the batch with it. What was accepted
   * is a document already, and stays one.
   *
   * Fenced first (the I1 review): its end is brought to now, so nothing
   * more is let in — by this API (`batch_ended`) or by the database's own
   * rule — while what is in it is removed. A file on its way is stopped:
   * its row goes now, and its bytes after (its own sending, finding no row,
   * removes them too). Then, held again, anything still undecided is taken
   * with it before the batch goes; and a row that goes before its bytes are
   * known to be gone leaves them to purge_leftover (0047, 0062).
   */
  async remove(p: Principal, id: string, _meta: RequestMeta): Promise<void> {
    this.mayAdd(p);
    const first = await withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p);
      const b = await this.batch(trx, id, true);
      await trx
        .updateTable('intake_batch')
        .set({ ends_at: sql<Date>`least(ends_at, now())` })
        .where('id', '=', b.id)
        .execute();
      return this.undecidedOut(trx, p, b.id);
    });
    await this.removeAll(p, first);
    await this.opts.betweenRemoval?.(id);
    const last = await withPrincipal(this.db, p, async (trx) => {
      // Held again: whatever got in after all is taken with it.
      const held = await trx
        .selectFrom('intake_batch')
        .select('id')
        .where('id', '=', id)
        .forUpdate()
        .executeTakeFirst();
      if (!held) return { out: { rejected: [], stopped: [] }, owed: 0 };
      const out = await this.undecidedOut(trx, p, id);
      // The rows of what was decided in it: an item whose bytes could not
      // be removed leaves them to be removed with the rest of a removal's
      // leftovers (0047's incoming_file_leaves_bytes), now.
      const left = await trx
        .selectFrom('incoming_file')
        .select((eb) => eb.fn.countAll<string>().as('n'))
        .where('batch_id', '=', id)
        .where('state', 'in', ['accepted', 'rejected'])
        .where('object_removed_at', 'is', null)
        .executeTakeFirstOrThrow();
      await trx.deleteFrom('intake_batch').where('id', '=', id).execute();
      return { out, owed: Number(left.n) + out.stopped.length };
    });
    await this.removeAll(p, last.out);
    if (last.owed > 0 || first.stopped.length > 0) {
      await this.enqueue(
        PURGE_LEFTOVERS_JOB,
        { household_id: p.householdId },
        { singletonKey: `purge.leftovers:${p.householdId}` },
      ).catch(() => undefined);
    }
  }

  /**
   * What is undecided in a held batch, taken out of it: a file on its way,
   * its row gone (its bytes owed to purge_leftover until they are removed);
   * a file waiting, removed as a refused file is — its name and hash gone.
   */
  private async undecidedOut(trx: Db, p: Principal, batchId: string) {
    const stopped = await trx
      .deleteFrom('incoming_file')
      .where('batch_id', '=', batchId)
      .where('state', '=', 'uploading')
      .returning(['id', 'storage_key', 'vault_id'])
      .execute();
    const rejected = await trx
      .updateTable('incoming_file')
      .set({
        state: 'rejected',
        decided_by: p.accountId,
        decided_at: new Date(),
        original_name: null,
        sender_note: null,
        sha256: null,
        proposals_sealed: null,
        text_sealed: null,
        folder_sealed: null,
      })
      .where('batch_id', '=', batchId)
      .where('state', '=', 'received')
      .returning(['id', 'storage_key', 'vault_id'])
      .execute();
    return { stopped, rejected };
  }

  /** Their bytes and pages, once what took them out has committed. */
  private async removeAll(
    p: Principal,
    out: {
      stopped: Array<{ id: string; storage_key: string; vault_id: string }>;
      rejected: Array<{ id: string; storage_key: string; vault_id: string }>;
    },
  ): Promise<void> {
    for (const f of out.rejected) await this.removeObjects(p, f);
    for (const f of out.stopped) {
      try {
        const adapter = await withPrincipal(this.db, p, (trx) =>
          this.vaults.adapterById(trx, f.vault_id),
        );
        await adapter.delete(f.storage_key);
      } catch {
        // Owed to purge_leftover already (0062): removed with the rest.
      }
    }
  }

  // --------------------------------------------------------------- items

  /**
   * POST /batches/{id}/items: one file into one of the caller's batches,
   * before its end, while it holds fewer than BATCH_MAX_FILES (a 201st is
   * `422 batch_full`), within the vault's size limit for a file (413), of
   * a kind a single add takes (415). Its row is made first, on its way, and
   * holds its place, so files sent at once never pass the limit together;
   * then its bytes, sniffed and counted as they come, encrypted under the
   * uploader's own member key straight to its object; then it is finished
   * and the worker asked to draw its pages. Refused anywhere, its object
   * and its row go.
   *
   * With an Idempotency-Key (the I1 review): a file sent again with the key
   * of one that arrived is answered with the item it made, `replayed`, and
   * nothing more is kept; one still on its way is `409 upload_in_progress`;
   * one removed since, `409 already_decided`.
   */
  async addItem(
    p: Principal,
    batchId: string,
    upload: BatchUpload,
    _meta: RequestMeta,
  ): Promise<{ item: BatchItemView; replayed: boolean }> {
    this.mayAdd(p);
    const dead: Array<{ id: string; storage_key: string; vault_id: string }> = [];
    const ctx = await withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p, { paused: upload.paused === true });
      await upload.stillAllowed?.(trx);
      // Held: what is counted against the limit cannot change under it.
      const b = await this.batch(trx, batchId, true);
      const key = upload.idempotencyKey ?? null;
      if (key) {
        const prior = await trx
          .selectFrom('incoming_file')
          .select(['id', 'state', 'created_at', 'storage_key', 'vault_id'])
          .where('batch_id', '=', b.id)
          .where('idempotency_key', '=', key)
          .executeTakeFirst();
        if (prior?.state === 'received' || prior?.state === 'accepted') {
          const [item] = (await this.itemsOf(trx, p, [b.id], prior.id)).filter(
            (i) => i.id === prior.id,
          );
          if (!item) throw notHere();
          return { replay: item } as const;
        }
        if (prior?.state === 'rejected') throw decidedAlready();
        if (prior?.state === 'uploading') {
          if (prior.created_at.getTime() > Date.now() - UPLOAD_FRESH_MS) throw inProgress();
          // A try that died on its way: gone, and this one in its place.
          await trx.deleteFrom('incoming_file').where('id', '=', prior.id).execute();
          dead.push(prior);
        }
      }
      if (b.ends_at.getTime() <= Date.now()) {
        throw new ApiError(
          409,
          'batch_ended',
          'This batch has ended: what was not accepted in it has been removed. Start a new one.',
        );
      }
      const taken = await trx
        .selectFrom('incoming_file')
        .select((eb) => eb.fn.countAll<string>().as('n'))
        .where('batch_id', '=', b.id)
        .where((eb) =>
          eb.or([
            eb('state', 'in', ['received', 'accepted']),
            eb.and([
              eb('state', '=', 'uploading'),
              eb('created_at', '>', new Date(Date.now() - UPLOAD_FRESH_MS)),
            ]),
          ]),
        )
        .executeTakeFirstOrThrow();
      if (Number(taken.n) >= BATCH_MAX_FILES) {
        throw new ApiError(
          422,
          'batch_full',
          `A batch holds ${BATCH_MAX_FILES} files at most. Start another batch for the rest.`,
        );
      }
      const active = await this.vaults.activeAdapter(trx, p.householdId);
      const scopeKey = await this.keys.unwrap(trx, {
        householdId: p.householdId,
        kind: 'member',
        memberId: p.memberId,
      });
      const fileKey = newKey();
      const fileId = randomUUID();
      // Where it came from (S2): sealed under its own key, bound to it, with its row.
      const folder = itemFolder(upload.relativePath, { fileName: upload.filename });
      const row = await trx
        .insertInto('incoming_file')
        .values({
          id: fileId,
          ...(folder
            ? {
                folder_sealed: sealBytes(
                  fileKey,
                  Buffer.from(folder, 'utf8'),
                  itemFolderBinding(fileId),
                ),
              }
            : {}),
          household_id: p.householdId,
          request_id: null,
          batch_id: b.id,
          review_by: 'me',
          requester_member_id: p.memberId,
          original_name: dropFileName(upload.filename),
          // The object's name says nothing about the file.
          storage_key: `${p.householdId}/batches/${b.id}/${randomBytes(16).toString('hex')}.enc`,
          vault_id: active.vaultId,
          // Bound to the item it is for: a wrapped key copied to another row does not open.
          file_key_wrapped: wrapKey(fileKey, scopeKey.key, `incoming:${fileId}`),
          wrapped_by_scope: scopeKey.id,
          scope: 'member',
          // The family's own file: this vault scans nothing (A42).
          scan_state: 'unscanned',
          read_state: 'waiting',
          idempotency_key: key,
        })
        .returning(['id', 'storage_key'])
        .executeTakeFirstOrThrow();
      await upload.made?.(trx, { id: row.id, fileKey });
      return { fileId: row.id, key: row.storage_key, adapter: active.adapter, fileKey };
    });
    if (dead.length > 0) await this.removeAll(p, { stopped: dead, rejected: [] });
    if ('replay' in ctx) return { item: ctx.replay, replayed: true };

    const discard = async () => {
      await ctx.adapter.delete(ctx.key).catch(() => undefined);
      await withPrincipal(this.db, p, (trx) =>
        trx
          .deleteFrom('incoming_file')
          .where('id', '=', ctx.fileId)
          .where('state', '=', 'uploading')
          .execute(),
      ).catch(() => undefined);
    };

    // The kinds a single add takes, told from the bytes as they flow; the
    // plain bytes counted and hashed on the way in.
    const sniffer = sniffStream(upload.mime, upload.filename, { records: upload.records === true });
    const plainHash = createHash('sha256');
    let bytes = 0;
    const counted = new PassThrough();
    counted.on('data', (chunk: Buffer) => {
      plainHash.update(chunk);
      bytes += chunk.length;
      if (bytes > this.maxUploadBytes) counted.destroy(tooLarge());
    });
    const enc = new EncryptStream(ctx.fileKey);
    const storing = ctx.adapter.put(ctx.key, enc);
    const flowing = pipeline(upload.stream, sniffer.stream, counted, enc);
    let put: { bytes: number; sha256: string };
    let mime: string;
    try {
      const [stored, , detected] = await Promise.all([storing, flowing, sniffer.detected]);
      put = stored;
      mime = detected.mime;
      if (upload.truncated()) throw tooLarge();
      await upload.finished();
    } catch (err) {
      enc.destroy();
      await Promise.allSettled([storing, flowing]);
      await discard();
      if (err instanceof ApiError) throw err;
      // Its stream ended before the file did — already, or part way: a
      // sender gone, a part the parser ended (the D1 review, F1). The
      // sender's, not the vault's; and nothing of it is kept.
      if (
        upload.stream.destroyed ||
        (err as { code?: unknown }).code === 'ERR_STREAM_PREMATURE_CLOSE'
      ) {
        throw incomplete();
      }
      throw storageUnreachable((err as Error).message);
    }

    const sha256 = plainHash.digest();
    upload.hashed?.(sha256);
    let view: BatchItemView;
    try {
      view = await withPrincipal(this.db, p, async (trx) => {
        // Still somebody who may add, and still allowed (a computer's key
        // live), as it lands (the D1 review, F3): a sign-in taken away or a
        // key revoked while the bytes arrived lands nothing.
        await this.stillAdds(trx, p, { paused: upload.paused === true });
        await upload.stillAllowed?.(trx);
        await upload.arrived?.(trx, bytes);
        const now = new Date();
        const done = await trx
          .updateTable('incoming_file')
          .set({
            state: 'received',
            mime,
            byte_size: bytes,
            sha256,
            cipher_bytes: put.bytes,
            cipher_sha256: Buffer.from(put.sha256, 'hex'),
            received_at: now,
            submitted_at: now,
          })
          .where('id', '=', ctx.fileId)
          .where('state', '=', 'uploading')
          .returning('id')
          .executeTakeFirst();
        // Its batch removed as it arrived: nothing to put it in.
        if (!done) throw notHere();
        const [item] = (await this.itemsOf(trx, p, [batchId], ctx.fileId)).filter(
          (i) => i.id === ctx.fileId,
        );
        if (!item) throw notHere();
        return item;
      });
    } catch (err) {
      await discard();
      throw err;
    }
    // Its pages, drawn one at a time a household: queued once, whatever is
    // already waiting (the worker's `stately` queue keeps one per key).
    await this.enqueue(
      BATCH_PREVIEWS_JOB,
      { household_id: p.householdId },
      { singletonKey: batchPreviewsKey(p.householdId) },
    ).catch(() => undefined);
    return { item: view, replayed: false };
  }

  /**
   * DELETE /batches/{id}/items/{itemId}: removed, as a refused file is —
   * its bytes and pages go, and so do its name and its hash. What stays,
   * until the batch goes, is that a file of that kind and size was in it.
   */
  async removeItem(
    p: Principal,
    batchId: string,
    itemId: string,
    _meta: RequestMeta,
    /**
     * Asked once the item is held, in the transaction that removes it: a
     * connected app's withdrawal is written there (0.9.0, APP1).
     */
    before?: (trx: Db) => Promise<void>,
  ) {
    this.mayAdd(p);
    const f = await withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p);
      await this.batch(trx, batchId);
      const f = await this.waiting(trx, batchId, itemId, before !== undefined);
      await before?.(trx);
      const decided = await trx
        .updateTable('incoming_file')
        .set({
          state: 'rejected',
          decided_by: p.accountId,
          decided_at: new Date(),
          original_name: null,
          sender_note: null,
          sha256: null,
          proposals_sealed: null,
          text_sealed: null,
          folder_sealed: null,
        })
        .where('id', '=', f.id)
        .where('state', '=', 'received')
        .executeTakeFirst();
      if (Number(decided.numUpdatedRows) !== 1) throw decidedAlready();
      return f;
    });
    await this.removeObjects(p, f);
  }

  /**
   * POST /batches/{id}/items/{itemId}/accept: filed as a new document,
   * through the commit every upload goes through, with every detail the
   * single add's card takes — a detail not sent takes the batch's default
   * (Q4) — checked as a capture's are: the person, the kind, its fields,
   * Only me for one's own only, never Adults only for a teen, a teen's own.
   * Its key is unwrapped from the uploader's and wrapped for the document;
   * its bytes copied to where versions are kept. In the same transaction it
   * goes in the collection named, which must be one the uploader may add
   * to. Its pages are read for search once it has committed (version.process),
   * sealed if it is Only me, exactly as a single add's.
   */
  async accept(
    p: Principal,
    batchId: string,
    itemId: string,
    input: BatchAcceptInput,
    meta: RequestMeta,
  ): Promise<BatchAccepted> {
    this.mayAdd(p);
    const { into_document_id: into, ...details } = input;
    if (into !== undefined) {
      const other = Object.keys(details).filter(
        (k) => !(VERSION_ACCEPT_FIELDS as readonly string[]).includes(k),
      );
      if (other.length > 0) {
        throw invalid(
          'Add it to a document, or make a new one with these details: not both.',
          other.join(','),
        );
      }
    }
    const placed: Placed = { key: null, vaultId: null };
    let out: Filed;
    try {
      out = await withPrincipal(this.db, p, async (trx) => {
        await this.stillAdds(trx, p);
        const b = await this.batch(trx, batchId);
        const f = await this.waiting(trx, batchId, itemId, true);
        // What its card started from, at this moment: what the accept is compared with (I4).
        const [item] = (await this.itemsOf(trx, p, [b.id], f.id)).filter((i) => i.id === f.id);
        const learn = {
          read: item?.reading === 'read',
          proposals: item?.proposals ?? null,
          paper: item?.reading === 'read' ? await this.paperOf(trx, f) : null,
          level: item?.level ?? null,
        };
        if (into !== undefined) {
          return this.fileAsVersion(trx, p, f, into, details, meta, placed, learn);
        }
        return this.file(trx, p, b, f, details, meta, placed, false, learn);
      });
    } catch (err) {
      await this.dropPlaced(p, itemId, placed);
      throw err;
    }
    await this.filedAfter(p, out);
    return {
      document_id: out.documentId,
      version_id: out.versionId,
      ...(out.warnings.length > 0 ? { warnings: out.warnings } : {}),
      ...(into !== undefined && out.undoUntil ? { undo_until: out.undoUntil.toISOString() } : {}),
    };
  }

  /**
   * One held item added as a new version of a document (0.8.0, S1): one
   * the uploader may see (404 otherwise, as anything else about it) and may
   * change (403: a teen's documents are their own). Held first, then
   * through the commit every version goes through — its key rewrapped for
   * the document, its bytes copied, the document's open reminders resolved
   * as a renewal's are (REM-08) — and then what was accepted with it (its
   * dates and number) through the edit every change goes through: only
   * what differs, so the activity log says what changed. What that changed,
   * and the reminders it resolved, are sealed under the item's own key for
   * an Undo (0067), which works as Accept all Ready's, for
   * ACCEPT_UNDO_MINUTES. It teaches as an accept does (I4): the document's
   * kind, person and issuer, confirmed or corrected.
   */
  private async fileAsVersion(
    trx: Db,
    p: Principal,
    f: WaitingRow,
    into: string,
    sent: Pick<BatchAcceptInput, (typeof VERSION_ACCEPT_FIELDS)[number]>,
    meta: RequestMeta,
    placed: Placed,
    learn: LearnFrom,
  ): Promise<Filed> {
    const doc = await trx
      .selectFrom('document as d')
      .select([
        'd.id',
        'd.owner_member_id',
        'd.type_key',
        'd.issued_by',
        'd.identifier',
        'd.issued_on',
        'd.issued_precision',
        'd.expires_on',
        'd.expires_precision',
        // Its renewal under way, which the dates below may end (0135).
        'd.renewal_expected_on',
      ])
      .where('d.id', '=', into)
      .where('d.deleted_at', 'is', null)
      .where(seenDocument(p))
      .forUpdate()
      .executeTakeFirst();
    if (!doc) throw new ApiError(404, 'not_found', 'That document is not in the vault.');
    if (p.role === 'teen' && doc.owner_member_id !== p.memberId) {
      throw new ApiError(403, 'forbidden', 'You can only change your own documents.');
    }
    // Its reminders still open: those a new version resolves (REM-08), for an Undo.
    const open = await trx
      .selectFrom('reminder')
      .select(['id', 'status'])
      .where('document_id', '=', doc.id)
      .where('status', 'in', ['scheduled', 'due', 'snoozed'])
      .orderBy('id')
      .execute();
    // And its derived ones as they are, by what each reminds of (the review,
    // M1): an expiry changed below makes them again under new ids, and an
    // Undo puts each back as it was — acknowledged, snoozed, or neither.
    // (documents/renewal.ts: one way, shared with a document's "Use these".)
    const derived = await derivedAsTheyAre(trx, doc.id);
    placed.vaultId = f.vault_id;
    const scopeKey = await this.keys.unwrapById(trx, f.wrapped_by_scope);
    const fileKey = unwrapKey(f.file_key_wrapped, scopeKey, `incoming:${f.id}`);
    const mime = f.mime ?? 'application/octet-stream';
    const version = await this.documents.fileIncoming(
      trx,
      p,
      {
        target: { kind: 'version', documentId: doc.id },
        uploadedByApp: await sentByApp(trx, f.id),
        file: {
          filename: incomingFileName(f.original_name ?? 'file', mime),
          mime,
          bytes: Number(f.byte_size ?? 0),
          sha256: f.sha256 as Buffer,
          cipherBytes: Number(f.cipher_bytes ?? 0),
          cipherSha256: f.cipher_sha256 as Buffer,
          storageKey: f.storage_key,
          vaultId: f.vault_id,
          fileKey,
        },
        placed,
      },
      meta,
    );
    // What the document holds now, and what the new paper says: only a change is made.
    const was: PriorFields = {
      identifier: doc.identifier,
      issued: dateOf(doc.issued_on, doc.issued_precision),
      expires: dateOf(doc.expires_on, doc.expires_precision),
    };
    const { edit, before } = renewalChange(was, {
      ...(sent.identifier !== undefined ? { identifier: sent.identifier } : {}),
      ...(sent.issued !== undefined ? { issued: sent.issued } : {}),
      ...(sent.expires !== undefined ? { expires: sent.expires } : {}),
    });
    if (Object.keys(edit).length > 0) {
      await this.documents.editWithin(trx, p, doc.id, edit, meta);
    }
    // Its dates and number looked at on the card: the new version's own (0.9.0, 0083).
    if (sent.identifier !== undefined || sent.issued !== undefined || sent.expires !== undefined) {
      await confirmNewest(trx, doc.id);
    }
    // The last line this accept wrote about the document (the log is held
    // to its commit): anything after it is since (the review, L3).
    const line = await lastLine(trx, p.householdId, doc.id);
    const prior: Prior = {
      v: 1,
      fields: before,
      // Resolved by this version only when it is not the document's first (REM-08).
      reminders: version.version_no > 1 ? open : [],
      derived,
      line,
      renewal: doc.renewal_expected_on ? String(doc.renewal_expected_on).slice(0, 10) : null,
    };
    // What this accept confirmed of the document's details, for the Reading
    // check (0074, R0, the review's A-2): what the card sent of its number
    // and dates — never its kind or whose, which the document already had.
    await confirmedByAccept(trx, [
      ...(sent.identifier !== undefined ? (['number'] as const) : []),
      ...(sent.issued !== undefined ? (['issued'] as const) : []),
      ...(sent.expires !== undefined ? (['expiry'] as const) : []),
    ]);
    const decided = await trx
      .updateTable('incoming_file')
      .set({
        state: 'accepted',
        decided_by: p.accountId,
        // On the database's clock (the review, L3): what is compared with it is too.
        decided_at: sql<Date>`now()`,
        document_id: version.document_id,
        version_id: version.id,
        proposals_sealed: null,
        text_sealed: null,
        as_version: true,
        prior_sealed: sealBytes(
          fileKey,
          Buffer.from(JSON.stringify(prior)),
          itemPriorBinding(f.id, version.id),
        ),
        // On the database's clock, as the rule that holds it (0064).
        undo_until: sql<Date>`now() + make_interval(mins => ${ACCEPT_UNDO_MINUTES})`,
      })
      .where('id', '=', f.id)
      .where('state', '=', 'received')
      .returning('undo_until')
      .executeTakeFirst();
    if (!decided) throw decidedAlready();
    // A confirmation of what the pages proposed, as an accept is (I4): the
    // document's kind and person, and only what the card sent of the rest
    // (the review, L4) — a date left blank, which keeps the document's, and
    // the document's own issuer are not the person correcting the pages.
    const pages = learn.proposals;
    await learnFromAccept(
      trx,
      p,
      {
        itemId: f.id,
        read: learn.read,
        proposals: pages,
        filed: {
          type_key: doc.type_key,
          owner_member_id: doc.owner_member_id,
          issued_by: pages?.issued_by?.value ?? null,
          identifier:
            sent.identifier !== undefined
              ? sent.identifier?.trim() || null
              : (pages?.identifier?.value ?? null),
          issued: sent.issued !== undefined ? sent.issued : (pages?.issued?.value ?? null),
          expires: sent.expires !== undefined ? sent.expires : (pages?.expires?.value ?? null),
        },
        // Added as a version from its card: looked at (R1, W2).
        shapes: {
          store: { keys: this.keys },
          paper: learn.paper,
          reviewed: true,
          level: learn.level,
        },
      },
      this.opts.learnTaught ? { taught: this.opts.learnTaught } : {},
    );
    return {
      file: f,
      documentId: version.document_id,
      versionId: version.id,
      warnings: [],
      undoUntil: decided.undo_until,
    };
  }

  /**
   * One held item filed (accept, and each of Accept all Ready's): its
   * details filled from the batch's defaults where not sent, its key
   * unwrapped from the uploader's and wrapped for the document, its bytes
   * copied to where versions are kept, put in the collection named, and the
   * item decided — its words and proposals let go. Filed by Accept all
   * Ready (`undoable`), until when it may be taken back (I3, 0064). What was
   * filed is compared with what the card started from, and teaches the
   * uploader's own rules (I4, `learnFromAccept`).
   */
  private async file(
    trx: Db,
    p: Principal,
    b: BatchRow,
    f: WaitingRow,
    input: BatchAcceptInput,
    meta: RequestMeta,
    placed: Placed,
    undoable: boolean,
    learn: LearnFrom,
    /** More for its line in the activity log: filed automatically from an app (APP4). */
    auditDetail?: Record<string, unknown>,
  ): Promise<Filed> {
    const { collection_id: sentCollection, ...sent } = input;
    // Filed untouched (Accept all Ready, or an app's automatic filing): the
    // card's own visibility, with H1a on top as a single accept's default has it.
    const metadata = await this.filled(trx, p, sent, b, undoable);
    const collectionId = sentCollection !== undefined ? sentCollection : b.default_collection_id;
    placed.vaultId = f.vault_id;
    const scopeKey = await this.keys.unwrapById(trx, f.wrapped_by_scope);
    const fileKey = unwrapKey(f.file_key_wrapped, scopeKey, `incoming:${f.id}`);
    const mime = f.mime ?? 'application/octet-stream';
    const version = await this.documents.fileIncoming(
      trx,
      p,
      {
        // The folder it came from (0.9.0, C4), kept on the document it becomes.
        target: {
          kind: 'capture',
          metadata,
          sourceFolder: sourceFolderOf(f, fileKey),
          ...(auditDetail ? { auditDetail } : {}),
        },
        uploadedByApp: await sentByApp(trx, f.id),
        file: {
          filename: incomingFileName(f.original_name ?? 'file', mime),
          mime,
          bytes: Number(f.byte_size ?? 0),
          sha256: f.sha256 as Buffer,
          cipherBytes: Number(f.cipher_bytes ?? 0),
          cipherSha256: f.cipher_sha256 as Buffer,
          storageKey: f.storage_key,
          vaultId: f.vault_id,
          fileKey,
        },
        placed,
      },
      meta,
    );
    const warnings = collectionId
      ? await this.collections.addWithin(trx, p, collectionId, [version.document_id], meta)
      : [];
    const decided = await trx
      .updateTable('incoming_file')
      .set({
        state: 'accepted',
        decided_by: p.accountId,
        decided_at: new Date(),
        document_id: version.document_id,
        version_id: version.id,
        proposals_sealed: null,
        text_sealed: null,
        // On the database's clock, as the rule that holds it (0064).
        ...(undoable
          ? { undo_until: sql<Date>`now() + make_interval(mins => ${ACCEPT_UNDO_MINUTES})` }
          : {}),
      })
      .where('id', '=', f.id)
      .where('state', '=', 'received')
      .returning('undo_until')
      .executeTakeFirst();
    // Held since it was read: anything else is a rule that said no.
    if (!decided) throw decidedAlready();
    await learnFromAccept(
      trx,
      p,
      {
        itemId: f.id,
        read: learn.read,
        proposals: learn.proposals,
        filed: metadata,
        // Accept all Ready files what the card said unseen: it teaches no shape (R1, W2).
        shapes: {
          store: { keys: this.keys },
          paper: learn.paper,
          reviewed: !undoable,
          level: learn.level,
        },
      },
      this.opts.learnTaught ? { taught: this.opts.learnTaught } : {},
    );
    return {
      file: f,
      documentId: version.document_id,
      versionId: version.id,
      warnings,
      undoUntil: decided.undo_until,
    };
  }

  /**
   * The page's reading an item's proposal was sealed with (0.9.0, R1): its
   * shape, and its labelled dates and numbers, as the worker read them —
   * opened under the item's own key; none for one read before 0.9.0, or that
   * does not open.
   */
  private async paperOf(trx: Db, f: WaitingRow): Promise<PaperReading | null> {
    const row = await trx
      .selectFrom('incoming_file')
      .select('proposals_sealed')
      .where('id', '=', f.id)
      .executeTakeFirst();
    if (!row?.proposals_sealed) return null;
    try {
      const fileKey = unwrapKey(
        f.file_key_wrapped,
        await this.keys.unwrapById(trx, f.wrapped_by_scope),
        `incoming:${f.id}`,
      );
      return storedPaper(
        JSON.parse(
          openBytes(fileKey, row.proposals_sealed, itemProposalsBinding(f.id)).toString('utf8'),
        ),
      );
    } catch {
      return null;
    }
  }

  /** A filing's copy, when its transaction failed: only when it certainly did not happen. */
  private async dropPlaced(p: Principal, itemId: string, placed: Placed): Promise<void> {
    if (placed.key && placed.vaultId) {
      await this.dropCopy(p, { fileId: itemId, vaultId: placed.vaultId, key: placed.key });
    }
  }

  /**
   * Once filed and committed: the item's object and pages removed, and the
   * version's page count, thumbnail and OCR asked for — sealed if it is
   * Only me — only now it is filed, as a single add's.
   */
  private async filedAfter(p: Principal, out: Filed): Promise<void> {
    await this.removeObjects(p, out.file);
    await this.enqueue(VERSION_PROCESS_JOB, {
      household_id: p.householdId,
      version_id: out.versionId,
    }).catch(() => undefined);
  }

  // ------------------------------------------------- learning (I4)

  /**
   * GET /batches/learned: the caller's count and the rules learned from
   * their corrections — theirs alone (0065): an owner is given nobody
   * else's. A viewer or a guest is refused, as adding is.
   */
  async learned(p: Principal): Promise<BatchLearning> {
    this.mayAdd(p);
    return withPrincipal(this.db, p, (trx) => learnedOf(trx, p, { keys: this.keys }));
  }

  /** DELETE /batches/learned: the caller's rules and count, forgotten. */
  async forget(p: Principal): Promise<void> {
    this.mayAdd(p);
    const again = await withPrincipal(this.db, p, async (trx) => {
      await forgetLearned(trx, p);
      return this.readAgain(trx, p);
    });
    if (again > 0) {
      await this.enqueue(
        BATCH_PREVIEWS_JOB,
        { household_id: p.householdId },
        { singletonKey: batchPreviewsKey(p.householdId) },
      ).catch(() => undefined);
    }
  }

  /**
   * Forgotten, what the rules said on the caller's items already read is
   * let go too (the I4 review, I4-7): each waiting item whose sealed
   * proposal a rule spoke in — a suggestion it made or made surer, or one
   * it disagreed with — and each being read now (with rules read before
   * they were forgotten), back to be read again, without them. Answers how
   * many.
   */
  private async readAgain(trx: Db, p: Principal): Promise<number> {
    const rows = (await trx
      .selectFrom('incoming_file')
      .select(['id', 'read_state', 'proposals_sealed', 'file_key_wrapped', 'wrapped_by_scope'])
      .where('batch_id', 'is not', null)
      .where('state', '=', 'received')
      .where('requester_member_id', '=', p.memberId)
      .where('read_state', 'in', ['read', 'reading'])
      .forUpdate()
      .execute()) as Array<
      Pick<ItemRow, 'id' | 'proposals_sealed' | 'file_key_wrapped' | 'wrapped_by_scope'> & {
        read_state: string | null;
      }
    >;
    const again: string[] = [];
    for (const r of rows) {
      if (r.read_state === 'reading') {
        again.push(r.id);
        continue;
      }
      if (!r.proposals_sealed) continue;
      try {
        const fileKey = unwrapKey(
          r.file_key_wrapped,
          await this.keys.unwrapById(trx, r.wrapped_by_scope),
          `incoming:${r.id}`,
        );
        const raw: unknown = JSON.parse(
          openBytes(fileKey, r.proposals_sealed, itemProposalsBinding(r.id)).toString('utf8'),
        );
        const said =
          (Object.values(storedProposal(raw)) as Array<Proposed<unknown>>).some(isLearned) ||
          Object.keys(storedLearnedClash(raw)).length > 0;
        if (said) again.push(r.id);
      } catch {
        // Not to be opened: nothing the rules said can be read from it either.
      }
    }
    if (again.length === 0) return 0;
    await trx
      .updateTable('incoming_file')
      .set({
        read_state: 'waiting',
        read_failure: null,
        read_started_at: null,
        read_attempts: 0,
        read_not_before: null,
        read_waits: 0,
        read_waited_since: null,
        text_sealed: null,
        proposals_sealed: null,
      })
      .where('id', 'in', again)
      .execute();
    return again.length;
  }

  // ------------------------------------------------ the review queue (I3)

  /**
   * POST /batches/{id}/accept-ready: every item Ready now filed, each as its
   * card would file it untouched (`untouchedAccept`) — the merged proposal,
   * who can see it as the batch and its kind say, the batch's collection,
   * tags and Essential. Ready is the vault's own word, worked out again for
   * each item inside its own transaction, with the batch held for share so
   * its defaults cannot change under it: never a client's list taken on
   * trust. Named items (`item_ids`) are those the client showed Ready; one
   * not Ready now is skipped, and said so.
   *
   * Each item is its own transaction, as a single accept is: one refused is
   * named with why, and kept waiting; the rest are filed. At most
   * ACCEPT_READY_MAX a request. Each filed so may be taken back for
   * ACCEPT_UNDO_MINUTES (`undo`).
   */
  async acceptReady(
    p: Principal,
    batchId: string,
    input: BatchAcceptReadyInput,
    meta: RequestMeta,
  ): Promise<BatchAcceptReadyResult> {
    this.mayAdd(p);
    const named = input.item_ids ? [...new Set(input.item_ids)] : null;
    if (named && named.length > ACCEPT_READY_MAX) {
      throw invalid(`Accept ${ACCEPT_READY_MAX} at most at a time.`, 'item_ids');
    }
    const asked = await withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p);
      const b = await this.batch(trx, batchId);
      if (named) return { ids: named, more: false };
      const items = await this.itemsOf(trx, p, [b.id]);
      const ready = items.filter((i) => i.state === 'waiting' && i.level === 'ready');
      return {
        ids: ready.slice(0, ACCEPT_READY_MAX).map((i) => i.id),
        more: ready.length > ACCEPT_READY_MAX,
      };
    });
    const out: BatchAcceptReadyResult = {
      accepted: [],
      skipped: [],
      failed: [],
      undo_until: null,
      more: asked.more,
    };
    let until: Date | null = null;
    for (const itemId of asked.ids) {
      const placed: Placed = { key: null, vaultId: null };
      let done: Filed | { skip: AcceptReadySkip; level?: BatchLevel | null };
      try {
        done = await withPrincipal(this.db, p, async (trx) => {
          await this.stillAdds(trx, p);
          const b = await this.batch(trx, batchId, 'share');
          let f: WaitingRow;
          try {
            f = await this.waiting(trx, b.id, itemId, true);
          } catch (err) {
            if (err instanceof ApiError && err.code === 'already_decided') {
              return { skip: 'decided' as const };
            }
            if (err instanceof ApiError && err.status === 404)
              return { skip: 'not_found' as const };
            throw err;
          }
          // Its level now, as the vault works it out: the batch's defaults
          // and the kinds as they are in this transaction.
          const [item] = (await this.itemsOf(trx, p, [b.id], f.id)).filter((i) => i.id === f.id);
          if (!item || item.level !== 'ready' || !item.proposals) {
            return { skip: 'not_ready' as const, level: item?.level ?? null };
          }
          const levelling = await this.levelling(trx, p, [b.id]);
          const body = untouchedAccept({
            proposals: item.proposals,
            defaults: levelling.defaults(b.id),
            types: levelling.views,
            people: levelling.people.map((m) => ({ id: m.id, display_name: m.name })),
            role: p.role,
            me: p.memberId,
          });
          return this.file(trx, p, b, f, body, meta, placed, true, {
            read: item.reading === 'read',
            proposals: item.proposals,
            paper: item.reading === 'read' ? await this.paperOf(trx, f) : null,
            level: item.level ?? null,
          });
        });
      } catch (err) {
        await this.dropPlaced(p, itemId, placed);
        // Named with why, as its own accept would say it; storage out of
        // reach as a single add says it.
        const said =
          err instanceof ApiError
            ? err
            : err instanceof StorageError
              ? storageUnreachable(err.message)
              : null;
        out.failed.push(
          said
            ? { item_id: itemId, code: said.code, message: said.message }
            : {
                item_id: itemId,
                code: 'not_accepted',
                message: 'It could not be accepted just then: it is still waiting. Try it again.',
              },
        );
        continue;
      }
      if ('skip' in done) {
        out.skipped.push({
          item_id: itemId,
          reason: done.skip,
          ...(done.skip === 'not_ready' ? { level: done.level ?? null } : {}),
        });
        continue;
      }
      await this.filedAfter(p, done);
      out.accepted.push({
        item_id: itemId,
        document_id: done.documentId,
        version_id: done.versionId,
        ...(done.warnings.length > 0 ? { warnings: done.warnings } : {}),
      });
      // The soonest any of them stops being taken back.
      if (done.undoUntil && (!until || done.undoUntil < until)) until = done.undoUntil;
    }
    out.undo_until = until ? until.toISOString() : null;
    return out;
  }

  /**
   * One item a connected app sent, filed with nobody looking (0.9.0, APP4),
   * as its person: the apps' `apps.file_ready` job, which the API consumes.
   * In one transaction, as one of Accept all Ready's: the item held, then
   * asked again — still waiting in that app's batch, never taken back by an
   * Undo, the app still filing automatically (`stillOn`, which holds the
   * app's row so a pause or a removal waits for it), and still Ready and
   * sure by `appFilesItself`, worked out again as the card would be now.
   * Filed as its card would file it untouched, and may be taken back for
   * ACCEPT_UNDO_MINUTES by its person, as Accept all Ready's. Anything
   * else leaves it waiting, and says why; an item filed or removed meanwhile
   * is no business of this one's (`gone`), so a job run twice files once.
   */
  async fileFromApp(
    p: Principal,
    itemId: string,
    app: { id: string; name: string },
    appOn: (trx: Db) => Promise<boolean>,
    meta: RequestMeta,
  ): Promise<
    | { filed: true; documentId: string; versionId: string }
    | { filed: false; why: 'gone' | 'held' | 'off' | 'not_sure' | 'refused' }
  > {
    if (!can(p.role, 'document.add')) return { filed: false, why: 'off' };
    const placed: Placed = { key: null, vaultId: null };
    let done: Filed | { skip: 'gone' | 'held' | 'off' | 'not_sure' };
    try {
      done = await withPrincipal(this.db, p, async (trx) => {
        // Whoever's Inbox it is in, still able to add, neither locked nor
        // paused (APP5): asked here, under their row's lock.
        // One who may not, here and now, is the app's switch off for them.
        try {
          await this.stillAdds(trx, p, { paused: true });
        } catch (err) {
          if (err instanceof ApiError && err.code === 'forbidden') return { skip: 'off' as const };
          throw err;
        }
        // The app next, held for share, before its batch and the item: the
        // order a send takes them in (its person, the app, the batch), so a
        // file arriving while another is filed waits, and never deadlocks.
        if (!(await appOn(trx))) return { skip: 'off' as const };
        const at = await trx
          .selectFrom('incoming_file as f')
          .innerJoin('intake_batch as ib', 'ib.id', 'f.batch_id')
          .select(['f.batch_id', 'ib.app_id'])
          .where('f.id', '=', itemId)
          .executeTakeFirst();
        if (!at?.batch_id || at.app_id !== app.id) return { skip: 'gone' as const };
        const b = await this.batch(trx, at.batch_id, 'share');
        let f: WaitingRow;
        try {
          f = await this.waiting(trx, b.id, itemId, true);
        } catch (err) {
          if (err instanceof ApiError && (err.code === 'already_decided' || err.status === 404)) {
            return { skip: 'gone' as const };
          }
          throw err;
        }
        // Read under the item's lock: a send taken back by an Undo is held
        // from filing automatically, by the database as it follows the item.
        const held = (await appItems(trx, [f.id])).get(f.id);
        if (held?.app_id !== app.id || held.state !== 'waiting') return { skip: 'gone' as const };
        if (held.auto_file_held) return { skip: 'held' as const };
        const sure = new Map<string, boolean>();
        const [item] = (await this.itemsOf(trx, p, [b.id], f.id, sure)).filter(
          (i) => i.id === f.id,
        );
        if (!item || item.level !== 'ready' || !item.proposals || sure.get(f.id) !== true) {
          return { skip: 'not_sure' as const };
        }
        const levelling = await this.levelling(trx, p, [b.id]);
        const body = untouchedAccept({
          proposals: item.proposals,
          defaults: levelling.defaults(b.id),
          types: levelling.views,
          people: levelling.people.map((m) => ({ id: m.id, display_name: m.name })),
          role: p.role,
          me: p.memberId,
        });
        return this.file(
          trx,
          p,
          b,
          f,
          body,
          meta,
          placed,
          true,
          {
            read: true,
            proposals: item.proposals,
            paper: await this.paperOf(trx, f),
            level: item.level,
          },
          // An app acting as itself (APP8): its line names the app alone.
          {
            app: app.name,
            app_id: app.id,
            auto: true,
            ...(held.by_app ? { as_itself: true } : {}),
          },
        );
      });
    } catch (err) {
      await this.dropPlaced(p, itemId, placed);
      // Decided meanwhile, under its lock: somebody else's doing.
      if (err instanceof ApiError && err.code === 'already_decided') {
        return { filed: false, why: 'gone' };
      }
      // A rule that said no (its person can no longer add, a detail the
      // card cannot file): it waits for them, as Accept all Ready leaves one.
      if (err instanceof ApiError && err.status < 500 && err.status !== 409) {
        return { filed: false, why: 'refused' };
      }
      throw err;
    }
    if ('skip' in done) return { filed: false, why: done.skip };
    await this.filedAfter(p, done);
    return { filed: true, documentId: done.documentId, versionId: done.versionId };
  }

  /**
   * POST /batches/{id}/accept-ready/undo: documents Accept all Ready filed,
   * taken back into the queue while the uploader still may (`undo_until`,
   * ACCEPT_UNDO_MINUTES): each removed for good, and its file waiting again
   * as its item, to be drawn and read again. Nothing of it is left that
   * anybody else is shown: its rows go, every object it owns is written down
   * to be deleted (purge_leftover), and no tombstone is left, so its lines
   * in the activity log are nobody's (0045, 0064). Each item is its own
   * transaction. Kept, and said so: one past its time, one not filed by
   * Accept all Ready, and one somebody has changed, made a link to, added a
   * copy to or moved to the Trash since.
   */
  async undo(
    p: Principal,
    batchId: string,
    input: BatchUndoInput,
    meta: RequestMeta,
  ): Promise<BatchUndoResult> {
    this.mayAdd(p);
    const ids = [...new Set(input.item_ids)];
    if (ids.length > BATCH_MAX_FILES) {
      throw invalid(`A batch holds ${BATCH_MAX_FILES} files at most.`, 'item_ids');
    }
    // Asked first: somebody else's batch is not here, for any of them.
    await withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p);
      await this.batch(trx, batchId);
    });
    const out: BatchUndoResult = { restored: [], kept: [] };
    let restored = false;
    for (const itemId of ids) {
      // Added as a version (S1): said as a version, not a document.
      const asVersion = { is: false };
      // Refused as not theirs to change (a teen's rule): not to be taken back
      // by them, never "try again" (the review, L1).
      const kept = await this.undoOne(p, batchId, itemId, meta, asVersion).catch(
        (err: unknown): UndoKept =>
          err instanceof ApiError && err.status === 403 ? 'not_undoable' : 'failed',
      );
      if (kept) {
        out.kept.push({
          item_id: itemId,
          reason: kept,
          message: (asVersion.is ? VERSION_KEPT : UNDO_KEPT)[kept],
        });
      } else {
        out.restored.push(itemId);
        restored = true;
      }
    }
    if (restored) {
      // Drawn and read again, one at a time a household; the document's
      // objects deleted by the worker, as a removal's leftovers are.
      await this.enqueue(
        BATCH_PREVIEWS_JOB,
        { household_id: p.householdId },
        { singletonKey: batchPreviewsKey(p.householdId) },
      ).catch(() => undefined);
      await this.enqueue(
        PURGE_LEFTOVERS_JOB,
        { household_id: p.householdId },
        { singletonKey: `purge.leftovers:${p.householdId}` },
      ).catch(() => undefined);
    }
    return out;
  }

  /** One item taken back, or why it is kept; `asVersion` says whether it was added as a version. */
  private async undoOne(
    p: Principal,
    batchId: string,
    itemId: string,
    meta: RequestMeta,
    asVersion: { is: boolean } = { is: false },
  ): Promise<UndoKept | null> {
    // Where its file is now: the version's own copy, the same encrypted bytes.
    const found = await withPrincipal(this.db, p, async (trx) => {
      await this.stillAdds(trx, p);
      const f = await trx
        .selectFrom('incoming_file as f')
        .leftJoin('document_version as v', 'v.id', 'f.version_id')
        .select([
          'f.id',
          'f.state',
          'f.decided_by',
          'f.document_id',
          'f.version_id',
          'f.vault_id',
          'f.cipher_sha256',
          'f.as_version',
          'v.storage_key as version_key',
          'v.vault_id as version_vault',
          sql<boolean>`f.undo_until > now()`.as('in_time'),
        ])
        .where('f.id', '=', itemId)
        .where('f.batch_id', '=', batchId)
        .executeTakeFirst();
      if (!f || f.state === 'uploading') return { kept: 'not_found' as const };
      asVersion.is = f.as_version;
      if (f.state !== 'accepted' || f.in_time === null || f.decided_by !== p.accountId) {
        return { kept: 'not_undoable' as const };
      }
      // Its time is asked once it is held, below: the database's clock, then.
      if (!f.version_key || !f.version_vault || !f.document_id) return { kept: 'changed' as const };
      return {
        f,
        from: await this.vaults.adapterById(trx, f.version_vault),
        to: await this.vaults.adapterById(trx, f.vault_id),
      };
    });
    if ('kept' in found) return found.kept;
    const { f } = found;
    // Copied back first, out of the transaction, to an object of its own:
    // checked against what was stored, or nothing is taken back.
    const key = `${p.householdId}/batches/${batchId}/${randomBytes(16).toString('hex')}.enc`;
    try {
      const put = await found.to.put(key, await found.from.get(f.version_key as string));
      if (put.sha256 !== (f.cipher_sha256 as Buffer).toString('hex')) {
        throw storageUnreachable('the copy of a filed file taken back did not match');
      }
    } catch (err) {
      await found.to.delete(key).catch(() => undefined);
      throw err;
    }
    let kept: UndoKept | null;
    try {
      kept = await withPrincipal(this.db, p, async (trx) => {
        await this.stillAdds(trx, p);
        const b = await this.batch(trx, batchId);
        const held = await trx
          .selectFrom('incoming_file')
          .select([
            'id',
            'state',
            'decided_by',
            'document_id',
            'version_id',
            'storage_key',
            'vault_id',
            'object_removed_at',
            'as_version',
            'decided_at',
            'prior_sealed',
            'file_key_wrapped',
            'wrapped_by_scope',
            sql<boolean>`undo_until > now()`.as('in_time'),
          ])
          .where('id', '=', itemId)
          .forUpdate()
          .executeTakeFirst();
        if (!held || held.state !== 'accepted' || held.decided_by !== p.accountId) {
          return 'not_undoable';
        }
        if (!held.in_time || b.ends_at.getTime() <= Date.now()) return 'too_late';
        const docId = held.document_id;
        if (!docId || docId !== f.document_id) return 'changed';
        // Added as a version (S1): the version taken back, the document kept.
        if (held.as_version) return this.versionBack(trx, p, batchId, docId, held, key, meta);
        // Held as a removal for good holds them (purge.ts): its links'
        // sessions, its links, the pages links drew; the document; its versions.
        await holdDocumentRows(trx, docId);
        const doc = await trx
          .selectFrom('document as d')
          .select(['d.id', 'd.deleted_at', 'd.updated_by'])
          .where('d.id', '=', docId)
          .where(seenDocument(p))
          .forUpdate()
          .executeTakeFirst();
        if (!doc) return 'changed';
        await this.opts.undoHeld?.(itemId);
        const versions = await trx
          .selectFrom('document_version')
          .select(['id', 'storage_key', 'thumbnail_key', 'vault_id'])
          .where('document_id', '=', docId)
          .orderBy('id')
          .forUpdate()
          .execute();
        // Somebody's since: changed, a copy added, a link made, the Trash.
        if (
          doc.deleted_at !== null ||
          doc.updated_by !== p.accountId ||
          versions.length !== 1 ||
          versions[0]?.id !== held.version_id ||
          (await this.reachedOthers(trx, docId))
        ) {
          return 'changed';
        }
        // Every object it owns written down to be deleted, as a removal
        // for good writes them — and the item's own old object, should its
        // removal after the accept have failed.
        const byVault = await ownedObjects(trx, docId, versions);
        if (!held.object_removed_at) {
          const keys = byVault.get(held.vault_id) ?? new Set<string>();
          for (const k of [held.storage_key, ...pageKeys(held.storage_key)]) keys.add(k);
          byVault.set(held.vault_id, keys);
        }
        const leftovers = [...byVault].flatMap(([vaultId, keys]) =>
          [...keys].map((k) => ({
            household_id: p.householdId,
            vault_id: vaultId,
            object_key: k,
            removed_document: docId,
          })),
        );
        for (let at = 0; at < leftovers.length; at += 2000) {
          await trx
            .insertInto('purge_leftover')
            .values(leftovers.slice(at, at + 2000))
            .onConflict((oc) => oc.columns(['vault_id', 'object_key']).doNothing())
            .execute();
        }
        // Waiting again, at its new object: drawn and read again by the
        // worker. It lets go of the document before the document goes (its
        // removal would take the row with it, 0047).
        await trx
          .updateTable('incoming_file')
          .set({ ...WAITING_AGAIN, storage_key: key })
          .where('id', '=', held.id)
          .execute();
        const gone = await trx.deleteFrom('document').where('id', '=', docId).executeTakeFirst();
        if (Number(gone.numDeletedRows) !== 1) throw new Error('a held document was not removed');
        // What its accept taught is taken back with it, and it is not counted (I4).
        await unlearnAccept(trx, p, held.id, { keys: this.keys });
        // Its lines, this one too, have no tombstone to be shown by: nobody's (0064).
        await appendAudit(trx, {
          householdId: p.householdId,
          actorAccountId: p.accountId,
          action: 'batch.accept_undone',
          objectType: 'document',
          objectId: docId,
          detail: { batch_id: batchId },
          ip: meta.ip,
        });
        return null;
      });
    } catch (err) {
      await this.dropUndoCopy(p, itemId, key, found.to);
      throw err;
    }
    if (kept) await found.to.delete(key).catch(() => undefined);
    return kept;
  }

  /**
   * A version added from a batch taken back (S1), in the Undo's transaction
   * with the item held and in time: held as a removal of the document holds
   * its rows (its links' sessions, its links, the pages links drew), then
   * the document, then its versions. Kept, and said so, if since it was
   * added the document was changed by anybody (or moved to the Trash),
   * another version came after it, or it reached anybody else
   * (`incoming_file_version_reached`). Otherwise: that version's own
   * objects written down to be deleted, the item waiting again at its new
   * object, the version removed, and what its accept changed put back —
   * the document's number and dates through the edit every change goes
   * through, the reminders it resolved open again as they were — and what
   * it taught taken back.
   */
  private async versionBack(
    trx: Db,
    p: Principal,
    batchId: string,
    docId: string,
    held: {
      id: string;
      version_id: string | null;
      decided_at: Date | null;
      prior_sealed: Buffer | null;
      file_key_wrapped: Buffer;
      wrapped_by_scope: string;
      storage_key: string;
      vault_id: string;
      object_removed_at: Date | null;
    },
    key: string,
    meta: RequestMeta,
  ): Promise<UndoKept | null> {
    const versionId = held.version_id;
    if (!versionId || !held.prior_sealed) return 'changed';
    await holdDocumentRows(trx, docId);
    const doc = await trx
      .selectFrom('document as d')
      .select(['d.id', 'd.deleted_at', 'd.updated_by', 'd.owner_member_id'])
      .where('d.id', '=', docId)
      .where(seenDocument(p))
      .forUpdate()
      .executeTakeFirst();
    if (!doc) return 'changed';
    // A teen's documents are their own, as adding a version asks (the review,
    // L1): somebody made a teen since takes back nothing of anybody else's.
    // Refused as adding it would be; undo() says it is not theirs to take back.
    if (p.role === 'teen' && doc.owner_member_id !== p.memberId) {
      throw new ApiError(403, 'forbidden', 'You can only change your own documents.');
    }
    await this.opts.undoHeld?.(held.id);
    const versions = await trx
      .selectFrom('document_version')
      .select(['id', 'version_no', 'storage_key', 'thumbnail_key', 'vault_id'])
      .where('document_id', '=', docId)
      .orderBy('id')
      .forUpdate()
      .execute();
    const newest = versions.reduce<(typeof versions)[number] | null>(
      (n, v) => (!n || v.version_no > n.version_no ? v : n),
      null,
    );
    const ours = versions.find((v) => v.id === versionId);
    if (
      !ours ||
      newest?.id !== versionId ||
      doc.deleted_at !== null ||
      doc.updated_by !== p.accountId
    ) {
      return 'changed';
    }
    const fileKey = unwrapKey(
      held.file_key_wrapped,
      await this.keys.unwrapById(trx, held.wrapped_by_scope),
      `incoming:${held.id}`,
    );
    const prior = storedPrior(
      JSON.parse(
        openBytes(fileKey, held.prior_sealed, itemPriorBinding(held.id, versionId)).toString(
          'utf8',
        ),
      ),
    );
    if (!prior) throw new Error('what an added version changed could not be read');
    // Changed since by its uploader too — every change to a document is a
    // line in the log, and the log's own order says what came after the
    // accept, never a clock (the review, L3); and anybody else's, asked of
    // the database — first, as it holds the log until this commits.
    if (await this.versionReached(trx, versionId)) return 'changed';
    if (await changedSince(trx, p.householdId, docId, prior.line)) return 'changed';
    // That version's own objects, and the item's old object should its
    // removal after the accept have failed: written down to be deleted.
    const leftovers = (await versionObjects(trx, docId, ours)).map((k) => ({
      household_id: p.householdId,
      vault_id: ours.vault_id,
      object_key: k,
      removed_document: docId,
    }));
    if (!held.object_removed_at) {
      for (const k of [held.storage_key, ...pageKeys(held.storage_key)]) {
        leftovers.push({
          household_id: p.householdId,
          vault_id: held.vault_id,
          object_key: k,
          removed_document: docId,
        });
      }
    }
    for (let at = 0; at < leftovers.length; at += 2000) {
      await trx
        .insertInto('purge_leftover')
        .values(leftovers.slice(at, at + 2000))
        .onConflict((oc) => oc.columns(['vault_id', 'object_key']).doNothing())
        .execute();
    }
    // Waiting again, at its new object, to be drawn and read again; it lets
    // go of the version before the version goes (its removal would take
    // the row with it, 0047).
    await trx
      .updateTable('incoming_file')
      .set({
        ...WAITING_AGAIN,
        storage_key: key,
        as_version: false,
        prior_sealed: null,
      })
      .where('id', '=', held.id)
      .execute();
    const gone = await trx
      .deleteFrom('document_version')
      .where('id', '=', versionId)
      .executeTakeFirst();
    if (Number(gone.numDeletedRows) !== 1) throw new Error('a held version was not removed');
    // The version before is the current one again: its details are the
    // document's, which are put back next (0.9.0, 0083).
    await this.documents.currentAgain(trx, docId);
    // What its accept changed on the document, put back as an edit puts it.
    if (Object.keys(prior.fields).length > 0) {
      await this.documents.editWithin(trx, p, docId, prior.fields, meta, { undoing: true });
    }
    // The reminders it resolved, open again as they were, where nobody has
    // touched them since (one the edit above made again is a new one).
    for (const r of prior.reminders) {
      await trx
        .updateTable('reminder')
        .set({
          status: r.status as 'scheduled' | 'due' | 'snoozed',
          acknowledged_by: null,
          acknowledged_at: null,
        })
        .where('id', '=', r.id)
        .where('document_id', '=', docId)
        .where('status', '=', 'resolved')
        .where('acknowledged_by', '=', p.accountId)
        .execute();
    }
    // Its derived reminders, each as it was before the accept — the edit
    // above may have made them again, under new ids (the review, M1).
    await putDerivedBack(trx, docId, prior.derived);
    // Its renewal under way as it was, when the accept's dates ended it (0135).
    await this.documents.putRenewalBack(trx, p, docId, prior.renewal ?? null, meta);
    // What its accept taught is taken back with it, and it is not counted (I4).
    await unlearnAccept(trx, p, held.id, { keys: this.keys });
    await appendAudit(trx, {
      householdId: p.householdId,
      actorAccountId: p.accountId,
      action: 'batch.version_undone',
      objectType: 'document',
      objectId: docId,
      detail: { batch_id: batchId, version_no: ours.version_no },
      ip: meta.ip,
    });
    return null;
  }

  /**
   * Whether a version added from a batch has reached anybody but its
   * uploader since (S1): asked of the database with its owner's rights
   * (0067), as `reachedOthers` asks of a document. Not to be asked: kept.
   */
  private async versionReached(trx: Db, versionId: string): Promise<boolean> {
    const r = await sql<{ reached: boolean | null }>`
      select incoming_file_version_reached(${versionId}::uuid) as reached`.execute(trx);
    return r.rows[0]?.reached !== false;
  }

  /**
   * Whether a document Accept all Ready filed has reached anybody but its
   * uploader (the I3 review, P-I3-1, P-I3-2): then it is kept, and the
   * record of it with it — a document gone outside the family, or somebody
   * else's work on it, is never taken back, and its lines never made
   * nobody's. Asked with the document held; the database's function then
   * holds every row that goes with it, in one order, and only then the
   * activity log (the advisory lock appendAudit takes, after the rows, as
   * every writer takes it — the I3 check, N2): what names the document, or
   * a line about it, cannot come in between this and the commit — a row
   * naming it waits on the document, and then finds it gone; a reader that
   * would log a look at it holds it first, and finds it gone (N1).
   *
   * - a link of its own, or a collection's link that ticked or followed it
   *   (anything but left out), or a page any link drew of it, or tried to;
   * - a line in the log about it by anybody else, or from outside (a link's
   *   download, an upload link: `actor_label`);
   * - a collection somebody else put it in, a reminder somebody else made
   *   for it, or snoozed or acknowledged, a document it was linked to;
   * - an export of the vault by somebody else since it was filed (N8).
   */
  private async reachedOthers(trx: Db, docId: string): Promise<boolean> {
    // Asked of the database with its owner's rights (0064): a teen, say, is
    // given no link's rows, and what they are not given must still count.
    const r = await sql<{ reached: boolean | null }>`
      select incoming_file_document_reached(${docId}::uuid) as reached`.execute(trx);
    // Not to be asked (no item of theirs to take back names it): kept.
    return r.rows[0]?.reached !== false;
  }

  /**
   * A copy taken back, when its transaction failed: only when it certainly
   * did not take — the item's row held first, which a commit whose answer
   * was lost holds until it ends, then read as it is (as dropCopy).
   */
  private async dropUndoCopy(
    p: Principal,
    itemId: string,
    key: string,
    adapter: StorageAdapter,
  ): Promise<void> {
    await withPrincipal(this.db, p, async (trx) => {
      await sql`set local lock_timeout = '30s'`.execute(trx);
      const f = await trx
        .selectFrom('incoming_file')
        .select('storage_key')
        .where('id', '=', itemId)
        .forUpdate()
        .executeTakeFirst();
      if (f?.storage_key === key) return;
      await adapter.delete(key);
    }).catch(() => undefined);
  }

  /**
   * GET /batches/{id}/items/{itemId}/pages/{n}: a page the worker drew, a
   * JPEG decrypted here. Not drawn yet, `preview_pending`; a kind it does
   * not draw, or a page past what it drew, `no_preview`.
   */
  async page(p: Principal, batchId: string, itemId: string, n: number): Promise<Buffer> {
    this.mayAdd(p);
    const out = await withPrincipal(this.db, p, async (trx) => {
      await this.batch(trx, batchId);
      const f = await this.waiting(trx, batchId, itemId);
      const state = previewState(f.preview_state);
      if (state === 'pending') return { kind: 'pending' } as const;
      if (state !== 'ready' || n > PREVIEW_MAX_PAGES || n > (f.preview_pages ?? 0)) {
        return { kind: 'none' } as const;
      }
      const scopeKey = await this.keys.unwrapById(trx, f.wrapped_by_scope);
      return {
        kind: 'ready',
        key: incomingPreviewKey(f.storage_key, n),
        fileKey: unwrapKey(f.file_key_wrapped, scopeKey, `incoming:${f.id}`),
        adapter: await this.vaults.adapterById(trx, f.vault_id),
      } as const;
    });
    if (out.kind === 'pending') {
      throw new ApiError(
        404,
        'preview_pending',
        'The preview is being made. Try again in a moment.',
        {
          retriable: true,
          retryAfter: 3,
        },
      );
    }
    if (out.kind === 'none') {
      throw new ApiError(404, 'no_preview', "There's no preview of this page.");
    }
    const dec = new DecryptStream(out.fileKey);
    const [, plain] = await Promise.all([
      pipeline(await out.adapter.get(out.key), dec),
      readAll(dec),
    ]);
    return plain;
  }

  // ----------------------------------------------------------- internals

  /**
   * One of the caller's batches (the database gives no other), or not here.
   * Held, with `hold`; held for share, with 'share': its defaults cannot
   * change until this transaction ends (Accept all Ready, I3).
   */
  private async batch(trx: Db, id: string, hold: boolean | 'share' = false): Promise<BatchRow> {
    let q = trx.selectFrom('intake_batch as b').select(BATCH_COLUMNS).where('b.id', '=', id);
    if (hold === 'share') q = q.forShare();
    else if (hold) q = q.forUpdate();
    const b = await q.executeTakeFirst();
    if (!b) throw notHere();
    return b;
  }

  /** An item of this batch, waiting; held for a decision with `lock`. */
  private async waiting(
    trx: Db,
    batchId: string,
    itemId: string,
    lock = false,
  ): Promise<WaitingRow> {
    let q = trx
      .selectFrom('incoming_file as f')
      .select([
        'f.id',
        'f.state',
        'f.original_name',
        'f.mime',
        'f.byte_size',
        'f.sha256',
        'f.cipher_bytes',
        'f.cipher_sha256',
        'f.storage_key',
        'f.vault_id',
        'f.file_key_wrapped',
        'f.wrapped_by_scope',
        'f.preview_state',
        'f.preview_pages',
        'f.folder_sealed',
      ])
      .where('f.id', '=', itemId)
      .where('f.batch_id', '=', batchId);
    if (lock) q = q.forUpdate();
    const f = await q.executeTakeFirst();
    if (!f || f.state === 'uploading') throw noItem();
    if (f.state !== 'received') throw decidedAlready();
    return f;
  }

  /**
   * A batch's defaults as sent, checked as the card would check them: a
   * person of the family (a teen's own only), a kind the household has, a
   * visibility the uploader may choose (never Adults only for a teen; Only
   * me only for one's own documents), where the paper copies are only for
   * whoever sees that, a collection the uploader may put documents in, and
   * tags as a document's are. What is not sent is left as it is.
   */
  private async checkedDefaults(
    trx: Db,
    p: Principal,
    d: Partial<BatchDefaults>,
    current: BatchRow | null,
  ) {
    const out: Record<string, unknown> = {};
    if (d.owner_member_id !== undefined) {
      if (d.owner_member_id !== null) {
        if (p.role === 'teen' && d.owner_member_id !== p.memberId) {
          throw new ApiError(403, 'forbidden', 'You can only add documents that belong to you.', {
            detail: 'owner_member_id',
          });
        }
        const m = await trx
          .selectFrom('member')
          .select('id')
          .where('id', '=', d.owner_member_id)
          .where('kind', '=', 'family')
          .executeTakeFirst();
        if (!m) throw invalid('That person is not in the family.', 'owner_member_id');
      }
      out.default_owner_member_id = d.owner_member_id;
    }
    if (d.type_key !== undefined) {
      if (d.type_key !== null) {
        const t = await trx
          .selectFrom('effective_document_type')
          .select('key')
          .where('key', '=', d.type_key)
          .where('deleted_at', 'is', null)
          .executeTakeFirst();
        if (!t) throw invalid('That kind of document is not on the list.', 'type_key');
      }
      out.default_type_key = d.type_key;
    }
    if (d.visibility !== undefined) {
      if (d.visibility === 'adults' && !can(p.role, 'document.see_adults')) {
        throw new ApiError(403, 'forbidden', 'Only an adult can make a document adults-only.', {
          detail: 'visibility',
        });
      }
      out.default_visibility = d.visibility;
    }
    // Only me is for one's own documents (the I1 review): a batch made Only
    // me is its uploader's own, so whose they are is the uploader where
    // nobody is chosen — never a guess that widens it later. A batch of
    // somebody else's documents is not Only me, as a single add's is not.
    const owner =
      d.owner_member_id !== undefined
        ? d.owner_member_id
        : (current?.default_owner_member_id ?? null);
    const vis = d.visibility !== undefined ? d.visibility : (current?.default_visibility ?? null);
    if (vis === 'private') {
      if (owner !== null && owner !== p.memberId) throw invalid(PRIVATE_TO_THEM, 'visibility');
      if (owner === null) out.default_owner_member_id = p.memberId;
    }
    if (d.physical_location !== undefined) {
      if (!seesLocation(p.role)) {
        throw new ApiError(403, 'forbidden', refusalFor('document.see_location'), {
          detail: 'physical_location',
        });
      }
      out.default_physical_location = d.physical_location?.trim() || null;
    }
    if (d.collection_id !== undefined) {
      if (d.collection_id !== null) await this.collections.mayAddTo(trx, p, d.collection_id);
      out.default_collection_id = d.collection_id;
    }
    // As a document's are kept (0.9.0, T1): a detail tag's value as written.
    if (d.tags !== undefined) {
      const problem = tagsProblem(d.tags);
      if (problem) throw new ApiError(422, 'validation_failed', problem, { detail: 'tags' });
      out.default_tags = normaliseTags(d.tags);
    }
    if (d.is_essential !== undefined) out.default_essential = d.is_essential;
    // Sensitive (0.9.0, AIR2): a teen may make their papers sensitive,
    // never not — as on each one.
    if (d.sensitive !== undefined) {
      if (p.role === 'teen' && d.sensitive === false) {
        throw new ApiError(403, 'forbidden', TEEN_KEEPS_SENSITIVE, { detail: 'sensitive' });
      }
      out.default_sensitive = d.sensitive;
    }
    return out as {
      default_owner_member_id?: string | null;
      default_type_key?: string | null;
      default_visibility?: Visibility | null;
      default_physical_location?: string | null;
      default_collection_id?: string | null;
      default_tags?: string[];
      default_essential?: boolean;
      default_sensitive?: boolean | null;
    };
  }

  /**
   * What an accept files: what was sent, and for each detail not sent, the
   * batch's default (Q4) — a person, a kind, where the paper copies are,
   * tags, Essential; and who can see it, as `batchVisibility` says for the
   * kind and the person filed, never wider than the batch's choice. A
   * teen's are their own. A batch made Only me files Only me, the
   * uploader's own where nobody is sent: one sent as somebody else's, with
   * nobody saying who can see it, is refused as a single add's is
   * (PRIVATE_TO_THEM), never widened (the I1 review).
   */
  private async filled(
    trx: Db,
    p: Principal,
    sent: CaptureMetadata,
    b: BatchRow,
    /**
     * Filed untouched (Accept all Ready, an app's automatic filing): the
     * visibility is the card's as it started, nobody's choice, so a teen's
     * or a grown-up child's own sensitive paper still starts as Only me
     * (H1a), as it does where nobody sent a visibility.
     */
    untouched = false,
  ): Promise<CaptureMetadata> {
    const out: CaptureMetadata = { ...sent };
    // The household's chosen (0.9.0): nobody's, whatever the batch's person.
    if (out.owner_member_id === undefined && out.household_owned !== true) {
      if (b.default_owner_member_id !== null) out.owner_member_id = b.default_owner_member_id;
      else if (b.default_visibility === 'private') out.owner_member_id = p.memberId;
    }
    if (out.type_key === undefined && b.default_type_key !== null) {
      out.type_key = b.default_type_key;
    }
    if (out.physical_location === undefined && b.default_physical_location !== null) {
      out.physical_location = b.default_physical_location;
    }
    if (out.tags === undefined && b.default_tags.length > 0) out.tags = b.default_tags;
    if (out.is_essential === undefined && b.default_essential) out.is_essential = true;
    // Sensitive, where the accept left it unsaid (0.9.0, AIR2).
    if (out.sensitive === undefined && b.default_sensitive !== null) {
      out.sensitive = b.default_sensitive;
    }
    // A kind the household does not have is refused, not filed with no
    // kind as a phone's queued capture is: it is chosen now, from the list
    // as it is (as a file sent in is, incoming.ts).
    const type = out.type_key
      ? await trx
          .selectFrom('effective_document_type')
          .select(['key', 'default_visibility', 'sensitive_default'])
          .where('key', '=', out.type_key)
          .where('deleted_at', 'is', null)
          .executeTakeFirst()
      : undefined;
    if (out.type_key && !type) {
      throw invalid('That kind of document is not on the list.', 'type_key');
    }
    if (out.visibility === undefined) {
      const owner = out.owner_member_id ?? (p.role === 'teen' ? p.memberId : null);
      // And a teen's or a grown-up child's own sensitive paper starts as
      // Only me (0.9.0, H1a): never wider than the batch's choice.
      out.visibility = await sensitiveStart(
        trx,
        p,
        batchVisibility({
          chosen: b.default_visibility,
          type: type ?? null,
          role: p.role,
          owner,
          me: p.memberId,
        }),
        { sensitive: out.sensitive, kind: type ?? null, owner },
      );
    } else if (untouched) {
      const owner = out.owner_member_id ?? (p.role === 'teen' ? p.memberId : null);
      out.visibility = await sensitiveStart(trx, p, out.visibility, {
        sensitive: out.sensitive,
        kind: type ?? null,
        owner,
      });
    }
    return out;
  }

  /**
   * Items of these batches not removed, oldest first, each with what it
   * duplicates: a document the caller can see out of the Trash, or else an
   * item of theirs waiting, sent before it — in this batch first. Asked
   * now, under the caller's own rules, so nothing they cannot see is named.
   * Found in one pass (the I1 review): the first of each hash of theirs is
   * asked of the database, the first in each batch read from its own rows.
   */
  private async itemsOf(
    trx: Db,
    p: Principal,
    batchIds: string[],
    /**
     * Only this item is answered (the I2 review, P-I2-3): only its proposal is
     * opened; the rest are still read for what they duplicate.
     */
    only?: string,
    /**
     * Whether each item a connected app sent may be filed with nobody
     * looking (APP4, `appFilesItself`), by item, for whoever asks.
     */
    filesItself?: Map<string, boolean>,
  ): Promise<BatchItemView[]> {
    const rows = (await trx
      .selectFrom('incoming_file as f')
      .innerJoin('intake_batch as ib', 'ib.id', 'f.batch_id')
      .leftJoin('document as d', (j) => j.onRef('d.id', '=', 'f.document_id').on(seenDocument(p)))
      .select([
        'f.id',
        'f.batch_id',
        'ib.name as batch_name',
        'ib.created_at as batch_created_at',
        'f.original_name',
        'f.mime',
        'f.byte_size',
        'f.sha256',
        'f.received_at',
        'f.state',
        'f.read_state',
        'f.read_failure',
        // What the pages proposed, opened below for the uploader: only while it waits.
        sql<Buffer | null>`case when f.state = 'received' then f.proposals_sealed end`.as(
          'proposals_sealed',
        ),
        // Where it came from (S2), opened below for the uploader: waiting or accepted.
        'f.folder_sealed',
        'f.file_key_wrapped',
        'f.wrapped_by_scope',
        'f.preview_state',
        'f.preview_pages',
        'f.document_id',
        sql<boolean>`d.id is not null`.as('document_seen'),
        'f.sender_unverified',
        // Accepted as a new version of a document (S1), not as one of its own (C4).
        'f.as_version',
        // Sent by a connected app (APP1): what it said is one more source.
        'ib.app_id',
      ])
      .where('f.batch_id', 'in', batchIds)
      .where('f.state', 'in', ['received', 'accepted'])
      .orderBy('f.received_at')
      .orderBy('f.id')
      .execute()) as ItemRow[];
    const waiting = rows.filter((r) => r.state === 'received' && r.sha256);
    const hashes = [...new Set(waiting.map((r) => (r.sha256 as Buffer).toString('hex')))];
    const docs = new Map<string, { id: string; title: string | null }>();
    interface Other {
      id: string;
      batch_id: string;
      name: string | null;
      created_at: Date;
      sha: string;
      received_at: Date;
    }
    // The first of each hash among all their items waiting, whichever batch.
    const firstOf = new Map<string, Other>();
    if (hashes.length > 0) {
      const bytes = sql`(select decode(h, 'hex') from unnest(${hashes}::text[]) as h)`;
      const found = await sql<{ sha: string; id: string; title: string | null }>`
        select distinct on (v.sha256) encode(v.sha256, 'hex') as sha, d.id, d.title
          from document_version v
          join document d on d.id = v.document_id
         where v.household_id = ${p.householdId}
           and v.sha256 in ${bytes}
           and d.deleted_at is null
           and ${seenDocument(p)}
         order by v.sha256, d.created_at, d.id`.execute(trx);
      for (const r of found.rows) docs.set(r.sha, { id: r.id, title: r.title });
      // The batch each first is in, named once it is found: one a hash.
      const firsts = await sql<Other>`
        select f.id, f.batch_id, b.name, b.created_at, f.sha, f.received_at
          from (select distinct on (o.sha256)
                       o.id, o.batch_id, encode(o.sha256, 'hex') as sha, o.received_at
                  from incoming_file o
                 where o.batch_id is not null
                   and o.state = 'received'
                   and o.requester_member_id = ${p.memberId}::uuid
                   and o.sha256 in ${bytes}
                 order by o.sha256, o.received_at, o.id) f
          join intake_batch b on b.id = f.batch_id`.execute(trx);
      for (const o of firsts.rows) firstOf.set(o.sha, o);
    }
    const before = (a: { received_at: Date; id: string }, b: { received_at: Date; id: string }) =>
      a.received_at.getTime() < b.received_at.getTime() ||
      (a.received_at.getTime() === b.received_at.getTime() && a.id < b.id);
    // And the first of each hash in each of these batches: their own rows, oldest first.
    const firstIn = new Map<string, Other>();
    for (const r of waiting) {
      const sha = (r.sha256 as Buffer).toString('hex');
      const inBatch = `${sha}:${r.batch_id}`;
      if (firstIn.has(inBatch)) continue;
      firstIn.set(inBatch, {
        id: r.id,
        batch_id: r.batch_id as string,
        name: r.batch_name,
        created_at: r.batch_created_at,
        sha,
        received_at: r.received_at as Date,
      });
    }
    const levelling = await this.levelling(trx, p, batchIds);
    const proposed = new Map<
      string,
      {
        proposal: DetailProposal;
        clash: LearnedClash;
        expiryLabels?: string[];
        localAi?: StoredLocalAi | null;
      } | null
    >();
    for (const r of rows) {
      if (r.state === 'received' && r.read_state === 'read' && (!only || r.id === only)) {
        proposed.set(r.id, await levelling.open(r));
      }
    }
    // Where each came from (S2), and what that suggests to the uploader now:
    // only for the items answered, as their proposals are.
    const folders = new Map<string, string>();
    for (const r of rows) {
      if (!r.folder_sealed || (only && r.id !== only)) continue;
      const path = await levelling.folder(r);
      if (path) folders.set(r.id, path);
    }
    const suggests = folders.size > 0 ? await levelling.folderMatcher() : null;
    // What a connected app said of each item it sent (APP1): its name as
    // it is now, the kinds it may send, and its hints, opened for its person
    // only while the item waits.
    const fromApps = await levelling.apps(
      rows.filter((r) => r.app_id && r.state === 'received' && (!only || r.id === only)),
    );
    // Near matches (S1): for each item read, and not the same file as a
    // document they can see, from what its pages proposed.
    const renewals = await this.renewalsOf(
      trx,
      p,
      rows.flatMap((r) => {
        const opened = proposed.get(r.id);
        const seen = r.sha256 ? docs.has(r.sha256.toString('hex')) : false;
        return opened && !seen ? [{ id: r.id, proposal: opened.proposal }] : [];
      }),
      levelling,
    );
    return rows.map((r) => {
      const sha = r.sha256 ? r.sha256.toString('hex') : '';
      let duplicate: BatchDuplicate | null = null;
      if (r.state === 'received' && sha) {
        const doc = docs.get(sha);
        if (doc) {
          duplicate = { of: 'document', document_id: doc.id, title: doc.title };
        } else {
          // Sent before it: in this batch first, then in any of theirs.
          const me = { id: r.id, received_at: r.received_at as Date };
          const same = firstIn.get(`${sha}:${r.batch_id}`);
          const any = firstOf.get(sha);
          const first =
            same && same.id !== r.id && before(same, me)
              ? same
              : any && any.id !== r.id && before(any, me)
                ? any
                : null;
          if (first) {
            duplicate = {
              of: 'item',
              batch_id: first.batch_id,
              batch_name: first.name,
              batch_created_at: first.created_at.toISOString(),
              item_id: first.id,
              same_batch: first.batch_id === r.batch_id,
            };
          }
        }
      }
      // A decided item's pages went with its bytes: none to ask for (the I1 review).
      const decided = r.state !== 'received';
      const state = r.state === 'accepted' ? 'accepted' : 'waiting';
      const reading = (r.read_state ?? 'waiting') as BatchReadState;
      const failure =
        reading === 'failed' ? ((r.read_failure ?? 'unreadable') as BatchReadFailure) : null;
      const path = folders.get(r.id) ?? null;
      const fromFolder: FolderSuggestion | null =
        path && suggests && state === 'waiting' ? suggests(path) : null;
      const levelInput: LevelInput = {
        state,
        reading,
        failure,
        proposal: proposed.get(r.id)?.proposal ?? null,
        learnedClash: proposed.get(r.id)?.clash ?? null,
        expiryLabels: proposed.get(r.id)?.expiryLabels ?? [],
        // The local AI's cue (R4): it never makes the card Ready.
        localAi: proposed.get(r.id)?.localAi ?? null,
        app: fromApps.get(r.id) ?? null,
        duplicate,
        // A near match makes it Check (S1): Accept all Ready leaves it.
        renewal: renewals.get(r.id)?.[0] ?? null,
        folder: fromFolder,
        defaults: levelling.defaults(r.batch_id as string),
        types: levelling.types,
        people: levelling.people,
        role: p.role,
        me: p.memberId,
      };
      const levelled = levelItem(levelInput);
      if (filesItself && levelInput.app) {
        filesItself.set(r.id, appFilesItself(levelInput, levelled));
      }
      return {
        id: r.id,
        batch_id: r.batch_id as string,
        name: r.original_name ?? 'file',
        content_type: r.mime ?? 'application/octet-stream',
        byte_size: Number(r.byte_size ?? 0),
        sha256: sha,
        arrived_at: (r.received_at as Date).toISOString(),
        state,
        reading,
        read_failure: failure,
        preview_state: decided ? 'none' : previewState(r.preview_state),
        preview_pages: !decided && r.preview_state === 'ready' ? r.preview_pages : null,
        duplicate,
        document_id: r.state === 'accepted' && r.document_seen ? r.document_id : null,
        level: levelled.level,
        tags: levelled.tags,
        proposals: levelled.proposals,
        clashes: levelled.clashes,
        renewals: state === 'waiting' ? (renewals.get(r.id) ?? []) : [],
        // From an email whose sender was not verified (S4): said on its card.
        ...(r.sender_unverified ? { sender_unverified: true } : {}),
        // Accepted as a new version, not a document of its own (C4): its
        // folder was not kept on the document it was added to.
        ...(r.state === 'accepted' && r.as_version ? { as_version: true } : {}),
        folder: path,
      };
    });
  }

  /**
   * Near matches (0.8.0, S1): for each item, the documents the uploader may
   * change that it is probably the same paper as, or a renewal of — judged
   * on what its pages proposed alone (never the batch's defaults), as the
   * database gives the uploader documents: out of the Trash, ones they can
   * see, and a teen's own only. The same kind and number (spaces, dashes and
   * case aside: `numberKey`, and the same in SQL), first; or the same kind,
   * person and issuer. A kind they are not given, or a person they may not
   * choose, matches nothing; nor does a periodic kind's paper (0.9.0,
   * `PERIODIC_KINDS`: a statement, a bill, a letter — each its own
   * document). Best first: by number, then the one that runs out last, the
   * most recently changed; RENEWALS_MAX each. Worked out as it is asked, in
   * one query; nothing of it is kept.
   */
  private async renewalsOf(
    trx: Db,
    p: Principal,
    items: Array<{ id: string; proposal: DetailProposal }>,
    levelling: { types: readonly LevelKind[]; people: ReadonlyArray<{ id: string }> },
  ): Promise<Map<string, BatchRenewal[]>> {
    const out = new Map<string, BatchRenewal[]>();
    const asked: Array<{
      id: string;
      kind: string;
      number: string | null;
      person: string | null;
      issuer: string | null;
    }> = [];
    for (const { id, proposal: pages } of items) {
      const kind = pages.type_key?.value;
      if (!kind || !levelling.types.some((t) => t.key === kind)) continue;
      // Each paper of a periodic kind is a document of its own (0.9.0): this
      // month's statement renews nothing, by its account's number or else.
      if (periodic({ key: kind })) continue;
      const number = pages.identifier ? numberKey(pages.identifier.value) || null : null;
      const who = pages.owner_member_id?.value;
      const person =
        who &&
        levelling.people.some((m) => m.id === who) &&
        (p.role !== 'teen' || who === p.memberId)
          ? who
          : null;
      const issuer = pages.issued_by ? issuerMatchKey(pages.issued_by.value) || null : null;
      if (!number && !(person && issuer)) continue;
      asked.push({ id, kind, number, person, issuer });
    }
    if (asked.length === 0) return out;
    const strip = `[${NUMBER_SEPARATORS}]`;
    const found = await sql<{
      item_id: string;
      id: string;
      title: string | null;
      by_number: boolean;
      no_longer_needed: boolean;
    }>`
      select c.item_id, d.id, d.title, d.no_longer_needed_at is not null as no_longer_needed,
             (c.number is not null and d.identifier is not null
              and lower(regexp_replace(d.identifier, ${strip}, '', 'g')) = c.number) as by_number
        from unnest(${asked.map((a) => a.id)}::uuid[],
                    ${asked.map((a) => a.kind)}::text[],
                    ${asked.map((a) => a.number)}::text[],
                    ${asked.map((a) => a.person)}::uuid[],
                    ${asked.map((a) => a.issuer)}::text[])
               as c(item_id, kind, number, person, issuer)
        join document d on d.type_key = c.kind
       where d.household_id = ${p.householdId}::uuid
         and d.deleted_at is null
         and ${seenDocument(p)}
         ${p.role === 'teen' ? sql`and d.owner_member_id = ${p.memberId}::uuid` : sql``}
         and ((c.number is not null and d.identifier is not null
               and lower(regexp_replace(d.identifier, ${strip}, '', 'g')) = c.number)
              or (c.person is not null and c.issuer is not null
                  and d.owner_member_id = c.person
                  and d.issued_by is not null
                  and lower(btrim(regexp_replace(d.issued_by, '[[:space:]]+', ' ', 'g'))) = c.issuer))
       order by c.item_id, by_number desc, d.expires_on desc nulls last, d.updated_at desc, d.id`.execute(
      trx,
    );
    for (const r of found.rows) {
      const list = out.get(r.item_id) ?? [];
      if (list.length >= RENEWALS_MAX) continue;
      list.push({
        document_id: r.id,
        title: r.title,
        by: r.by_number ? 'number' : 'details',
        // Marked no longer needed (0082): its uploader is asked, once it is
        // added, whether it is needed again — never made so by the adding.
        ...(r.no_longer_needed ? { no_longer_needed: true } : {}),
      });
      out.set(r.item_id, list);
    }
    return out;
  }

  /**
   * What levelling these batches' items needs, asked once (I2): each
   * batch's defaults as they are now, the household's kinds as they are now
   * (not deleted), the family — never a guest — and an opener for what the
   * worker sealed under each item's own key, each scope key unwrapped once.
   * A blob that does not open is nothing proposed, never an error.
   */
  private async levelling(trx: Db, p: Principal, batchIds: string[]) {
    const batches = await trx
      .selectFrom('intake_batch as b')
      .select(BATCH_COLUMNS)
      .where('b.id', 'in', batchIds)
      .execute();
    // The kinds exactly as the uploader's card is given them (GET
    // /document-types, types()): one deleted or hidden only where they can
    // see a document of it — otherwise none, and an item of it Not
    // recognised, so the card and Accept all Ready never disagree (the I3
    // review, W-I3-10; the check, N7).
    const kinds = await trx
      .selectFrom('effective_document_type as t')
      .selectAll('t')
      .where(kindGiven(p, sql<boolean>`t.builtin`))
      .where((eb) => eb.or([eb('t.hidden', '=', false), kindSeen(p, true)]))
      // Never a note's (0.9.0, N1): a paper is never filed as one.
      .where('t.key', '<>', NOTE_KIND)
      .execute();
    const family = await trx
      .selectFrom('member')
      .select(['id', 'display_name'])
      .where('kind', '=', 'family')
      .execute();
    const byBatch = new Map(batches.map((b) => [b.id, b]));
    const scopes = new Map<string, Promise<Buffer>>();
    const scopeKey = (id: string) => {
      let k = scopes.get(id);
      if (!k) {
        k = this.keys.unwrapById(trx, id);
        scopes.set(id, k);
      }
      return k;
    };
    return {
      types: kinds.map(typeView) as LevelKind[],
      /** The kinds as GET /document-types gives them: what a card starts from (I3). */
      views: kinds.map(typeView),
      people: family.map((m) => ({ id: m.id, name: m.display_name })),
      defaults: (batchId: string): BatchDefaults => {
        const b = byBatch.get(batchId);
        return {
          owner_member_id: b?.default_owner_member_id ?? null,
          type_key: b?.default_type_key ?? null,
          visibility: b?.default_visibility ?? null,
          physical_location: b?.default_physical_location ?? null,
          collection_id: b?.default_collection_id ?? null,
          tags: b?.default_tags ?? [],
          is_essential: b?.default_essential ?? false,
          sensitive: b?.default_sensitive ?? null,
        };
      },
      open: async (
        r: ItemRow,
      ): Promise<{
        proposal: DetailProposal;
        clash: LearnedClash;
        expiryLabels: string[];
        localAi: StoredLocalAi | null;
      } | null> => {
        if (!r.proposals_sealed) return null;
        this.opts.opened?.(r.id);
        try {
          const fileKey = unwrapKey(
            r.file_key_wrapped,
            await scopeKey(r.wrapped_by_scope),
            `incoming:${r.id}`,
          );
          const plain = openBytes(fileKey, r.proposals_sealed, itemProposalsBinding(r.id));
          const raw: unknown = JSON.parse(plain.toString('utf8'));
          // And where a sure rule of the uploader's disagreed with the pages (I4).
          return {
            proposal: storedProposal(raw),
            clash: storedLearnedClash(raw),
            // The kinds whose expiry the page labels (R3, the re-check).
            expiryLabels: storedExpiryLabels(raw),
            // What the local AI read of it, where the household has it on (R4).
            localAi: storedLocalAi(raw),
          };
        } catch {
          return null;
        }
      },
      /**
       * What a connected app said of each of these items (APP1): its name as
       * it is now, the kinds it may send, and its hints, opened under each
       * item's own key; one whose hints do not open said nothing.
       */
      apps: async (items: ItemRow[]): Promise<Map<string, AppLevelInput>> => {
        const out = new Map<string, AppLevelInput>();
        const ids = items.filter((r) => !!r.app_id).map((r) => r.id);
        if (ids.length === 0) return out;
        // As the Inbox's own person sees them (0113, APP5): an item an app
        // sent to the person it is about is theirs to look at, though the
        // app's row is not.
        const sent = await appItems(trx, ids);
        for (const r of items) {
          const a = sent.get(r.id);
          if (!a || a.app_id !== r.app_id) continue;
          let hints: AppHints = {};
          const h = a.hints_sealed;
          if (h) {
            try {
              const fileKey = unwrapKey(
                r.file_key_wrapped,
                await scopeKey(r.wrapped_by_scope),
                `incoming:${r.id}`,
              );
              hints = storedAppHints(
                JSON.parse(openBytes(fileKey, h, itemAppHintsBinding(r.id)).toString('utf8')),
              );
            } catch {
              hints = {};
            }
          }
          out.set(r.id, { name: a.app_name, allowed_kinds: a.allowed_kinds, hints });
        }
        return out;
      },
      /** Where an item came from (S2), opened for its uploader; one that does not open is none. */
      folder: async (r: ItemRow): Promise<string | null> => {
        if (!r.folder_sealed) return null;
        try {
          const fileKey = unwrapKey(
            r.file_key_wrapped,
            await scopeKey(r.wrapped_by_scope),
            `incoming:${r.id}`,
          );
          return itemFolder(
            openBytes(fileKey, r.folder_sealed, itemFolderBinding(r.id)).toString('utf8'),
          );
        } catch {
          return null;
        }
      },
      /**
       * A matcher for folders (S2), built once for these items: the kinds and
       * the family as above — a teen choosing themselves alone — the
       * household's name, and the tags on documents the uploader can see, as
       * GET /tags gives them, each with the widest any of those documents is
       * seen: a tag only on their Only me papers is never ticked onto one
       * everybody sees.
       */
      folderMatcher: async () => {
        const tags = await sql<{ tag: string; widest: number }>`
          select t as tag,
                 max(case d.visibility when 'household' then 2 when 'adults' then 1 else 0 end)
                   as widest
            from document d, unnest(d.tags) as t
           where d.household_id = ${p.householdId}::uuid
             and d.deleted_at is null
             and ${seenDocument(p)}
           group by t
           limit 5000`.execute(trx);
        const home = await trx
          .selectFrom('household')
          .select('name')
          .where('id', '=', p.householdId)
          .executeTakeFirst();
        const WIDEST: Visibility[] = ['private', 'adults', 'household'];
        return folderMatcher({
          types: kinds.map(typeView),
          people: family.map((m) => ({ id: m.id, name: m.display_name })),
          choosable: (id: string) => p.role !== 'teen' || id === p.memberId,
          tags: tags.rows.map((r) => ({
            value: r.tag,
            visibility: WIDEST[Number(r.widest)] ?? 'private',
          })),
          household: home?.name ?? null,
        });
      },
    };
  }

  private view(p: Principal, b: BatchRow, counts: BatchCounts): BatchView {
    return {
      id: b.id,
      name: b.name,
      created_at: b.created_at.toISOString(),
      ends_at: b.ends_at.toISOString(),
      defaults: {
        owner_member_id: b.default_owner_member_id,
        type_key: b.default_type_key,
        visibility: b.default_visibility,
        // Where the family keeps its originals is for whoever sees that (5.41).
        physical_location: seesLocation(p.role) ? b.default_physical_location : null,
        collection_id: b.default_collection_id,
        tags: b.default_tags,
        is_essential: b.default_essential,
        sensitive: b.default_sensitive,
      },
      counts,
    };
  }

  /**
   * A decided item's object and pages, removed once the decision has
   * committed, and said so. Every page there could be, whatever its row
   * says was drawn (F523-3). A removal that fails is left for the worker's
   * daily sweep.
   */
  private async removeObjects(
    p: Principal,
    f: { id: string; storage_key: string; vault_id: string },
  ): Promise<void> {
    try {
      const adapter: StorageAdapter = await withPrincipal(this.db, p, (trx) =>
        this.vaults.adapterById(trx, f.vault_id),
      );
      await deleteAll(adapter, pageKeys(f.storage_key));
      await adapter.delete(f.storage_key);
      await withPrincipal(this.db, p, (trx) =>
        trx
          .updateTable('incoming_file')
          .set({ object_removed_at: new Date() })
          .where('id', '=', f.id)
          .where('object_removed_at', 'is', null)
          .execute(),
      );
    } catch {
      // The sweep makes it good.
    }
  }

  /**
   * An accepted item's copy, when filing it failed — only when it certainly
   * did not happen (F523-2, as incoming.ts): the item's row held first, which
   * a commit whose answer was lost holds until it ends, then read as it is.
   */
  private async dropCopy(
    p: Principal,
    at: { fileId: string; vaultId: string; key: string },
  ): Promise<void> {
    await withPrincipal(this.db, p, async (trx) => {
      await sql`set local lock_timeout = '30s'`.execute(trx);
      const f = await trx
        .selectFrom('incoming_file')
        .select(['state', 'version_id'])
        .where('id', '=', at.fileId)
        .forUpdate()
        .executeTakeFirst();
      if (!f) return;
      if (f.state === 'accepted') {
        if (!f.version_id) return;
        const filed = await trx
          .selectFrom('document_version')
          .select('storage_key')
          .where('id', '=', f.version_id)
          .executeTakeFirst();
        if (!filed || filed.storage_key === at.key) return;
      }
      await (await this.vaults.adapterById(trx, at.vaultId)).delete(at.key);
    }).catch(() => undefined);
  }
}

/** A batch's counts, from its items as its page gives them. */
function countsOf(items: BatchItemView[]): BatchCounts {
  return {
    items: items.length,
    waiting: items.filter((i) => i.state === 'waiting').length,
    accepted: items.filter((i) => i.state === 'accepted').length,
    duplicates: items.filter((i) => i.state === 'waiting' && i.duplicate !== null).length,
  };
}

/** No waiting item at any level. */
const noLevels = (): BatchLevelCounts => ({
  ready: 0,
  check: 0,
  unrecognised: 0,
  problem: 0,
  unread: 0,
});

/** Each batch's waiting items, counted by level (I3); one not levelled yet is still to be read. */
function levelsOf(items: BatchItemView[]): Map<string, BatchLevelCounts> {
  const out = new Map<string, BatchLevelCounts>();
  for (const i of items) {
    if (i.state !== 'waiting') continue;
    const c = out.get(i.batch_id) ?? noLevels();
    c[i.level ?? 'unread'] += 1;
    out.set(i.batch_id, c);
  }
  return out;
}

/**
 * The folder an item came from (S2), opened under its own key and tidied
 * again as it is kept (`itemFolder`): what the document it becomes keeps
 * (0.9.0, C4). None for an item that had none, or one that does not open —
 * never a reason not to file it.
 */
function sourceFolderOf(
  f: Pick<WaitingRow, 'id' | 'folder_sealed'>,
  fileKey: Buffer,
): string | null {
  if (!f.folder_sealed) return null;
  try {
    return itemFolder(
      openBytes(fileKey, f.folder_sealed, itemFolderBinding(f.id)).toString('utf8'),
    );
  } catch {
    return null;
  }
}

/** A name as typed, spaces tidied; blank is none. */
function nameOf(v: string | null | undefined): string | null {
  const tidy = (v ?? '').trim().replace(/\s+/g, ' ');
  if (tidy.length > BATCH_NAME_MAX) {
    throw invalid(`A batch’s name is too long: ${BATCH_NAME_MAX} characters at most.`, 'name');
  }
  return tidy || null;
}

/** Sealed beside an item added as a version (0067), for its Undo. */
interface Prior {
  v: 1;
  fields: PriorFields;
  /** The document's reminders the new version resolved, and what each was. */
  reminders: Array<{ id: string; status: string }>;
  /**
   * Its derived reminders as they were, by what each reminds of
   * (source:lead:fire_at): an expiry put back makes them again, and each is
   * put back to this (the review, M1).
   */
  derived: DerivedReminder[];
  /** The last line of the log the accept wrote about the document: what came after is since (L3). */
  line: string | null;
  /** The day its renewal under way was expected, then (0135); absent or null for none. */
  renewal?: string | null;
}

/** What an item's sealed `prior_sealed` says, well formed, or null. */
function storedPrior(raw: unknown): Prior | null {
  if (!raw || typeof raw !== 'object' || (raw as { v?: unknown }).v !== 1) return null;
  const r = raw as { fields?: unknown; reminders?: unknown; derived?: unknown; line?: unknown };
  const fields = storedFields(r.fields);
  if (!fields || !Array.isArray(r.reminders)) return null;
  const reminders = (r.reminders as unknown[]).filter(
    (m): m is { id: string; status: string } =>
      !!m &&
      typeof (m as { id?: unknown }).id === 'string' &&
      REMINDER_OPEN.has(String((m as { status?: unknown }).status)),
  );
  return {
    v: 1,
    fields,
    reminders,
    derived: storedDerived(r.derived),
    line: storedLine(r.line),
    renewal: storedRenewal((r as { renewal?: unknown }).renewal),
  };
}

/** Its pages as the uploader is told: being drawn until they are, or why there are none. */
function previewState(drawn: string): IncomingPreviewState {
  if (drawn === 'none' || drawn === 'drawing') return 'pending';
  return drawn as IncomingPreviewState;
}

/** What a connected app sent, as the Inbox it is in shows it (0113, APP5). */
interface AppItem {
  app_id: string;
  app_name: string;
  allowed_kinds: string[];
  hints_sealed: Buffer | null;
  state: string | null;
  auto_file_held: boolean | null;
  /** The app acts as itself (APP8): a file of it filed names the app as its uploader. */
  by_app: boolean;
}

/**
 * The connected app a waiting item came from, when it acts as itself
 * (APP8): the version it is filed as names that app as its uploader, never
 * the person filing it. Null for anything else.
 */
async function sentByApp(trx: Db, itemId: string): Promise<string | null> {
  const a = (await appItems(trx, [itemId])).get(itemId);
  return a?.by_app ? a.app_id : null;
}

/**
 * The app that sent each of these items, its kinds, its hints and where the
 * send stands, by item: asked of the database's connected_app_items, which
 * gives somebody signed in the items of their own batches alone — so the
 * person an app sent a paper to, whose Inbox it is in, sees what the app
 * said of it, and nothing else of the app.
 */
async function appItems(trx: Db, ids: string[]): Promise<Map<string, AppItem>> {
  if (ids.length === 0) return new Map();
  const { rows } = await sql<AppItem & { incoming_file_id: string }>`
    select incoming_file_id, app_id, app_name, allowed_kinds, hints_sealed, state, auto_file_held,
           by_app
      from connected_app_items(${ids}::uuid[])`.execute(trx);
  return new Map(rows.map((r) => [r.incoming_file_id, r]));
}
