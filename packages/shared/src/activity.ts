/**
 * The household activity log, in sentences (SHR-07).
 *
 * *Sarah downloaded "Home insurance policy" — yesterday, 4:12pm.*
 *
 * This is what makes a shared vault trustworthy between adults: not
 * restrictions, but visibility. Which means the log has to be readable by
 * somebody who has never heard the words "audit event". Three rules:
 *
 *  1. **A sentence, not a row.** Somebody did something to something, at a
 *     time. If an action cannot be said in a sentence it does not belong
 *     in this list.
 *  2. **Nothing a person cannot already see.** A private document's name
 *     never appears to anybody but its owner, and an event nobody can be
 *     told about is left out rather than shown with the details removed —
 *     "somebody did something to a document" is worse than silence.
 *  3. **No jargon and no ids.** The renderer is given names; if it has
 *     none it says "Somebody" and carries on rather than printing a uuid.
 */

import { SENSITIVE_IN_WORDS } from './sensitive.js';
import { APP_REFUSAL_SHORT } from './apps.js';
import {
  ENDED_SHARING_DAYS,
  endedSharingSpan,
  shareEndWords,
  type EndedSharingDays,
} from './shares.js';
import { NEUTRAL_WORDING_WORDS, NEUTRAL_WORDINGS, type NeutralWording } from './wording.js';
import { autoLockSpan, isAutoLockMinutes } from './auto-lock.js';
import { passwordLengthWords, passwordRulesOf } from './password-rules.js';

export interface ActivityEvent {
  id: number;
  at: string;
  action: string;
  /** The person, already resolved to a name. */
  actor: string | null;
  /** Who, as an id: two people with the same name are still two (0.4.12). */
  actor_id?: string | null;
  /**
   * The member who did it, where they are one of the household's: a line
   * about a person says "their photo" when it was theirs (5.17c).
   */
  actor_member_id?: string | null;
  /** For things nobody signed in for: "shared link (the letting agent)". */
  actor_label: string | null;
  object_type: string | null;
  object_id: string | null;
  /** The document's title, when the event is about one and it can be named. */
  object_title: string | null;
  /**
   * The document is sensitive (0.9.0, H1a; `sensitiveOf`): its line says
   * "a sensitive document" in place of its title. Whoever may open it
   * still taps through to it (`document_id`). Absent: not.
   */
  object_sensitive?: boolean;
  /**
   * The collection's name as it is now, when the event is about a collection or a
   * document in one (5.14). The line is shown only to whoever may see the
   * collection, so its name is theirs to read; the log itself keeps only its id.
   */
  collection_name?: string | null;
  detail: Record<string, unknown>;
  /**
   * The household's time zone, for a line that names a moment (5.26: from
   * when a wider audience reads identity details): said on its clock, as
   * everything else is. UTC when not given.
   */
  timezone?: string | null;
}

export interface ActivityLine {
  id: number;
  at: string;
  /** The whole sentence, minus the time. */
  text: string;
  /** For the UI to lead the eye: the few that are worth noticing. */
  notable: boolean;
  /** Where tapping it should go, when there is somewhere. */
  document_id: string | null;
  /**
   * Who did it, as a member of the household (R4): only where the line's
   * own words name them to its reader — never for "Somebody", a link, a
   * code sent, or a line that says nothing of who. Null otherwise. For the
   * Activity table's Who column and person filter. Absent from older vaults.
   */
  actor_member_id?: string | null;
  /**
   * What sort of thing it was, from the action alone and coarser than the
   * words (R4): for the Activity table's filter. Absent from older vaults.
   */
  kind?: ActivityKind;
}

/** What sort of thing a line is about: the Activity table's filter (R4). */
export type ActivityKind =
  'added' | 'changed' | 'opened' | 'shared' | 'people' | 'sign_in' | 'trash' | 'vault';

/** Each kind as the filter says it, in the filter's order. */
export const ACTIVITY_KINDS: ReadonlyArray<{ value: ActivityKind; label: string }> = [
  { value: 'added', label: 'Added' },
  { value: 'changed', label: 'Changed' },
  { value: 'opened', label: 'Opened and downloaded' },
  { value: 'shared', label: 'Shared and sent' },
  { value: 'people', label: 'People and access' },
  { value: 'sign_in', label: 'Signing in' },
  { value: 'trash', label: 'Trash' },
  { value: 'vault', label: 'The vault' },
];

/**
 * The kind of an action, by the action alone (R4): never more than the
 * line's own words say. Anything not listed is the vault's.
 */
export function activityKind(action: string): ActivityKind {
  switch (action) {
    case 'document.created':
    case 'document.version_added':
    case 'incoming.accepted':
      return 'added';
    case 'document.viewed':
    case 'document.downloaded':
    case 'document.cached_offline':
    case 'document.opened_offline':
    case 'incoming.downloaded':
      return 'opened';
    case 'document.deleted':
    case 'document.restored':
    case 'document.purge_requested':
    case 'document.purged':
      return 'trash';
    // 0.9.0 (13 Nov 2026): a link emailed by the vault is a link sent.
    case 'household.only_me_sharing_changed':
    case 'share_link.emailed':
    case 'share_link.texted': // 0.9.0-dev.69: and a link texted by the vault.
      return 'shared';
    case 'household.profile_updated':
    case 'household.timezone_changed':
    case 'household.reading_model_changed':
    case 'household.local_ai_changed':
    case 'household.neutral_wording_changed':
    case 'household.ended_sharing_changed':
    case 'household.two_step_changed':
    case 'household.security_questions_changed':
    case 'household.auto_lock_changed':
    case 'household.password_rules_changed':
    case 'issuer.joined': // 0.9.0-dev.91: issuers said to be the same,
    case 'issuer.separated': // or separated.
    case 'ai_reader.changed':
    case 'ai_reader.tested':
    case 'ai_reader.send_sensitive_changed':
    case 'batch.version_undone':
    case 'backup.offsite_saved':
    case 'backup.offsite_tested':
    case 'backup.offsite_changed':
    case 'backup.offsite_removed':
      return 'changed';
  }
  const area = action.slice(0, action.indexOf('.'));
  switch (area) {
    case 'document':
    case 'document_type':
    case 'document_attribute':
    case 'collection':
      return 'changed';
    case 'share':
    case 'upload_request':
    case 'incoming':
      return 'shared';
    case 'emergency':
      return 'changed';
    case 'member':
    case 'identity':
    case 'access':
    case 'invitation':
    case 'owner_change':
      return 'people';
    // 0.9.0-dev.86: a session locked and unlocked (`session`).
    case 'auth':
    case 'credential':
    case 'computer':
    case 'session':
      return 'sign_in';
    // A connected app (APP1): what it sends is added; managing it is
    // people and access.
    case 'app':
      return action === 'app.sent' || action === 'app.withdrawn'
        ? 'added'
        : action === 'app.read' ||
            action === 'app.listed' ||
            action === 'app.looked_up' ||
            action === 'app.link_made'
          ? 'opened'
          : // A document it sent let go of (APP3): the document changed hands.
            action === 'app.unlinked'
            ? 'changed'
            : 'people';
    default:
      return 'vault';
  }
}

/** Said of a line whose words never name who did it (R4): its id stays null. */
const UNNAMED = { named: false } as const;

const quoted = (title: string | null) => (title ? `“${title}”` : 'a document');

/** A document as a line names it: never a sensitive one's title (H1a). */
const docWords = (e: Pick<ActivityEvent, 'object_title' | 'object_sensitive' | 'object_type'>) =>
  e.object_type === 'document' && e.object_sensitive === true
    ? SENSITIVE_IN_WORDS
    : quoted(e.object_title);

/** Why a link's or a request's text wasn't sent (0.9.0-dev.69), after a colon; nothing if not said. */
const linkTextWhy = (reason: unknown): string =>
  reason === 'cap_reached'
    ? ': this month’s texts were all sent'
    : reason === 'not_sent'
      ? ': the phone that sends texts didn’t take it'
      : reason === 'not_set_up'
        ? ': text messages aren’t set up'
        : '';

/**
 * One event as a sentence, or null when this event should not be shown at
 * all. The caller has already decided visibility; this decides sayability.
 */
export function describeEvent(e: ActivityEvent): ActivityLine | null {
  const said = eventWords(e);
  if (!said) return null;
  // The template's word stays here: a line carries its id, or null.
  const line: ActivityLine & { named?: boolean } = { ...said };
  delete line.named;
  return line;
}

/**
 * A line, with whether its template names who did it (R4): `named` is the
 * template's own word, given where it is written. For `describeEvent`, and
 * for the test that holds every template to its word.
 */
