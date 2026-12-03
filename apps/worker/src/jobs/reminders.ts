import {
  askGrownUps,
  householdZone,
  mayYetSignUp,
  readAs,
  remindTurned13,
  reminderWords,
  stillTurned13,
  withSystem,
  type Db,
  type Role,
} from '@fdv/db';
import {
  aboutDate,
  addDays,
  canSee,
  deriveStatus,
  lapsed,
  localHour,
  localToday,
  missingFields,
  myWordingOf,
  neutralWordingOf,
  reminderAbout,
  reminderLabel,
  seesAdults,
  HEALTH_CATEGORY,
  rulesFor,
  sensitiveOf,
  TURNED_13_TOLD,
  TURNED_18_TOLD,
  withSealed,
  type DateValue,
  type NeutralWording,
  type RequiredRules,
} from '@fdv/shared';
import { sql } from 'kysely';
import type pg from 'pg';

/**
 * The reminder engine's clockwork.
 *
 * `tick` (every 15 minutes): scheduled → due when the household's local
 * date reaches fire_at; snoozed → due when the snooze ends.
 *
 * `deliver` (every hour): for each household whose local hour is 9 and
 * which has not had today's digest, collect everything due that has no
 * delivery row and send ONE notification per person (REM-05). Nothing
 * fires individually, and a server that was off for nine days produces
 * exactly one summary on restart, because the digest covers every
 * undelivered reminder, however old (REM-13).
 *
 * "Per person" is the privacy wall, not a nicety. Each copy is cut to the
 * documents that person may see, by the same rule the API applies to every
 * list (`canSee` in `@fdv/shared`). Until 0.4.2 the household got one copy
 * with every title in it, which put private and adults-only titles on
 * other people's lock screens and in their inboxes. And since 5.32 each copy
 * is cut inside that person's own scope too (`readAs`): the database gives
 * a restricted viewer only the reminders of what they were granted, whatever
 * this file asks.
 *
 * `refreshStatus` (nightly): materialises status_cache for fast list
 * filtering. Never authoritative — status is computed on read.
 *
 * Since 0066 a reminder may be about a person instead of a document: the
 * owners are told that somebody has turned 13 and may now have a sign-in of
 * their own (`turned_13`). `tick` makes it on the day, due, as the
 * household's calendar has it (`remindTurned13`); `deliver` puts it in the
 * owners' digest — theirs alone, as the database gives it — once, by the
 * same ledger. Every other query here joins a document, and never meets one.
 */

export interface DigestItem {
  reminder_id: string;
  /** The document it is about; null for one about a person (0066). */
  document_id: string | null;
  /**
   * The person a turning-13 reminder is about (0066): "Sara is 13 today"
   * — They can now have their own sign-in. Only ever in an owner's copy.
   * Absent for a document's.
   */
  member_id?: string | null;
  title: string;
  label: string;
  /**
   * The date a derived reminder is about, in its kind's words: "Due date:
   * 10 Oct, in 7 days" (0.5.15). Said in its line instead of `label`; null
   * for a manual reminder. Never by email for an Only me document.
   */
  about: string | null;
  note: string | null;
  /**
   * Whether it speaks of something that has lapsed: the date a derived
   * reminder is about has passed (0.5.15), a manual one's own day.
   */
  overdue: boolean;
  /**
   * An "Only me" document. Its title never leaves by email nor, since
   * H2, by a browser's push: "One of your private documents" on every
   * channel. The household's mail server is one an owner can point at
   * themselves, and a lock screen is read by whoever holds the phone.
   */
  private: boolean;
  /**
   * Whether its document is sensitive (`sensitiveOf`: its own choice, else
   * its kind's default as the household has it). Under neutral wording
   * (H2) such a line says only "A reminder about a document". False for
   * one about a person (0066), whose words never name anybody.
   */
  sensitive: boolean;
  /**
   * Whether its document is Health's (H2): its category, its own or else
   * its kind's, is Medical. Under Health documents only, said in neutral
   * words. False for one about a person (0066).
   */
  health: boolean;
}

