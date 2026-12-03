import { householdZone } from './zone.js';
import {
  addDays,
  birthdayAt,
  derivedFireDates,
  localToday,
  OWN_SIGN_IN_AGE,
  reminderWord,
  wellFormedDate,
  type DateValue,
  type ReminderWords,
} from '@fdv/shared';
import { sql } from 'kysely';
import type { Db } from './client.js';

/**
 * The kind's word for the date each derived reminder is about (0.5.15),
 * by reminder id: "Due date", "Expires", "Review by", "MOT" — as the
 * household has the kind, in the caller's transaction. A field the kind no
 * longer asks for is named from the library. Manual reminders have none.
 */
export async function reminderWords(
  trx: Db,
  rows: ReadonlyArray<{
    id: string;
    kind: string;
    source: string | null;
    type_key: string | null;
  }>,
): Promise<Map<string, string>> {
  const derived = rows.filter((r) => r.kind === 'derived' && r.source);
  if (derived.length === 0) return new Map();
  const keys = [...new Set(derived.flatMap((r) => (r.type_key ? [r.type_key] : [])))];
  const types = keys.length
    ? await trx
        .selectFrom('effective_document_type')
        .select(['key', 'expiry_driver', 'core', 'fields'])
        .where('key', 'in', keys)
        .execute()
    : [];
  const byKey = new Map(types.map((t) => [t.key, t as unknown as ReminderWords]));
  const loose = [
    ...new Set(
      derived
        .filter(
          (r) =>
            r.source !== 'expires' &&
            !(byKey.get(r.type_key ?? '')?.fields ?? []).some((f) => f.key === r.source),
        )
        .map((r) => r.source as string),
    ),
  ];
  const library = loose.length
    ? await trx
        .selectFrom('document_attribute')
        .select(['key', 'label'])
        .where('key', 'in', loose)
        .execute()
    : [];
  return new Map(
    derived.map((r) => [
      r.id,
      reminderWord(byKey.get(r.type_key ?? ''), r.source as string, library),
    ]),
  );
}

/** How a document's reminders are made again: see regenerateDerived. */
export interface RegenerateOptions {
  /**
   * Only reminders whose day is still ahead are made: the type changed,
   * not the document (types.regenerate). Left out, the nearest lead whose
   * day has passed is made `due`, as when the document itself is filed or
   * edited.
   */
  aheadOnly?: boolean;
  /**
   * The document's details as its caller holds them open, by key: an Only
   * me document's are sealed (0.5.8), and the reminding date is read from
   * here when it is one of them (0.5.15, A62). Its owner's own write passes
   * what it already holds open; the worker's types.regenerate opens that
   * one date and passes `{ [key]: value }` alone.
   */
  details?: Record<string, unknown> | undefined;
}

/**
 * A write reached an Only me document's reminders without the sealed date
 * they count back from (0.5.15). It fails, and with it the write, rather
 * than quietly dropping its owner's reminders: a path that forgot to pass
 * the date is found by a test, not by a missed bill.
 */
export class SealedDateNeeded extends Error {
  constructor(
    readonly documentId: string,
    readonly key: string,
  ) {
    super(
      `the reminders of document ${documentId} need its sealed date ${key}, which was not passed`,
    );
    this.name = 'SealedDateNeeded';
  }
}

/** A date detail's day, or null for anything that is not a date. */
function dayOf(value: unknown): string | null {
  return value && typeof value === 'object' && wellFormedDate(value as DateValue)
    ? (value as DateValue).date
    : null;
}

const has = (o: object, key: string) => Object.prototype.hasOwnProperty.call(o, key);