export function eventWords(e: ActivityEvent): (ActivityLine & { named: boolean }) | null {
  const who = e.actor ?? (e.actor_label ? capitalise(e.actor_label) : 'Somebody');
  const doc = docWords(e);
  const detail = e.detail ?? {};
  /** A kind of document or a field, by the name it had then (0.5.10). */
  const kind = text(detail.label) ? `“${text(detail.label)}”` : null;
  /** A collection, by the name it has now (0.5.12). */
  const collection = e.collection_name ? `the collection “${e.collection_name}”` : 'a collection';
  // A person's emergency information (0.9.0, H4): only ever these words,
  // never what is on it — theirs, or the person's by name.
  const emergency =
    e.actor_member_id != null && e.actor_member_id === e.object_id
      ? 'their emergency information'
      : `${possessive(personOf(e))} emergency information`;
  /** What a link's line is about: a collection, a person's emergency information, or a document. */
  const linkTo =
    e.object_type === 'collection' ? collection : e.object_type === 'emergency' ? emergency : doc;
  const documentId = e.object_type === 'document' ? e.object_id : null;
  // Who did it, by id (R4): only for a member with a name, where the
  // template says it names them (every template does, but those marked
  // UNNAMED) — and, failing closed, where the words do begin with them, or
  // say them after a colon.
  const wordsName = (said: string) =>
    said.startsWith(`${who} `) ||
    said.startsWith(`${possessive(who)} `) ||
    said.includes(`: ${who} `);
  const line = (
    text: string,
    notable = false,
    how: { named: boolean } = { named: true },
  ): ActivityLine & { named: boolean } => ({
    id: e.id,
    at: e.at,
    text,
    notable,
    document_id: documentId,
    actor_member_id:
      how.named && e.actor != null && e.actor_member_id != null && wordsName(text)
        ? e.actor_member_id
        : null,
    kind: activityKind(e.action),
    named: how.named,
  });
  /**
   * What a connected app did: as the person it acts as, "via" it — or, for
   * an app acting as itself (APP8), the app alone, naming no person as the
   * doer ("Acme Money sent a file to Sara’s Inbox").
   */
  const byApp = (what: string, notable = false) =>
    detail.as_itself === true
      ? line(`${appOf(detail)} ${what}`, notable, UNNAMED)
      : line(`${who} via ${appOf(detail)} ${what}`, notable);

  switch (e.action) {
    // ------------------------------------------------------- documents
    case 'document.created':
      // Filed without anybody looking, from what a connected app sent
      // (0.9.0, APP4): it was nobody's doing, so the line names nobody.
      return detail.auto === true && text(detail.app)
        ? line(`Filed automatically from ${appOf(detail)}: ${doc}`, false, UNNAMED)
        : line(`${who} added ${doc}`);
    case 'document.updated': {
      // 0.9.0 (AIR2): whether it is sensitive, said — made less so is
      // news, as letting more people see it is.
      const c = detail.sensitive;
      const only = Array.isArray(detail.fields) && detail.fields.length === 1;
      if (c === 'yes')
        return only
          ? // Not "marked a sensitive document sensitive" (H1a).
            line(`${who} marked ${e.object_sensitive === true ? 'a document' : doc} sensitive`)
          : line(`${who} edited ${doc} and marked it sensitive`);
      if (c === 'no')
        return only
          ? line(`${who} marked ${doc} not sensitive`, true)
          : line(`${who} edited ${doc} and marked it not sensitive`, true);
      if (c === 'as_kind')
        return only
          ? line(`${who} left whether ${doc} is sensitive to its kind`)
          : line(`${who} edited ${doc} and left whether it is sensitive to its kind`);
      return line(`${who} edited ${doc}`);
    }
    // 5.35: its note written, changed or taken away. The log never holds
    // what a note says, only which of those it was.
    case 'document.notes_changed':
      return detail.change === 'added'
        ? line(`${who} added a note to ${doc}`)
        : detail.change === 'removed'
          ? line(`${who} took the note off ${doc}`)
          : line(`${who} changed the note on ${doc}`);
    // 0.9.0 (T1): a tag renamed, merged or deleted across documents, on
    // each it changed. The log never holds the tag's words.
    case 'document.tags_changed':
      return detail.change === 'merged'
        ? line(`${who} merged two tags on ${doc}`)
        : detail.change === 'removed'
          ? line(`${who} took a tag off ${doc}`)
          : line(`${who} renamed a tag on ${doc}`);
    // 0.9.0: kept, but no longer needed, and needed again. The log never
    // holds why, nor what replaced it: neither is the reader's to be told.
    case 'document.no_longer_needed':
      return line(`${who} marked ${doc} no longer needed`);
    case 'document.needed_again':
      return line(`${who} marked ${doc} needed again`);
    // 0.9.0-dev.105: its renewal under way — the new one applied for and
    // expected by a day — moved on, and ended.
    case 'document.renewal_under_way': {
      const by = calendarDay(detail.expected_on);
      const when = by ? `, expected by ${by}` : '';
      // Put back by an Undo of the dates that ended it (`undone`).
      return detail.undone === true
        ? line(`${who} undid a change, so the renewal of ${doc} is under way again${when}`)
        : line(`${who} marked ${doc} renewal under way${when}`);
    }
    case 'document.renewal_expected_changed': {
      const by = calendarDay(detail.expected_on);
      const when = by ? `, now expected by ${by}` : '';
      return detail.still_waiting === true
        ? line(`${who} is still waiting for the renewal of ${doc}${when}`)
        : line(`${who} changed when the renewal of ${doc} is expected${when}`);
    }
    case 'document.renewal_ended':
      // Ended by itself as its Expires date moved later (a new version's
      // dates used, or an edit), as its kind became one that does not expire,
      // by hand, or with the paper no longer needed.
      return detail.why === 'stopped'
        ? line(`${who} said the renewal of ${doc} is not under way`)
        : detail.why === 'no_longer_needed'
          ? line(`${who} ended the renewal of ${doc}: it is no longer needed`)
          : detail.why === 'kind'
            ? line(`${who} ended the renewal of ${doc}: it’s no longer a paper that expires`)
            : line(`${who} ended the renewal of ${doc}: its Expires date moved later`);
    case 'document.version_added':
      // The first file of one filed automatically from an app (APP4): its
      // line says so already, and nobody uploaded anything.
      if (detail.auto === true && text(detail.app)) return null;
      return line(`${who} uploaded a new copy of ${doc}`);
    // 0.8.0 (S1): a copy added from a batch, taken back within its minutes.
    case 'batch.version_undone':
      return line(`${who} took back the new copy of ${doc}`);
    // A connected app's download (APP2): as the person it acts as, "via" it.
    case 'document.downloaded':
      return text(detail.app) ? byApp(`downloaded ${doc}`) : line(`${who} downloaded ${doc}`);
    // Every page fetched is audited; the log folds a sitting into one line.
    // A connected app's link opened (APP3): as the person it acts as, "via" it.
    case 'document.viewed':
      return text(detail.app) ? byApp(`opened ${doc}`) : line(`${who} looked at ${doc}`);
    // A phone keeping Essentials (0.4.13): filled once per version, and
    // what was opened on it, reported when it next had a connection.
    case 'document.cached_offline':
      return line(`${possessive(who)} phone kept ${doc} for offline use`);
    case 'document.opened_offline': {
      const without = detail.online === true ? '' : ' without a connection';
      return detail.mode === 'show'
        ? line(`${who} showed ${doc} from their phone${without}`)
        : line(`${who} opened ${doc} on their phone${without}`);
    }
    // A connected app's delete, as its owner chose (APP3): "via" it.
    case 'document.deleted':
      return text(detail.app)
        ? byApp(`moved ${doc} to the Trash`)
        : line(`${who} moved ${doc} to the Trash`);
    case 'document.restored':
      // 5.24: bringing it back is how whoever filed it keeps it.
      return detail.cancelled_purge === true
        ? line(`${who} took ${doc} out of the Trash, so it will not be removed for good`, true)
        : line(`${who} took ${doc} out of the Trash`);
    // 5.24: an owner asked to remove somebody else's document for good; who
    // filed it may bring it back for 24 hours.
    case 'document.purge_requested':
      return line(`${who} asked to remove ${doc} for good`, true);
    // 5.24: removed for good. The line carries no title, and the document
    // has no row to name it by: only whoever could see it is shown it (its
    // tombstone says who), and there is nowhere for it to go.
    case 'document.purged':
      return { ...line(`${who} removed a document for good`, true), document_id: null };
    case 'document.visibility_changed': {
      const to = text(detail.to);
      const words =
        to === 'private'
          ? 'only they can see'
          : to === 'adults'
            ? 'only the adults can see'
            : 'everyone in the family can see';
      return line(`${who} made ${doc} something ${words}`, to === 'private');
    }

    // ------------------------------------------- kinds of document (0.5.10)
    // What the family calls its papers is the family's: said to everyone
    // who reads the log, by the name it had when it happened.
    case 'document_type.created':
      return line(
        kind ? `${who} added a kind of document, ${kind}` : `${who} added a kind of document`,
      );
    case 'document_type.updated': {
      const to = text(detail.default_visibility);
      // 0.9.0 (AIR2): Sensitive by default, said; switched off is news.
      if (!to && typeof detail.sensitive_default === 'boolean') {
        const which = kind ? `${kind} documents` : 'documents of a kind';
        return detail.sensitive_default
          ? line(`${who} made ${which} sensitive by default`)
          : line(`${who} made ${which} not sensitive by default`, true);
      }
      if (!to) return line(`${who} changed ${kind ?? 'a kind of document'}`);
      // Who sees the next one filed: letting more people see it is news.
      return line(
        `${who} made new ${kind ? `${kind} documents` : 'documents of a kind'} ${reachWords(to)}`,
        detail.widened === true,
      );
    }
    case 'document_type.archived':
      return detail.builtin === true
        ? line(`${who} stopped offering ${kind ?? 'a kind of document'}`)
        : line(`${who} archived ${kind ?? 'a kind of document'}`);
    case 'document_type.restored':
      return detail.builtin === true
        ? line(`${who} offered ${kind ?? 'a kind of document'} again`)
        : line(`${who} brought back ${kind ?? 'a kind of document'}`);
    case 'document_type.deleted':
      return line(`${who} deleted ${kind ?? 'a kind of document'}`);
    case 'document_attribute.created':
      return line(
        kind
          ? `${who} added ${kind} to the fields a kind of document can ask for`
          : `${who} added a field a kind of document can ask for`,
      );

    // ------------------------------------------ collections of documents (0.5.12)
    // Said only to whoever may see the collection, and a document's line only to
    // whoever may also see the document: one line per document, so none
    // names a document its reader is not given.
    case 'collection.created':
      return line(`${who} made ${collection}`);
    case 'collection.renamed':
      return line(
        e.collection_name
          ? `${who} renamed a collection, now “${e.collection_name}”`
          : `${who} renamed a collection`,
      );
    case 'collection.updated':
      return line(`${who} changed ${collection}`);
    case 'collection.deleted':
      return line(`${who} deleted ${collection}`);
    case 'collection.item_added':
      return line(`${who} added ${doc} to ${collection}`);
    case 'collection.item_removed':
      return line(`${who} took ${doc} out of ${collection}`);
    // Who manages a collection (0.9.0): the person by name, and what they may
    // do besides what every manager may — said only to whoever may see it.
    case 'collection.manager_added':
      return line(
        `${who} made ${e.object_title ?? 'somebody'} a manager of ${collection}${managerPowers(detail)}`,
        true,
      );
    case 'collection.manager_changed':
      return line(
        `${who} changed what ${e.object_title ?? 'somebody'} can do as a manager of ${collection}${managerPowers(detail)}`,
        true,
      );
    case 'collection.manager_removed': {
      const whom = e.object_title ?? 'Somebody';
      if (detail.why === 'audience') {
        return line(`${whom} no longer manages ${collection}: ${who} changed who it is for`, true);
      }
      // Their role moved outside it, or their sign-in went (0.9.0, M1).
      if (detail.why === 'role') {
        return line(`${whom} no longer manages ${collection}: ${who} changed their role`, true);
      }
      if (detail.why === 'sign_in') {
        return line(
          `${whom} no longer manages ${collection}: ${who} took away their sign-in`,
          true,
        );
      }
      return line(`${who} stopped ${e.object_title ?? 'somebody'} managing ${collection}`, true);
    }

    // ---------------------------------------------------------- people
    case 'member.added':
      // A guest (5.34) is never said to be of the family.
      return detail.kind === 'guest'
        ? line(`${who} added ${nameOf(detail, 'display_name')} as a guest from outside the family`)
        : line(`${who} added ${nameOf(detail, 'display_name')} to the family`);
    // A guest who never signed in, removed (the 5.34 review): by the name
    // they had, as the person is gone.
    case 'member.removed':
      return line(
        `${who} removed ${nameOf(detail, 'display_name')}, a guest who never signed in`,
        true,
      );
    // A guest's sign-in renewed (5.34, A28): until when, on the household's clock.
    case 'member.access_renewed': {
      const until = text(detail.access_expires_at);
      return line(
        `${who} renewed the sign-in of ${personOf(e)}${until ? ` until ${dayWords(until, e.timezone, true)}` : ''}`,
        true,
      );
    }
    case 'member.role_changed':
      return line(
        `${who} changed what ${e.object_title ?? 'somebody'} can do: ${roleWords(detail.to)}`,
        true,
      );
    case 'member.stepped_down':
      return line(`${who} stepped down to ${roleWords(detail.to)}`, true);
    case 'member.sign_in_removed':
      return line(`${who} took away ${e.object_title ?? 'somebody'}’s sign-in`, true);
    // A person's photo (5.17c): never the picture, a crop or a file's name.
    case 'member.photo_changed': {
      const own = isOwn(e);
      if (detail.replaced === true) {
        return line(
          own ? `${who} changed their photo` : `${who} changed ${possessive(personOf(e))} photo`,
        );
      }
      return line(own ? `${who} added their photo` : `${who} added a photo of ${personOf(e)}`);
    }
    case 'member.photo_removed':
      return line(
        isOwn(e) ? `${who} removed their photo` : `${who} removed ${possessive(personOf(e))} photo`,
      );
    // A person's details (5.25): which of them changed, never what they
    // were or are. The name the line gives is the one they have now.
    case 'member.updated': {
      const what = detailWords(detail.fields);
      return line(
        isOwn(e)
          ? `${who} changed their ${what}`
          : `${who} changed ${possessive(personOf(e))} ${what}`,
      );
    }
    // Somebody's mobile number (0.9.0, SMS1): added, confirmed by its code,
    // removed. Never the number.
    case 'member.phone_added':
      return line(
        isOwn(e)
          ? `${who} added their mobile number`
          : `${who} added a mobile number for ${personOf(e)}`,
        true,
      );
    case 'member.phone_confirmed':
      return line(
        isOwn(e)
          ? `${who} confirmed their mobile number`
          : `${who} confirmed ${possessive(personOf(e))} mobile number`,
        true,
      );
    case 'member.phone_removed':
      return line(
        isOwn(e)
          ? `${who} removed their mobile number`
          : `${who} removed ${possessive(personOf(e))} mobile number`,
        true,
      );
    // A caregiver for somebody's medical papers (0.9.0, H1b): named, kept,
    // revoked, given up — whom, never a paper. To the owners, the person,
    // the caregiver and whoever did it.
    case 'caregiver.granted': {
      const carer = nameOf(detail, 'caregiver');
      return line(
        isOwn(e)
          ? `${who} let ${carer} see their medical papers`
          : `${who} named ${carer} to see ${possessive(personOf(e))} medical papers`,
        true,
      );
    }
    case 'caregiver.kept':
      return line(
        `${who} kept ${nameOf(detail, 'caregiver')} as someone who can see their medical papers, Only me ones included`,
        true,
      );
    case 'caregiver.revoked': {
      const carer = nameOf(detail, 'caregiver');
      return line(
        isOwn(e)
          ? `${who} stopped ${carer} seeing their medical papers`
          : `${who} stopped ${carer} seeing ${possessive(personOf(e))} medical papers`,
        true,
      );
    }
    case 'caregiver.given_up':
      return line(`${who} stopped seeing ${possessive(personOf(e))} medical papers`, true);
    // Turning 18 (H1b): the one question answered — never which papers, nor
    // how many (the owners read this line too).
    case 'grown_up.answered': {
      if (detail.answer === 'only_me') {
        return line(`${who} made their medical papers Only me`, true);
      }
      return line(
        isOwn(e)
          ? `${who} kept their medical papers visible to the family`
          : `${who} kept ${possessive(personOf(e))} medical papers visible to the family, as they asked`,
        true,
      );
    }
    // An owner's look at somebody's sign-in (5.25): news, to the owners and
    // to them, and never what the card said.
    case 'member.account_viewed':
      return line(
        isOwn(e)
          ? `${who} looked at their own sign-in`
          : `${who} looked at ${possessive(personOf(e))} sign-in`,
        true,
      );
    // A person's emergency information (0.9.0, H4): that it changed, and who
    // can see it — never a word of what is on it (H2), to the owners, the
    // person and whoever did it.
    case 'emergency.updated':
      return line(`${who} updated ${emergency}`);
    case 'emergency.audience_changed':
      return line(`${who} changed who can see ${emergency}`, true);
    // A person's identity details (5.26): never a value, and never which
    // fields to anybody but the owners, the person and whoever did it.
    case 'identity.viewed':
      return line(
        isOwn(e)
          ? `${who} looked at their own identity details`
          : `${who} looked at ${possessive(personOf(e))} identity details`,
      );
    case 'identity.revealed': {
      const n = Array.isArray(detail.keys) ? detail.keys.length : 0;
      const what = n === 1 ? 'one' : n > 1 ? String(n) : 'some';
      // A38: the person sees each time somebody else shows their numbers.
      return isOwn(e)
        ? line(`${who} showed ${what} of their own identity numbers`)
        : line(`${who} showed ${what} of ${possessive(personOf(e))} identity numbers`, true);
    }
    case 'identity.updated': {
      const onlyMe = detail.part === 'only_me' ? ' Only me' : '';
      return line(
        isOwn(e)
          ? `${who} changed their own${onlyMe} identity details`
          : `${who} changed ${possessive(personOf(e))} identity details`,
      );
    }
    // Whether the household's Only me documents can be shared outside the
    // family (5.41): that, and nothing of anybody's links (F3).
    case 'household.only_me_sharing_changed':
      return line(
        `${who} turned ${detail.only_me_shareable === true ? 'on' : 'off'} sharing Only me documents outside the family`,
        true,
      );
    // The family's time zone (0.9.0, TZ): chosen by an owner, or cleared
    // back to the server's default, from which to which.
    case 'household.timezone_changed': {
      const zone = (name: unknown, source: unknown) =>
        typeof name !== 'string'
          ? 'another'
          : source === 'server_default'
            ? `the server’s default (${name})`
            : name;
      return line(
        `${who} changed the family’s time zone from ${zone(detail.from, detail.from_source)} to ${zone(detail.to, detail.to_source)}`,
        true,
      );
    }
    // Who sees other people's identity details (A34): wider only after
    // notice, and the line says from when.
    case 'identity.audience_changed': {
      const to = audienceWords(detail.to);
      const until = text(detail.notice_until);
      if (until && to) {
        return line(
          `${who} asked to let ${to} see identity details from ${dayWords(until, e.timezone)}`,
          true,
        );
      }
      const withdrawn = audienceWords(detail.withdrawn);
      if (detail.to === detail.from && withdrawn) {
        return line(`${who} withdrew letting ${withdrawn} see identity details`, true);
      }
      return to
        ? line(`${who} made identity details visible to ${to} only`, true)
        : line(`${who} changed who can see identity details`, true);
    }
    // A sign-in locked by an owner, and unlocked, or turned back on after a
    // restore (5.28): to the owners, the person and whoever did it, nobody
    // else — never the note the owner wrote.
    case 'member.locked': {
      const until = text(detail.until);
      const end = until ? ` until ${dayWords(until, e.timezone)}` : '';
      const links = detail.end_links === true ? ', and ended their links for good' : '';
      return line(`${who} locked ${possessive(personOf(e))} sign-in${end}${links}`, true);
    }
    // A password reset an owner started (5.29): which way it went, never a
    // link — to the owners, the person and whoever did it, nobody else.
    case 'member.reset_started': {
      const whose = possessive(personOf(e));
      // 0.9.0-dev.104: and said they lost their phone, so the link asks for
      // no code by text.
      const stopped =
        (detail.stop_now === true ? ', and stopped their password now' : '') +
        (detail.lost_phone === true
          ? ', saying they lost their phone, so it asks for no code by text'
          : '');
      if (detail.path === 'mail') {
        return line(`${who} sent ${whose} sign-in address a password reset${stopped}`, true);
      }
      if (detail.path === 'handover') {
        return line(`${who} made a one-time link to reset ${whose} password${stopped}`, true);
      }
      return line(
        `${who} asked for ${whose} password to be reset by whoever runs the vault${stopped}`,
        true,
      );
    }
    case 'member.unlocked':
      return detail.reason === 'restored'
        ? line(`${who} turned ${possessive(personOf(e))} sign-in back on after the restore`, true)
        : line(`${who} unlocked ${possessive(personOf(e))} sign-in`, true);
    // Signed out everywhere by an owner (5.30, A53), and what a change of
    // role ended besides the role: to the owners, the person and whoever
    // did it, nobody else.
    case 'member.signed_out_everywhere':
      return isOwn(e)
        ? line(`${who} signed out of every other device`, true)
        : line(`${who} signed ${personOf(e)} out everywhere`, true);
    // One's own role changes only by stepping down.
    case 'member.offline_ended':
      return isOwn(e)
        ? line(`${who} stepped down, so their phone stops keeping Essentials`)
        : line(
            `${who} changed ${possessive(personOf(e))} role, so their phone stops keeping Essentials`,
          );
    case 'member.requests_closed': {
      const n = typeof detail.requests === 'number' ? detail.requests : 0;
      const what = n === 1 ? 'request' : n > 1 ? `${n} requests` : 'requests';
      return isOwn(e)
        ? line(`${who} stepped down, so their ${what} to send documents closed`)
        : line(
            `${who} changed ${possessive(personOf(e))} role, so their ${what} to send documents closed`,
          );
    }
    // A computer that sends scans (0.8.0, D1): paired, and its key revoked
    // — by its person, an owner, or the vault as a sign-in went or a role
    // that cannot add came. To the owners, the person and whoever did it.
    // Its name is its person's own words; never anything it sent.
    case 'computer.paired': {
      const name = text(detail.name);
      return line(
        name
          ? `${who} paired a computer to send scans: “${name}”`
          : `${who} paired a computer to send scans`,
        true,
      );
    }
    case 'computer.revoked': {
      const name = text(detail.name);
      const it = name ? `computer “${name}”` : 'computer';
      switch (detail.reason) {
        case 'sign_in_removed':
          return line(
            `${who} took ${possessive(personOf(e))} sign-in away, so their ${it} can no longer send scans`,
          );
        case 'cannot_add':
          return isOwn(e)
            ? line(`${who} stepped down, so their ${it} can no longer send scans`)
            : line(
                `${who} changed ${possessive(personOf(e))} role, so their ${it} can no longer send scans`,
              );
        // The emergency controls (the D1 review, F2).
        case 'signed_out':
          return isOwn(e)
            ? line(`${who} signed out everywhere, so their ${it} can no longer send scans`, true)
            : line(
                `${who} signed ${personOf(e)} out everywhere, so their ${it} can no longer send scans`,
                true,
              );
        case 'owner_stopped':
          return line(
            `${who} stopped ${possessive(personOf(e))} password, so their ${it} can no longer send scans`,
            true,
          );
        case 'password_changed':
          return line(
            `${who} changed their password, so their ${it} can no longer send scans`,
            true,
          );
        case 'owner':
          return line(`${who} removed ${possessive(personOf(e))} ${it}`, true);
        default:
          return line(`${who} removed their ${it}`, true);
      }
    }
    // A connected app (0.9.0, APP1): connected, turned on, changed,
    // its keys, paused, removed; and what it did, as the person it acts as
    // "via" the app. To the owners, that person and whoever did it. Never a
    // document's name, an amount or anything it sent.
    // Into the Inbox of the person it is about (APP5), when that is not
    // the app's own person: "… sent a file to Sarah’s Inbox".
    // An app acting as itself (APP8): the app alone, never a person.
    case 'app.sent':
      return byApp(`sent a file to ${inboxOf(e)}`);
    // What it read (APP2): one document's details, that document's line;
    // and its looking up documents, once an hour.
    case 'app.read':
      return byApp(`read the details of ${doc}`);
    // A document handed it in a list or its feed (0.9.0-dev.101): that
    // document's line, once a day. The lines of one answer fold into one in
    // the household's log ("Acme Money listed 12 documents").
    case 'app.listed':
      return byApp(`listed ${doc}`);
    case 'app.looked_up':
      return byApp('looked up documents');
    // A link it made to one document (0.9.0-dev.77): that document's line,
    // so its people see it whether or not the link is ever opened.
    case 'app.link_made':
      return byApp(
        detail.link === 'download'
          ? `made a link to download ${doc}`
          : `made a link to view ${doc}`,
      );
    case 'app.withdrawn':
      return byApp(`took back a file it sent to ${inboxOf(e)}`);
    // A document it sent, let go of (APP3): it stays in the vault.
    case 'app.unlinked':
      return byApp(`let go of ${doc}; it is still in the vault`);
    case 'app.checked':
      return byApp('checked on files it sent');
    case 'app.connected':
      return line(
        detail.acts_as === 'app'
          ? `${who} connected ${appOf(detail)}, acting as itself`
          : isOwn(e)
            ? `${who} connected ${appOf(detail)}, acting as themselves`
            : `${who} connected ${appOf(detail)}, acting as ${personOf(e)}`,
        true,
      );
    // An app acting as itself with nobody who can review what it sends
    // (APP8): the owners are told once to choose somebody.
    case 'app.reviewer_needed':
      return line(
        `${appOf(detail)} needs somebody to review what it sends: choose who in Settings → Connected apps`,
        true,
        UNNAMED,
      );
    case 'app.approved':
      return line(`${who} turned on ${appOf(detail)}, which acts as them`, true);
    case 'app.changed':
      return detail.approval === 'asked_again'
        ? line(
            `${who} changed what ${appOf(detail)} may do, so ${personOf(e)} must turn it on again`,
            true,
          )
        : line(`${who} changed what ${appOf(detail)} may do`);
    // Its API keys (APP6): generated and revoked by an owner; and the
    // vault's own notices, 14 days before one expires and once it has —
    // nobody did those. Never a secret; the client ID names which key.
    case 'app.key_added':
      return detail.approval === 'asked_again'
        ? line(
            `${who} generated an API key for ${appOf(detail)}, so ${personOf(e)} must turn it on again`,
            true,
          )
        : line(`${who} generated an API key for ${appOf(detail)}`, true);
    case 'app.key_retired':
      // Generated by somebody for an app acting as itself (APP8), revoked as
      // they left, stopped being an owner or were stopped.
      return detail.reason === 'creator'
        ? line(
            `An API key of ${appOf(detail)} that ${personOf(e)} generated was revoked with them`,
            true,
            UNNAMED,
          )
        : line(`${who} revoked an API key of ${appOf(detail)}`, true);
    case 'app.key_expiring': {
      const until = text(detail.expires_at);
      return line(
        `An API key of ${appOf(detail)} expires${until ? ` on ${dayWords(until, e.timezone, true)}` : ' soon'}`,
        true,
        UNNAMED,
      );
    }
    case 'app.key_expired':
      return line(`An API key of ${appOf(detail)} has expired`, true, UNNAMED);
    // Unusual use (0.9.0-dev.72): a key used from a network it never was
    // before, and a day far past the app's usual. Nobody did either; the
    // owners were emailed.
    case 'app.key_new_network':
      return line(`An API key of ${appOf(detail)} was used from a new network`, true, UNNAMED);
    case 'app.busy_day':
      return line(`${appOf(detail)} made many more requests than usual today`, true, UNNAMED);
    case 'app.paused':
      return line(`${who} paused ${appOf(detail)}`, true);
    case 'app.resumed':
      return line(
        detail.after === 'restored'
          ? `${who} turned ${appOf(detail)} back on after the restore`
          : `${who} turned ${appOf(detail)} back on`,
        true,
      );
    case 'app.revoked': {
      // An app acting as itself that this person connected (APP8): removed
      // with them, as it no longer acts as anybody.
      const app =
        detail.creator === true ? `${appOf(detail)}, which they connected,` : appOf(detail);
      if (detail.creator === true) {
        switch (detail.reason) {
          case 'sign_in_removed':
            return line(
              `${who} took ${possessive(personOf(e))} sign-in away, so ${app} was removed`,
              true,
            );
          case 'cannot_act':
            return isOwn(e)
              ? line(`${who} stepped down, so ${app} was removed`, true)
              : line(`${who} changed ${possessive(personOf(e))} role, so ${app} was removed`, true);
        }
      }
      switch (detail.reason) {
        case 'sign_in_removed':
          return line(
            `${who} took ${possessive(personOf(e))} sign-in away, so ${app} can no longer act as them`,
            true,
          );
        case 'cannot_act':
          return isOwn(e)
            ? line(`${who} stepped down, so ${app} can no longer act as them`, true)
            : line(
                `${who} changed ${possessive(personOf(e))} role, so ${app} can no longer act as them`,
                true,
              );
        case 'signed_out':
          return isOwn(e)
            ? line(`${who} signed out everywhere, so ${app} was removed`, true)
            : line(`${who} signed ${personOf(e)} out everywhere, so ${app} was removed`, true);
        case 'owner_stopped':
          return line(
            `${who} stopped ${possessive(personOf(e))} password, so ${app} was removed`,
            true,
          );
        default:
          return line(`${who} removed ${app}`, true);
      }
    }
    case 'app.refused_today': {
      const why = APP_REFUSAL_SHORT[text(detail.code)];
      return line(
        `Requests from ${appOf(detail)} were refused today${why ? ` (${why})` : ''}`,
        true,
        UNNAMED,
      );
    }
    // What a viewer can see, limited by an owner (5.33): to the owners, the
    // person and whoever did it. Never what it gives — whose, which kinds,
    // which collections — only that it was made, changed or taken off.
    case 'access.restricted': {
      const until = text(detail.expires_at);
      const end = until ? ` until ${dayWords(until, e.timezone)}` : '';
      const adults = detail.include_adults_only === true ? ' (Adults only documents included)' : '';
      const how = detail.via === 'invitation' ? ', as they accepted their invitation' : '';
      return line(`${who} limited what ${personOf(e)} can see${end}${adults}${how}`, true);
    }
    case 'access.changed':
      return detail.reconfirmed === true && detail.changed !== true
        ? line(`${who} confirmed what ${personOf(e)} can see`, true)
        : line(`${who} changed what ${personOf(e)} can see`, true);
    case 'access.removed':
      return line(`${who} took the limits off what ${personOf(e)} can see`, true);
    case 'member.deceased':
      return detail.deceased === true
        ? line(`${who} recorded that ${personOf(e)} has passed away`, true)
        : line(`${who} took back the record that ${personOf(e)} has passed away`, true);
    case 'invitation.created': {
      // A guest's (5.34): from outside the family, until a day.
      if (detail.kind === 'guest') {
        const until = text(detail.access_expires_at);
        return line(
          `${who} invited ${nameOf(detail, 'email')} to sign in as a guest${until ? ` until ${dayWords(until, e.timezone, true)}` : ''}`,
          true,
        );
      }
      return line(`${who} invited ${nameOf(detail, 'email')} to sign in`, true);
    }
    case 'invitation.accepted':
      return line(
        `${nameOf(detail, 'email')} accepted their invitation and can now sign in`,
        true,
        UNNAMED,
      );
    case 'invitation.revoked':
      return line(`${who} cancelled the invitation to ${nameOf(detail, 'email')}`);

    // ------------------------------------------------------- ownership
    case 'owner_change.requested':
      return line(`${who} asked for an owner’s role to be taken away`, true);
    case 'owner_change.refused':
      return line(`${who} refused to stop being an owner`, true);
    case 'owner_change.withdrawn':
      return line(`${who} withdrew a request about an owner’s role`);

    // ---------------------------------------------------------- shares
    // 5.19: a link to a collection is a line about the collection, said
    // only to whoever may see it, by its name now and never with how many
    // documents went; each document's download or look is a line about
    // that document, as for any link.
    case 'share.created': {
      const to = linkTo;
      const follows =
        e.object_type === 'collection' && detail.follow_collection === true
          ? ', which keeps up with it'
          : '';
      return line(
        `${who} made a ${detail.permission === 'view' ? 'view-only ' : ''}link to ${to}${text(detail.recipient_label) ? ` for ${text(detail.recipient_label)}` : ''}${follows}`,
        true,
      );
    }
    case 'share.opened':
      return line(`${who} opened ${linkTo}`);
    // 5.19: put in a collection whose link keeps up with it, so sent out too.
    case 'share.followed':
      return line(
        `${who} put ${doc} in ${collection}, and a link that keeps up with it sent it outside the family`,
        true,
      );
    // 0.9.0 (H1a): made sensitive, and taken out of a collection's link
    // at its editor's word; the rest of the collection still goes.
    case 'share.left_out':
      return line(
        `${who} took ${doc} out of a link to ${collection}, so it no longer goes outside the family`,
        true,
      );
    case 'share.downloaded':
      return line(`${who} downloaded ${doc}`);
    // 5.18: a view-only link's pages, looked at; once a session, as a download is.
    case 'share.viewed':
      return line(`${who} looked at the pages of ${doc}`);
    case 'share.revoked': {
      const to = linkTo;
      // 5.19: a collection deleted, or made Only me, ends its links.
      if (detail.why === 'collection_deleted') {
        return line(`A link to ${to} stopped working: ${who} deleted the collection`);
      }
      if (detail.why === 'collection_only_me') {
        return line(`A link to ${to} stopped working: ${who} made the collection Only me`);
      }
      return line(`${who} took back a link to ${to}`);
    }
    // 0.5.14: the tenth wrong PIN, written down once; the tries before it
    // are counted, never logged. Since 5.20 a password or a code counts
    // against the same ten.
    case 'share.locked':
      return line(
        `A link to ${linkTo} stopped working: its PIN, password or code was wrong ten times`,
        true,
        UNNAMED,
      );
    // 5.20: a code emailed for a link, to the address its sharer typed,
    // which the log has only masked.
    case 'share.code_sent':
      return line(
        `A code to open a link to ${linkTo} was ${detail.by === 'sms' ? 'texted' : 'emailed'}${text(detail.to) ? ` to ${text(detail.to)}` : ''}`,
        false,
        UNNAMED,
      );
    // 0.9.0 (SMS3): a link's code could not be texted — the household's
    // texts not set up, this month's all sent, or the phone didn't take it.
    case 'share.code_not_sent':
      return line(
        `A code to open a link to ${linkTo} couldn’t be texted${text(detail.to) ? ` to ${text(detail.to)}` : ''}: ${
          detail.reason === 'cap_reached'
            ? 'this month’s texts were all sent'
            : detail.reason === 'not_sent'
              ? 'the phone that sends texts didn’t take it'
              : 'text messages aren’t set up'
        }`,
        false,
        UNNAMED,
      );
    case 'share.resumed':
      return line(`${who} turned a link to ${linkTo} back on after a restore`, true);
    // 0.9.0: a link shown again to whoever made it, after confirming it was
    // them. Never the link, nor its PIN or password.
    case 'share.revealed':
      return line(`${who} looked again at the link they made to ${linkTo}`, true);
    // 0.9.0 (LK): a link's properties changed by whoever made it — never
    // its PIN or password; said to reach further when it does.
    case 'share.changed':
      return line(
        `${who} changed ${typeof detail.made_by === 'string' ? 'a link somebody else made' : 'the link they made'} to ${linkTo}${detail.reaches_further === true ? ', so it reaches further' : ''}`,
        true,
      );
    // 0.9.0 (13 Nov 2026): a link emailed to its recipient by the vault —
    // where, masked; never the link, its PIN or password, nor the message.
    case 'share_link.emailed':
      return line(
        `${who} emailed the link to ${linkTo}${text(detail.to) ? ` to ${text(detail.to)}` : ''}`,
        true,
      );
    // 0.9.0-dev.69: a link texted to its recipient by the vault — the
    // number masked; never the link, its PIN or password.
    case 'share_link.texted':
      return line(
        `${who} texted the link to ${linkTo}${text(detail.to) ? ` to ${text(detail.to)}` : ''}`,
        true,
      );
    // The dev.69 review: and the text not sent after all, why in a word.
    case 'share_link.text_not_sent':
      return line(
        `The text of the link to ${linkTo}${text(detail.to) ? ` to ${text(detail.to)}` : ''} wasn’t sent${linkTextWhy(detail.reason)}`,
        false,
        UNNAMED,
      );

    // ---------------------------------- asking to be sent documents (5.21)
    // Shown to whoever reviews the request only; never its title, and
    // never a file's name.
    case 'upload_request.created': {
      const whom = text(detail.recipient_label);
      return line(`${who} asked ${whom || 'somebody outside the family'} to send documents`, true);
    }
    case 'upload_request.revoked':
      return line(`${who} took back a request to send documents`);
    case 'upload_request.opened':
      return line(`${who} opened a request to send documents`);
    case 'upload_request.code_sent':
      return line(
        `A code was sent to ${text(detail.sent_to) || 'the address given'} for a request to send documents`,
        false,
        UNNAMED,
      );
    case 'upload_request.locked':
      return line(
        'A request to send documents stopped working: a PIN, password or code was typed wrong ten times',
        true,
        UNNAMED,
      );
    case 'upload_request.submitted': {
      const n = typeof detail.files === 'number' ? detail.files : 0;
      return line(
        n > 0 ? `${who} sent ${n === 1 ? 'a file' : `${n} files`}` : `${who} sent files`,
        true,
      );
    }
    case 'upload_request.resumed':
      return line(`${who} turned a request to send documents back on after a restore`, true);
    // 0.9.0 (LK): a request shown again to whoever asked, and changed by
    // them — never its link or its password.
    case 'upload_request.revealed':
      return line(`${who} looked again at a request to send documents they made`, true);
    case 'upload_request.changed':
      return line(
        `${who} changed ${typeof detail.made_by === 'string' ? 'a request somebody else made' : 'a request'} to send documents${detail.reaches_further === true ? ', so it reaches further' : ''}`,
        true,
      );
    // 16 Nov 2026: a request emailed by the vault, the address masked.
    case 'upload_request.emailed':
      return line(
        `${who} emailed a request to send documents${text(detail.to) ? ` to ${text(detail.to)}` : ''}`,
        true,
      );
    // 0.9.0-dev.69: and texted, the number masked.
    case 'upload_request.texted':
      return line(
        `${who} texted a request to send documents${text(detail.to) ? ` to ${text(detail.to)}` : ''}`,
        true,
      );
    case 'upload_request.text_not_sent':
      return line(
        `The text of a request to send documents${text(detail.to) ? ` to ${text(detail.to)}` : ''} wasn’t sent${linkTextWhy(detail.reason)}`,
        false,
        UNNAMED,
      );
    case 'upload_request.closed':
      return line(
        'A request to send documents was closed: whoever asked can no longer ask for documents',
        false,
        UNNAMED,
      );

    // --------------------------------------- what came in, looked at (5.23)
    // Shown to whoever reviews the request only, as its own lines are;
    // whom it was from in the family's words, never a file's name.
    case 'incoming.accepted':
      return line(`${who} filed a document ${sentBy(detail)}`, true);
    case 'incoming.rejected':
      return line(`${who} refused a file ${sentBy(detail)}`);
    case 'incoming.downloaded':
      return line(`${who} saved a copy of a file ${sentBy(detail)}, to look at it`);
    case 'incoming.purged': {
      const n = typeof detail.files === 'number' ? detail.files : 0;
      return line(
        `${n === 1 ? 'A file' : `${n || 'Some'} files`} ${sentBy(detail)} ${n === 1 ? 'was' : 'were'} removed: nobody filed ${n === 1 ? 'it' : 'them'} within 30 days`,
        false,
        UNNAMED,
      );
    }
    case 'incoming.moved': {
      const n = typeof detail.files === 'number' ? detail.files : 0;
      return line(
        `${n === 1 ? 'A file' : `${n || 'Some'} files`} ${sentBy(detail)} ${n === 1 ? 'was' : 'were'} given to the owners to look at: whoever asked for ${n === 1 ? 'it' : 'them'} can no longer`,
        true,
        UNNAMED,
      );
    }

    // ------------------------------------------------------- the vault
    case 'household.created':
      return line(`${who} set up the vault`);
    case 'household.profile_updated':
      return line(`${who} changed the household details`);
    case 'vault.added':
      return line(`${who} added somewhere new to keep the files`, true);
    case 'vault.activated':
      return line(`${who} changed where the files are kept`, true);
    case 'vault.removed':
      return line(`${who} removed a place files were kept`, true);
    case 'notifications.smtp_saved':
      return line(`${who} changed how the vault sends email`);
    // The scanner folder (S3): on, and whose Inbox it fills; or off.
    case 'watch_folder.changed':
      return detail.enabled === true
        ? line(`${who} set the scanner folder to fill ${possessive(personOf(e))} Inbox`, true)
        : line(`${who} turned off the scanner folder`, true);
    // The vault's reading model on or off (0.9.0, R2).
    case 'household.reading_model_changed':
      return line(
        `${who} turned ${detail.reading_model === true ? 'on' : 'off'} the vault’s reading model`,
        true,
      );
    // The local AI reader on or off for the household (0.9.0, R4).
    case 'household.local_ai_changed':
      return line(`${who} turned ${detail.local_ai === true ? 'on' : 'off'} the local AI`, true);
    // How notifications and email name documents (0.9.0, H2), from which
    // choice to which, in Settings' own words.
    case 'household.neutral_wording_changed': {
      const words = (v: unknown) =>
        (NEUTRAL_WORDINGS as readonly unknown[]).includes(v)
          ? NEUTRAL_WORDING_WORDS[v as NeutralWording].label
          : 'another choice';
      return line(
        `${who} changed neutral wording in notifications and email from ${words(detail.was)} to ${words(detail.neutral_wording)}`,
        true,
      );
    }
    // When the vault locks itself in a browser left unused (0.9.0-dev.87),
    // chosen by an owner for the family.
    case 'household.auto_lock_changed': {
      const was = isAutoLockMinutes(detail.was)
        ? ` (it was ${autoLockSpan(detail.was)})`
        : detail.was === null
          ? ' (it was Off)'
          : '';
      return isAutoLockMinutes(detail.minutes)
        ? line(
            `${who} set the vault to lock itself in a browser after ${autoLockSpan(detail.minutes)} away${was}`,
            true,
          )
        : line(`${who} turned off the vault locking itself in a browser after a while away`, true);
    }
    // The household's "Same as" list of issuers (0.9.0-dev.91): which two,
    // each by its name on the reader's own papers (the vault puts it in as
    // the line is read); one the reader can read no paper of is never named.
    case 'issuer.joined':
      return line(
        `${who} said ${issuerWords(detail.issuer)} is the same issuer as ${issuerWords(detail.same_as)}`,
      );
    case 'issuer.separated':
      return line(
        `${who} separated ${issuerWords(detail.issuer)} from ${issuerWords(detail.same_as)}`,
      );
    // How long ended links and requests are kept (0.9.0, RQ), from which
    // choice to which.
    case 'household.ended_sharing_changed': {
      const words = (v: unknown) =>
        v === null
          ? 'never removed'
          : (ENDED_SHARING_DAYS as readonly unknown[]).includes(v)
            ? `removed after ${endedSharingSpan(v as EndedSharingDays)}`
            : 'another choice';
      return line(
        `${who} changed ended links and requests from ${words(detail.was)} to ${words(detail.days)}`,
        true,
      );
    }
    // The household's password rules, as an owner set them: what they are
    // now, the length and the mix as a password field's hint says them.
    case 'household.password_rules_changed': {
      const rules = passwordRulesOf(detail);
      const length = passwordLengthWords(rules).replace(/^A/, 'a');
      return line(
        `${who} changed the password rules: ${length}; common passwords ${rules.refuse_common ? 'refused' : 'allowed'}`,
        true,
      );
    }
    // Whether every adult must have two-step sign-in (0.9.0), on or off.
    case 'household.two_step_changed':
      return line(
        detail.adults === true
          ? `${who} asked every adult to use two-step sign-in`
          : `${who} stopped asking every adult to use two-step sign-in`,
        true,
      );
    // Whether security questions may stand in for a lost second step
    // (0.9.0-dev.104), on or off.
    case 'household.security_questions_changed':
      return line(
        detail.on === true
          ? `${who} turned security questions on for the family`
          : `${who} turned security questions off for the family`,
        true,
      );
    // The AI reader set in Settings, changed, removed or tested (0.9.0,
    // AIR1): which kind and where it runs — never its address, its key, or
    // anything it said.
    case 'ai_reader.changed':
      return detail.removed === true
        ? line(`${who} removed the AI reader set in Settings`, true)
        : line(
            `${who} changed the AI reader${
              detail.runs_at === 'cloud'
                ? ', a cloud service'
                : detail.runs_at === 'own_network'
                  ? ', on your own network'
                  : ''
            }`,
            true,
          );
    case 'ai_reader.tested':
      return detail.ok === true
        ? line(`${who} tested the AI reader, and it answered`, true)
        : line(`${who} tested the AI reader, and it did not answer`, true);
    // "Also send sensitive papers" to a cloud AI reader (0.9.0, AIR3); or
    // turned off by the vault as the reader changed.
    case 'ai_reader.send_sensitive_changed':
      return detail.send_sensitive === true
        ? line(`${who} turned on sending sensitive papers to the AI reader`, true)
        : detail.reader_changed === true
          ? line(`${who} changed the AI reader, so sensitive papers are no longer sent to it`, true)
          : line(`${who} turned off sending sensitive papers to the AI reader`, true);
    // Which folder the scanner folder is, and how long scans are kept (0.9.0, O1).
    case 'watch_folder.folder_changed':
      return line(
        `${who} changed which folder the scanner saves into, or how long scans are kept`,
        true,
      );
    // Email in (S4): on or off.
    case 'mail_in.changed':
      return detail.enabled === true
        ? line(`${who} turned on email in`, true)
        : line(`${who} turned off email in`, true);
    // The household mailbox set up in Settings, or taken away (0.9.0, O1).
    case 'mail_in.mailbox_saved':
      return line(`${who} changed the household mailbox email in checks`, true);
    case 'mail_in.mailbox_removed':
      return line(`${who} went back to the server’s own household mailbox for email in`, true);
    // The household's SMS Gate (0.9.0, SMS1): set up, tested, taken away.
    case 'sms.settings_saved':
      return line(`${who} changed how the vault sends text messages`, true);
    case 'sms.settings_tested':
      return detail.ok === true
        ? line(`${who} sent a test text, and it went`, true)
        : line(`${who} sent a test text, and it did not go`, true);
    case 'sms.settings_removed':
      return line(`${who} turned off text messages`, true);
    // Where the nightly backups are copied (0.9.0-dev.76): saved, tested,
    // turned on or off, forgotten — never the address, the bucket or a key.
    case 'backup.offsite_saved':
      return line(`${who} changed where backups are copied off-site`, true);
    case 'backup.offsite_tested':
      return detail.ok === true
        ? line(`${who} tested the off-site backup copy, and it went`, true)
        : line(`${who} tested the off-site backup copy, and it did not go`, true);
    case 'backup.offsite_changed':
      return detail.enabled === true
        ? line(`${who} turned on the off-site backup copy`, true)
        : line(`${who} turned off the off-site backup copy`, true);
    case 'backup.offsite_removed':
      return line(`${who} stopped copying backups off-site`, true);
    case 'export.requested':
      return line(`${who} asked for a copy of everything`, true);
    case 'export.downloaded':
      return line(`${who} downloaded a copy of everything`, true);
    // 0.9.0-dev.82: the activity log downloaded as a spreadsheet — never
    // how many lines, nor which filters: those are what the reader was shown.
    // One document's lines are that document's line.
    case 'audit.exported':
      return e.object_type === 'document'
        ? line(`${who} downloaded the activity of ${doc} as a spreadsheet`)
        : line(`${who} downloaded the activity log as a spreadsheet`);

    // ---------------------------------------------------- signing in
    case 'auth.signed_in':
      return line(`${who} signed in`);
    case 'auth.session_revoked':
      return line(`${who} signed a device out`);
    // 0.9.0: every other device of theirs signed out at once.
    case 'auth.signed_out_others':
      return line(`${who} signed out their other devices`, true);
    // 0.9.0-dev.86: the vault locked in one browser, and unlocked with a
    // credential given again — never which.
    case 'session.locked':
      return line(`${who} locked the vault in one browser`);
    case 'session.unlocked':
      return line(`${who} unlocked the vault in one browser`);
    // 0.9.0-dev.87: a browser left unused for the time in effect, locked by
    // the vault — the time, never which browser.
    case 'session.locked_away': {
      const minutes = detail.minutes;
      return line(
        isAutoLockMinutes(minutes)
          ? `${who} was away for ${autoLockSpan(minutes)} or more, so the vault locked itself in one browser`
          : `${who} was away for a while, so the vault locked itself in one browser`,
      );
    }
    // Their own time for it, shorter than the family's, or the family's again.
    case 'session.auto_lock_changed':
      return isAutoLockMinutes(detail.minutes)
        ? line(
            `${who} chose to have the vault lock itself after ${autoLockSpan(detail.minutes)} away in their browsers`,
          )
        : line(`${who} chose the family’s time for the vault to lock itself in their browsers`);
    // 0.9.0: a failed try at signing in to somebody's account, or at
    // confirming it's them: which step, and whether signing in now waits —
    // never what was typed, nor the address. Whoever tried is not named:
    // it may not have been them.
    case 'auth.sign_in_failed': {
      const why =
        detail.step === 'code'
          ? 'the code didn’t match'
          : detail.step === 'passkey'
            ? 'the passkey wasn’t accepted'
            : detail.step === 'recovery_code'
              ? 'the recovery code didn’t match'
              : detail.step === 'questions'
                ? 'the answers to the security questions weren’t right'
                : 'the password was wrong';
      const minutes = typeof detail.paused_minutes === 'number' ? detail.paused_minutes : null;
      const waits =
        minutes === null
          ? ''
          : `, so signing in waits ${minutes === 1 ? 'a minute' : `${minutes} minutes`}`;
      return line(
        detail.at === 'step_up'
          ? `Confirming it’s them failed in ${possessive(who)} session: ${why}${waits}`
          : `A sign-in to ${possessive(who)} account failed: ${why}${waits}`,
        true,
        UNNAMED,
      );
    }
    case 'auth.totp_enabled':
      return line(`${who} switched on two-step sign-in`, true);
    case 'auth.totp_disabled':
      return line(`${who} switched off two-step sign-in`, true);
    // 0.9.0-dev.104: a sign-in or a reset refused because its code by text
    // couldn't be sent, and why in a word — never the number. Whoever tried
    // is not named: it may not have been them.
    case 'auth.text_code_refused':
      return line(
        `${detail.at === 'reset' ? `A password reset of ${possessive(who)} account` : `A sign-in to ${possessive(who)} account`} was refused, because the code by text couldn’t be sent: ${
          detail.why === 'cap_reached'
            ? 'this month’s texts were all sent'
            : detail.why === 'not_sent'
              ? 'the phone that sends texts didn’t take it'
              : detail.why === 'no_number'
                ? 'their mobile number wasn’t confirmed'
                : 'text messages weren’t working'
        }`,
        true,
        UNNAMED,
      );
    // 0.9.0-dev.104: recovery codes made (a new set replaces the old), one
    // used in place of a lost second step, and security questions set,
    // changed, removed or answered — never a code, a question or an answer.
    case 'auth.recovery_codes_made':
      return line(
        detail.replaced === true
          ? `${who} made new recovery codes, and the old ones stopped working`
          : `${who} made recovery codes`,
        true,
      );
    case 'auth.recovery_code_used':
      return line(
        `${who} used a recovery code ${detail.at === 'reset' ? 'to reset their password' : 'to sign in and set a new password'}, so their two-step sign-in was taken away and every other device signed out`,
        true,
      );
    case 'auth.security_questions_set':
      return line(
        detail.changed === true
          ? `${who} changed their security questions`
          : `${who} set security questions`,
        true,
      );
    case 'auth.security_questions_removed':
      return line(`${who} removed their security questions`, true);
    case 'auth.security_questions_used':
      return line(
        `${who} answered their security questions ${detail.at === 'reset' ? 'to reset their password' : 'to sign in and set a new password'}, so their two-step sign-in was taken away and every other device signed out`,
        true,
      );
    // 0.9.0 (SMS3): whether a reset and a sign-in ask for a code by text.
    case 'auth.text_codes_changed':
      return line(
        `${who} changed when they’re asked for a code by text: ${
          detail.sign_in === true ? 'at sign-in' : 'not at sign-in'
        }, ${detail.reset === true ? 'and when their password is reset' : 'nor when their password is reset'}`,
        true,
      );
    case 'credential.passkey_added':
      return line(`${who} added a passkey`, true);
    case 'credential.passkey_removed':
      return line(`${who} removed a passkey`, true);

    // Everything else — step-ups, reminder housekeeping, suggestions
    // being dismissed — is real and audited, and is not news. The chain
    // keeps them; this list does not.
    default:
      return null;
  }
}