export interface Digest {
  household_id: string;
  household_name: string;
  timezone: string;
  local_date: string;
  kind: 'daily' | 'catch_up' | 'weekly';
  /**
   * Who this copy is for. A digest is always one person's, already cut to
   * what they may see: a title never reaches somebody the document is
   * hidden from — not a teen, not a viewer, not the other adult.
   */
  recipient: { account_id: string; email: string };
  /**
   * How this person's copy names documents (H2): the household's choice,
   * and theirs beside it (`rulesFor`): a line is neutral when any of them
   * says so. Every channel's words are made through `wordingFor`
   * (notify.ts) with them.
   */
  wording: NeutralWording[];
  items: DigestItem[];
}

/** The seam 2.3 fills with email and push. */
export interface Notifier {
  /** Sends one person their digest. Returns the channels that reached them. */
  digest(d: Digest): Promise<string[]>;
}

export const logNotifier = (
  log: (level: string, msg: string, extra?: Record<string, unknown>) => void,
): Notifier => ({
  async digest(d) {
    // Counts, not titles. The log is read by whoever runs the server, and
    // the titles are the part that belongs to the family.
    log('info', 'reminder digest', {
      household: d.household_name,
      kind: d.kind,
      count: d.items.length,
    });
    return ['log'];
  },
});

export interface ReminderDeps {
  admin: pg.Pool;
  app: Db;
  notifier: Notifier;
  log: (level: string, msg: string, extra?: Record<string, unknown>) => void;
  /** For tests: the current instant. */
  now?: () => Date;
  /** Local hour at which the digest goes out. */
  digestHour?: number;
  /** Local hour for the Sunday summary. */
  weeklyHour?: number;
}

/**
 * The households, each with its clock in effect (0.9.0, TZ): its own zone
 * when an owner chose one, else FDV_TIMEZONE. Read afresh every round, so a
 * zone changed in Settings moves the next digest to the household hour on
 * the new clock; what is due is a day, never shifted by it.
 */
async function households(admin: pg.Pool) {
  const { rows } = await admin.query<{ id: string; name: string; timezone: string | null }>(
    'select id, name, timezone from household where deleted_at is null',
  );
  return rows.map((r) => ({ ...r, timezone: householdZone(r.timezone) }));
}

/** A reminder about to be sent, with what decides who may hear of it. */
interface Due extends Omit<DigestItem, 'private'> {
  fire_at: string;
  visibility: string;
  owner_member_id: string | null;
  /** The person a turning-13 reminder is about (0066), or null for a document's. */
  member_id: string | null;
}

/**
 * Everyone in the household whose sign-in still works: not switched off,
 * and since 5.28 not locked, nor paused after a restore — a lock past its
 * end is over, and they hear again.
 */
function people(trx: Db) {
  return (
    trx
      .selectFrom('account_household')
      .innerJoin('account', 'account.id', 'account_household.account_id')
      // What a restriction lets a viewer see of the Adults only (5.32).
      .leftJoin('access_restriction', 'access_restriction.member_id', 'account_household.member_id')
      .select([
        'account_household.account_id',
        'account_household.member_id',
        'account_household.role',
        'account.email',
        'access_restriction.include_adults_only',
        'access_restriction.expires_at',
        // Their own wording, beside the household's (H2).
        sql<string | null>`(select np.neutral_wording from notification_preference np
                             where np.account_id = account_household.account_id
                               and np.household_id = account_household.household_id)`.as(
          'my_wording',
        ),
      ])
      .where('account.disabled_at', 'is', null)
      .where(
        sql<boolean>`not suspension_in_effect(account_household.suspended_at, account_household.suspended_until)`,
      )
      .orderBy('account_household.joined_at')
      .execute()
  );
}

/**
 * Sends each person the part of `due` they may see, and nobody anything
 * when they may see none of it. Returns, for each reminder, the channels
 * that carried it to at least one person — which is what the ledger
 * records, so a reminder only one person could read is not marked as
 * reaching the family.
 */
