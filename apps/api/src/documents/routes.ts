import type { MultipartFile } from '@fastify/multipart';
import {
  attachmentDisposition,
  deliveredType,
  recordFileName,
  isDocumentSort,
  NOTES_MAX,
  ORIGINAL_PLACE_MOST,
  RECENTLY_OPENED_DEFAULT,
  RECENTLY_OPENED_MAX,
  TAG_SORTS,
  type CaptureMetadata,
} from '@fdv/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { metaOf, parse } from '../auth/routes.js';
import type { Principal } from '../auth/service.js';
import { needs, requireCapability } from '../authz.js';
import { ApiError } from '../errors.js';
import { errorForLog } from '../log-redaction.js';
import { presentedDeviceCookies } from '../public/device-cookie.js';
import type { SealedSearchService } from './sealed-search.js';
import type { StepUpService } from '../auth/step-up.js';
import type { PurgeService } from './purge.js';
import type { LockService } from '../household/locks.js';
import { NOTES_LIST_MAX, type DocumentService } from './service.js';
import { createKeyOf, requestFingerprint } from './create-once.js';
import { TAG_LIST_MAX } from './tags.js';
import { asLists, filtersOf, NOT_A_PERSON } from './filters.js';
import { dates, listQuery, listQueryOf, notesFilter, tagValues, values } from './list-query.js';
import type { VisibilityService } from './visibility.js';
import { sendZip } from './zip-routes.js';
import type { UploadRequestService } from '../uploads/requests.js';
import { linkTextBody } from '../link-texts.js';
import {
  codeBody,
  collectionShareBody,
  linkEmailUnavailable,
  openBody,
  previewBody,
  SHARE_COOKIE,
  SHARE_COOKIE_PATH,
  SHARE_DEVICE_COOKIE,
  SHARE_DEVICE_MAX_AGE_S,
  shareBody,
  shareChangeBody,
  shareEmailBody,
  unlockBody,
  type ShareService,
} from './shares.js';

const dateValue = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    precision: z.enum(['day', 'month', 'year']),
  })
  .nullable();

/** Into Only me, the person's own links that send it (5.41): ended, or kept. */
const ownLinksBody = z.enum(['end', 'keep']).optional();

/** A folder of the caller's own cabinet, by its id there (0.9.0, C3). */
const folderIdBody = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);

/** Where the original is, as a folder of the caller's cabinet; null clears it (0.9.0, C3). */
const originalPlaceBody = z.object({ folder_id: folderIdBody }).strict().nullable().optional();

const documentBody = z
  .object({
    type_key: z.string().min(1).max(64).nullable(),
    title: z.string().max(200).nullable(),
    owner_member_id: z.string().uuid().nullable(),
    // The household's (0.9.0): never with a person.
    household_owned: z.boolean(),
    // Sensitive (0.9.0, AIR2): null as its kind says, true or false.
    sensitive: z.boolean().nullable(),
    category: z.string().min(1).max(64).nullable(),
    visibility: z.enum(['household', 'adults', 'private']),
    issued: dateValue,
    expires: dateValue,
    identifier: z.string().max(200).nullable(),
    issued_by: z.string().max(200).nullable(),
    physical_location: z.string().max(500).nullable(),
    is_essential: z.boolean(),
    // Checked once tidied, in words (0.9.0, T1: @fdv/shared tagsProblem):
    // 40 characters each and 50 a document, as always; this only stops a
    // body far past either before it is read.
    tags: z.array(z.string().max(400)).max(500),
    // 5.35: a note in the small Markdown of @fdv/shared's notes.ts; its
    // limit is unchanged.
    notes: z.string().max(NOTES_MAX).nullable(),
    // The type's own details (0.5.7): checked against the type in the
    // service, and on an edit merged — null takes a key away.
    extra: z.record(z.string(), z.unknown()),
    // API spec §9: a client-set status is refused.
    status: z.never().optional(),
    // The whole edit card saved (0.9.0): its newest version's details confirmed.
    confirm_details: z.literal(true),
  })
  .partial()
  .strict();

/**
 * A capture's details (the `metadata` field, 0.4.9): what the confirm card
 * asks, with the same messages POST /documents gives. The category and the
 * type's other defaults follow from the type, as they do there.
 */
export const captureBody = documentBody
  .pick({
    type_key: true,
    title: true,
    owner_member_id: true,
    household_owned: true,
    sensitive: true,
    visibility: true,
    issued: true,
    expires: true,
    identifier: true,
    issued_by: true,
    physical_location: true,
    is_essential: true,
    tags: true,
    notes: true,
    extra: true,
  })
  .strict();

/**
 * How long the rest of an upload over the size limit is read to nowhere,
 * once its 413 has gone (nginx's lingering close): then the connection ends.
 */
export const UPLOAD_LINGER_MS = 5_000;

/**
 * An upload refused for its size (5.30 review, X530-3): once the answer has
 * gone, a client still sending is given a few seconds, and then the
 * connection is closed. Closed at once, the answer would be lost with it.
 */
export function cutOff(req: FastifyRequest, reply: FastifyReply): void {
  const socket = req.raw.socket as { destroy?: () => void } | null | undefined;
  reply.raw.once('finish', () => {
    if (req.raw.complete) return;
    // A request made in-process (inject) has no connection to close, and a
    // throw from a timer would end the process.
    const timer = setTimeout(() => {
      if (typeof socket?.destroy === 'function') socket.destroy();
    }, UPLOAD_LINGER_MS);
    timer.unref();
    req.raw.once('end', () => clearTimeout(timer));
  });
}

/** A part's text, up to a limit: the rest is read to nowhere and refused. */
async function smallText(stream: NodeJS.ReadableStream, limit: number): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += b.length;
    if (size > limit) {
      stream.resume();
      throw new ApiError(422, 'validation_failed', 'The details are too long.');
    }
    chunks.push(b);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function captureMetadata(raw: unknown): CaptureMetadata {
  let json: unknown = raw;
  // A field sent as application/json arrives already parsed.
  if (typeof raw === 'string') {
    try {
      json = JSON.parse(raw);
    } catch {
      throw new ApiError(422, 'validation_failed', 'The details must be sent as JSON.');
    }
  }
  return parse(captureBody, json) as CaptureMetadata;
}

function parseRange(
  header: string | undefined,
  total: number,
): { start: number; end: number } | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) throw new ApiError(416, 'range_not_satisfiable', 'That part of the file does not exist.');
  const [, a, b] = m;
  if (a === '' && b === '')
    throw new ApiError(416, 'range_not_satisfiable', 'That part of the file does not exist.');
  if (a === '') return { start: Math.max(0, total - Number(b)), end: total - 1 };
  return { start: Number(a), end: b === '' ? total - 1 : Number(b) };
}

