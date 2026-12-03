/**
 * Renewal under way (0.9.0-dev.105; the owner's decisions of 2 Dec 2026): a
 * paper whose new one somebody has applied for — a passport sent off to be
 * renewed — says so, calmly, instead of Expired or Expiring for the months
 * it takes to come.
 *
 * Marked by whoever may change the document, on a paper that expires (an
 * Expires date, never a bill's due date), with the day the new one is
 * expected: three months on unless they choose another. While it is under
 * way its status is Renewing, the reminders made from its dates wait — held,
 * never deleted — and it is not on Needs attention. On the expected day one
 * reminder asks "Has the new passport arrived?": Add the new one, Still
 * waiting (a month on) or Not needed any more. It ends by itself when its
 * Expires date moves later (a new version's dates used, or an edit), and by
 * hand with "Stop: renewal not under way", when the held reminders come back
 * as they were.
 *
 * Pure, so the vault, the web and the phone say the same.
 */
import type { DateValue } from './documents.js';
import { NOTE_KIND } from './notes.js';
import { addMonths, shortDate } from './reminders.js';

/** How long it waits unless somebody chooses another day: three months. */
export const RENEWAL_WAIT_MONTHS = 3;

/** What Still waiting moves the expected day on by: a month. */
export const RENEWAL_STILL_WAITING_MONTHS = 1;

/** The furthest ahead the new one may be expected, in months: two years. */
export const RENEWAL_LONGEST_MONTHS = 24;

/** The action, wherever it is offered. */
export const RENEWAL_UNDER_WAY_LABEL = 'Renewal under way';

/** The question its sheet asks. */
export const RENEWAL_EXPECTED_QUESTION = 'When do you expect the new one?';

/** Taking it off by hand. */
export const RENEWAL_STOP_LABEL = 'Stop: renewal not under way';

/** The expected day's reminder's three choices. */
export const RENEWAL_ADD_NEW_LABEL = 'Add the new one';
export const RENEWAL_STILL_WAITING_LABEL = 'Still waiting';

/**
 * Whether a document may be marked renewal under way: a paper with an
 * Expires date, of a kind that expires — never a bill, whose due date
 * brings the next reminder, a Will, whose date says when to review it, nor a
 * note — and not in the Trash, nor no longer needed. Who may mark it is the vault's to say (whoever may change it).
 */
export function renewalOffered(
  doc: {
    type_key: string | null;
    expires: DateValue | null;
    deleted_at?: string | null;
    no_longer_needed?: unknown;
  },
  type: { expiry_driver: string | null } | null | undefined,
): boolean {
  return (
    !!type?.expiry_driver &&
    // A Will's date is when to look it over again: nothing new comes.
    type.expiry_driver !== 'review_on' &&
    !!doc.expires &&
    doc.type_key !== NOTE_KIND &&
    !doc.deleted_at &&
    !doc.no_longer_needed
  );
}

/** The day the sheet offers: three months from today, on the household's calendar. */
export const renewalExpectedDefault = (today: string): string =>
  addMonths(today, RENEWAL_WAIT_MONTHS);

/** The furthest day it may be expected: two years from today. */
export const renewalLatest = (today: string): string => addMonths(today, RENEWAL_LONGEST_MONTHS);

/**
 * Still waiting: a month on from the day it was expected — or from today,
 * when that day has gone by — so the question never comes back at once.
 */
export function renewalStillWaiting(expectedOn: string, today: string): string {
  return addMonths(expectedOn > today ? expectedOn : today, RENEWAL_STILL_WAITING_MONTHS);
}

/**
 * Why a day is refused as when the new one is expected, in words, or null
 * for a good one: after today, and within two years.
 */
export function renewalExpectedProblem(day: string, today: string): string | null {
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00Z`) : null;
  // A day that is on the calendar: never 31 February, which a parser rolls on.
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) {
    return 'Pick a day.';
  }
  if (day <= today) return 'Pick a day after today.';
  if (day > renewalLatest(today)) return 'Pick a day within two years.';
  return null;
}

/** "expected by 3 Mar", with the year when it is not this one: "expected by 3 Mar 2027". */
export function expectedByWords(expectedOn: string, today: string): string {
  const year = expectedOn.slice(0, 4);
  const day = shortDate(expectedOn);
  return `expected by ${year === today.slice(0, 4) ? day : `${day} ${year}`}`;
}

/**
 * A kind's name inside a sentence: "passport", "driving licence", but "EAD
 * card" and "MOT certificate" as they are written.
 */
function kindWords(label: string): string {
  const trimmed = label.trim();
  if (/^[A-Z0-9]{2,}\b/.test(trimmed)) return trimmed;
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

/** The expected day's question: "Has the new passport arrived?"; with no kind, "the new one". */
export function renewalQuestion(kindLabel: string | null | undefined): string {
  const words = kindLabel?.trim() ? kindWords(kindLabel) : 'one';
  return `Has the new ${words} arrived?`;
}