async function sendToEach(
  trx: Db,
  notifier: Notifier,
  base: Omit<Digest, 'recipient' | 'items' | 'kind' | 'wording'>,
  due: Due[],
  kindOf: (mine: Due[]) => Digest['kind'],
): Promise<Map<string, Set<string>>> {
  const reached = new Map<string, Set<string>>();
  // The household's choice, read in the same transaction as the reminders.
  const household = await trx
    .selectFrom('household')
    .select('neutral_wording')
    .where('id', '=', base.household_id)
    .executeTakeFirst();
  const householdWording = neutralWordingOf(household?.neutral_wording);
  for (const person of await people(trx)) {
    const viewer = {
      role: person.role,
      memberId: person.member_id,
      seesAdults: seesAdults(
        person.role,
        person.include_adults_only === null
          ? null
          : { include_adults_only: person.include_adults_only, expires_at: person.expires_at },
      ),
    };
    // The reminders the database gives this person, asked as them (5.32).
    const theirs = await givenTo(trx, person, due);
    // A document's, as its document may be seen; a person's (0066), to an
    // owner alone — as the database gives them, and said again here.
    const mine = due.filter(
      (r) =>
        theirs.has(r.reminder_id) &&
        (r.member_id === null ? canSee(viewer, r) : person.role === 'owner'),
    );
    if (mine.length === 0) continue;
    const channels = await notifier.digest({
      ...base,
      kind: kindOf(mine),
      recipient: { account_id: person.account_id, email: person.email },
      wording: rulesFor(householdWording, myWordingOf(person.my_wording)),
      items: mine.map((r) => ({
        reminder_id: r.reminder_id,
        document_id: r.document_id,
        ...(r.member_id === null ? {} : { member_id: r.member_id }),
        title: r.title,
        label: r.label,
        about: r.about,
        note: r.note,
        overdue: r.overdue,
        private: r.visibility === 'private',
        sensitive: r.sensitive,
        health: r.health,
      })),
    });
    for (const r of mine) {
      const set = reached.get(r.reminder_id) ?? new Set<string>();
      for (const c of channels) set.add(c);
      reached.set(r.reminder_id, set);
    }
  }
  return reached;
}

/**
 * Of these reminders, the ones the database gives this person, asked in
 * their own scope inside the vault's transaction (`readAs`): a restricted
 * viewer is given only those of the documents they were granted (0054).
 */
async function givenTo(
  trx: Db,
  person: { account_id: string; member_id: string; role: Role },
  due: Due[],
): Promise<Set<string>> {
  if (due.length === 0) return new Set();
  const rows = await readAs(
    trx,
    { accountId: person.account_id, memberId: person.member_id, role: person.role },
    (as) =>
      as
        .selectFrom('reminder')
        .select('reminder.id')
        .where(
          'reminder.id',
          'in',
          due.map((r) => r.reminder_id),
        )
        .execute(),
  );
  return new Set(rows.map((r) => r.id));
}

const union = (reached: Map<string, Set<string>>) =>
  [...new Set([...reached.values()].flatMap((s) => [...s]))].sort();

/**
 * The digest's lines for these reminders, as of `today`: each derived one
 * says what it is about in its kind's words (0.5.15), and has lapsed only
 * once that date has passed — a late 7-day reminder for a bill due in 6
 * days is not "lapsed".
 */
async function dueItems(
  trx: Db,
  rows: ReadonlyArray<{
    id: string;
    /** Every row here is a document's: each query joins its document (0066). */
    document_id: string | null;
    kind: 'derived' | 'manual' | 'turned_13' | 'turned_18';
    fire_at: string;
    lead_days: number | null;
    source: string | null;
    note: string | null;
    title: string | null;
    type_key: string | null;
    visibility: string;
    owner_member_id: string | null;
    /** The document's own Sensitive choice (0090): null as its kind says. */
    sensitive: boolean | null;
    /** Its kind's Sensitive by default, as the household has it; null without a kind. */
    sensitive_default: boolean | null;
    /** Its category in effect: its own, else its kind's (H2's Health). */
    category: string | null;
  }>,
  today: string,
): Promise<Due[]> {
  const words = await reminderWords(trx, rows);
  return rows.map((r) => {
    if (r.document_id === null || r.kind === 'turned_13' || r.kind === 'turned_18') {
      throw new Error('a reminder about a person among a document’s');
    }
    const fireAt = String(r.fire_at).slice(0, 10);
    const on = { kind: r.kind, fire_at: fireAt, lead_days: r.lead_days };
    const about = aboutDate(on);
    const word = words.get(r.id);
    return {
      reminder_id: r.id,
      document_id: r.document_id,
      title: r.title ?? 'Untitled',
      label: reminderLabel(fireAt, today, 'due', null),
      about: about && word ? reminderAbout(word, about, today) : null,
      note: r.note,
      overdue: lapsed(on, today),
      sensitive: sensitiveOf(
        { sensitive: r.sensitive },
        { sensitive_default: r.sensitive_default },
      ),
      health: r.category === HEALTH_CATEGORY,
      fire_at: fireAt,
      visibility: r.visibility,
      owner_member_id: r.owner_member_id,
      member_id: null,
    };
  });
}