/** Page views this close together are one sitting with a document, and one line. */
export const SITTING_MS = 10 * 60 * 1000;

/**
 * Files a connected app sent this close together are one line (APP2):
 * "Ahmed via Acme Money sent 12 files to their Inbox".
 */
export const APP_SENT_FOLD_MS = 60 * 60 * 1000;

/**
 * Events, newest first, as the lines a person reads (0.4.12). Every page
 * fetched is audited, and paging through a passport is not five things
 * that happened: the views of one document by one person, each within ten
 * minutes of the next and with nothing shown in between, are one line —
 * the most recent, since the list reads from now backwards.
 */
export function describeEvents(events: ActivityEvent[]): ActivityLine[] {
  return describeEventSpans(events).map((s) => s.line);
}

/**
 * The lines `describeEvents` makes, each with the id of the oldest event it
 * says (0.9.0, DA): a sitting's last look, or the line's own event. A list
 * that pages by the lines it shows carries on from there, never from an
 * event that made no line.
 */
export function describeEventSpans(
  events: ActivityEvent[],
): Array<{ line: ActivityLine; oldest: number }> {
  const spans: Array<{ line: ActivityLine; oldest: number }> = [];
  /**
   * What the last line may fold: a sitting's views of a document, an app's
   * downloads of one (APP2), the files an app sent (APP2), or the documents
   * a list or a feed handed an app (0.9.0-dev.101), each by one person with
   * nothing shown in between.
   */
  let run: {
    action: string;
    actor: string | null;
    doc: string | null;
    app: string | null;
    at: number;
    n: number;
    first: ActivityEvent;
  } | null = null;
  const appIdOf = (e: ActivityEvent) =>
    typeof e.detail?.app_id === 'string' ? e.detail.app_id : null;
  /** Which run an event may start or join: views, an app's downloads, sends and lists. */
  const foldable = (e: ActivityEvent) =>
    e.action === 'document.viewed' ||
    (e.action === 'document.downloaded' && appIdOf(e) !== null) ||
    ((e.action === 'app.sent' || e.action === 'app.listed') && appIdOf(e) !== null);
  /** Whether an event is close enough to the run's last to join it. */
  const near = (action: string, runAt: number, at: number) =>
    action === 'app.sent'
      ? runAt - at <= APP_SENT_FOLD_MS
      : // The documents one answer handed an app: written together, at one instant.
        action === 'app.listed'
        ? runAt === at
        : runAt - at <= SITTING_MS;
  for (const e of events) {
    const at = Date.parse(e.at);
    const last = spans[spans.length - 1];
    if (
      run &&
      last &&
      foldable(e) &&
      run.action === e.action &&
      run.actor === (e.actor_id ?? null) &&
      run.app === appIdOf(e) &&
      // An app's sends fold per Inbox (APP5): the person each went to. The
      // documents one answer handed it fold whichever each was.
      (e.action === 'app.listed' || run.doc === e.object_id) &&
      near(e.action, run.at, at)
    ) {
      run.at = at;
      run.n += 1;
      last.oldest = e.id;
      if (e.action === 'app.sent') {
        last.line = { ...last.line, text: appSentWords(run.first, run.n) };
      } else if (e.action === 'app.listed') {
        // Several documents: the line is about none of them, so it opens none.
        last.line = { ...last.line, text: appListedWords(run.first, run.n), document_id: null };
      }
      continue;
    }
    const line = describeEvent(e);
    if (!line) continue;
    spans.push({ line, oldest: e.id });
    run = foldable(e)
      ? {
          action: e.action,
          actor: e.actor_id ?? null,
          doc: e.object_id,
          app: appIdOf(e),
          at,
          n: 1,
          first: e,
        }
      : null;
  }
  return spans;
}