/**
 * A document's derived reminders, made again from its type and the date
 * the type reminds from (0.5.15): its expiry, or one of its date details —
 * a bill's due date. One for each of the type's lead times, as the
 * caller's household has the type (0031). Runs in the caller's
 * transaction: the API's, when somebody files or edits a document, and the
 * worker's, when a type changes (types.regenerate), so both make them the
 * same way.
 *
 * Each reminder says which date it is about (`source`), and is keyed by
 * that date, its lead and its day. One that is to be exactly as it was is
 * left as it was (0.5.10): done, snoozed or settled by a new copy stays so.
 * The rest are taken away and made new — when the type moves to another
 * date, every reminder about the old one, done ones included.
 *
 * What has passed:
 *
 *  - A date field's day that has already passed makes nothing and takes
 *    nothing away: a bill filed after it was paid is reminded of nothing,
 *    and an edit after its due day never deletes a reminder nobody has
 *    dealt with. Removing the date removes its reminders, as for Expires.
 *    An expiry that has passed still makes one, as always.
 *  - Of the reminders whose day has passed, at most one is made `due`: the
 *    one nearest the date, and none if one nearer is already held. A bill
 *    filed on its due day with 7 days and 1 day is one line in the digest,
 *    not two; a passport filed with two months left is in the
 *    needs-attention strip straight away, once. This is so for Expires too.
 *  - When its type changed (`aheadOnly`, the 5.11 review), only reminders
 *    still ahead are made: a lead added to Passport is about what is
 *    coming, not a due reminder for every passport kept for the record.
 *
 * A document with no value for the date its kind reminds from is reminded
 * from the kind's date to fall back on, where it has one (0.9.0, H3,
 * `remind_fallback`: a prescription's Expires when it has no Next refill),
 * on the same lead times, its reminders saying that date is what they are
 * about.
 *
 * An Only me document's details are sealed: its reminding date is read
 * from `opts.details`, and one that lists the date as sealed with none
 * passed throws SealedDateNeeded. In the Trash it has no reminders, and
 * needs no date.
 *
 * The document is held first: two of these at once for one document (an
 * edit, and the job) would each add what the other had not yet.
 */