/**
 * The digest's lines for turning-13 reminders (0066), and turning-18 ones
 * (0098, H1b), as of `today`: an owner's alone, in `told`'s words.
 */
function personItems(
  rows: ReadonlyArray<{ id: string; member_id: string | null; fire_at: string }>,
  told: { title: string; label: string } = TURNED_13_TOLD,
): Due[] {
  return rows.map((r) => {
    const fireAt = String(r.fire_at).slice(0, 10);
    // No name and no date (the review, INV-7): the digest goes by email
    // and push, and says only that somebody may now be invited.
    return {
      reminder_id: r.id,
      document_id: null,
      title: told.title,
      label: told.label,
      about: null,
      note: null,
      overdue: false,
      sensitive: false,
      health: false,
      fire_at: fireAt,
      visibility: 'household',
      owner_member_id: null,
      member_id: r.member_id,
    };
  });
}

/**
 * A reminder whose document is still needed (0082), or that is about a
 * person: one of a document marked no longer needed is never made due — it
 * was resolved as it was marked, and the scan passes by any that is not.
 */
const stillNeeded = sql<boolean>`(reminder.document_id is null or not exists (
  select 1 from document d
   where d.id = reminder.document_id and d.no_longer_needed_at is not null))`;

export async function tick(deps: ReminderDeps): Promise<{ became_due: number }> {
  const now = deps.now?.() ?? new Date();
  let total = 0;
  for (const hh of await households(deps.admin)) {
    const today = localToday(hh.timezone, now);
    total += await withSystem(deps.app, hh.id, async (trx) => {
      // Somebody who turns 13 today, for the owners (0066): made due.
      const turned = await remindTurned13(trx, hh.id, hh.timezone, now);
      // Somebody who turns 18 with medical papers the family can see (0098,
      // H1b): asked once, and for one with no sign-in of their own, the
      // owners' reminder to ask in person, made due.
      const grown = await askGrownUps(trx, hh.id, hh.timezone, now);
      const a = await trx
        .updateTable('reminder')
        .set({ status: 'due' })
        .where('status', '=', 'scheduled')
        .where('fire_at', '<=', today)
        .where(stillNeeded)
        .executeTakeFirst();
      const b = await trx
        .updateTable('reminder')
        .set({ status: 'due', snoozed_until: null })
        .where('status', '=', 'snoozed')
        .where('snoozed_until', '<=', today)
        .where(stillNeeded)
        .executeTakeFirst();
      return turned + grown + Number(a.numUpdatedRows) + Number(b.numUpdatedRows);
    });
  }
  return { became_due: total };
}

/**
 * The digest is sent before its ledger is written, in one transaction: a
 * failed send leaves nothing recorded, and is sent again next hour. So the
 * reminders it reads are held (FOR KEY SHARE) until it commits: a reminder
 * deleted meanwhile — a document edited, or every document of a type
 * reminded anew (types.regenerate) — waits for the ledger, instead of
 * failing it after the family was told, and telling them again (the 5.11
 * review). The job holds one document at a time and deletes only its
 * reminders, so the two cannot wait on each other.
 *
 * One household's failure is logged and the others still get theirs.
 */