/** The files an app sent, folded into one line: "Ahmed via Acme Money sent 12 files to their Inbox". */
function appSentWords(e: ActivityEvent, n: number): string {
  const who = e.actor ?? (e.actor_label ? capitalise(e.actor_label) : 'Somebody');
  // An app acting as itself (APP8): the app alone.
  const by =
    e.detail?.as_itself === true ? appOf(e.detail ?? {}) : `${who} via ${appOf(e.detail ?? {})}`;
  return n === 1 ? `${by} sent a file to ${inboxOf(e)}` : `${by} sent ${n} files to ${inboxOf(e)}`;
}

/**
 * The documents one list page or feed answer handed an app, folded into one
 * line (0.9.0-dev.101): "Acme Money listed 12 documents". Which ones, each
 * document's own Activity says.
 */
function appListedWords(e: ActivityEvent, n: number): string {
  const who = e.actor ?? (e.actor_label ? capitalise(e.actor_label) : 'Somebody');
  const by =
    e.detail?.as_itself === true ? appOf(e.detail ?? {}) : `${who} via ${appOf(e.detail ?? {})}`;
  return `${by} listed ${n} documents`;
}

/**
 * Whose Inbox an app's file went to (APP5): "their Inbox" for the app's
 * own person — every send before APP5 — else "Sarah’s Inbox".
 */
