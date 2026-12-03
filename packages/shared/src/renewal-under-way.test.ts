import { describe, expect, it } from 'vitest';
import { deriveStatus } from './documents.js';
import { describeEvent } from './activity.js';
import {
  expectedByWords,
  renewalExpectedDefault,
  renewalExpectedProblem,
  renewalOffered,
  renewalQuestion,
  renewalStillWaiting,
} from './renewal-under-way.js';
import { statusTone } from './tokens.js';

const expires = (date: string) => ({ date, precision: 'day' as const });

describe('a renewal under way (0.9.0-dev.105)', () => {
  it('is offered for a paper with an Expires date, and nothing else', () => {
    const passport = { expiry_driver: 'expires_on' };
    expect(renewalOffered({ type_key: 'passport', expires: expires('2027-01-01') }, passport)).toBe(
      true,
    );
    // No date, no kind that expires, a Will's review date, a note, the Trash, no longer needed.
    expect(renewalOffered({ type_key: 'passport', expires: null }, passport)).toBe(false);
    expect(
      renewalOffered(
        { type_key: 'utility_bill', expires: expires('2027-01-01') },
        {
          expiry_driver: null,
        },
      ),
    ).toBe(false);
    expect(
      renewalOffered(
        { type_key: 'will', expires: expires('2027-01-01') },
        {
          expiry_driver: 'review_on',
        },
      ),
    ).toBe(false);
    expect(renewalOffered({ type_key: 'note', expires: expires('2027-01-01') }, passport)).toBe(
      false,
    );
    expect(
      renewalOffered(
        {
          type_key: 'passport',
          expires: expires('2027-01-01'),
          deleted_at: '2026-12-01T00:00:00Z',
        },
        passport,
      ),
    ).toBe(false);
    expect(
      renewalOffered(
        { type_key: 'passport', expires: expires('2027-01-01'), no_longer_needed: { at: 'x' } },
        passport,
      ),
    ).toBe(false);
    expect(renewalOffered({ type_key: 'passport', expires: expires('2027-01-01') }, null)).toBe(
      false,
    );
  });

  it('waits three months unless told otherwise, a month more when still waiting, never past two years', () => {
    expect(renewalExpectedDefault('2026-12-02')).toBe('2027-03-02');
    expect(renewalStillWaiting('2027-03-02', '2026-12-02')).toBe('2027-04-02');
    // Gone by: a month from today, so it is never asked again at once.
    expect(renewalStillWaiting('2027-03-02', '2027-03-10')).toBe('2027-04-10');
    expect(renewalExpectedProblem('2027-03-02', '2026-12-02')).toBeNull();
    expect(renewalExpectedProblem('2026-12-02', '2026-12-02')).toBe('Pick a day after today.');
    expect(renewalExpectedProblem('2029-01-01', '2026-12-02')).toBe('Pick a day within two years.');
    expect(renewalExpectedProblem('', '2026-12-02')).toBe('Pick a day.');
    expect(renewalExpectedProblem('2027-02-31', '2026-12-02')).toBe('Pick a day.');
  });

  it('says when, and asks in the kind’s own words', () => {
    expect(expectedByWords('2027-03-03', '2027-01-10')).toBe('expected by 3 Mar');
    expect(expectedByWords('2027-03-03', '2026-12-02')).toBe('expected by 3 Mar 2027');
    expect(renewalQuestion('Passport')).toBe('Has the new passport arrived?');
    expect(renewalQuestion('Driving licence')).toBe('Has the new driving licence arrived?');
    expect(renewalQuestion('EAD card')).toBe('Has the new EAD card arrived?');
    expect(renewalQuestion(null)).toBe('Has the new one arrived?');
  });

  it('reads Renewing, calmly, in place of Expired and Expiring — never in place of a missing date', () => {
    const type = { key: 'passport', expiry_driver: 'expires_on', reminder_leads: [180] };
    const base = { type, owner_member_id: 'm' };
    const expired = deriveStatus(
      { ...base, expires: expires('2026-01-01'), renewal_expected: '2027-03-02' },
      '2026-12-02',
    );
    expect(expired).toEqual({ value: 'renewing', label: 'Renewing' });
    expect(statusTone(expired)?.tone).toBe('neutral');
    expect(
      deriveStatus(
        { ...base, expires: expires('2026-12-20'), renewal_expected: '2027-03-02' },
        '2026-12-02',
      ).value,
    ).toBe('renewing');
    expect(
      deriveStatus(
        { ...base, expires: expires('2026-01-01'), renewal_expected: null },
        '2026-12-02',
      ).value,
    ).toBe('expired');
    // No date: it still asks for one.
    expect(
      deriveStatus({ ...base, expires: null, renewal_expected: '2027-03-02' }, '2026-12-02').value,
    ).toBe('needs_info');
  });

  it('is said in the activity log', () => {
    const line = (action: string, detail: Record<string, unknown>) =>
      describeEvent({
        id: 1,
        at: '2026-12-02T10:00:00Z',
        action,
        actor: 'Sarah',
        actor_label: null,
        object_type: 'document',
        object_id: 'p',
        object_title: 'Sarah’s passport',
        detail,
      })?.text;
    expect(line('document.renewal_under_way', { expected_on: '2027-03-03' })).toBe(
      'Sarah marked “Sarah’s passport” renewal under way, expected by 3 Mar 2027',
    );
    expect(
      line('document.renewal_expected_changed', { expected_on: '2027-04-03', still_waiting: true }),
    ).toBe(
      'Sarah is still waiting for the renewal of “Sarah’s passport”, now expected by 3 Apr 2027',
    );
    expect(line('document.renewal_ended', { why: 'stopped' })).toBe(
      'Sarah said the renewal of “Sarah’s passport” is not under way',
    );
    expect(line('document.renewal_ended', { why: 'expires' })).toBe(
      'Sarah ended the renewal of “Sarah’s passport”: its Expires date moved later',
    );
    expect(line('document.renewal_ended', { why: 'kind' })).toBe(
      'Sarah ended the renewal of “Sarah’s passport”: it’s no longer a paper that expires',
    );
    expect(line('document.renewal_under_way', { expected_on: '2027-03-03', undone: true })).toBe(
      'Sarah undid a change, so the renewal of “Sarah’s passport” is under way again, expected by 3 Mar 2027',
    );
  });
});