export async function deliver(deps: ReminderDeps): Promise<{ digests: number }> {
  const now = deps.now?.() ?? new Date();
  const hour = deps.digestHour ?? 9;
  let digests = 0;
  for (const hh of await households(deps.admin)) {
    // At or after the digest hour, never before it: "nothing fires before
    // 9 in the morning" is a promise the screen makes. A server that was
    // off all day and comes back at nine in the evening still owes the
    // household its summary today — the ledger below is what keeps it to
    // one, not the clock.
    if (localHour(hh.timezone, now) < hour) continue;
    try {
      if (await deliverTo(deps, hh, now)) digests++;
    } catch (err) {
      // Counts, not titles, as everywhere in the log.
      deps.log('error', 'reminder digest failed', {
        household: hh.id,
        error: (err as Error).message,
      });
    }
  }
  return { digests };
}

async function deliverTo(
  deps: ReminderDeps,
  hh: { id: string; name: string; timezone: string },
  now: Date,
): Promise<boolean> {
  const today = localToday(hh.timezone, now);
  return withSystem(deps.app, hh.id, async (trx) => {
    const already = await trx
      .selectFrom('notification_digest')
      .select('local_date')
      .where('local_date', '=', today)
      .where('kind', '=', 'daily')
      .executeTakeFirst();
    if (already) return false;

    const due = await trx
      .selectFrom('reminder')
      .innerJoin('document', 'document.id', 'reminder.document_id')
      // Its kind's Sensitive by default, as the household has it (H2).
      .leftJoin('effective_document_type as t', 't.key', 'document.type_key')
      // Delivered once per reminder: a still-open reminder is not nagged
      // daily. Escalation to the other adults is REM-09, later. Once per
      // day it falls due, that is: one that repeats (a yearly review, H3)
      // and was done is due again on a later day, which no line of the
      // ledger covers yet — a line is written on or after the day it was for.
      .leftJoin('reminder_delivery', (join) =>
        join
          .onRef('reminder_delivery.reminder_id', '=', 'reminder.id')
          .onRef('reminder_delivery.fire_date', '>=', 'reminder.fire_at'),
      )
      .select([
        'reminder.id',
        'reminder.document_id',
        'reminder.kind',
        'reminder.fire_at',
        'reminder.lead_days',
        'reminder.source',
        'reminder.note',
        'reminder.status',
        'reminder.snoozed_until',
        'document.title',
        'document.type_key',
        'document.visibility',
        'document.owner_member_id',
        'document.sensitive',
        't.sensitive_default',
        sql<string | null>`coalesce(document.category, t.category)`.as('category'),
      ])
      .where('reminder.status', '=', 'due')
      .where('document.deleted_at', 'is', null)
      // No longer needed (0082): in nobody's digest, by email or push.
      .where('document.no_longer_needed_at', 'is', null)
      .where('reminder_delivery.reminder_id', 'is', null)
      .orderBy('reminder.fire_at')
      // Held until the ledger is written: see deliver.
      .forKeyShare('reminder')
      .execute();
    // Somebody who has turned 13 (0066), told once to the owners while they
    // may still sign up: held as the others are.
    const found = await trx
      .selectFrom('reminder')
      .innerJoin('member', 'member.id', 'reminder.member_id')
      .leftJoin('reminder_delivery', 'reminder_delivery.reminder_id', 'reminder.id')
      .select([
        'reminder.id',
        'reminder.member_id',
        'reminder.fire_at',
        'member.display_name',
        'member.date_of_birth',
      ])
      .where('reminder.kind', '=', 'turned_13')
      .where('reminder.status', '=', 'due')
      .where('reminder_delivery.reminder_id', 'is', null)
      .where(mayYetSignUp(now))
      .orderBy('reminder.fire_at')
      .forKeyShare('reminder')
      .execute();
    // Still about their 13th birthday (INV-3): a date of birth corrected
    // since is not, and waits for the tick to be done with it.
    const people = found.filter(stillTurned13);
    // Somebody turned 18 with no sign-in of their own (0098, H1b), told once
    // to the owners while their question waits: held as the others are.
    const grown = await trx
      .selectFrom('reminder')
      .leftJoin('reminder_delivery', 'reminder_delivery.reminder_id', 'reminder.id')
      .select(['reminder.id', 'reminder.member_id', 'reminder.fire_at'])
      .where('reminder.kind', '=', 'turned_18')
      .where('reminder.status', '=', 'due')
      .where('reminder_delivery.reminder_id', 'is', null)
      .where(
        sql<boolean>`exists (select 1 from grown_up_question q
                              where q.member_id = reminder.member_id and q.answered_at is null)`,
      )
      .where(sql<boolean>`not member_signs_in_grown_up(reminder.member_id)`)
      .orderBy('reminder.fire_at')
      .forKeyShare('reminder')
      .execute();
    if (due.length === 0 && people.length === 0 && grown.length === 0) return false;

    const items = [
      ...(await dueItems(trx, due, today)),
      ...personItems(people),
      ...personItems(grown, TURNED_18_TOLD),
    ];
    const reached = await sendToEach(
      trx,
      deps.notifier,
      { household_id: hh.id, household_name: hh.name, timezone: hh.timezone, local_date: today },
      items,
      // Whether this person's copy is a catch-up depends on what is in
      // *their* copy, not on the oldest thing in the household.
      (mine) => {
        const oldest = mine.reduce((m, r) => (r.fire_at < m ? r.fire_at : m), today);
        return daysBetween(oldest, today) > 1 ? 'catch_up' : 'daily';
      },
    );
    for (const r of [...due, ...people, ...grown]) {
      const channels = [...(reached.get(r.id) ?? [])];
      // Never a day before the one it fell due on (H3): a household whose
      // clock moved west since is not told of the same occurrence again.
      const fireAt = String(r.fire_at).slice(0, 10);
      const fireDate = fireAt > today ? fireAt : today;
      for (const channel of channels.length ? channels : ['none']) {
        await trx
          .insertInto('reminder_delivery')
          .values({ reminder_id: r.id, household_id: hh.id, fire_date: fireDate, channel })
          .onConflict((oc) => oc.doNothing())
          .execute();
      }
    }
    await trx
      .insertInto('notification_digest')
      .values({
        household_id: hh.id,
        local_date: today,
        kind: 'daily',
        item_count: due.length + people.length + grown.length,
        channels: union(reached),
      })
      .execute();
    return true;
  });
}