function inboxOf(e: ActivityEvent): string {
  return isOwn(e) || e.object_type !== 'member'
    ? 'their Inbox'
    : `${possessive(personOf(e))} Inbox`;
}

/**
 * The Activity page shown for one document (0.9.0, DA): what its filter
 * says — "About ‘Richa’s visa’" — and what an empty list says. A sensitive
 * document is never named, as its lines never name it (H1a); one not known
 * (gone, or not loaded yet) is "a document".
 */
export function documentActivityWords(
  doc: { title: string | null; sensitive?: boolean | null | undefined } | null,
): string {
  if (doc?.sensitive === true) return `About ${SENSITIVE_IN_WORDS}`;
  return doc?.title ? `About ‘${doc.title}’` : 'About a document';
}

/** An Activity page for one document with no line to show (0.9.0, DA). */
export function documentActivityEmptyWords(older: boolean): string {
  return older
    ? 'Nothing loaded is about this document. Show older to look further back.'
    : 'Nothing in the activity log is about this document yet.';
}

/** The person a line about a member is about, by name. */
function personOf(e: ActivityEvent): string {
  return e.object_title ?? 'somebody';
}

/** Whether the person a line is about did it themselves. */
function isOwn(e: ActivityEvent): boolean {
  return (
    e.object_type === 'member' && e.actor_member_id != null && e.actor_member_id === e.object_id
  );
}