export async function regenerateDerived(
  trx: Db,
  householdId: string,
  documentId: string,
  opts: RegenerateOptions = {},
): Promise<void> {
  const doc = await trx
    .selectFrom('document')
    .select([
      'document.id',
      'document.expires_on',
      'document.deleted_at',
      'document.type_key',
      'document.extra',
      'document.sealed_details',
      'document.no_longer_needed_at',
      'document.renewal_expected_on',
    ])
    .where('document.id', '=', documentId)
    .forUpdate()
    .executeTakeFirst();
  // No longer needed (0082): reminded of nothing, and nothing taken away —
  // what it had was resolved as it was marked, and is made again from its
  // date as it is now when it is marked needed again (markedNeededAgain).
  // So too while its renewal is under way (0135): what it had is held, and
  // made again from its date as it is then when it ends (releaseHeld).
  if (doc?.no_longer_needed_at || doc?.renewal_expected_on) return;
  const type =
    doc?.type_key && !doc.deleted_at
      ? await trx
          .selectFrom('effective_document_type')
          .select(['remind_from', 'remind_leads', 'remind_fallback'])
          .where('key', '=', doc.type_key)
          .executeTakeFirst()
      : undefined;
  let source = type?.remind_from ?? null;
  const leads = type?.remind_leads ?? [];

  /** The document's day for a date its kind may remind from. */
  const dateFor = (key: string): string | null => {
    if (!doc) return null;
    if (key === 'expires') return doc.expires_on ? String(doc.expires_on).slice(0, 10) : null;
    if (opts.details && has(opts.details, key)) return dayOf(opts.details[key]);
    if ((doc.sealed_details ?? []).includes(key)) throw new SealedDateNeeded(doc.id, key);
    const extra = doc.extra && typeof doc.extra === 'object' ? doc.extra : {};
    return dayOf((extra as Record<string, unknown>)[key]);
  };
  let date: string | null = source ? dateFor(source) : null;
  // None of it: the kind's date to fall back on, where it has one (H3).
  const fallback = type?.remind_fallback ?? null;
  if (source && date === null && fallback) {
    source = fallback;
    date = dateFor(fallback);
  }

  const held = await trx
    .selectFrom('reminder')
    .select(['id', 'lead_days', 'fire_at', 'source'])
    .where('document_id', '=', documentId)
    .where('kind', '=', 'derived')
    .orderBy('created_at')
    .execute();
  const hh = await trx
    .selectFrom('household')
    .select('timezone')
    .where('id', '=', householdId)
    .executeTakeFirstOrThrow();
  const today = localToday(householdZone(hh.timezone));
  const dayOfRow = (r: { fire_at: unknown }) => String(r.fire_at).slice(0, 10);

  // A date field's day gone by: nothing made, and nothing overdue taken
  // away. Reminders about another source go, as always, and so do this
  // field's own about a day still to come: the date is gone by, so they are
  // about one it no longer holds (a due date put right from ahead to gone
  // by must not keep reminding of the old one).
  if (source && source !== 'expires' && date !== null && date < today) {
    const other = held
      .filter(
        (r) =>
          r.source !== source || r.lead_days === null || addDays(dayOfRow(r), r.lead_days) >= today,
      )
      .map((r) => r.id);
    if (other.length) await trx.deleteFrom('reminder').where('id', 'in', other).execute();
    return;
  }

  const wanted =
    source && date && leads.length
      ? derivedFireDates(date, leads).map((w) => ({
          ...w,
          key: `${source}:${w.lead}:${w.fire_at}`,
        }))
      : [];
  const kept = new Set<string>();
  const keptRows: typeof held = [];
  const drop: string[] = [];
  for (const r of held) {
    const at = `${r.source}:${r.lead_days}:${dayOfRow(r)}`;
    if (!kept.has(at) && wanted.some((w) => w.key === at)) {
      kept.add(at);
      keptRows.push(r);
    } else drop.push(r.id);
  }
  if (drop.length) await trx.deleteFrom('reminder').where('id', 'in', drop).execute();

  const missing = wanted.filter((w) => !kept.has(w.key));
  const make = missing.filter((w) => w.fire_at > today);
  if (!opts.aheadOnly) {
    // The nearest of those whose day has passed, unless one nearer is held.
    const nearest = missing
      .filter((w) => w.fire_at <= today)
      .reduce<(typeof missing)[number] | null>((n, w) => (!n || w.lead < n.lead ? w : n), null);
    const nearer =
      nearest &&
      keptRows.some(
        (r) => r.lead_days !== null && r.lead_days < nearest.lead && dayOfRow(r) <= today,
      );
    if (nearest && !nearer) make.push(nearest);
  }
  for (const { lead, fire_at } of make) {
    await trx
      .insertInto('reminder')
      .values({
        household_id: householdId,
        document_id: documentId,
        kind: 'derived',
        source,
        fire_at,
        lead_days: lead,
        status: fire_at <= today ? 'due' : 'scheduled',
      })
      .execute();
  }
}

// ------------------------------------------------- no longer needed (0082)

/**
 * A document marked no longer needed (0082, 0.9.0): its open reminders —
 * scheduled, due or snoozed, its kind's and any set by hand — resolved, by
 * whoever marked it, at the transaction's moment, which is the moment the
 * document says it was marked (`no_longer_needed_at`, now()). That is how
 * marking it needed again knows which the marking resolved, and which were
 * done with before. In the caller's transaction, as it marks it. How many.
 */