/**
 * The document routes. Multipart bodies are read by @fastify/multipart,
 * registered in app.ts ahead of every route (5.17c): a document's upload
 * takes one file of FDV_MAX_UPLOAD_BYTES at most, as it always has.
 */
export function registerDocuments(
  app: FastifyInstance,
  docs: DocumentService,
  visibility: VisibilityService,
  sealed: SealedSearchService,
  stepUp?: StepUpService,
  shares?: ShareService,
  uploads?: UploadRequestService,
  purge?: PurgeService,
  locks?: LockService,
) {
  const auth = { preHandler: app.requireAuth };
  const principal = (req: FastifyRequest) => req.principal as Principal;

  // The household's types (0.5.6: its own, and its changes to the
  // built-ins). A hidden one no document uses is listed only with ?all=true.
  const typesQuery = z.object({
    all: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  });
  app.get('/api/v1/document-types', auth, async (req) => ({
    items: await docs.types(principal(req), parse(typesQuery, req.query)),
  }));

  /** The fields a type can ask for, from the library (0.5.6). */
  app.get('/api/v1/document-attributes', auth, async (req) => ({
    items: await docs.attributes(principal(req)),
  }));

  /**
   * The tags on what the caller can see, most used first (50 unless
   * `limit` says, up to 1,000), or those that start with `q`: since 0.9.0
   * (T1) whatever their case, with a detail tag's label and value, and how
   * many of its documents the caller may change. Since 0.9.0-dev.103,
   * `sort=recent` lists the one put on one of those documents most
   * recently first: "Recently used".
   */
  const tagsQuery = z.object({
    q: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(TAG_LIST_MAX).optional(),
    sort: z.enum(TAG_SORTS).optional(),
  });
  app.get('/api/v1/tags', auth, async (req) => ({
    items: await docs.tags(principal(req), parse(tagsQuery, req.query)),
  }));

  /**
   * A tag renamed — or, into one the caller's documents carry already,
   * merged, with `merge: true` — or deleted (0.9.0, T1): on the documents
   * the caller may change, and only those; each its own edit, with its
   * line in the activity log. What it came to counts only documents the
   * caller can see.
   */
  const renameBody = z
    .object({
      from: z.string().min(1).max(400),
      to: z.string().min(1).max(400),
      merge: z.boolean().optional(),
    })
    .strict();
  app.post('/api/v1/tags/rename', auth, async (req) =>
    docs.renameTag(principal(req), parse(renameBody, req.body ?? {}), metaOf(req)),
  );
  const deleteBody = z.object({ tag: z.string().min(1).max(400) }).strict();
  app.post('/api/v1/tags/delete', auth, async (req) =>
    docs.deleteTag(principal(req), parse(deleteBody, req.body ?? {}), metaOf(req)),
  );

  app.get('/api/v1/documents/counts', auth, async (req) => docs.counts(principal(req)));

  /** Who issued the household's documents, as far as the caller can see (0.4.10). */
  const issuersQuery = z.object({
    q: z.string().trim().max(200).optional(),
    type_key: z.string().max(64).optional(),
    member_id: z.string().uuid().optional(),
    category: z.string().max(64).optional(),
  });
  app.get('/api/v1/issuers', auth, async (req) => ({
    items: await docs.issuers(principal(req), parse(issuersQuery, req.query)),
  }));

  /** Who probably issued it, from its pages: offered, never filled in (0.4.10). */
  app.get<{ Params: { id: string } }>(
    '/api/v1/documents/:id/issuer-suggestions',
    auth,
    async (req, reply) => {
      // Worked out from the page's words for this person, now: not for keeping.
      void reply.header('cache-control', 'no-store');
      return docs.issuerSuggestions(principal(req), req.params.id);
    },
  );

  /**
   * What its pages propose for its empty fields, each with a confidence
   * (5.37): offered, never filled in, never kept (A44).
   */
  app.get<{ Params: { id: string } }>(
    '/api/v1/documents/:id/suggestions',
    auth,
    async (req, reply) => {
      // Worked out from the page's words for this person, now: not for keeping.
      void reply.header('cache-control', 'no-store');
      return docs.detailSuggestions(principal(req), req.params.id);
    },
  );

  /**
   * A new version's details read off its pages, used (0.9.0,
   * `features.version_details`): the fields chosen become the document's —
   * its newest version's — as a renewal (documents/renewal.ts, as a batch's
   * new version, S1): reminders made again, and Undo for
   * RENEWAL_UNDO_MINUTES. Only on the document as it was loaded (If-Match),
   * and only while `version_id` is still its newest.
   */
  const renewalBody = z
    .object({
      version_id: z.string().uuid(),
      issued: dateValue.optional(),
      expires: dateValue.optional(),
      identifier: z.string().max(200).nullable().optional(),
      issued_by: z.string().max(200).nullable().optional(),
    })
    .strict();
  app.post<{ Params: { id: string } }>(
    '/api/v1/documents/:id/renewal',
    { preHandler: [app.requireAuth, needs('document.edit')] },
    async (req, reply) => {
      const body = parse(renewalBody, req.body ?? {});
      const ifMatch = req.headers['if-match'];
      const done = await docs.applyRenewal(
        principal(req),
        req.params.id,
        body,
        typeof ifMatch === 'string' ? ifMatch : undefined,
        metaOf(req),
      );
      reply.header('etag', done.document.etag);
      return done;
    },
  );
  app.post<{ Params: { id: string } }>(
    '/api/v1/documents/:id/renewal/undo',
    { preHandler: [app.requireAuth, needs('document.edit')] },
    async (req, reply) => {
      const body = parse(z.object({ version_id: z.string().uuid() }).strict(), req.body ?? {});
      const d = await docs.undoRenewal(principal(req), req.params.id, body.version_id, metaOf(req));
      reply.header('etag', d.etag);
      return d;
    },
  );

  const searchQuery = z.object({
    q: z.string().trim().min(1).max(200),
    member_id: values,
    category: values,
    // Since V1: the kinds, statuses and who-can-see of the list, and its days.
    type_key: values,
    status: values,
    visibility: values,
    // Since 11 Nov 2026: tags, and notes left out.
    tag: tagValues,
    notes: notesFilter,
    // Sensitive, all said (0.9.0, AIR2).
    sensitive: values,
    issued_by: z.string().trim().min(1).max(200).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ...dates,
  });
  app.get('/api/v1/search', auth, async (req) => {
    const raw = parse(searchQuery, req.query);
    const { single, many } = filtersOf(raw);
    // Not sure yet, and the household's (0.9.0): narrowed as any of several
    // are, never as a person's id.
    const person =
      single.member_id !== undefined && NOT_A_PERSON.includes(single.member_id)
        ? undefined
        : single.member_id;
    const filters = asLists(single, many);
    if (single.member_id !== undefined && person === undefined) {
      filters.member_ids = [single.member_id];
    }
    return docs.search(principal(req), {
      q: raw.q,
      issued_by: raw.issued_by,
      limit: raw.limit,
      member_id: person,
      category: single.category,
      filters,
    });
  });

  // The second pass: the caller's own sealed documents, opened in their
  // session. The token from the first pass says what to search.
  app.get<{ Querystring: { token?: string } }>('/api/v1/search/sealed', auth, async (req) => {
    const token = parse(z.string().min(1).max(4096), req.query.token);
    return sealed.search(principal(req), token);
  });

  app.get<{ Params: { id: string } }>(
    '/api/v1/versions/:id/thumbnail',
    auth,
    async (req, reply) => {
      const thumb = await docs.thumbnail(principal(req), req.params.id);
      if (!thumb) {
        throw new ApiError(404, 'no_thumbnail', 'No preview yet.', { retriable: true });
      }
      reply.header('content-type', 'image/jpeg');
      // Kept by no cache (0.5.0). An everyday document's used to be kept
      // for an hour (0.4.12) — on a shared computer, after its sign-out too.
      reply.header('cache-control', 'private, no-store');
      return reply.send(thumb.bytes);
    },
  );

  /**
   * One page, as the vault drew it (0.4.12): visibility first (a 404 like
   * a version that does not exist), then the step-up an Essential or an
   * "only me" document asks for, then the JPEG — or `preview_pending`
   * (queued; try again in 3 s) or `no_preview`. Every page served is
   * audited.
   */
  const pageParams = z.object({
    id: z.string().uuid(),
    n: z.coerce.number().int().min(1).max(9999),
  });
  app.get<{ Params: { id: string; n: string } }>(
    '/api/v1/versions/:id/pages/:n',
    auth,
    async (req, reply) => {
      const p = principal(req);
      const { id, n } = parse(pageParams, req.params);
      const ask = stepUp ? await docs.stepUpFor(p, id) : null;
      if (stepUp && ask) await stepUp.require(p, ask);
      const bytes = await docs.page(p, id, n, metaOf(req));
      reply.header('content-type', 'image/jpeg');
      reply.header('cache-control', 'private, no-store');
      return reply.send(bytes);
    },
  );

  // Sorted by a column, the Documents table (R2, table.ts); otherwise the
  // list as older clients have always been given it.
  app.get('/api/v1/documents', auth, async (req) => {
    // One value as it always was; several, any of them; and the days (V1).
    const q = listQueryOf(parse(listQuery, req.query));
    const sort = q.sort;
    return isDocumentSort(sort)
      ? docs.table(principal(req), { ...q, sort })
      : docs.list(principal(req), { ...q, sort });
  });

  // Notes kept on their own (0.9.0, N1): the caller's, newest first, each
  // with its first words; `q` finds within them. A note is read, made and
  // changed as any document is (GET, POST and PATCH /documents).
  const notesQuery = z.object({
    q: z.string().max(200).optional(),
    deleted: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    limit: z.coerce.number().int().min(1).max(NOTES_LIST_MAX).optional(),
  });
  app.get('/api/v1/notes', auth, async (req) =>
    docs.notes(principal(req), parse(notesQuery, req.query)),
  );

  app.post('/api/v1/documents', auth, async (req, reply) => {
    // An Idempotency-Key, when one is sent (0.9.0-dev.45): checked first,
    // as it came (two of them are refused, not joined).
    const key = createKeyOf(req.raw.rawHeaders);
    const body = parse(documentBody, req.body ?? {});
    // Confirming is an edit's: a new document's first version has nothing to confirm.
    const { confirm_details: _confirm, ...input } = body;
    void _confirm;
    if (key === undefined) {
      const created = await docs.create(principal(req), input, metaOf(req));
      reply.header('etag', created.etag);
      return reply.status(201).send(created);
    }
    // The same request again is the same body as the vault reads it: its
    // keys in any order, the same values.
    const done = await docs.createOnce(principal(req), input, metaOf(req), {
      key,
      fingerprint: requestFingerprint('POST', '/api/v1/documents', body),
    });
    if (done.replayed) void reply.header('idempotent-replayed', 'true');
    // What it made is no longer the caller's to see: a 404 of its own, so a
    // client that reads no headers still knows the first try was made
    // (stop sending it), and nothing of it — not its id, not its title.
    if (!done.document) {
      throw new ApiError(
        404,
        'created_not_visible',
        'What this Idempotency-Key made is no longer there for you.',
      );
    }
    reply.header('etag', done.document.etag);
    return reply.status(done.status).send(done.document);
  });

  app.get<{ Params: { id: string } }>('/api/v1/documents/:id', auth, async (req, reply) => {
    // An Only me or an Essential note's words (0.9.0-dev.87): asked for as
    // opening a document's file asks, once in five minutes. Anything else,
    // and a document the caller cannot see, as before.
    const ask = stepUp ? await docs.stepUpForNote(principal(req), req.params.id) : null;
    if (stepUp && ask) await stepUp.require(principal(req), ask);
    const d = await docs.get(principal(req), req.params.id);
    reply.header('etag', d.etag);
    return d;
  });

  // The documents the caller opened most recently, for Home's Recent
  // (0.9.0-dev.102): their own alone. An app says each open as its person
  // opens a document — never a document fetched for a list, a search or a
  // ⋯ — and reading one (GET above) remembers nothing.
  const recentQuery = z.object({
    limit: z.coerce.number().int().min(1).max(RECENTLY_OPENED_MAX).optional(),
  });
  app.get('/api/v1/me/recently-opened', auth, async (req) => ({
    items: await docs.recentlyOpened(
      principal(req),
      parse(recentQuery, req.query).limit ?? RECENTLY_OPENED_DEFAULT,
    ),
  }));
  const openedBody = z.object({ document_id: z.string().uuid() }).strict();
  app.post('/api/v1/me/recently-opened', auth, async (req, reply) => {
    await docs.noteOpened(principal(req), parse(openedBody, req.body ?? {}).document_id);
    return reply.status(204).send();
  });

  app.patch<{ Params: { id: string } }>('/api/v1/documents/:id', auth, async (req, reply) => {
    // Into Only me, what becomes of the person's own links (5.41).
    // And its place in a cabinet (0.9.0, C3), and the folder it came from
    // forgotten (C4): an edit's alone.
    const { own_links: ownLinks, ...body } = parse(
      documentBody.extend({
        own_links: ownLinksBody,
        original_place: originalPlaceBody,
        // The folder it came from, forgotten (0.9.0, C4): null alone.
        source_folder: z.null().optional(),
      }),
      req.body ?? {},
    );
    // An Only me or an Essential note, whatever is changed (0.9.0-dev.87):
    // a save of its words asks as reading them does, and the answer gives
    // them; a change the caller may not make is refused, never asked first.
    // Then, for any document, Essential turned off, or out of "only me":
    // what opening it asks is asked first, or one tap takes the question
    // away.
    const note = stepUp ? await docs.stepUpForNote(principal(req), req.params.id, true) : null;
    if (stepUp && note) await stepUp.require(principal(req), note);
    const ask = stepUp ? await docs.stepUpToLoosen(principal(req), req.params.id, body) : null;
    if (stepUp && ask) await stepUp.require(principal(req), ask);
    // A visibility change rewraps keys and moves text; it is never a plain
    // column update. It runs first so the ETag check below sees its effect.
    const { visibility: nextVisibility, ...rest } = body;
    if (nextVisibility !== undefined) {
      await visibility.change(principal(req), req.params.id, nextVisibility, metaOf(req), ownLinks);
    }
    const d = await docs.update(
      principal(req),
      req.params.id,
      rest,
      nextVisibility !== undefined ? undefined : req.headers['if-match'],
      metaOf(req),
    );
    reply.header('etag', d.etag);
    return d;
  });

  app.delete<{ Params: { id: string } }>('/api/v1/documents/:id', auth, async (req, reply) => {
    await docs.softDelete(principal(req), req.params.id, metaOf(req));
    return reply.status(204).send();
  });

  // Where the originals of many are, as one folder of the caller's cabinet,
  // or none (0.9.0, C3): for whoever may change documents and sees where
  // originals are kept; a viewer is told so before the body is read.
  app.post(
    '/api/v1/documents/original-place',
    { preHandler: [app.requireAuth, needs('document.edit')] },
    async (req) => {
      const body = parse(
        z
          .object({
            document_ids: z.array(z.string().max(64)).min(1).max(ORIGINAL_PLACE_MOST),
            folder_id: folderIdBody.nullable(),
          })
          .strict(),
        req.body ?? {},
      );
      return docs.setOriginalPlaces(principal(req), body.document_ids, body.folder_id, metaOf(req));
    },
  );

  // No longer needed (0.9.0, 0082): kept, its expiry silent; and needed
  // again. For whoever may change the document: a viewer is told so before
  // the body is read, as for any change.
  app.post<{ Params: { id: string } }>(
    '/api/v1/documents/:id/no-longer-needed',
    { preHandler: [app.requireAuth, needs('document.edit')] },
    async (req, reply) => {
      const body = parse(
        z
          .object({
            // Counted again, in characters, once trimmed (NO_LONGER_NEEDED_REASON_MAX).
            reason: z.string().max(2_000).nullable().optional(),
            replaced_by: z.string().max(64).nullable().optional(),
          })
          .strict(),
        req.body ?? {},
      );
      const d = await docs.markNoLongerNeeded(principal(req), req.params.id, body, metaOf(req));
      reply.header('etag', d.etag);
      return d;
    },
  );

  app.delete<{ Params: { id: string } }>(
    '/api/v1/documents/:id/no-longer-needed',
    { preHandler: [app.requireAuth, needs('document.edit')] },
    async (req, reply) => {
      const d = await docs.markNeededAgain(principal(req), req.params.id, metaOf(req));
      reply.header('etag', d.etag);
      return d;
    },
  );

  // Renewal under way (0.9.0-dev.105, 0135): the new one applied for and
  // expected by a day, the day moved on, and stopped. For whoever may change
  // the document: a viewer is told so before the body is read.
  app.post<{ Params: { id: string } }>(
    '/api/v1/documents/:id/renewal-under-way',
    { preHandler: [app.requireAuth, needs('document.edit')] },
    async (req, reply) => {
      const body = parse(
        z
          .object({
            expected_on: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/, 'A day, as YYYY-MM-DD.')
              .optional(),
            still_waiting: z.boolean().optional(),
          })
          .strict(),
        req.body ?? {},
      );
      const d = await docs.markRenewalUnderWay(principal(req), req.params.id, body, metaOf(req));
      reply.header('etag', d.etag);
      return d;
    },
  );

  app.delete<{ Params: { id: string } }>(
    '/api/v1/documents/:id/renewal-under-way',
    { preHandler: [app.requireAuth, needs('document.edit')] },
    async (req, reply) => {
      const d = await docs.stopRenewal(principal(req), req.params.id, metaOf(req));
      reply.header('etag', d.etag);
      return d;
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/v1/documents/:id/visibility',
    auth,
    async (req, reply) => {
      const body = parse(
        z.object({
          visibility: z.enum(['household', 'adults', 'private']),
          // Into Only me, the person's own links that send it (5.41):
          // ended, or kept. Left out while there are any: 409.
          own_links: ownLinksBody,
        }),
        req.body,
      );
      // Out of "only me" asks what opening it asks (5.4); into it, nothing.
      const ask = stepUp ? await docs.stepUpToLoosen(principal(req), req.params.id, body) : null;
      if (stepUp && ask) await stepUp.require(principal(req), ask);
      // Answering with the notice rather than 204: the moment somebody is
      // told "only you can open this" is part of the act, not a separate
      // thing the client has to know to go and ask about (SEC-19).
      return reply.send(
        await visibility.change(
          principal(req),
          req.params.id,
          body.visibility,
          metaOf(req),
          body.own_links,
        ),
      );
    },
  );

  app.post<{ Params: { id: string } }>('/api/v1/documents/:id/restore', auth, async (req) =>
    docs.restore(principal(req), req.params.id, metaOf(req)),
  );

  /**
   * Remove a document in the Trash for good (5.24): owners only, and always
   * confirming it's you — asked after who may and after the document is
   * found, so a refusal is never a question first. One they filed or that
   * is theirs goes at once (204). Anybody else's is asked about first
   * (202, with the document): whoever filed it and the other owners are
   * told, and a call once the day is over removes it; before then, `409
   * purge_not_yet`.
   */
  if (purge) {
    app.post<{ Params: { id: string } }>(
      '/api/v1/documents/:id/purge',
      auth,
      async (req, reply) => {
        const p = principal(req);
        const { id } = req.params;
        await purge.check(p, id);
        if (stepUp) await stepUp.require(p, 'remove_for_good');
        const outcome = await purge.purge(p, id, metaOf(req));
        if (outcome.removed) return reply.status(204).send();
        return reply.status(202).send(outcome.document);
      },
    );
  }

  app.get<{ Params: { id: string } }>('/api/v1/documents/:id/versions', auth, async (req) => ({
    items: await docs.versions(principal(req), req.params.id),
  }));

  const uploadKey = (req: FastifyRequest): string => {
    const key = req.headers['idempotency-key'];
    if (typeof key !== 'string' || !key) {
      throw new ApiError(
        422,
        'validation_failed',
        'Uploads need an Idempotency-Key header (a UUID).',
      );
    }
    return key;
  };

  const fileOf = async (req: FastifyRequest) => {
    const file = await req.file();
    if (!file) throw new ApiError(422, 'validation_failed', 'Attach one file.');
    return file;
  };

  /**
   * A retried upload is answered with what the first try made, marked as
   * a replay. Its bytes are not needed, so they are drained, not stored.
   */
  const replayed = (reply: FastifyReply, file: { file: NodeJS.ReadableStream }, was: boolean) => {
    if (!was) return;
    file.file.resume();
    void reply.header('idempotent-replayed', 'true');
  };

  /**
   * A refusal before the bytes were read (the key is taken, the document is
   * not there) still reads them, to nowhere, so the connection is left able
   * to carry the answer and the next request.
   *
   * An upload over the size limit is read so for a few seconds only (the
   * 5.30 review, X530-3): long enough for the client to take the 413, then
   * the connection is closed, so nobody can go on sending for as long as
   * they like — as nginx's cap stopped it, before the TLS overlay sent the
   * API's requests to the API itself.
   */
  const drained =
    (req: FastifyRequest, reply: FastifyReply, file: { file: NodeJS.ReadableStream }) =>
    (err: unknown): never => {
      file.file.resume();
      if (err instanceof ApiError && err.status === 413) cutOff(req, reply);
      throw err;
    };

  app.post<{ Params: { id: string } }>(
    '/api/v1/documents/:id/versions',
    auth,
    async (req, reply) => {
      const key = uploadKey(req);
      const file = await fileOf(req);
      const { version, replayed: was } = await docs
        .accept(
          principal(req),
          { kind: 'version', documentId: req.params.id },
          {
            filename: file.filename,
            mime: file.mimetype,
            stream: file.file,
            idempotencyKey: key,
            truncated: () => file.file.truncated,
          },
          metaOf(req),
        )
        .catch(drained(req, reply, file));
      replayed(reply, file, was);
      return reply.status(201).send(version);
    },
  );

  /**
   * POST /capture: one file in, one document out (CAP-05). The details from
   * the card may come with it, as a `metadata` field (JSON) sent **before**
   * the file, so the document is made complete and wrapped for the right
   * people from its first byte (0.4.9). A retry with the same key makes
   * nothing new (CAP-13).
   */
  app.post('/api/v1/capture', auth, async (req, reply) => {
    // Room for more files than a capture takes: at its limit the parser
    // destroys the stream it is reading, which, if that were the upload,
    // would fail it as if storage had. Details sent as a file, the file,
    // and one more that is refused (below) all fit.
    const parts = req.parts({ limits: { files: 3 } })[Symbol.asyncIterator]();
    /** A refusal before the upload: read the rest, to nowhere, and answer. */
    const drainRest = async () => {
      for (;;) {
        const next = await parts.next().catch(() => ({ done: true as const, value: undefined }));
        if (next.done) return;
        if (next.value.type === 'file') next.value.file.resume();
      }
    };
    let key: string;
    let metadata: CaptureMetadata | undefined;
    let file: MultipartFile | undefined;
    try {
      key = uploadKey(req);
      for (;;) {
        const next = await parts.next();
        if (next.done) break;
        const part = next.value;
        if (part.type === 'file') {
          if (part.fieldname === 'file') {
            file = part;
            break;
          }
          // The details sent as a file (a Blob of JSON) are still the
          // details — read only as far as details could reach.
          if (part.fieldname === 'metadata' && metadata === undefined) {
            metadata = captureMetadata(await smallText(part.file, 64 * 1024));
            continue;
          }
          part.file.resume();
          throw new ApiError(
            422,
            'validation_failed',
            'Send one field, metadata, and then the file, named file.',
          );
        }
        if (part.fieldname !== 'metadata' || metadata !== undefined) {
          throw new ApiError(
            422,
            'validation_failed',
            'Send one field, metadata, and then the file.',
          );
        }
        metadata = captureMetadata(part.value);
      }
      if (!file) throw new ApiError(422, 'validation_failed', 'Attach one file.');
    } catch (err) {
      await drainRest();
      throw err;
    }
    const theFile = file;
    const done = await docs
      .capture(
        principal(req),
        {
          filename: theFile.filename,
          mime: theFile.mimetype,
          stream: theFile.file,
          idempotencyKey: key,
          truncated: () => theFile.file.truncated,
          // Nothing may follow the file: details sent after it would have
          // been too late to decide who the file is wrapped for.
          finished: async () => {
            const after = await parts.next().catch(() => {
              throw new ApiError(
                422,
                'validation_failed',
                'Send one file, with the details before it as JSON.',
              );
            });
            if (after.done) return;
            if (after.value.type === 'file') after.value.file.resume();
            await drainRest();
            throw new ApiError(422, 'validation_failed', 'Send the details before the file.');
          },
        },
        metaOf(req),
        metadata,
      )
      .catch(drained(req, reply, theFile));
    replayed(reply, theFile, done.replayed);
    return reply.status(201).send({
      document_id: done.document_id,
      version_id: done.version_id,
      job_id: null,
      state: 'stored',
    });
  });

  /** What became of one of the caller's own uploads: done, in progress, or not known. */
  app.get<{ Params: { key: string } }>('/api/v1/uploads/:key', auth, async (req) =>
    docs.uploadStatus(principal(req), req.params.key),
  );

  app.get<{ Params: { id: string } }>('/api/v1/versions/:id/content', auth, async (req, reply) => {
    const p = principal(req);
    // An Essential or an "only me" document asks who is asking, once
    // every five minutes (SEC-17). Everything else opens straight away.
    // Anything the caller may not see answers null here and 404 below.
    const ask = stepUp ? await docs.stepUpFor(p, req.params.id) : null;
    if (stepUp && ask) await stepUp.require(p, ask);
    const meta = await docs.versionMeta(p, req.params.id);
    const total = meta.byte_size;
    const range = parseRange(req.headers.range, total);
    const { stream, range: served } = await docs.content(p, req.params.id, range, metaOf(req));
    reply.header('accept-ranges', 'bytes');
    // A file is a download, never a page (0.9.0, H5): XML and JSON under a
    // type no browser renders, nothing sniffed, and nothing in it runs.
    reply.header('content-type', deliveredType(meta.mime));
    reply.header(
      'content-disposition',
      attachmentDisposition(recordFileName(meta.filename, meta.mime)),
    );
    reply.header('x-content-type-options', 'nosniff');
    reply.header('content-security-policy', "default-src 'none'; sandbox");
    reply.header('cache-control', 'private, no-store');
    if (!served) {
      reply.header('content-length', String(total));
      return reply.send(stream);
    }
    reply.status(206);
    reply.header('content-range', `bytes ${served.start}-${served.end}/${total}`);
    reply.header('content-length', String(served.end - served.start + 1));
    return reply.send(stream);
  });

  if (!shares) return;

  const idParam = z.object({ id: z.string().uuid() });
  /**
   * The "this device only" cookies a browser brought (5.20): every
   * `fdv_share_device_<kid>`, whichever key made it (ROT-C-03).
   */
  const devicesOf = (req: FastifyRequest) =>
    presentedDeviceCookies(req.cookies, SHARE_DEVICE_COOKIE);
  const tokenParam = z.object({ token: z.string().min(16).max(256) });
  /** A paused link turned back on (5.24): asked first when it gives sensitive documents (H1a). */
  const resumeBody = z.object({ confirm_sensitive: z.boolean().optional() }).strict();

  app.post<{ Params: { id: string } }>('/api/v1/documents/:id/share', auth, async (req, reply) => {
    // A link is a way to open the document without signing in, so making
    // one asks what opening it asks (SEC-17).
    const id = parse(idParam, req.params).id;
    const body = parse(shareBody, req.body ?? {});
    const ask = stepUp ? await docs.stepUpForDocument(principal(req), id) : null;
    if (stepUp && ask) await stepUp.require(principal(req), ask);
    const created = await shares.create(principal(req), id, body, metaOf(req));
    return reply.status(201).send(created);
  });

  // ------------------------------------------------ a collection (5.19)

  /**
   * What the share sheet offers: the documents in the collection the sharer
   * can see, each ticked or not, with why. A teen is refused (A18); a
   * collection that is not there for the caller is 404.
   */
  app.get<{ Params: { id: string } }>('/api/v1/collections/:id/share-preview', auth, async (req) =>
    shares.collectionPreview(principal(req), parse(idParam, req.params).id),
  );

  /**
   * A link to a collection. Every one asks to confirm it's you, whatever is
   * in it (A19): otherwise one session picked up from an unlocked device
   * could send the adults' will, tax and medical papers out in one link.
   * Who may, and that the collection is there for them, first: nobody is
   * asked for a credential about a collection they are not given.
   */
  app.post<{ Params: { id: string } }>(
    '/api/v1/collections/:id/shares',
    auth,
    async (req, reply) => {
      const id = parse(idParam, req.params).id;
      const body = parse(collectionShareBody, req.body ?? {});
      await shares.shareableCollection(principal(req), id);
      if (stepUp) await stepUp.require(principal(req), 'share_collection');
      const created = await shares.createForCollection(principal(req), id, body, metaOf(req));
      return reply.status(201).send(created);
    },
  );

  app.get('/api/v1/shares', auth, async (req) => ({ items: await shares.list(principal(req)) }));

  /**
   * Who opened a link, when (0.9.0, H5): each opening's time and the
   * browser it was opened in, in words — never an address. For its maker
   * and the owners who see it, and for the person a sensitive document
   * belongs to; 404 to anybody else, as for a link that is not there.
   */
  app.get<{ Params: { id: string } }>('/api/v1/shares/:id/opens', auth, async (req) =>
    shares.opens(principal(req), parse(idParam, req.params).id),
  );
  app.get<{ Params: { id: string } }>('/api/v1/documents/:id/link-opens', auth, async (req) =>
    shares.documentLinkOpens(principal(req), parse(idParam, req.params).id),
  );

  /**
   * Only me documents and links outside the family (5.41; the owner's
   * decision of 6 Oct 2026): the household's rule, read by those who may
   * share at all, and an owner's to change (A54): who may first, then a
   * passkey or a code, never the password.
   */
  app.get('/api/v1/household/sharing', auth, async (req) => shares.onlyMeSharing(principal(req)));
  app.put('/api/v1/household/sharing', auth, async (req) => {
    const body = parse(z.object({ only_me_shareable: z.boolean() }).strict(), req.body ?? {});
    requireCapability(principal(req), 'sharing.only_me_rule');
    if (stepUp) await stepUp.requireOwnerPower(principal(req), 'only_me_sharing');
    return shares.setOnlyMeSharing(principal(req), body.only_me_shareable, metaOf(req));
  });

  /**
   * A link shown again to whoever made it (0.9.0; the owner's decision of
   * 11 Nov 2026): a POST, so nothing caches or prefetches it, answered
   * no-store, and as tight as the routes a link's secret is tried on. Whose
   * it is, and that it can be shown, first: nobody is asked to confirm it's
   * them about a link that is not theirs to see.
   */
  app.post<{ Params: { id: string } }>(
    '/api/v1/shares/:id/reveal',
    { ...auth, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const id = parse(idParam, req.params).id;
      await shares.revealable(principal(req), id);
      if (stepUp) await stepUp.require(principal(req), 'reveal_share');
      const shown = await shares.reveal(principal(req), id, metaOf(req));
      reply.header('cache-control', 'no-store');
      return shown;
    },
  );

  /**
   * A link's properties changed by whoever made it (0.9.0, LK; the owner's
   * decision of 15 Nov 2026). Whose it is, that it still works and that the
   * change is one it may make first; then, only for a change that makes it
   * reach further, that it's them (`change_share`). Answered no-store: a new
   * PIN or a made-up password is in it, once.
   */
  // As tight as showing it again (the LK review): a new PIN or password is in its answer.
  const changeLimit = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };
  app.patch<{ Params: { id: string } }>(
    '/api/v1/shares/:id',
    { ...auth, ...changeLimit },
    async (req, reply) => {
      const id = parse(idParam, req.params).id;
      const body = parse(shareChangeBody, req.body ?? {});
      const ifMatch =
        typeof req.headers['if-match'] === 'string' ? req.headers['if-match'] : undefined;
      const plan = await shares.changePlan(principal(req), id, body, ifMatch);
      if (stepUp && plan.widens) await stepUp.require(principal(req), 'change_share');
      const changed = await shares.change(
        principal(req),
        id,
        body,
        ifMatch,
        metaOf(req),
        plan.widens || !stepUp,
        (message, extra) => req.log.warn(extra, message),
      );
      reply.header('cache-control', 'no-store');
      reply.header('etag', `"${changed.share.version}"`);
      return changed;
    },
  );

  /**
   * A link emailed to its recipient by the vault (0.9.0; the owner's
   * decision of 13 Nov 2026), for whoever made it: through the operator's
   * mail server alone (A21), and never with its PIN, password or code. None
   * without that server (503), before anything else is asked. Then the
   * address (422), whose it is and that it can be sent (404, 409, 410), and
   * only then a credential: within JUST_MADE_MS of making it, what making it
   * asked — a collection's always, a document's when opening it asks
   * (SEC-17) — and after that, what showing it again asks (`email_share`).
   */
  app.post<{ Params: { id: string } }>(
    '/api/v1/shares/:id/email',
    { ...auth, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const id = parse(idParam, req.params).id;
      if (!shares.emailLinks) throw linkEmailUnavailable();
      const body = parse(shareEmailBody, req.body ?? {});
      const link = await shares.emailable(principal(req), id);
      if (stepUp) {
        if (!link.justMade) {
          await stepUp.require(principal(req), 'email_share');
        } else if (link.collection_id !== null) {
          await stepUp.require(principal(req), 'share_collection');
        } else if (link.emergency_member_id !== null) {
          // A person's emergency information (H4): what making it asked.
          await stepUp.require(principal(req), 'share_emergency');
        } else if (link.document_id !== null) {
          const ask = await docs.stepUpForDocument(principal(req), link.document_id);
          if (ask) await stepUp.require(principal(req), ask);
        }
      }
      const sent = await shares.emailLink(principal(req), id, body, metaOf(req));
      reply.header('cache-control', 'no-store');
      return sent;
    },
  );

  /**
   * A link texted to whoever it is for by the vault (0.9.0-dev.69; the
   * owner's feedback of 18 Nov 2026), as it is emailed: through the
   * household's own text messages, and never with its PIN, password, code or
   * what it is to. The number (422), whose it is and that it can be sent
   * (404, 409, 410) and that texts are set up (409) first; then the same
   * credential an email asks — what making it asked within JUST_MADE_MS,
   * and later `email_share`.
   */
  app.post<{ Params: { id: string } }>(
    '/api/v1/shares/:id/text',
    { ...auth, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const id = parse(idParam, req.params).id;
      const body = parse(linkTextBody, req.body ?? {});
      const link = await shares.textable(principal(req), id);
      if (stepUp) {
        if (!link.justMade) {
          await stepUp.require(principal(req), 'email_share');
        } else if (link.collection_id !== null) {
          await stepUp.require(principal(req), 'share_collection');
        } else if (link.emergency_member_id !== null) {
          await stepUp.require(principal(req), 'share_emergency');
        } else if (link.document_id !== null) {
          const ask = await docs.stepUpForDocument(principal(req), link.document_id);
          if (ask) await stepUp.require(principal(req), ask);
        }
      }
      const sent = await shares.textLink(principal(req), id, body, metaOf(req));
      reply.header('cache-control', 'no-store');
      return sent;
    },
  );

  app.delete<{ Params: { id: string } }>('/api/v1/shares/:id', auth, async (req, reply) => {
    await shares.revoke(principal(req), parse(idParam, req.params).id, metaOf(req));
    return reply.status(204).send();
  });

  /**
   * After a restore (5.16): what it paused that the caller may decide
   * about — an owner turns back on, anybody else only takes back their
   * own. Links, and since 5.21 requests to send documents; since 5.28 the
   * sign-ins it paused, every one but the owners' (A55), an owner's alone.
   */
  app.get('/api/v1/after-restore', auth, async (req) => ({
    links: await shares.paused(principal(req)),
    upload_requests: uploads ? await uploads.paused(principal(req)) : [],
    sign_ins: locks ? await locks.paused(principal(req)) : [],
  }));

  app.post<{ Params: { id: string } }>('/api/v1/shares/:id/resume', auth, async (req) => {
    const id = parse(idParam, req.params).id;
    // Who may, first; then, since a link turned back on opens its document
    // without a sign-in again, what making it asked (SEC-17): for a
    // collection's, always (5.19).
    const target = await shares.resumable(principal(req), id);
    if (target.collection_id !== null) {
      if (stepUp) await stepUp.require(principal(req), 'share_collection');
    } else if (target.document_id !== null) {
      const ask = stepUp ? await docs.stepUpForDocument(principal(req), target.document_id) : null;
      if (stepUp && ask) await stepUp.require(principal(req), ask);
    }
    const body = parse(resumeBody, req.body ?? {});
    return shares.resume(principal(req), id, metaOf(req), body.confirm_sensitive === true);
  });

  /**
   * A document made sensitive while links outside the family still give it
   * (0.9.0, H1a): those links ended — its own taken back, a collection's
   * made to leave it out — at its editor's word.
   */
  app.post<{ Params: { id: string } }>('/api/v1/documents/:id/stop-sharing', auth, async (req) =>
    shares.stopSharing(principal(req), parse(idParam, req.params).id, metaOf(req)),
  );

  // What the recipient calls. Nobody signs in for these, so they are
  // rate-limited like the front door.
  const tight = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };
  // Inside an opened link: the page reloaded, the file fetched again.
  const inSession = { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } };

  // ------------------------------------------------ the new flow (5.16)
  //
  // The token travels in a body, never a path; Open is a POST, so a link
  // scanner that fetches the page opens nothing; and what Open gives is a
  // cookie for this path alone, whose hash is all the vault keeps.

  app.post('/api/v1/shared/preview', tight, async (req) =>
    shares.previewLink(parse(previewBody, req.body ?? {}).token, devicesOf(req)),
  );

  /**
   * An emailed code (5.20): to the address the sharer typed — the page
   * never says one — through the operator's mail server alone (A21).
   */
  app.post('/api/v1/shared/code', tight, async (req) => {
    try {
      return await shares.sendCode(
        parse(codeBody, req.body ?? {}).token,
        devicesOf(req),
        metaOf(req),
      );
    } catch (err) {
      // A code whose email could not be queued (the 5.20 review, M520-02):
      // undone, answered 503, and why said to the operator — with no
      // address or code in it (errorForLog).
      if (err instanceof ApiError && err.code === 'code_not_sent') {
        req.log.error(
          { error: errorForLog((err as Error & { cause?: unknown }).cause) },
          "a share link's code could not be queued to be emailed",
        );
      }
      throw err;
    }
  });

  app.post('/api/v1/shared/unlock', tight, async (req, reply) => {
    const opened = await shares.unlock(
      parse(unlockBody, req.body ?? {}),
      metaOf(req),
      devicesOf(req),
    );
    // Always Secure: browsers keep a Secure cookie from http://localhost,
    // and a vault that outsiders reach is reached over https (the
    // public-only site, README). Over plain http elsewhere the page says
    // why it cannot open.
    const scoped = {
      path: SHARE_COOKIE_PATH,
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
    } as const;
    void reply.setCookie(SHARE_COOKIE, opened.cookie, { ...scoped, maxAge: opened.maxAge });
    // A link for one device (5.20): which browser this is, sent back on its
    // next Open, and kept by the vault only as a hash.
    if (opened.device) {
      void reply.setCookie(opened.device.name, opened.device.value, {
        ...scoped,
        maxAge: SHARE_DEVICE_MAX_AGE_S,
      });
    }
    return opened.session;
  });

  app.get('/api/v1/shared/items', inSession, async (req) =>
    shares.sessionItems(req.cookies[SHARE_COOKIE], devicesOf(req)),
  );

  app.get<{ Params: { doc: string } }>(
    '/api/v1/shared/items/:doc/content',
    inSession,
    async (req, reply) => {
      const doc = parse(z.object({ doc: z.string().uuid() }), req.params).doc;
      const file = await shares.sessionContent(
        req.cookies[SHARE_COOKIE],
        doc,
        metaOf(req),
        devicesOf(req),
      );
      return sendShared(reply, file);
    },
  );

  // What the link gives, as one ZIP (0.9.0, DL): a link to download's
  // alone — everything, or `?ids=a,b` (Download selected). A plain GET, so
  // the browser saves it as it comes.
  const zipQuery = z
    .object({
      ids: z
        .string()
        .max(40_000)
        .transform((v) => v.split(',').filter((i) => i !== ''))
        .pipe(z.array(z.string().uuid()).min(1).max(1000))
        .optional(),
    })
    .strict();
  // What a ZIP of them would refuse — a link to view, more than one holds,
  // nothing to give, no downloads left — asked before the browser follows
  // the link, so the page can say it in words (DL review). Counts nothing.
  app.get('/api/v1/shared/items/download/check', inSession, async (req) => {
    const { ids } = parse(zipQuery, req.query ?? {});
    const plan = await shares.sessionZip(
      req.cookies[SHARE_COOKIE],
      metaOf(req),
      devicesOf(req),
      ids ?? null,
      true,
    );
    return { ok: true, documents: plan.rows.filter((r) => r.left_out === null).length };
  });

  app.get('/api/v1/shared/items/download', inSession, async (req, reply) => {
    const { ids } = parse(zipQuery, req.query ?? {});
    const plan = await shares.sessionZip(
      req.cookies[SHARE_COOKIE],
      metaOf(req),
      devicesOf(req),
      ids ?? null,
    );
    reply.header('x-robots-tag', 'noindex, nofollow');
    return sendZip(req, reply, plan);
  });

  // A note's words as a file (0.9.0, DL): Markdown, on a link to download.
  app.get<{ Params: { doc: string } }>(
    '/api/v1/shared/items/:doc/note/download',
    inSession,
    async (req, reply) => {
      const doc = parse(z.object({ doc: z.string().uuid() }), req.params).doc;
      const file = await shares.sessionNoteFile(
        req.cookies[SHARE_COOKIE],
        doc,
        metaOf(req),
        devicesOf(req),
      );
      reply.header('content-type', 'text/markdown; charset=utf-8');
      reply.header('content-disposition', attachmentDisposition(file.filename));
      reply.header('cache-control', 'private, no-store');
      reply.header('x-robots-tag', 'noindex, nofollow');
      return reply.send(file.text);
    },
  );

  // A note's words, read on the page (0.9.0, N1): only a note the link
  // gives, as every item is.
  app.get<{ Params: { doc: string } }>('/api/v1/shared/items/:doc/note', inSession, async (req) => {
    const doc = parse(z.object({ doc: z.string().uuid() }), req.params).doc;
    return shares.sessionNote(req.cookies[SHARE_COOKIE], doc, metaOf(req), devicesOf(req));
  });

  // A view-only link's pages (5.18): the ones drawn for it, with whom it is
  // for across each, and never the file or the vault's own previews.
  app.get<{ Params: { doc: string; n: string } }>(
    '/api/v1/shared/items/:doc/pages/:n',
    inSession,
    async (req, reply) => {
      const { doc, n } = parse(
        z.object({
          doc: z.string().uuid(),
          // Past the pages drawn is the service's to say, in words.
          n: z.coerce.number().int().min(1).max(10_000),
        }),
        req.params,
      );
      const jpeg = await shares.sessionPage(
        req.cookies[SHARE_COOKIE],
        doc,
        n,
        metaOf(req),
        devicesOf(req),
      );
      reply.header('content-type', 'image/jpeg');
      reply.header('cache-control', 'private, no-store');
      reply.header('x-robots-tag', 'noindex, nofollow');
      return reply.send(jpeg);
    },
  );

  // ---------------------------------------------- the old routes (A25)
  //
  // For links made before 5.16 (`flow = 'legacy'`) and nothing else: a new
  // link's token is 404 here whatever it carries. No new legacy link is
  // made, so the last one lapses within 90 days; the routes are listed in
  // the capability document's `deprecations`, and go in 0.9.0.

  app.get<{ Params: { token: string } }>('/api/v1/shared/:token', tight, async (req) =>
    shares.preview(parse(tokenParam, req.params).token),
  );

  app.post<{ Params: { token: string } }>('/api/v1/shared/:token/open', tight, async (req) =>
    shares.open(parse(tokenParam, req.params).token, parse(openBody, req.body ?? {}), metaOf(req)),
  );

  app.get<{ Params: { token: string }; Querystring: { pin?: string } }>(
    '/api/v1/shared/:token/content',
    tight,
    async (req, reply) => {
      // The PIN comes on the query string because this is a plain link a
      // browser follows; the whole URL is already the secret.
      const file = await shares.content(
        parse(tokenParam, req.params).token,
        parse(openBody, { ...(req.query.pin ? { pin: req.query.pin } : {}) }),
        metaOf(req),
      );
      return sendShared(reply, file);
    },
  );
}

/** A shared document's file, as the recipient's browser is given it. */
function sendShared(
  reply: FastifyReply,
  file: { stream: NodeJS.ReadableStream; total: number; contentType: string; filename: string },
) {
  // XML and JSON (0.9.0, H5) as a type no browser renders; the public
  // routes' own headers say nosniff and sandbox (PUBLIC_API_HEADERS).
  reply.header('content-type', deliveredType(file.contentType));
  reply.header(
    'content-disposition',
    attachmentDisposition(recordFileName(file.filename, file.contentType)),
  );
  reply.header('content-length', String(file.total));
  reply.header('x-content-type-options', 'nosniff');
  reply.header('cache-control', 'private, no-store');
  // A shared document must never end up in somebody else's search
  // results or a proxy's cache.
  reply.header('x-robots-tag', 'noindex, nofollow');
  return reply.send(file.stream);
}