/** "Sarah’s", "Chris’", "Somebody’s". */
function possessive(who: string): string {
  return /s$/i.test(who) ? `${who}’` : `${who}’s`;
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A detail field as a string, or empty: never "[object Object]". */
/**
 * An issuer in a line of the "Same as" list (0.9.0-dev.91): its name on the
 * reader's own papers, quoted; or, where they can read no paper of it, said
 * without naming it.
 */
export const ISSUER_UNSEEN = 'an issuer you can’t see';
function issuerWords(v: unknown): string {
  const name = text(v);
  return name ? `“${name}”` : ISSUER_UNSEEN;
}

function text(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

/** A connected app, by the name it had when the line was written (APP1). */
function appOf(detail: Record<string, unknown>): string {
  const name = text(detail.app);
  return name || 'a connected app';
}

function nameOf(detail: Record<string, unknown>, key: string): string {
  const v = detail[key];
  return typeof v === 'string' && v.length > 0 ? v : 'somebody';
}

/** Whom a file sent in came from (5.23), as the request named them: "sent by Jane, accountant". */
function sentBy(detail: Record<string, unknown>): string {
  const from = text(detail.from).trim();
  return from ? `sent by ${from}` : 'sent through a request';
}

/** Who a new document of a kind is shown to, after "visible to" (0.5.10). */
function reachWords(visibility: string): string {
  switch (visibility) {
    case 'household':
      return 'visible to everyone in the family';
    case 'adults':
      return 'visible to the adults only';
    case 'private':
      return 'private to the person each belongs to';
    default:
      return 'visible to somebody else';
  }
}

/** "name", "date of birth and relationship": the details a line says changed (5.25). */
function detailWords(fields: unknown): string {
  const names: Record<string, string> = {
    display_name: 'name',
    date_of_birth: 'date of birth',
    relationship: 'relationship',
  };
  const said = (Array.isArray(fields) ? fields : [])
    .map((f) => (typeof f === 'string' ? names[f] : undefined))
    .filter((w): w is string => w !== undefined);
  if (said.length === 0) return 'details';
  if (said.length === 1) return said[0] as string;
  return `${said.slice(0, -1).join(', ')} and ${said[said.length - 1] as string}`;
}

/** Who an identity audience is, after "visible to" (5.26); '' for one never heard of. */
function audienceWords(audience: unknown): string {
  switch (audience) {
    case 'owners_and_self':
      return 'the owners and each person';
    case 'adults':
      return 'all adults';
    case 'family':
      return 'everyone in the family';
    default:
      return '';
  }
}

/** A calendar day, as kept ("2027-03-03"), in words: "3 Mar 2027"; null for anything else. */
function calendarDay(v: unknown): string | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const at = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(at.getTime())) return null;
  return at.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "5 October at 14:00": a moment, on the household's clock (the 5.26 review). */
function dayWords(iso: string, timezone: string | null | undefined, year = false): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return 'later';
  try {
    return shareEndWords(at, timezone || 'UTC', { weekday: false, year });
  } catch {
    return shareEndWords(at, 'UTC', { weekday: false, year });
  }
}