/**
 * REM-06: the Sunday-evening summary. Everything due or coming up in the
 * next month, in one message, for the people who asked for email. It is
 * not tied to the delivery ledger — it is a summary, not a first warning,
 * so it repeats each week while something is still outstanding.
 */
export async function weekly(deps: ReminderDeps): Promise<{ digests: number }> {
  const now = deps.now?.() ?? new Date();
  const hour = deps.weeklyHour ?? 18;
  let digests = 0;
  for (const hh of await households(deps.admin)) {
    // Sunday evening or later that Sunday, for the same reason as the
    // daily digest: a restart at eight should not cost the household its
    // weekly summary.
    if (localHour(hh.timezone, now) < hour) continue;
    const today = localToday(hh.timezone, now);
    // Sunday on the household's own calendar.
    const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
    if (weekday !== 0) continue;
    const sent = await withSystem(deps.app, hh.id, async (trx) => {
      const already = await trx
        .selectFrom('notification_digest')
        .select('local_date')
        .where('local_date', '=', today)
        .where('kind', '=', 'weekly')
        .executeTakeFirst();
      if (already) return false;
      const horizon = addDays(today, 30);
      const rows = await trx
        .selectFrom('reminder')
        .innerJoin('document', 'document.id', 'reminder.document_id')
        .leftJoin('effective_document_type as t', 't.key', 'document.type_key')
        .select([
          'reminder.id',
          'reminder.document_id',
          'reminder.kind',
          'reminder.fire_at',
          'reminder.lead_days',
          'reminder.source',
          'reminder.note',
          'document.title',
          'document.type_key',
          'document.visibility',
          'document.owner_member_id',
          'document.sensitive',
          't.sensitive_default',
          sql<string | null>`coalesce(document.category, t.category)`.as('category'),
        ])
        .where('document.deleted_at', 'is', null)
        // No longer needed (0082): not in the Sunday summary either.
        .where('document.no_longer_needed_at', 'is', null)
        .where('reminder.status', 'in', ['due', 'scheduled'])
        .where('reminder.fire_at', '<=', horizon)
        .orderBy('reminder.fire_at')
        .execute();
      if (rows.length === 0) return false;
      const items = await dueItems(trx, rows, today);
      const reached = await sendToEach(
        trx,
        deps.notifier,
        { household_id: hh.id, household_name: hh.name, timezone: hh.timezone, local_date: today },
        items,
        () => 'weekly',
      );
      await trx
        .insertInto('notification_digest')
        .values({
          household_id: hh.id,
          local_date: today,
          kind: 'weekly',
          item_count: rows.length,
          channels: union(reached),
        })
        .execute();
      return true;
    });
    if (sent) digests++;
  }
  return { digests };
}