export async function silenceReminders(
  trx: Db,
  documentId: string,
  accountId: string,
): Promise<number> {
  // Held first, as Done holds one (the review, L3): a digest being sent
  // holds what it reads (FOR KEY SHARE) until its ledger is written, and a
  // plain update would not wait for it — resolving under it, then the
  // digest's ledger saying it went to a document already silent. Held, it
  // waits for the digest, or the digest waits for it and reads it resolved.
  const open = await trx
    .selectFrom('reminder')
    .select('id')
    .where('document_id', '=', documentId)
    .where('status', 'in', ['scheduled', 'due', 'snoozed'])
    .orderBy('id')
    .forUpdate()
    .execute();
  if (open.length === 0) return 0;
  const r = await trx
    .updateTable('reminder')
    .set({
      status: 'resolved',
      acknowledged_by: accountId,
      acknowledged_at: sql<Date>`now()`,
    })
    .where(
      'id',
      'in',
      open.map((o) => o.id),
    )
    .where('status', 'in', ['scheduled', 'due', 'snoozed'])
    .executeTakeFirst();
  return Number(r.numUpdatedRows);
}

/**
 * Marked needed again (0082): what the marking resolved comes back as the
 * document's date warrants now — the same reminders, open again as their
 * own days say (due, snoozed till a day still ahead, or waiting), so a
 * snooze and what was already sent are kept; its kind's checked against its
 * date as it is now (regenerateDerived) — one about a date it no longer
 * holds goes, one missing is made — and of them at most one due, the
 * nearest, as for a document filed today. What was done with before it was
 * marked stays done.
 *
 * `markedAt` is the moment it was marked, as the database wrote it (its
 * text: a timestamp to the microsecond, which a Date would round). Called
 * once the document is no longer marked, in the same transaction.
 */
export async function remindAgain(
  trx: Db,
  householdId: string,
  documentId: string,
  markedAt: string,
  opts: RegenerateOptions = {},
): Promise<void> {
  const hh = await trx
    .selectFrom('household')
    .select('timezone')
    .where('id', '=', householdId)
    .executeTakeFirstOrThrow();
  const today = localToday(householdZone(hh.timezone));
  // What the marking resolved, its kind's and those set by hand alike, open
  // again as each one's own days say — the same rows, so a snooze is kept,
  // and so is the ledger of what was already sent (reminder_delivery, by
  // reminder id): nothing told before is told again (the review, L2).
  const reopened = await trx
    .updateTable('reminder')
    .set({
      status: sql<'due' | 'snoozed' | 'scheduled'>`case
        when snoozed_until > ${today}::date then 'snoozed'
        when fire_at <= ${today}::date then 'due'
        else 'scheduled' end`,
      snoozed_until: sql<string | null>`case
        when snoozed_until > ${today}::date then snoozed_until end`,
      acknowledged_by: null,
      acknowledged_at: null,
    })
    .where('document_id', '=', documentId)
    .where('status', '=', 'resolved')
    // A renewal's question is answered once and for all: never asked again
    // by being needed again (0135).
    .where('renewal', '=', false)
    .where(sql<boolean>`acknowledged_at = ${markedAt}::timestamptz`)
    .returning(['id', 'kind'])
    .execute();
  // Its kind's made again from its date as it is now: one still about that
  // date is kept as it is; one about a date it no longer holds goes, and
  // whatever is missing is made (regenerateDerived).
  await regenerateDerived(trx, householdId, documentId, opts);
  // And at most one of them due, as for a document filed today: the one
  // nearest its date. Any other reopened due is done with again, by the one
  // nearer it — resolved, never deleted, so its ledger stays.
  await oneDue(
    trx,
    documentId,
    new Set(reopened.filter((r) => r.kind === 'derived').map((r) => r.id)),
  );
}

// ------------------------------------------------- renewal under way (0135)

/**
 * A document's renewal marked under way (0135, 0.9.0-dev.105): its
 * reminders made from its dates that are open — scheduled, due or snoozed —
 * held: resolved, and said to be held, each keeping its day and its snooze,
 * so nothing lists or sends them and they come back as they were
 * (releaseHeld). Its own reminders, set by hand, are left be. In the
 * caller's transaction, once the document says it is under way. How many.
 */