/**
 * What a collection's manager may do besides what every manager may (0.9.0),
 * as a line's last words: ", who can also change who it's for and delete it",
 * or nothing.
 */
function managerPowers(detail: Record<string, unknown>): string {
  const also = [
    detail.may_change_audience === true && 'change who it’s for',
    detail.may_delete === true && 'delete it',
    detail.may_choose_managers === true && 'choose managers',
  ].filter((w): w is string => typeof w === 'string');
  if (also.length === 0) return '';
  const words =
    also.length === 1
      ? also[0]
      : `${also.slice(0, -1).join(', ')} and ${also[also.length - 1] as string}`;
  return ` (can also ${words})`;
}

function roleWords(role: unknown): string {
  switch (role) {
    case 'owner':
      return 'an owner';
    case 'adult':
      return 'an adult';
    case 'teen':
      return 'a teen';
    case 'viewer':
      return 'a viewer';
    default:
      return 'something else';
  }
}

/**
 * "yesterday, 4:12pm" — the design's own phrasing. Anything inside a week
 * is said in words, because that is how people talk about last Tuesday.
 * On the household's clock and calendar when given its time zone (R4: the
 * Activity table's days are the household's); else this device's.
 */
export function whenWords(iso: string, now = new Date(), timezone?: string | null): string {
  const at = new Date(iso);
  const zone = timezone ? knownZone(timezone) : undefined;
  const inZone = zone ? { timeZone: zone } : {};
  const time = clockTime(at, zone);
  const days = zone ? zonedDaysBetween(at, now, zone) : daysBetween(at, now);
  if (days === 0) return `today, ${time}`;
  if (days === 1) return `yesterday, ${time}`;
  if (days < 7) return `${at.toLocaleDateString('en-GB', { weekday: 'long', ...inZone })}, ${time}`;
  const year = (d: Date) => (zone ? dayIn(d, zone).slice(0, 4) : String(d.getFullYear()));
  if (year(at) === year(now)) {
    return `${at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...inZone })}, ${time}`;
  }
  return at.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...inZone,
  });
}