/** Nightly: status_cache for every live document, per household. */
export async function refreshStatus(
  deps: Pick<ReminderDeps, 'admin' | 'app' | 'now'>,
): Promise<{ documents: number }> {
  const now = deps.now?.() ?? new Date();
  let n = 0;
  for (const hh of await households(deps.admin)) {
    const today = localToday(hh.timezone, now);
    n += await withSystem(deps.app, hh.id, async (trx) => {
      // Each type as this household has it (0031): its own lead times, and
      // no expiry where it has switched Expires off; and the fields it
      // requires, which a document without is Needs info (0.5.7).
      const docs = await trx
        .selectFrom('document')
        .leftJoin('effective_document_type as t', 't.key', 'document.type_key')
        .select([
          'document.id',
          'document.owner_member_id',
          // The household's needs nobody chosen (0.9.0, 0087).
          'document.household_owned',
          'document.expires_on',
          'document.expires_precision',
          'document.issued_on',
          'document.issued_precision',
          'document.identifier',
          'document.issued_by',
          'document.physical_location',
          // Its place in a cabinet (C3): where the original is, as the words are.
          'document.original_place',
          'document.tags',
          'document.notes',
          'document.extra',
          // An Only me document's are sealed (0.5.8): what was written down
          // of them, while they were open, is what counts.
          sql<boolean>`document.notes_sealed is not null`.as('notes_sealed_present'),
          'document.sealed_details',
          'document.no_longer_needed_at',
          // Its renewal under way (0135): Renewing, in place of its expiry.
          'document.renewal_expected_on',
          't.key as type_key',
          't.expiry_driver',
          't.reminder_leads',
          't.core',
          't.fields',
        ])
        .where('document.deleted_at', 'is', null)
        .execute();
      for (const d of docs) {
        const dateOf = (on: string | null, precision: DateValue['precision'] | null) =>
          on ? { date: String(on).slice(0, 10), precision: precision ?? 'day' } : null;
        const expires = dateOf(d.expires_on, d.expires_precision);
        const type = d.type_key
          ? {
              key: d.type_key,
              expiry_driver: d.expiry_driver,
              reminder_leads: d.reminder_leads ?? [],
            }
          : null;
        const status = deriveStatus(
          {
            type,
            owner_member_id: d.owner_member_id,
            household_owned: d.household_owned,
            expires,
            no_longer_needed: d.no_longer_needed_at !== null,
            renewal_expected: d.renewal_expected_on
              ? String(d.renewal_expected_on).slice(0, 10)
              : null,
            missing: missingFields(
              type && {
                key: type.key,
                expiry_driver: type.expiry_driver,
                core: d.core as RequiredRules['core'],
                fields: d.fields as RequiredRules['fields'],
              },
              withSealed(
                {
                  ...d,
                  issued: dateOf(d.issued_on, d.issued_precision),
                  expires,
                  extra: d.extra as Record<string, unknown> | null,
                },
                { notes: d.notes_sealed_present, details: d.sealed_details },
              ),
            ),
          },
          today,
        );
        await trx
          .updateTable('document')
          .set({ status_cache: status.value })
          .where('id', '=', d.id)
          .where(sql<boolean>`status_cache is distinct from ${status.value}`)
          .execute();
      }
      return docs.length;
    });
  }
  return { documents: n };
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}
