import { randomUUID } from 'node:crypto';
import { createPool, withPrincipal } from '@fdv/db';
import { testAdminUrl } from '@fdv/db/testing';
import {
  renewalStillWaiting,
  type ActivityLine,
  type DocumentPage,
  type DocumentView,
  type RenewalResult,
  type ReminderView,
  type VersionView,
} from '@fdv/shared';
import FormData from 'form-data';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tokens } from '../auth/service.js';
import { createHarness, type Harness } from '../test-harness.js';

/**
 * A renewal under way (0135, 0.9.0-dev.105): a paper whose new one has been
 * applied for says Renewing in place of Expired or Expiring, its reminders
 * made from its dates held — not deleted — and one reminder asks on the
 * expected day whether the new one has arrived. Still waiting moves that day
 * a month on; it ends by hand, with a later Expires date, a new version's
 * dates used, or as it is marked no longer needed — and whatever was held
 * comes back as it was.
 */

const DAY = 24 * 60 * 60 * 1000;
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
);
const json = <T>(r: { json: () => unknown }) => r.json() as T;
const code = (r: { json: () => unknown }) => json<{ error: { code: string } }>(r).error.code;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const day = (date: string) => ({ date, precision: 'day' as const });
const daysAhead = (iso: string) => Math.round((Date.parse(iso) - Date.now()) / DAY);