export async function holdReminders(trx: Db, documentId: string): Promise<number> {
  // Held first, as Done holds one: a digest being sent holds what it reads
  // (FOR KEY SHARE) until its ledger is written; this waits for it, or it
  // waits for this and reads them held (silenceReminders, the review's L3).
  const open = await trx
    .selectFrom('reminder')
    .select('id')
    .where('document_id', '=', documentId)
    .where('kind', '=', 'derived')
    .where('status', 'in', ['scheduled', 'due', 'snoozed'])
    .orderBy('id')
    .forUpdate()
    .execute();
  if (open.length === 0) return 0;
  const r = await trx
    .updateTable('reminder')
    .set({ status: 'resolved', held: true })
    .where(
      'id',
      'in',
      open.map((o) => o.id),
    )
    .where('status', 'in', ['scheduled', 'due', 'snoozed'])
    .executeTakeFirst();
  return Number(r.numUpdatedRows);
}

/**
 * Its renewal no longer under way (0135): what was held comes back as the
 * document's date warrants now — the same reminders, open again as their own
 * days say (due, snoozed till a day still ahead, or waiting), so a snooze and
 * what was already sent are kept; its kind's checked against its date as it
 * is now (regenerateDerived) — one about a date it no longer holds goes, one
 * missing is made — and of them at most one due, the nearest, as for a
 * document filed today. Called once the document says it is no longer under
 * way, in the same transaction.
 */
export async function releaseHeld(
  trx: Db,
  householdId: string,
  documentId: string,
  opts: RegenerateOptions = {},
): Promise<void> {
  const hh = await trx
    .selectFrom('household')
    .select('timezone')
    .where('id', '=', householdId)
    .executeTakeFirstOrThrow();
  const today = localToday(householdZone(hh.timezone));
  const reopened = await trx
    .updateTable('reminder')
    .set({
      held: false,
      status: sql<'due' | 'snoozed' | 'scheduled'>`case
        when snoozed_until > ${today}::date then 'snoozed'
        when fire_at <= ${today}::date then 'due'
        else 'scheduled' end`,
      snoozed_until: sql<string | null>`case
        when snoozed_until > ${today}::date then snoozed_until end`,
    })
    .where('document_id', '=', documentId)
    .where('held', '=', true)
    .returning('id')
    .execute();
  await regenerateDerived(trx, householdId, documentId, opts);
  await oneDue(trx, documentId, new Set(reopened.map((r) => r.id)));
}

/**
 * Of a document's reminders made from its dates that are due, the nearest
 * alone stays so, as for a document filed today: any other of `mine` (those
 * just opened again) is done with, by the one nearer it — resolved, never
 * deleted, so its ledger stays.
 */
async function oneDue(trx: Db, documentId: string, mine: ReadonlySet<string>): Promise<void> {
  const due = await trx
    .selectFrom('reminder')
    .select(['id', 'lead_days'])
    .where('document_id', '=', documentId)
    .where('kind', '=', 'derived')
    .where('status', '=', 'due')
    .orderBy('lead_days')
    .orderBy('id')
    .execute();
  const later = due.slice(1).filter((r) => mine.has(r.id));
  if (later.length > 0) {
    await trx
      .updateTable('reminder')
      .set({ status: 'resolved' })
      .where(
        'id',
        'in',
        later.map((r) => r.id),
      )
      .execute();
  }
}

// ------------------------------------------------- somebody turning 13 (0066)

/**
 * How many days late a turning-13 reminder is still made: a vault that was
 * off on somebody's 13th birthday tells the owners when it is back, within
 * the week ("Sara turned 13 on 9 Oct"), and not long after.
 */
export const TURNED_13_CATCH_UP_DAYS = 7;

/**
 * Whether the person (`member`, in the query) may yet be invited to sign
 * up, at `now`: alive, of the family, with no sign-in, never one taken away
 * (they are given it back, never invited), and no invitation waiting for
 * them — one not accepted, taken back, run out or used up (five wrong
 * codes). What a turning-13 reminder is still about.
 */