/** The day a moment falls on in a time zone: "2026-09-30". */
function dayIn(at: Date, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Calendar days apart on a time zone's calendar. */
function zonedDaysBetween(a: Date, b: Date, zone: string): number {
  return Math.round((Date.parse(dayIn(b, zone)) - Date.parse(dayIn(a, zone))) / 86400000);
}

/**
 * "26 Sep 2026, 3:12pm" — a moment exactly, date and time always both: for
 * a table or a history, where lines are compared rather than read aloud.
 * On the household's clock when given its time zone (5.35: who last edited
 * a note, and when); else this device's. A zone this device does not know
 * reads as UTC rather than failing.
 */
export function whenExactly(iso: string, timezone?: string | null): string {
  const at = new Date(iso);
  const zone = timezone ? knownZone(timezone) : undefined;
  const date = at.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(zone ? { timeZone: zone } : {}),
  });
  return `${date}, ${clockTime(at, zone)}`;
}

/** A time zone this device can say times in, or UTC. */
function knownZone(timezone: string): string {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: timezone });
    return timezone;
  } catch {
    return 'UTC';
  }
}

/** "4:12pm": the time as the design writes it. */
function clockTime(at: Date, timeZone?: string): string {
  return at
    .toLocaleTimeString('en-GB', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      ...(timeZone ? { timeZone } : {}),
    })
    .replace(/\s/g, '')
    .toLowerCase();
}

/** Calendar days apart, not 24-hour periods: 11pm to 1am is yesterday. */
function daysBetween(a: Date, b: Date): number {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOf(b) - startOf(a)) / 86400000);
}