describe.skipIf(!testAdminUrl())('a renewal under way (0.9.0-dev.105)', () => {
  let h: Harness;
  let admin: ReturnType<typeof createPool>;
  let owner: Tokens;
  let sarah: Tokens;
  let tariq: Tokens;
  let vera: Tokens;

  const call = (who: Tokens, method: string, url: string, payload?: unknown, etag?: string) =>
    h.app.inject({
      method: method as 'GET',
      url,
      headers: { ...h.as(who), ...(etag ? { 'if-match': etag } : {}) },
      ...(payload !== undefined ? { payload: payload as never } : {}),
    });
  const made = async (who: Tokens, payload: Record<string, unknown>) => {
    const r = await call(who, 'POST', '/api/v1/documents', payload);
    expect(r.statusCode, r.body).toBe(201);
    return json<DocumentView>(r);
  };
  const read = async (who: Tokens, id: string) => {
    const r = await call(who, 'GET', `/api/v1/documents/${id}`);
    expect(r.statusCode, r.body).toBe(200);
    return json<DocumentView>(r);
  };
  const mark = (who: Tokens, id: string, body: Record<string, unknown> = {}) =>
    call(who, 'POST', `/api/v1/documents/${id}/renewal-under-way`, body);
  const stop = (who: Tokens, id: string) =>
    call(who, 'DELETE', `/api/v1/documents/${id}/renewal-under-way`);
  const reminders = async (who: Tokens, state = 'all') => {
    const r = await call(who, 'GET', `/api/v1/reminders?state=${state}`);
    expect(r.statusCode, r.body).toBe(200);
    return json<{ items: ReminderView[] }>(r).items;
  };
  /** Each of a document's reminders as the database holds it. */
  const held = async (id: string) =>
    (
      await admin.query<{
        kind: string;
        lead_days: number | null;
        status: string;
        held: boolean;
        renewal: boolean;
      }>(
        `select kind, lead_days, status, held, renewal from reminder where document_id = $1
          order by kind, lead_days desc nulls last, status`,
        [id],
      )
    ).rows.map(
      (r) =>
        `${r.kind}:${r.lead_days ?? '-'}:${r.status}${r.held ? ':held' : ''}${r.renewal ? ':renewal' : ''}`,
    );
  const question = async (id: string) =>
    (
      await admin.query<{ fire_at: string; note: string; status: string }>(
        `select to_char(fire_at, 'YYYY-MM-DD') as fire_at, note, status from reminder
          where document_id = $1 and renewal and status in ('scheduled', 'due', 'snoozed')`,
        [id],
      )
    ).rows;
  const listed = async (who: Tokens, query: string) => {
    const r = await call(who, 'GET', `/api/v1/documents?${query}`);
    expect(r.statusCode, r.body).toBe(200);
    return json<DocumentPage>(r);
  };
  const activity = async (who: Tokens) => {
    const r = await call(who, 'GET', '/api/v1/audit?limit=100');
    expect(r.statusCode, r.body).toBe(200);
    return json<{ items: ActivityLine[] }>(r).items.map((l) => l.text);
  };
  const accountOf = async (t: Tokens) =>
    (
      await admin.query<{ account_id: string }>(
        'select account_id from account_household where member_id = $1',
        [t.member_id],
      )
    ).rows[0]?.account_id as string;
  /** Somebody signed in, writing to the document as SQL: what the database holds to. */
  const asSql = async (t: Tokens, query: ReturnType<typeof sql>) =>
    withPrincipal(
      h.db,
      {
        householdId: t.household_id,
        accountId: await accountOf(t),
        memberId: t.member_id,
        role: t.role,
      },
      async (trx) => {
        await query.execute(trx);
      },
    );
  const addVersion = async (who: Tokens, id: string) => {
    const form = new FormData();
    form.append('file', PDF, { filename: 'scan.pdf', contentType: 'application/pdf' });
    const r = await h.app.inject({
      method: 'POST',
      url: `/api/v1/documents/${id}/versions`,
      headers: { ...h.as(who), ...form.getHeaders(), 'idempotency-key': randomUUID() },
      payload: form.getBuffer(),
    });
    expect(r.statusCode, r.body).toBe(201);
    return json<VersionView>(r);
  };

  beforeAll(async () => {
    h = await createHarness({ rateLimitPerMinute: 100_000 });
    admin = createPool(h.adminUrl, 2);
    owner = await h.setup();
    sarah = await h.join(owner, { name: 'Sarah', email: 'sarah-ruw@example.test', role: 'adult' });
    tariq = await h.join(owner, { name: 'Tariq', email: 'tariq-ruw@example.test', role: 'teen' });
    vera = await h.join(owner, { name: 'Vera', email: 'vera-ruw@example.test', role: 'viewer' });
  }, 120_000);
  afterAll(async () => {
    await admin.end();
    await h.close();
  });

  it('marked: Renewing, its reminders held and one question asked; Still waiting; stopped, all back as it was', async () => {
    // A visa, reminded 120 and 30 days before it expires: with 60 left, the
    // first is due — snoozed for a week — and the second waits.
    const visa = await made(owner, {
      type_key: 'visa',
      title: 'Sarah’s visa',
      owner_member_id: sarah.member_id,
      expires: day(inDays(60)),
      sensitive: false,
    });
    expect(visa.status.value).toBe('expiring_soon');
    expect(visa.renewal_under_way).toBeNull();
    const first = (await reminders(owner, 'due')).find((r) => r.document_id === visa.id);
    expect(first?.lead_days).toBe(120);
    const snoozed = await call(owner, 'POST', `/api/v1/reminders/${first?.id}/snooze`, {
      until: inDays(7),
    });
    expect(snoozed.statusCode, snoozed.body).toBe(200);
    expect(await held(visa.id)).toEqual(['derived:120:snoozed', 'derived:30:scheduled']);

    // Marked, three months off by default.
    const r = await mark(sarah, visa.id);
    expect(r.statusCode, r.body).toBe(200);
    const marked = json<DocumentView>(r);
    expect(marked.status).toEqual({ value: 'renewing', label: 'Renewing' });
    expect(r.headers.etag).toBe(marked.etag);
    const expected = marked.renewal_under_way?.expected_on as string;
    expect(daysAhead(expected)).toBeGreaterThanOrEqual(85);
    expect(daysAhead(expected)).toBeLessThanOrEqual(95);
    expect(marked.renewal_under_way?.by_name).toBe('Sarah');
    const at = marked.renewal_under_way?.at;
    expect(at).toBeTruthy();
    // Held, not deleted; and one question, on the expected day.
    expect(await held(visa.id)).toEqual([
      'derived:120:resolved:held',
      'derived:30:resolved:held',
      'manual:-:scheduled:renewal',
    ]);
    expect(await question(visa.id)).toEqual([
      {
        fire_at: expected,
        note: 'Has the new visa / residence permit arrived?',
        status: 'scheduled',
      },
    ]);
    const listedNow = (await reminders(owner, 'all')).filter((x) => x.document_id === visa.id);
    expect(listedNow.map((x) => [x.kind, x.renewal])).toEqual([['manual', true]]);
    expect((await reminders(owner, 'due')).map((x) => x.document_id)).not.toContain(visa.id);
    // Read as Renewing everywhere, and found by its own filter.
    expect((await read(vera, visa.id)).status.value).toBe('renewing');
    expect((await listed(owner, 'status=renewing')).items.map((d) => d.id)).toEqual([visa.id]);
    expect((await listed(owner, 'status=expiring_soon')).items.map((d) => d.id)).not.toContain(
      visa.id,
    );
    expect((await listed(owner, 'sort=status&status=renewing')).total).toBe(1);
    expect(await activity(owner)).toContainEqual(
      expect.stringMatching(
        /^Sarah marked “Sarah’s visa” renewal under way, expected by \d{1,2} [A-Z][a-z]{2} \d{4}$/,
      ),
    );

    // Its held reminders answer nothing but Done, and its question isn't deleted.
    const one = (
      await admin.query<{ id: string }>(
        'select id from reminder where document_id = $1 and held order by lead_days limit 1',
        [visa.id],
      )
    ).rows[0]?.id as string;
    const again = await call(owner, 'POST', `/api/v1/reminders/${one}/snooze`, {
      until: inDays(9),
    });
    expect([again.statusCode, code(again)]).toEqual([409, 'renewal_under_way']);
    const asked = listedNow[0] as ReminderView;
    const gone = await call(owner, 'DELETE', `/api/v1/reminders/${asked.id}`);
    expect([gone.statusCode, code(gone)]).toEqual([409, 'renewal_question']);
    // Nothing writes one of its dates' reminders open meanwhile: refused
    // with its own SQLSTATE, which the API answers as a 409.
    const opened = await admin
      .query(
        "update reminder set status = 'scheduled', held = false where document_id = $1 and kind = 'derived'",
        [visa.id],
      )
      .then(
        () => null,
        (err: { code?: string; message?: string }) => err,
      );
    expect(opened?.message).toMatch(/reminded of its dates by nothing/);
    expect(opened?.code).toBe('FDV06');

    // Still waiting: a month on from the day it was expected; who marked it,
    // and when, kept; the question moved with it.
    const waiting = await mark(owner, visa.id, { still_waiting: true });
    expect(waiting.statusCode, waiting.body).toBe(200);
    const later = json<DocumentView>(waiting).renewal_under_way;
    expect(later?.expected_on).toBe(renewalStillWaiting(expected, inDays(0)));
    expect(later?.at).toBe(at);
    expect(later?.by_name).toBe('Sarah');
    expect((await question(visa.id)).map((q) => q.fire_at)).toEqual([later?.expected_on]);
    expect(await activity(owner)).toContainEqual(
      expect.stringMatching(
        /^Owner is still waiting for the renewal of “Sarah’s visa”, now expected by /,
      ),
    );
    // A day of one's own; the same day again changes nothing.
    const own = await mark(owner, visa.id, { expected_on: inDays(40) });
    expect(own.statusCode, own.body).toBe(200);
    expect(json<DocumentView>(own).renewal_under_way?.expected_on).toBe(inDays(40));
    expect((await question(visa.id)).map((q) => q.fire_at)).toEqual([inDays(40)]);
    const same = await mark(owner, visa.id, { expected_on: inDays(40) });
    expect(same.statusCode, same.body).toBe(200);
    expect(await activity(owner)).toContainEqual(
      expect.stringMatching(/^Owner changed when the renewal of “Sarah’s visa” is expected/),
    );
    // Days it can't be.
    for (const body of [
      { expected_on: inDays(-1) },
      { expected_on: inDays(800) },
      { expected_on: inDays(20), still_waiting: true },
    ]) {
      const bad = await mark(owner, visa.id, body);
      expect(bad.statusCode, JSON.stringify(body)).toBe(422);
    }

    // Stopped: back as it was — the snooze kept, the question done with.
    const stopped = await stop(owner, visa.id);
    expect(stopped.statusCode, stopped.body).toBe(200);
    const back = json<DocumentView>(stopped);
    expect(back.renewal_under_way).toBeNull();
    expect(back.status.value).toBe('expiring_soon');
    expect(await held(visa.id)).toEqual([
      'derived:120:snoozed',
      'derived:30:scheduled',
      'manual:-:resolved:renewal',
    ]);
    expect(await activity(owner)).toContain(
      'Owner said the renewal of “Sarah’s visa” is not under way',
    );
    // Stopped again: answered as it is.
    const twice = await stop(owner, visa.id);
    expect(twice.statusCode, twice.body).toBe(200);
    expect(await held(visa.id)).toEqual([
      'derived:120:snoozed',
      'derived:30:scheduled',
      'manual:-:resolved:renewal',
    ]);
    // Still waiting on one not under way says so.
    const notYet = await mark(owner, visa.id, { still_waiting: true });
    expect([notYet.statusCode, code(notYet)]).toEqual([409, 'renewal_not_under_way']);
  });

  it('only for a paper that expires, by whoever may change it — as the API and the database both hold', async () => {
    const noDate = await made(owner, {
      type_key: 'passport',
      title: 'A passport with no date yet',
      owner_member_id: owner.member_id,
    });
    const refused = await mark(owner, noDate.id);
    expect(refused.statusCode, refused.body).toBe(422);
    expect(json<{ error: { details?: { detail?: string } } }>(refused).error).toMatchObject({
      code: 'validation_failed',
    });
    expect(refused.body).toContain('expires');

    const ownersPassport = await made(owner, {
      type_key: 'passport',
      title: 'Owner’s passport',
      owner_member_id: owner.member_id,
      expires: day(inDays(-10)),
    });
    expect(ownersPassport.status.value).toBe('expired');
    expect((await mark(vera, ownersPassport.id)).statusCode).toBe(403);
    expect([403, 404]).toContain((await mark(tariq, ownersPassport.id)).statusCode);
    const tariqs = await made(owner, {
      type_key: 'passport',
      title: 'Tariq’s passport',
      owner_member_id: tariq.member_id,
      expires: day(inDays(20)),
    });
    const his = await mark(tariq, tariqs.id);
    expect(his.statusCode, his.body).toBe(200);
    expect(json<DocumentView>(his).status.value).toBe('renewing');
    expect((await stop(vera, tariqs.id)).statusCode).toBe(403);
    expect((await stop(tariq, tariqs.id)).statusCode).toBe(200);

    // As SQL: marked as somebody else, or at another moment, is refused.
    const sarahsAccount = await accountOf(sarah);
    await expect(
      asSql(
        owner,
        sql`update document set renewal_expected_on = ${inDays(60)}::date,
                   renewal_marked_at = now(), renewal_marked_by = ${sarahsAccount}::uuid
             where id = ${ownersPassport.id}::uuid`,
      ),
    ).rejects.toThrow(/as they mark it/);
    await expect(
      asSql(
        owner,
        sql`update document set renewal_expected_on = ${inDays(60)}::date,
                   renewal_marked_at = now() - interval '1 day',
                   renewal_marked_by = ${await accountOf(owner)}::uuid
             where id = ${ownersPassport.id}::uuid`,
      ),
    ).rejects.toThrow(/as they mark it/);
    // As themselves, now: written as SQL, as the API writes it.
    await asSql(
      owner,
      sql`update document set renewal_expected_on = ${inDays(60)}::date,
                 renewal_marked_at = now(), renewal_marked_by = ${await accountOf(owner)}::uuid
           where id = ${ownersPassport.id}::uuid`,
    );
    const row = await admin.query<{ expected: string | null }>(
      'select renewal_expected_on as expected from document where id = $1',
      [ownersPassport.id],
    );
    expect(row.rows[0]?.expected).toBe(inDays(60));
  });

  it('ends by itself: a later Expires date, or marked no longer needed — and needed again, its question is not asked again', async () => {
    const licence = await made(owner, {
      type_key: 'visa',
      title: 'Owner’s visa',
      owner_member_id: owner.member_id,
      expires: day(inDays(60)),
      sensitive: false,
    });
    expect((await mark(owner, licence.id)).statusCode).toBe(200);
    // An earlier date keeps it under way.
    const earlier = await call(owner, 'PATCH', `/api/v1/documents/${licence.id}`, {
      expires: day(inDays(50)),
    });
    expect(earlier.statusCode, earlier.body).toBe(200);
    expect(json<DocumentView>(earlier).status.value).toBe('renewing');
    expect(
      (await held(licence.id)).filter((x) => x.startsWith('derived') && !x.endsWith(':held')),
    ).toEqual([]);
    // A later one is the new one: it ends, and its reminders are made from it.
    const newer = await call(owner, 'PATCH', `/api/v1/documents/${licence.id}`, {
      expires: day(inDays(1500)),
    });
    expect(newer.statusCode, newer.body).toBe(200);
    expect(json<DocumentView>(newer).renewal_under_way).toBeNull();
    expect(json<DocumentView>(newer).status.value).toBe('active');
    expect(await held(licence.id)).toEqual([
      'derived:120:scheduled',
      'derived:30:scheduled',
      'manual:-:resolved:renewal',
    ]);
    expect(await activity(owner)).toContain(
      'Owner ended the renewal of “Owner’s visa”: its Expires date moved later',
    );

    // Marked no longer needed while under way: it ends, and when needed
    // again its reminders come back and its question stays answered.
    const card = await made(owner, {
      type_key: 'visa',
      title: 'Owner’s old card',
      owner_member_id: owner.member_id,
      expires: day(inDays(60)),
      sensitive: false,
    });
    expect((await mark(owner, card.id)).statusCode).toBe(200);
    const unneeded = await call(owner, 'POST', `/api/v1/documents/${card.id}/no-longer-needed`, {});
    expect(unneeded.statusCode, unneeded.body).toBe(200);
    expect(json<DocumentView>(unneeded).status.value).toBe('no_longer_needed');
    expect(json<DocumentView>(unneeded).renewal_under_way).toBeNull();
    expect(await activity(owner)).toContain(
      'Owner ended the renewal of “Owner’s old card”: it is no longer needed',
    );
    // Not marked renewing while no longer needed.
    const notNow = await mark(owner, card.id);
    expect([notNow.statusCode, code(notNow)]).toEqual([409, 'no_longer_needed']);
    const needed = await call(owner, 'DELETE', `/api/v1/documents/${card.id}/no-longer-needed`);
    expect(needed.statusCode, needed.body).toBe(200);
    expect(await held(card.id)).toEqual([
      'derived:120:due',
      'derived:30:scheduled',
      'manual:-:resolved:renewal',
    ]);
  });

  it('Done on its question is Still waiting; a reminder done with before it was marked is not snoozed; a kind with nothing to renew ends it', async () => {
    // Done on the question — an older phone's only answer — asks again a
    // month on, and the paper stays Renewing.
    const permit = await made(owner, {
      type_key: 'visa',
      title: 'The household’s permit',
      owner_member_id: owner.member_id,
      visibility: 'household',
      expires: day(inDays(-5)),
      sensitive: false,
    });
    expect((await mark(owner, permit.id, { expected_on: inDays(10) })).statusCode).toBe(200);
    const [asked] = (await reminders(owner, 'all')).filter(
      (x) => x.document_id === permit.id && x.renewal,
    );
    const done = await call(owner, 'POST', `/api/v1/reminders/${asked?.id}/acknowledge`);
    expect(done.statusCode, done.body).toBe(200);
    const month = renewalStillWaiting(inDays(10), inDays(0));
    expect(json<ReminderView>(done)).toMatchObject({ fire_at: month, status: 'scheduled' });
    const after = await read(owner, permit.id);
    expect(after.status.value).toBe('renewing');
    expect(after.renewal_under_way?.expected_on).toBe(month);
    expect(await question(permit.id)).toEqual([
      { fire_at: month, note: 'Has the new visa / residence permit arrived?', status: 'scheduled' },
    ]);
    expect(await activity(owner)).toContainEqual(
      expect.stringMatching(
        /^Owner is still waiting for the renewal of “The household’s permit”, now expected by /,
      ),
    );
    // A teen's Done on a paper not theirs: asked again a month on from
    // that, the paper's own day left as it was.
    const theirs = await call(tariq, 'POST', `/api/v1/reminders/${asked?.id}/acknowledge`);
    expect(theirs.statusCode, theirs.body).toBe(200);
    const twoMonths = renewalStillWaiting(month, inDays(0));
    expect(json<ReminderView>(theirs).fire_at).toBe(twoMonths);
    expect((await read(owner, permit.id)).renewal_under_way?.expected_on).toBe(month);

    // One of its dates' reminders done with before it was marked is not
    // held (it was not open): snoozed meanwhile, it is refused as a held one is.
    const licence = await made(owner, {
      type_key: 'visa',
      title: 'Owner’s second visa',
      owner_member_id: owner.member_id,
      expires: day(inDays(60)),
      sensitive: false,
    });
    const due = (await reminders(owner, 'due')).find((r) => r.document_id === licence.id);
    const acked = await call(owner, 'POST', `/api/v1/reminders/${due?.id}/acknowledge`);
    expect(acked.statusCode, acked.body).toBe(200);
    expect((await mark(owner, licence.id)).statusCode).toBe(200);
    expect(await held(licence.id)).toEqual([
      'derived:120:acknowledged',
      'derived:30:resolved:held',
      'manual:-:scheduled:renewal',
    ]);
    const snooze = await call(owner, 'POST', `/api/v1/reminders/${due?.id}/snooze`, {
      until: inDays(7),
    });
    expect([snooze.statusCode, code(snooze)]).toEqual([409, 'renewal_under_way']);
    // Done on it again is answered as it is.
    const again = await call(owner, 'POST', `/api/v1/reminders/${due?.id}/acknowledge`);
    expect(again.statusCode, again.body).toBe(200);

    // Its kind changed to one with nothing to renew (a Will's date is when
    // to look it over): it ends, and says why.
    const moved = await call(owner, 'PATCH', `/api/v1/documents/${licence.id}`, {
      type_key: 'will',
    });
    expect(moved.statusCode, moved.body).toBe(200);
    expect(json<DocumentView>(moved).renewal_under_way).toBeNull();
    expect(json<DocumentView>(moved).status.value).not.toBe('renewing');
    expect(await question(licence.id)).toEqual([]);
    expect(await held(licence.id)).not.toContainEqual(expect.stringMatching(/:held$/));
    expect(await activity(owner)).toContain(
      'Owner ended the renewal of “Owner’s second visa”: it’s no longer a paper that expires',
    );
  });

  it('a new version’s dates used end it, and their Undo puts it back as it was', async () => {
    const passport = await made(owner, {
      type_key: 'passport',
      title: 'Owner’s expired passport',
      owner_member_id: owner.member_id,
      expires: day(inDays(-10)),
      issued: day(inDays(-3660)),
    });
    await addVersion(owner, passport.id);
    const second = await addVersion(owner, passport.id);
    const marked = await mark(owner, passport.id, { expected_on: inDays(45) });
    expect(marked.statusCode, marked.body).toBe(200);
    const before = await held(passport.id);
    const now = await read(owner, passport.id);
    expect(now.status.value).toBe('renewing');

    const used = await call(
      owner,
      'POST',
      `/api/v1/documents/${passport.id}/renewal`,
      { version_id: second.id, issued: day(inDays(-3)), expires: day(inDays(3600)) },
      now.etag,
    );
    expect(used.statusCode, used.body).toBe(200);
    const done = json<RenewalResult>(used).document;
    expect(done.renewal_under_way).toBeNull();
    expect(done.status.value).not.toBe('renewing');

    const undo = await call(owner, 'POST', `/api/v1/documents/${passport.id}/renewal/undo`, {
      version_id: second.id,
    });
    expect(undo.statusCode, undo.body).toBe(200);
    const back = json<DocumentView>(undo);
    expect(back.status.value).toBe('renewing');
    expect(back.renewal_under_way?.expected_on).toBe(inDays(45));
    expect(await question(passport.id)).toEqual([
      { fire_at: inDays(45), note: 'Has the new passport arrived?', status: 'scheduled' },
    ]);
    // Nothing of its dates open again while it waits.
    expect(
      (await held(passport.id)).filter(
        (x) => x.startsWith('derived') && !/:(resolved|acknowledged)/.test(x),
      ),
    ).toEqual([]);
    expect(before.some((x) => x.endsWith(':renewal'))).toBe(true);
    // Said as an Undo's, not as a new marking.
    expect(await activity(owner)).toContainEqual(
      expect.stringMatching(
        /^Owner undid a change, so the renewal of a sensitive document is under way again, expected by /,
      ),
    );
  });

  it('dates that leave it under way, undone, leave it as it was: neither ended nor marked again', async () => {
    const passport = await made(owner, {
      type_key: 'passport',
      title: 'Sarah’s old passport',
      owner_member_id: sarah.member_id,
      expires: day(inDays(-10)),
      sensitive: false,
    });
    await addVersion(owner, passport.id);
    const second = await addVersion(owner, passport.id);
    const marked = await mark(sarah, passport.id, { expected_on: inDays(45) });
    expect(marked.statusCode, marked.body).toBe(200);
    const was = json<DocumentView>(marked).renewal_under_way;

    // An earlier Expires date: still the old one, so still under way.
    const now = await read(owner, passport.id);
    const used = await call(
      owner,
      'POST',
      `/api/v1/documents/${passport.id}/renewal`,
      { version_id: second.id, expires: day(inDays(-20)) },
      now.etag,
    );
    expect(used.statusCode, used.body).toBe(200);
    expect(json<RenewalResult>(used).document.renewal_under_way).toEqual(was);

    // Undone, its Expires date moves later again: not the new one arriving.
    const undo = await call(owner, 'POST', `/api/v1/documents/${passport.id}/renewal/undo`, {
      version_id: second.id,
    });
    expect(undo.statusCode, undo.body).toBe(200);
    expect(json<DocumentView>(undo).renewal_under_way).toEqual(was);
    // Its own activity: marked once, by Sarah — never ended, nor marked again.
    const own = await call(owner, 'GET', `/api/v1/documents/${passport.id}/activity?limit=100`);
    expect(own.statusCode, own.body).toBe(200);
    const about = json<{ items: ActivityLine[] }>(own)
      .items.map((l) => l.text)
      .filter((l) => /renewal (of|under way)|under way again/.test(l));
    expect(about).toEqual([
      expect.stringMatching(/^Sarah marked “Sarah’s old passport” renewal under way, expected by /),
    ]);
  });
});