export const mayYetSignUp = (now: Date) => sql<boolean>`(
  member.kind = 'family'
  and not member.is_deceased
  and member.former_account_id is null
  and not exists (select 1 from account_household ah where ah.member_id = member.id)
  and not exists (select 1 from invitation i
                   where i.member_id = member.id
                     and i.accepted_at is null and i.revoked_at is null
                     and i.expires_at > ${now} and i.attempts < 5))`;

/**
 * Whether a turning-13 reminder is still about the person's 13th birthday:
 * their date of birth, corrected since, may say another day, or none (the
 * review, INV-3). One that no longer is is not listed, not delivered, and
 * done with at the next tick.
 */
export function stillTurned13(r: { date_of_birth: string | null; fire_at: string }): boolean {
  if (!r.date_of_birth) return false;
  return (
    birthdayAt(String(r.date_of_birth).slice(0, 10), OWN_SIGN_IN_AGE) ===
    String(r.fire_at).slice(0, 10)
  );
}

/**
 * The owners' reminders that somebody has turned 13 (0066), as the vault
 * itself, in the worker's reminders.tick: one, due, for each person of the
 * family whose 13th birthday on the household's calendar is today — or
 * within the week, for a vault that was off — who was already in the
 * vault before it, and may yet sign up (`mayYetSignUp`). Never a second
 * for anybody. One no longer about somebody who may sign up (they were
 * invited, signed in, passed away), or about their 13th birthday (their
 * date of birth corrected, `stillTurned13`), is done with: resolved. How
 * many made.
 */
export async function remindTurned13(
  trx: Db,
  householdId: string,
  timezone: string,
  now: Date,
): Promise<number> {
  const today = localToday(timezone, now);
  await trx
    .updateTable('reminder')
    .set({ status: 'resolved', acknowledged_at: now })
    .where('kind', '=', 'turned_13')
    .where('status', 'in', ['scheduled', 'due', 'snoozed'])
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom('member')
            .select('member.id')
            .whereRef('member.id', '=', 'reminder.member_id')
            .where(mayYetSignUp(now)),
        ),
      ),
    )
    .execute();
  // And those whose date of birth was corrected since (INV-3).
  const open = await trx
    .selectFrom('reminder')
    .innerJoin('member', 'member.id', 'reminder.member_id')
    .select(['reminder.id', 'reminder.fire_at', 'member.date_of_birth'])
    .where('reminder.kind', '=', 'turned_13')
    .where('reminder.status', 'in', ['scheduled', 'due', 'snoozed'])
    .execute();
  const corrected = open.filter((r) => !stillTurned13(r)).map((r) => r.id);
  if (corrected.length > 0) {
    await trx
      .updateTable('reminder')
      .set({ status: 'resolved', acknowledged_at: now })
      .where('id', 'in', corrected)
      .execute();
  }
  const people = await trx
    .selectFrom('member')
    .select(['member.id', 'member.date_of_birth', 'member.created_at'])
    .where('member.date_of_birth', 'is not', null)
    .where(mayYetSignUp(now))
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom('reminder')
            .select('reminder.id')
            .whereRef('reminder.member_id', '=', 'member.id')
            .where('reminder.kind', '=', 'turned_13'),
        ),
      ),
    )
    .execute();
  let made = 0;
  for (const m of people) {
    const day = birthdayAt(String(m.date_of_birth).slice(0, 10), OWN_SIGN_IN_AGE);
    if (!day || day > today || day <= addDays(today, -TURNED_13_CATCH_UP_DAYS)) continue;
    // Added on the day or after it: whoever added them was offered the
    // invitation then, and needs no reminder.
    if (localToday(timezone, m.created_at) >= day) continue;
    const r = await trx
      .insertInto('reminder')
      .values({
        household_id: householdId,
        member_id: m.id,
        document_id: null,
        kind: 'turned_13',
        fire_at: day,
        status: 'due',
      })
      .onConflict((oc) => oc.doNothing())
      .returning('id')
      .executeTakeFirst();
    if (r) made++;
  }
  return made;
}
