import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { addMonths, localToday, renewalExpectedDefault } from '@fdv/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.js';
import { familyZoneNow } from './family-time.js';
import { fresh, installFakeApi, ME, PASSPORT, signedIn, type FakeState } from './test-api.js';

/**
 * A renewal under way (0.9.0-dev.105), on the web: offered on the page of a
 * paper running out, and beside its expiry reminder on Needs attention, to
 * whoever may change it; the sheet asks when the new one is expected, three
 * months on unless another day is chosen; marked, the page says Renewing,
 * expected by when, with a new day and the stop, and an Undo. On the
 * expected day the question's three answers stand in for a snooze and Done.
 */

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function expectAccessible() {
  const results = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false } }, // jsdom has no layout
  });
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`),
  ).toEqual([]);
}

const EXPIRED = {
  ...PASSPORT,
  expires: { date: '2026-11-20', precision: 'day' },
  status: { value: 'expired', label: 'Expired' },
  renewal_under_way: null,
};
const RENEWING = {
  ...EXPIRED,
  status: { value: 'renewing', label: 'Renewing' },
  renewal_under_way: {
    expected_on: '2027-03-03',
    at: '2026-12-02T10:00:00Z',
    by_name: 'Mansoor Seikh',
  },
};

function open(
  path: string,
  documents: Array<Record<string, unknown>>,
  role: 'owner' | 'adult' | 'teen' | 'viewer' = 'owner',
  over: Partial<FakeState> = {},
): FakeState {
  const state = fresh({ members: [ME], documents, ...over });
  installFakeApi(state);
  signedIn(role);
  window.history.replaceState({}, '', path);
  render(<App />);
  return state;
}

const reminder = (over: Record<string, unknown>) => ({
  id: 'r-1',
  document_id: 'doc-1',
  document_title: "Mansoor's passport",
  kind: 'derived',
  fire_at: '2026-11-01',
  lead_days: 30,
  note: null,
  recurrence: null,
  status: 'due',
  snoozed_until: null,
  label: 'Due',
  source: 'expires',
  about: 'Expires: 20 Nov, 12 days ago',
  ...over,
});

describe('a renewal under way, on the web (0.9.0-dev.105)', () => {
  it('its page offers it on a paper run out; the sheet asks when, three months on; marked, it says Renewing, with Undo', async () => {
    const state = open('/documents/doc-1', [{ ...EXPIRED }]);
    fireEvent.click(await screen.findByRole('button', { name: 'Renewal under way' }));
    const sheet = await screen.findByRole('dialog', { name: 'Renewal under way' });
    const day = within(sheet).getByLabelText('When do you expect the new one?');
    expect(day).toHaveValue(renewalExpectedDefault(localToday(familyZoneNow())));
    await expectAccessible();
    // A day gone by is said, and nothing sent.
    fireEvent.change(day, { target: { value: '2020-01-01' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Renewal under way' }));
    expect(await within(sheet).findByText('Pick a day after today.')).toBeInTheDocument();
    expect(state.underWayCalls ?? []).toEqual([]);
    const chosen = addMonths(localToday(familyZoneNow()), 2);
    fireEvent.change(day, { target: { value: chosen } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Renewal under way' }));
    await waitFor(() => expect(state.underWayCalls).toHaveLength(1));
    expect(state.underWayCalls?.[0]).toMatchObject({
      method: 'POST',
      id: 'doc-1',
      body: { expected_on: chosen },
    });
    expect(await screen.findByText(/^Renewing, expected by/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stop: renewal not under way' })).toBeInTheDocument();
    // Undo stops it again.
    const toast = await screen.findByRole('region', { name: 'What was just done' });
    fireEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(state.underWayCalls).toHaveLength(2));
    expect(state.underWayCalls?.[1]).toMatchObject({ method: 'DELETE', id: 'doc-1' });
    expect(await within(toast).findByText('Undone.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Renewal under way' })).toBeInTheDocument();
  });

  it('under way: Stop brings it back, with an Undo that marks it again by the same day', async () => {
    const state = open('/documents/doc-1', [{ ...RENEWING }]);
    expect(await screen.findByText(/^Renewing, expected by 3 Mar/)).toBeInTheDocument();
    expect(screen.getByText(/Marked by Mansoor Seikh/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stop: renewal not under way' }));
    await waitFor(() => expect(state.underWayCalls).toHaveLength(1));
    expect(state.underWayCalls?.[0]).toMatchObject({ method: 'DELETE', id: 'doc-1' });
    const toast = await screen.findByRole('region', { name: 'What was just done' });
    fireEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(state.underWayCalls).toHaveLength(2));
    expect(state.underWayCalls?.[1]).toMatchObject({
      method: 'POST',
      body: { expected_on: '2027-03-03' },
    });
  });

  it('a row’s ⋯ offers it on a paper run out, and its stop once it is under way', async () => {
    const menuName = "Actions for “Mansoor's passport”";
    const state = open('/', [{ ...EXPIRED }]);
    const more = await screen.findByRole('button', { name: menuName });
    fireEvent.click(more);
    let menu = await screen.findByRole('menu', { name: menuName });
    const item = await within(menu).findByRole('menuitem', { name: 'Renewal under way' });
    expect(
      within(menu).queryByRole('menuitem', { name: 'Stop: renewal not under way' }),
    ).toBeNull();
    // Beside the paper's other changes: before a new version and the Trash.
    const items = within(menu)
      .getAllByRole('menuitem')
      .map((x) => x.textContent);
    expect(items.indexOf('Renewal under way')).toBe(items.indexOf('Add a new version') - 1);
    fireEvent.click(item);
    const sheet = await screen.findByRole('dialog', { name: 'Renewal under way' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Renewal under way' }));
    await waitFor(() => expect(state.underWayCalls).toHaveLength(1));
    expect(state.underWayCalls?.[0]).toMatchObject({ method: 'POST', id: 'doc-1' });
    expect(await screen.findByText(/“Mansoor's passport” is renewing, expected by/)).toBeVisible();

    // Under way now: the ⋯ offers the stop in its place.
    fireEvent.click(await screen.findByRole('button', { name: menuName }));
    menu = await screen.findByRole('menu', { name: menuName });
    expect(within(menu).queryByRole('menuitem', { name: 'Renewal under way' })).toBeNull();
    fireEvent.click(
      await within(menu).findByRole('menuitem', { name: 'Stop: renewal not under way' }),
    );
    await waitFor(() => expect(state.underWayCalls).toHaveLength(2));
    expect(state.underWayCalls?.[1]).toMatchObject({ method: 'DELETE', id: 'doc-1' });
    expect(
      await screen.findByText(/“Mansoor's passport” is not renewing any more/),
    ).toBeInTheDocument();
  });

  it('never for a viewer', async () => {
    open('/documents/doc-1', [{ ...EXPIRED }], 'viewer');
    await screen.findByRole('button', { name: 'Download' });
    expect(screen.queryByRole('button', { name: 'Renewal under way' })).toBeNull();
  });

  it('Needs attention: beside its expiry reminder; and the expected day’s question answered in its own three ways', async () => {
    const state = open('/reminders', [{ ...EXPIRED }], 'owner', {
      reminders: [reminder({})],
    });
    fireEvent.click(
      await screen.findByRole('button', { name: "Renewal under way: “Mansoor's passport”" }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Renewal under way' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Renewal under way' }));
    await waitFor(() => expect(state.underWayCalls).toHaveLength(1));
    expect(await screen.findByText(/is renewing, expected by/)).toBeInTheDocument();
  });

  it('the question: Add the new one, Still waiting and Not needed any more, in place of a snooze and Done', async () => {
    const state = open('/reminders', [{ ...RENEWING }], 'owner', {
      reminders: [
        reminder({
          id: 'r-q',
          kind: 'manual',
          lead_days: null,
          note: 'Has the new passport arrived?',
          source: null,
          about: null,
          renewal: true,
        }),
      ],
    });
    expect(await screen.findByRole('link', { name: 'Add the new one' })).toHaveAttribute(
      'href',
      '/documents/doc-1#history',
    );
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'A week' })).toBeNull();
    expect(
      screen.getByRole('button', { name: /Not needed any more: “Mansoor's passport”/ }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Still waiting/ }));
    await waitFor(() => expect(state.underWayCalls).toHaveLength(1));
    expect(state.underWayCalls?.[0]).toMatchObject({
      method: 'POST',
      body: { still_waiting: true },
    });
  });
});
