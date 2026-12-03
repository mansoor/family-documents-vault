import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ONLY_ME_KEEP_REFUSED, type OwnLinkToEnd } from '@fdv/shared';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { filterButton, filterSays, openFilter, tick, ticked } from './filter-testing.js';
import { CAP_WORDS } from './multi-filter.js';
import { App } from './App.js';
import { HIDDEN_COLUMNS_KEY, viewFrom } from './documents-table.js';
import {
  AISHA,
  fresh,
  installFakeApi,
  ME,
  PASSPORT,
  PRIVATE_NOTICE_BODY,
  STATEMENT,
  signedIn,
  TOKENS,
  type FakeCollection,
  type FakeState,
} from './test-api.js';

/**
 * Documents as a table (Phase 6, R2): from 768 px a table — a column for
 * each fact, each a sort; filters in the address; columns this device
 * remembers; and boxes to choose many, with what may be done with all of
 * them. On a phone, today's rows, the filters in a sheet, Select as today.
 * Where the original is kept is the household's: never a viewer's or a
 * guest's, in any column, sort, filter or action.
 */

type Role = 'owner' | 'adult' | 'teen' | 'viewer';
const PHONE = 375;
const MID = 900;
const WIDE = 1280;

let width = WIDE;
let height = 900;
function atWidth(px: number, tall = 900) {
  width = px;
  height = tall;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => {
      const minWidth = /\(min-width:\s*(\d+)px\)/.exec(query);
      const minHeight = /\(min-height:\s*(\d+)px\)/.exec(query);
      return {
        matches:
          (!minWidth || width >= Number(minWidth[1])) &&
          (!minHeight || height >= Number(minHeight[1])) &&
          Boolean(minWidth || minHeight),
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      };
    },
  });
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});
afterEach(() => {
  Reflect.deleteProperty(window, 'matchMedia');
  vi.restoreAllMocks();
});

const SARA = {
  ...AISHA,
  id: 'm-2',
  display_name: 'Sara Seikh',
  has_account: true,
  role: 'adult',
  colour: 3,
};

/** A document as a list gives it: each test's own on top of the passport's. */
const doc = (over: Record<string, unknown>) => ({
  ...PASSPORT,
  is_essential: false,
  tags: [],
  ...over,
  etag: `"${String(over.id)}"`,
});

const VISA = doc({
  id: 'doc-3',
  title: "Sara's visa",
  owner_member_id: 'm-2',
  issued: { date: '2019-05-01', precision: 'day' },
  expires: { date: '2026-08-01', precision: 'day' },
  physical_location: 'Desk drawer',
  filed_by_me: false,
  status: { value: 'expired', label: 'Expired 1 Aug 2026' },
});
const DEED = doc({
  id: 'doc-4',
  type_key: null,
  category: 'property',
  title: 'House deed',
  owner_member_id: null,
  issued: null,
  expires: null,
  physical_location: null,
  status: { value: 'needs_info', label: 'Needs a name' },
});

const TRAVEL: FakeCollection = {
  id: 'collection-t',
  name: 'Travel',
  description: null,
  audience: 'everyone',
  owner_member_id: 'me',
  etag: '"t.1"',
  items: ['doc-1', 'doc-3'],
};

/** The family's documents, and a collection to put them in. */
const FAMILY: Partial<FakeState> = {
  members: [ME, SARA, AISHA],
  documents: [{ ...PASSPORT, tags: ['travel'] }, { ...STATEMENT }, VISA, DEED],
  collections: [TRAVEL],
};

/** The app at `path`, `px` wide, signed in as `role`. */
function at(
  path: string,
  over: Partial<FakeState> = {},
  role: Role = 'owner',
  px: number = WIDE,
): FakeState {
  atWidth(px);
  // Each test its own copies: the fake changes what it is given.
  const state = fresh({
    ...FAMILY,
    ...over,
    documents: (over.documents ?? FAMILY.documents ?? []).map((d) => ({ ...d })),
    collections: (over.collections ?? FAMILY.collections ?? []).map((c) => ({
      ...c,
      items: [...c.items],
    })),
  });
  installFakeApi(state);
  signedIn(role);
  window.history.replaceState({}, '', path);
  render(<App />);
  return state;
}

const table = () => screen.findByRole('grid', { name: /^Documents, sorted by/ });
const headers = (t: HTMLElement) =>
  within(t)
    .getAllByRole('columnheader')
    // Never the box's, nor the ⋯'s (0.9.0): neither is a column to sort or hide.
    .filter((th) => !th.classList.contains('col-pick') && !th.classList.contains('col-more'))
    .map((th) => th.textContent?.replace(/[▲▼]/g, '').trim())
    .filter((x) => x);
/** The titles in the table, top to bottom. */
const titles = (t: HTMLElement) =>
  within(t)
    .getAllByRole('row')
    .slice(1)
    .map((r) => r.querySelector('.cell-title')?.textContent ?? null);
/** How many the bar says are chosen; null with none chosen and no bar. */
const selected = () => document.querySelector('.bulk-count')?.textContent ?? null;
/**
 * A sheet keeps Tab inside (`useSheetFocus`): from its last, Tab goes to its
 * first, and Shift+Tab from its first to its last.
 */
async function expectTabKeptIn(box: HTMLElement) {
  const inside = [
    ...box.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ];
  const [first, last] = [inside[0], inside.at(-1)] as [HTMLElement, HTMLElement];
  act(() => last.focus());
  fireEvent.keyDown(last, { key: 'Tab' });
  await waitFor(() => expect(first).toHaveFocus());
  fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
  await waitFor(() => expect(last).toHaveFocus());
}
/** What Tab can reach in the grid. */
const gridStops = (t: HTMLElement) =>
  [...t.querySelectorAll<HTMLElement>('[tabindex], a, button, input')].filter(
    (el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled,
  );
/**
 * A press of the mouse as a browser makes it, which jsdom does not: the
 * focus goes to what can take it under the pointer — or, where nothing can
 * (a label's words), leaves what had it for nowhere; then the click.
 */
function press(el: HTMLElement) {
  fireEvent.mouseDown(el);
  const to = el.closest<HTMLElement>('a[href], button, input, select, textarea, [tabindex]');
  act(() => {
    if (to) to.focus();
    else (document.activeElement as HTMLElement | null)?.blur();
  });
  fireEvent.mouseUp(el);
  fireEvent.click(el);
}
const documentCalls = (state: FakeState) =>
  state.calls.filter((c) => c.method === 'GET' && /\/api\/v1\/documents\?/.test(c.url));
const lastQuery = (state: FakeState) =>
  new URLSearchParams(documentCalls(state).at(-1)?.url.split('?')[1] ?? '');

async function expectAccessible() {
  const results = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false } }, // jsdom has no layout
  });
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`),
  ).toEqual([]);
}

describe('the Documents table, from 768 px (R2)', () => {
  it('has a column for each fact, sorted by title, the sorted column saying so', async () => {
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    expect(headers(t)).toEqual([
      'Title',
      'Kind',
      'Person',
      'Issued',
      'Expires',
      'Status',
      'Visibility',
      'Location',
      'Collections',
    ]);
    const th = (name: string) =>
      within(t)
        .getByRole('button', { name: new RegExp(`^${name}`) })
        .closest('th') as HTMLElement;
    expect(th('Title')).toHaveAttribute('aria-sort', 'ascending');
    expect(th('Issued')).not.toHaveAttribute('aria-sort');
    expect(lastQuery(state).get('sort')).toBe('title');
    expect(lastQuery(state).get('direction')).toBe('asc');
    expect(titles(t)).toEqual([
      'Barclays statement, September 2026',
      'House deed',
      "Mansoor's passport",
      "Sara's visa",
    ]);
    // What each cell says: whose, its kind, its dates, its status, who sees it,
    // where it is kept and its collections; a blank, a dash heard as none.
    const visa = within(t).getByRole('link', { name: "Sara's visa" }).closest('tr') as HTMLElement;
    // Whose, by the name the family uses for them: first names, unless two share one.
    expect(within(visa).getByText('Sara')).toBeInTheDocument();
    expect(within(visa).getByText('Passport')).toBeInTheDocument();
    expect(within(visa).getByText('1 May 2019')).toBeInTheDocument();
    expect(within(visa).getByText('Expired 1 Aug 2026')).toBeInTheDocument();
    expect(within(visa).getByText('Desk drawer')).toBeInTheDocument();
    expect(within(visa).getByText('Travel')).toBeInTheDocument();
    const deed = within(t).getByRole('link', { name: 'House deed' }).closest('tr') as HTMLElement;
    expect(within(deed).getAllByText('None').length).toBeGreaterThan(3);

    // A column's name sorts by it; again, the other way.
    fireEvent.click(within(t).getByRole('button', { name: /^Issued/ }));
    await waitFor(() => expect(th('Issued')).toHaveAttribute('aria-sort', 'ascending'));
    expect(th('Title')).not.toHaveAttribute('aria-sort');
    expect(window.location.search).toBe('?sort=issued');
    await waitFor(() => expect(lastQuery(state).get('sort')).toBe('issued'));
    await waitFor(() => expect(titles(t)[0]).toBe("Sara's visa"));
    // Blanks last.
    expect(titles(t).slice(-1)).toEqual(['House deed']);
    fireEvent.click(within(t).getByRole('button', { name: /^Issued/ }));
    await waitFor(() => expect(th('Issued')).toHaveAttribute('aria-sort', 'descending'));
    expect(window.location.search).toBe('?sort=issued&dir=desc');
    await waitFor(() => expect(titles(t)[0]).toBe('Barclays statement, September 2026'));
    expect(titles(t).slice(-1)).toEqual(['House deed']);
    expect(lastQuery(state).get('direction')).toBe('desc');
    // The table's own name says how it is sorted.
    expect(t).toHaveAccessibleName('Documents, sorted by Issued, latest first');
  });

  it('keeps its filters in the address: a link shows the same view, and Back the one before', async () => {
    const state = at(`/documents?person=m-2&status=expired`);
    const t = await table();
    await waitFor(() => expect(titles(t)).toEqual(["Sara's visa"]));
    expect(lastQuery(state).get('member_id')).toBe('m-2');
    expect(lastQuery(state).get('status')).toBe('expired');
    const filters = screen.getByRole('group', { name: 'Filters' });
    await waitFor(() => expect(filterSays(filters, 'Person')).toBe('Sara Seikh'));
    expect(filterSays(filters, 'Status')).toBe('Expired');

    // A filter less: the address says so, and a new entry in history.
    tick(filters, 'Status', 'Expired');
    await waitFor(() => expect(window.location.search).toBe('?person=m-2'));
    fireEvent.keyDown(document, { key: 'Escape' });
    tick(filters, 'Collection', 'Travel');
    await waitFor(() => expect(window.location.search).toBe('?person=m-2&collection=collection-t'));
    await waitFor(() => expect(lastQuery(state).get('collection_id')).toBe('collection-t'));
    await waitFor(() => expect(titles(t)).toEqual(["Sara's visa"]));
    // Back: the view before.
    act(() => window.history.back());
    await waitFor(() => expect(window.location.search).toBe('?person=m-2'));
    await waitFor(() => expect(filterSays(filters, 'Collection')).toBe('All collections'));
    // Nobody's; and in no collection.
    tick(filters, 'Person', 'Sara Seikh', 'Not sure yet');
    await waitFor(() => expect(titles(t)).toEqual(['House deed']));
    expect(lastQuery(state).get('member_id')).toBe('none');
    // Nothing that matches says so; Clear all is every document again.
    tick(filters, 'Kind', 'Passport');
    await screen.findByText('Nothing matches these filters.');
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    expect(window.location.search).toBe('');
    // The focus where the chips were: among the filters, never nowhere.
    await waitFor(() => expect(filters).toHaveFocus());
  });

  it('takes several choices in a filter: any of them, every filter together, each a chip (0.9.0-dev.92)', async () => {
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const filters = screen.getByRole('group', { name: 'Filters' });
    expect(filterSays(filters, 'Person')).toBe('All people');
    tick(filters, 'Person', 'Mansoor Seikh', 'Sara Seikh');
    await waitFor(() =>
      expect(titles(t)).toEqual([
        'Barclays statement, September 2026',
        "Mansoor's passport",
        "Sara's visa",
      ]),
    );
    expect(window.location.search).toBe('?person=me&person=m-2');
    expect(lastQuery(state).getAll('member_id')).toEqual(['me', 'm-2']);
    expect(filterSays(filters, 'Person')).toBe('Person · 2');
    expect(filterButton(filters, 'Person')).toHaveAttribute('aria-expanded', 'true');
    // Across filters: all of them.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(filterButton(filters, 'Person')).toHaveFocus();
    tick(filters, 'Kind', 'Passport');
    await waitFor(() => expect(titles(t)).toEqual(["Mansoor's passport", "Sara's visa"]));
    expect(screen.getByText('2 documents match these filters')).toBeInTheDocument();
    // Each choice a chip, named in words, with Clear all.
    const chips = screen.getByRole('group', { name: 'Filters chosen' });
    expect(
      within(chips)
        .getAllByRole('button', { name: /^Take off the filter/ })
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual([
      'Take off the filter Person: Mansoor Seikh',
      'Take off the filter Person: Sara Seikh',
      'Take off the filter Kind: Passport',
    ]);
    expect(within(chips).getByRole('button', { name: 'Clear all' })).toBeInTheDocument();
    // Never a native multiple select.
    expect(document.querySelector('select[multiple]')).toBeNull();
    await expectAccessible();
    // One taken off: the rest kept, the focus on the next chip.
    fireEvent.click(
      within(chips).getByRole('button', { name: 'Take off the filter Person: Sara Seikh' }),
    );
    await waitFor(() => expect(titles(t)).toEqual(["Mansoor's passport"]));
    expect(window.location.search).toBe('?person=me&kind=passport');
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Take off the filter Kind: Passport' }),
      ).toHaveFocus(),
    );
    expect(ticked(filters, 'Person')).toEqual(['Mansoor Seikh']);
  });

  it('reads a link of several choices, given once each or comma-separated (0.9.0-dev.92)', async () => {
    const state = at('/documents?person=me,m-2&status=expired&status=lost');
    const t = await table();
    await waitFor(() => expect(titles(t)).toEqual(["Sara's visa"]));
    const filters = screen.getByRole('group', { name: 'Filters' });
    expect(ticked(filters, 'Person')).toEqual(['Mansoor Seikh', 'Sara Seikh']);
    // A status there is not is left out; the rest kept.
    expect(lastQuery(state).getAll('status')).toEqual(['expired']);
    expect(filterSays(filters, 'Status')).toBe('Expired');
    expect(lastQuery(state).getAll('member_id')).toEqual(['me', 'm-2']);
  });

  it('names a choice it cannot, never by its id: a collection gone, somebody not given (0.9.0-dev.92)', async () => {
    const gone = '7a1c3f52-2a8e-4f0e-9b1e-1d2f3a4b5c6d';
    const nobody = '0b2d4f60-3c9e-4a1f-8c2d-2e3f4a5b6c7d';
    at(`/documents?collection=${gone}&person=${nobody}`);
    await table();
    const filters = screen.getByRole('group', { name: 'Filters' });
    await waitFor(() => expect(filterSays(filters, 'Collection')).toBe('a collection'));
    expect(filterSays(filters, 'Person')).toBe('someone in the family');
    expect(ticked(filters, 'Person')).toEqual(['someone in the family']);
    const chips = screen.getByRole('group', { name: 'Filters chosen' });
    expect(within(chips).getByText('Collection: a collection')).toBeVisible();
    expect(document.body.textContent).not.toContain(gone);
    expect(document.body.textContent).not.toContain(nobody);
  });

  it('Back and Forward go through each tick, the boxes following (0.9.0-dev.92)', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const filters = screen.getByRole('group', { name: 'Filters' });
    tick(filters, 'Person', 'Mansoor Seikh');
    await waitFor(() => expect(window.location.search).toBe('?person=me'));
    tick(filters, 'Person', 'Sara Seikh');
    await waitFor(() => expect(window.location.search).toBe('?person=me&person=m-2'));
    fireEvent.keyDown(document, { key: 'Escape' });
    tick(filters, 'Kind', 'Passport');
    await waitFor(() => expect(titles(t)).toEqual(["Mansoor's passport", "Sara's visa"]));
    act(() => window.history.back());
    await waitFor(() => expect(window.location.search).toBe('?person=me&person=m-2'));
    await waitFor(() => expect(titles(t)).toHaveLength(3));
    expect(filterSays(filters, 'Kind')).toBe('All kinds');
    act(() => window.history.back());
    await waitFor(() => expect(filterSays(filters, 'Person')).toBe('Mansoor Seikh'));
    act(() => window.history.forward());
    await waitFor(() => expect(filterSays(filters, 'Person')).toBe('Person · 2'));
    expect(ticked(filters, 'Person')).toEqual(['Mansoor Seikh', 'Sara Seikh']);
  });

  it('a tag or a detail asked in another case ticks the box there is (0.9.0-dev.92)', async () => {
    const state = at('/documents?tag=TRAVEL&tag=travel');
    const t = await table();
    await waitFor(() => expect(titles(t)).toEqual(["Mansoor's passport"]));
    const filters = screen.getByRole('group', { name: 'Filters' });
    await waitFor(() => expect(ticked(filters, 'Tag')).toEqual(['travel']));
    expect(lastQuery(state).getAll('tag')).toEqual(['travel']);
    // A detail's label by its key, however a link spells it.
    expect(viewFrom(new URLSearchParams('label=Locker&label=locker:'), 'owner').label).toEqual([
      'locker',
    ]);
  });

  it('offers no more than the vault takes at once, and says why (0.9.0-dev.92)', async () => {
    const fifty = Array.from({ length: 50 }, (_, i) => `t${i}`);
    at(`/documents?${fifty.map((x) => `tag=${x}`).join('&')}`);
    await table();
    const filters = screen.getByRole('group', { name: 'Filters' });
    await waitFor(() => expect(filterSays(filters, 'Tag')).toBe('Tag · 50'));
    const travel = within(openFilter(filters, 'Tag')).getByRole('checkbox', { name: 'travel' });
    expect(travel).toBeDisabled();
    expect(travel).toHaveAccessibleDescription(CAP_WORDS);
  });

  it('hides a column from the Columns menu, and remembers it on this device', async () => {
    at('/documents');
    let t = await table();
    const columns = screen.getByRole('button', { name: 'Columns' });
    expect(columns).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(columns);
    expect(columns).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('group', { name: 'Columns shown' });
    // The title is always there: not a choice.
    expect(within(menu).queryByRole('checkbox', { name: 'Title' })).not.toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('checkbox', { name: 'Kind' }));
    fireEvent.click(within(menu).getByRole('checkbox', { name: 'Location' }));
    expect(headers(t)).not.toContain('Kind');
    expect(headers(t)).not.toContain('Location');
    expect(JSON.parse(localStorage.getItem(HIDDEN_COLUMNS_KEY) ?? '[]')).toEqual([
      'kind',
      'location',
    ]);
    // Escape closes it, back on its button.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Columns shown' })).not.toBeInTheDocument();
    await waitFor(() => expect(columns).toHaveFocus());

    // Another visit, on this device: as it was left.
    cleanup();
    at('/documents');
    t = await table();
    expect(headers(t)).not.toContain('Kind');
    expect(headers(t)).toContain('Person');
    // Back again.
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Kind' }));
    expect(headers(t)).toContain('Kind');

    // A browser that keeps nothing: every column, and no harm done.
    cleanup();
    // On the prototype: a Storage takes a property set on it as an item.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const { getItem, setItem } = Storage.prototype;
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
      if (key === HIDDEN_COLUMNS_KEY) throw new Error('denied');
      return getItem.call(this, key);
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === HIDDEN_COLUMNS_KEY) throw new Error('denied');
      setItem.call(this, key, value);
    });
    at('/documents');
    t = await table();
    expect(headers(t)).toContain('Location');
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Person' }));
    expect(headers(t)).not.toContain('Person');
  });

  it('a viewer and a guest: no Location anywhere, no boxes and nothing to do with many', async () => {
    for (const guest of [false, true]) {
      const state = at(
        // A link that asks for it is the title's sort.
        '/documents?sort=location&dir=desc',
        {
          ...(guest ? { myKind: 'guest' as const } : {}),
          documents: [{ ...PASSPORT, physical_location: null }],
        },
        'viewer',
      );
      const t = await table();
      await waitFor(() => expect(titles(t)).toEqual(["Mansoor's passport"]));
      expect(headers(t)).not.toContain('Location');
      expect(lastQuery(state).get('sort')).toBe('title');
      expect(lastQuery(state).has('location')).toBe(false);
      expect(within(t).queryAllByRole('checkbox')).toEqual([]);
      expect(screen.getByText('Open a document to read or download it.')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
      expect(screen.queryByRole('checkbox', { name: 'Location' })).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: /chosen documents/ })).not.toBeInTheDocument();
      cleanup();
    }
  });

  it('offers each action only where every one chosen allows it, and says why not', async () => {
    // An owner: all four, for any of theirs.
    at('/documents');
    let t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    fireEvent.click(within(t).getByRole('checkbox', { name: "Select “Mansoor's passport”" }));
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    let bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
    expect(within(bar).getByText('2 selected')).toBeInTheDocument();
    expect(
      within(bar)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([
      'Add to a collection',
      'Set where it’s kept',
      // A tag to many at once (0.9.0, T1): one menu button, Add and Remove in it.
      'Tags',
      'Visibility',
      // No longer needed is set with a document's details, not here (0.9.0).
      'Move to the Trash',
      'Clear selection',
    ]);
    // Only me is for documents that are yours: with nobody's chosen, not offered.
    fireEvent.click(within(bar).getByRole('button', { name: 'Visibility' }));
    const sheet = screen.getByRole('dialog', { name: 'Visibility of 2 documents' });
    expect(within(sheet).queryByRole('button', { name: 'Only me' })).not.toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }));
    cleanup();

    // A teen: their own only; chosen with somebody else's, not offered, and why.
    at(
      '/documents',
      {
        documents: [
          doc({
            id: 'doc-own',
            title: 'My library card',
            owner_member_id: 'me',
            filed_by_me: true,
          }),
          doc({ id: 'doc-sara', title: "Sara's card", owner_member_id: 'm-2', filed_by_me: false }),
        ],
      },
      'teen',
    );
    t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(2));
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “My library card”' }));
    bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
    expect(within(bar).getByRole('button', { name: 'Move to the Trash' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Set where it’s kept' })).toBeInTheDocument();
    fireEvent.click(within(t).getByRole('checkbox', { name: "Select “Sara's card”" }));
    expect(
      within(bar).queryByRole('button', { name: 'Move to the Trash' }),
    ).not.toBeInTheDocument();
    expect(
      within(bar).queryByRole('button', { name: 'Set where it’s kept' }),
    ).not.toBeInTheDocument();
    expect(within(bar).queryByRole('button', { name: 'Visibility' })).not.toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Add to a collection' })).toBeInTheDocument();
    expect(
      within(bar).getByText(
        '1 of these isn’t yours to change: Set where it’s kept and Move to the Trash are offered when every one you chose is.',
      ),
    ).toBeInTheDocument();
    expect(
      within(bar).getByText(
        'Visibility is offered when it can be changed the same way for every one you chose.',
      ),
    ).toBeInTheDocument();
    await expectAccessible();
  });

  it('moves many to the Trash once asked, and says plainly which it could not', async () => {
    const state = at('/documents', {
      refuseWith: (method, path) =>
        method === 'DELETE' && path === '/api/v1/documents/doc-3'
          ? {
              status: 409,
              code: 'conflict',
              message: 'Someone else changed this document. Reload and try again.',
            }
          : undefined,
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    for (const name of ["Mansoor's passport", "Sara's visa", 'House deed']) {
      fireEvent.click(within(t).getByRole('checkbox', { name: `Select “${name}”` }));
    }
    const bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
    const trash = within(bar).getByRole('button', { name: 'Move to the Trash' });
    fireEvent.click(trash);
    // Asked first, in the app's own words; Cancel is an answer.
    let ask = screen.getByRole('alertdialog', { name: 'Move 3 documents to the Trash?' });
    expect(ask).toHaveAccessibleDescription(
      'They leave every list, search and reminder. You can bring them back from the Trash.',
    );
    await waitFor(() => expect(within(ask).getByRole('button', { name: 'Cancel' })).toHaveFocus());
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(state.calls.filter((c) => c.method === 'DELETE')).toEqual([]);
    await waitFor(() => expect(trash).toHaveFocus());

    fireEvent.click(trash);
    ask = screen.getByRole('alertdialog', { name: 'Move 3 documents to the Trash?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Move to the Trash' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(state.calls.filter((c) => c.method === 'DELETE').map((c) => c.url)).toEqual([
      // In the table's order: by title.
      '/api/v1/documents/doc-4',
      '/api/v1/documents/doc-1',
      '/api/v1/documents/doc-3',
    ]);
    // What it did, and what it could not, by name and in the vault's words.
    expect(
      await screen.findByText(
        '2 documents moved to the Trash. You can bring them back from there.',
      ),
    ).toBeInTheDocument();
    const failed = screen.getByRole('alert');
    expect(
      within(failed).getByText('1 of the 3 could not be moved to the Trash:'),
    ).toBeInTheDocument();
    expect(
      within(failed).getByText(
        "“Sara's visa”: Someone else changed this document. Reload and try again.",
      ),
    ).toBeInTheDocument();
    // The focus is on what happened; what failed is still chosen, the rest gone.
    await waitFor(() => expect(document.querySelector('.bulk-outcome')).toHaveFocus());
    await waitFor(() =>
      expect(titles(t)).toEqual(['Barclays statement, September 2026', "Sara's visa"]),
    );
    expect(within(t).getByRole('checkbox', { name: "Select “Sara's visa”" })).toBeChecked();
    expect(selected()).toBe('1 selected');
  });

  it('sets where many are kept, one place for all, each as it was seen', async () => {
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    fireEvent.click(within(t).getByRole('checkbox', { name: "Select “Mansoor's passport”" }));
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    const button = screen.getByRole('button', { name: 'Set where it’s kept' });
    fireEvent.click(button);
    const sheet = screen.getByRole('dialog', {
      name: 'Where the paper originals of 2 documents are kept',
    });
    const field = within(sheet).getByRole('combobox', {
      name: 'Where the paper originals are kept',
    });
    await waitFor(() => expect(field).toHaveFocus());
    fireEvent.click(within(sheet).getByRole('button', { name: 'Set for 2 documents' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Say where they are kept.');
    fireEvent.change(field, { target: { value: 'Fire safe' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Set for 2 documents' }));
    expect(await screen.findByText('2 documents now kept in “Fire safe”.')).toBeInTheDocument();
    const patches = state.calls.filter((c) => c.method === 'PATCH');
    expect(patches.map((c) => [c.url, c.body, c.headers?.['if-match']])).toEqual([
      ['/api/v1/documents/doc-4', { physical_location: 'Fire safe' }, '"doc-4"'],
      ['/api/v1/documents/doc-1', { physical_location: 'Fire safe' }, '"abc"'],
    ]);
    // Done with: nothing chosen any more.
    await waitFor(() => expect(screen.queryByText(/selected$/)).not.toBeInTheDocument());
  });

  it('changes who can see many once asked, and says Only me’s words once', async () => {
    const state = at('/documents', {
      documents: [
        doc({ id: 'doc-a', title: 'Gym card', owner_member_id: 'me' }),
        doc({ id: 'doc-b', title: 'Library card', owner_member_id: 'me' }),
        doc({ id: 'doc-c', title: 'Old card', owner_member_id: 'me', visibility: 'private' }),
      ],
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(3));
    for (const name of ['Gym card', 'Library card', 'Old card']) {
      fireEvent.click(within(t).getByRole('checkbox', { name: `Select “${name}”` }));
    }
    const bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
    fireEvent.click(within(bar).getByRole('button', { name: 'Visibility' }));
    const sheet = screen.getByRole('dialog', { name: 'Visibility of 3 documents' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Only me' }));
    expect(
      within(sheet).getByText('Nobody else, including the owner of this vault.'),
    ).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Continue' }));
    const ask = screen.getByRole('alertdialog', { name: 'Make 2 documents Only me?' });
    expect(ask).toHaveAccessibleDescription(
      'Nobody else, including the owner of this vault. 1 is Only me already, and stays as it is.',
    );
    fireEvent.click(within(ask).getByRole('button', { name: 'Change visibility' }));
    // The vault's words for it, once, before anything else.
    const notice = await screen.findByRole('dialog', { name: 'Only you can open this' });
    expect(
      state.calls
        .filter((c) => c.method === 'POST' && c.url.endsWith('/visibility'))
        .map((c) => c.url),
    ).toEqual(['/api/v1/documents/doc-a/visibility', '/api/v1/documents/doc-b/visibility']);
    fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
    expect(await screen.findByText('2 documents now Only me.')).toBeInTheDocument();
  });

  describe('many made Only me, with links of the person’s own (5.41)', () => {
    const ATTORNEY: OwnLinkToEnd = {
      id: 's-1',
      kind: 'document',
      recipient_label: 'the attorney',
      collection_name: null,
      expires_at: '2026-10-09T16:00:00Z',
      protection: ['password'],
    };
    const SURVEYOR: OwnLinkToEnd = {
      id: 's-2',
      kind: 'collection',
      recipient_label: 'the surveyor',
      collection_name: 'Flat papers',
      expires_at: '2026-10-12T09:00:00Z',
      protection: [],
    };
    const ACCOUNTANT: OwnLinkToEnd = { ...ATTORNEY, id: 's-3', recipient_label: 'the accountant' };

    /** Three of one's own, two of them with links; all chosen, and made Only me. */
    async function makeThemOnlyMe(over: Partial<FakeState> = {}) {
      const state = at('/documents', {
        timezone: 'UTC',
        documents: [
          doc({ id: 'doc-a', title: 'Gym card', owner_member_id: 'me' }),
          doc({ id: 'doc-b', title: 'Library card', owner_member_id: 'me' }),
          doc({ id: 'doc-c', title: 'Old card', owner_member_id: 'me' }),
        ],
        ownLinksOf: { 'doc-a': [ATTORNEY], 'doc-b': [SURVEYOR, ACCOUNTANT] },
        ...over,
      });
      const t = await table();
      await waitFor(() => expect(titles(t)).toHaveLength(3));
      fireEvent.click(within(t).getByRole('checkbox', { name: 'Select all 3 shown' }));
      const bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
      fireEvent.click(within(bar).getByRole('button', { name: 'Visibility' }));
      const sheet = screen.getByRole('dialog', { name: 'Visibility of 3 documents' });
      fireEvent.click(within(sheet).getByRole('button', { name: 'Only me' }));
      fireEvent.click(within(sheet).getByRole('button', { name: 'Continue' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog', { name: 'Make 3 documents Only me?' })).getByRole(
          'button',
          { name: 'Change visibility' },
        ),
      );
      const asked = await screen.findByRole('alertdialog', {
        name: 'Your links to these documents',
      });
      return { state, t, asked };
    }
    const visibilityCalls = (state: FakeState) =>
      state.calls
        .filter((c) => c.method === 'POST' && c.url.endsWith('/visibility'))
        .map((c) => [c.url.split('/')[4], c.body]);
    const visibilityOf = (state: FakeState, id: string) =>
      state.documents.find((d) => d.id === id)?.visibility;

    it('asks once for all of them, each one’s links under its title; End sends those again, ended', async () => {
      const { state, asked } = await makeThemOnlyMe();
      // Asked once, after the rest: the one without links is Only me already.
      expect(visibilityCalls(state)).toEqual([
        ['doc-a', { visibility: 'private' }],
        ['doc-b', { visibility: 'private' }],
        ['doc-c', { visibility: 'private' }],
      ]);
      expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
      expect(asked).toHaveTextContent(
        '2 of these have 3 links of yours that send them outside the family. Choose whether they end or are kept, now that they are Only me.',
      );
      const gym = within(asked).getByRole('list', { name: 'Your links to “Gym card”' });
      expect(
        within(gym)
          .getAllByRole('listitem')
          .map((li) => li.textContent),
      ).toEqual([expect.stringMatching(/^For the attorney: ends .*; asks for a password\.$/)]);
      const library = within(asked).getByRole('list', { name: 'Your links to “Library card”' });
      expect(
        within(library)
          .getAllByRole('listitem')
          .map((li) => li.textContent),
      ).toEqual([
        expect.stringMatching(/^For the surveyor \(the collection “Flat papers”\): ends /),
        expect.stringMatching(/^For the accountant: ends /),
      ]);
      expect(within(asked).getByRole('radio', { name: 'End these links' })).toBeChecked();
      fireEvent.click(within(asked).getByRole('button', { name: 'Make them Only me' }));
      // The vault's words for Only me, once; then what became of the links.
      const notice = await screen.findByRole('dialog', { name: 'Only you can open this' });
      fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
      expect(
        await screen.findByText('3 documents now Only me. Your 3 links to them have ended.'),
      ).toBeInTheDocument();
      expect(visibilityCalls(state).slice(3)).toEqual([
        ['doc-a', { visibility: 'private', own_links: 'end' }],
        ['doc-b', { visibility: 'private', own_links: 'end' }],
      ]);
      expect(['doc-a', 'doc-b', 'doc-c'].map((id) => visibilityOf(state, id))).toEqual([
        'private',
        'private',
        'private',
      ]);
      expect(state.ownLinksOf).toEqual({ 'doc-a': [], 'doc-b': [] });
    });

    it('put away, those two stay as they were, and chosen; and it says so', async () => {
      const { state, t, asked } = await makeThemOnlyMe();
      fireEvent.click(within(asked).getByRole('button', { name: 'Cancel' }));
      const notice = await screen.findByRole('dialog', { name: 'Only you can open this' });
      fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
      expect(
        await screen.findByText(
          '1 document now Only me. The other 2 were not changed: you did not say what becomes of your links to them, and they are still chosen.',
        ),
      ).toBeInTheDocument();
      expect(visibilityCalls(state)).toHaveLength(3);
      expect(['doc-a', 'doc-b', 'doc-c'].map((id) => visibilityOf(state, id))).toEqual([
        'household',
        'household',
        'private',
      ]);
      await waitFor(() => expect(selected()).toBe('2 selected'));
      expect(within(t).getByRole('checkbox', { name: 'Select “Gym card”' })).toBeChecked();
      expect(within(t).getByRole('checkbox', { name: 'Select “Library card”' })).toBeChecked();
    });

    it('Keep is not offered while the household keeps Only me documents in; asked for meanwhile, it is refused', async () => {
      // The household's rule off: they end, and that is all there is to choose.
      const off = await makeThemOnlyMe({ onlyMeShareable: false });
      expect(within(off.asked).queryByRole('radio', { name: /^Keep them/ })).toBeNull();
      expect(off.asked).toHaveTextContent(
        'This household doesn’t share Only me documents outside the family, so they end.',
      );
      cleanup();
      // On as it asks, and turned off before Keep is sent: the vault refuses
      // Keep for each, in its words, and changes neither.
      const { state, t, asked } = await makeThemOnlyMe();
      fireEvent.click(
        within(asked).getByRole('radio', {
          name: 'Keep them: the people they are for can still open it',
        }),
      );
      state.onlyMeShareable = false;
      fireEvent.click(within(asked).getByRole('button', { name: 'Make them Only me' }));
      const notice = await screen.findByRole('dialog', { name: 'Only you can open this' });
      fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
      const failed = await screen.findByRole('alert');
      expect(within(failed).getByText('2 of the 3 could not be changed:')).toBeInTheDocument();
      expect(within(failed).getByText(`“Gym card”: ${ONLY_ME_KEEP_REFUSED}`)).toBeInTheDocument();
      expect(visibilityCalls(state).slice(3)).toEqual([
        ['doc-a', { visibility: 'private', own_links: 'keep' }],
        ['doc-b', { visibility: 'private', own_links: 'keep' }],
      ]);
      expect(['doc-a', 'doc-b'].map((id) => visibilityOf(state, id))).toEqual([
        'household',
        'household',
      ]);
      await waitFor(() => expect(selected()).toBe('2 selected'));
      expect(within(t).getByRole('checkbox', { name: 'Select “Gym card”' })).toBeChecked();
    });

    it('each of its sheets and questions keeps the focus in, and Escape puts it away (5.41’s sheets)', async () => {
      const { state, asked } = await makeThemOnlyMe();
      // The question: Tab stays in it; Escape is Cancel.
      await expectTabKeptIn(asked);
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
      const notice = await screen.findByRole('dialog', { name: 'Only you can open this' });
      await expectTabKeptIn(notice);
      fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
      expect(
        await screen.findByText(/The other 2 were not changed: you did not say what becomes/),
      ).toBeInTheDocument();
      expect(visibilityCalls(state)).toHaveLength(3);
      // Who can see them, and its "are you sure?": each in turn, and Escape.
      const bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
      const button = within(bar).getByRole('button', { name: 'Visibility' });
      press(button);
      const sheet = screen.getByRole('dialog', { name: 'Visibility of 2 documents' });
      await expectTabKeptIn(sheet);
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await waitFor(() => expect(button).toHaveFocus());
      press(button);
      const choose = screen.getByRole('dialog', { name: 'Visibility of 2 documents' });
      fireEvent.click(within(choose).getByRole('button', { name: 'Only me' }));
      fireEvent.click(within(choose).getByRole('button', { name: 'Continue' }));
      const sure = screen.getByRole('alertdialog', { name: 'Make 2 documents Only me?' });
      await expectTabKeptIn(sure);
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      await waitFor(() => expect(button).toHaveFocus());
      // And where it is kept, and Move to the Trash's question.
      fireEvent.click(within(bar).getByRole('button', { name: 'Set where it’s kept' }));
      const where = screen.getByRole('dialog', { name: /Where .* kept/ });
      await expectTabKeptIn(where);
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      fireEvent.click(within(bar).getByRole('button', { name: 'Move to the Trash' }));
      const trash = screen.getByRole('alertdialog', { name: 'Move 2 documents to the Trash?' });
      await expectTabKeptIn(trash);
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(state.calls.filter((c) => c.method === 'DELETE')).toEqual([]);
    });

    it('a link a restore paused ends either way: Keep keeps the rest, and says so', async () => {
      const { state, asked } = await makeThemOnlyMe({
        ownLinksOf: {
          'doc-a': [{ ...ATTORNEY, will_end: true }],
          'doc-b': [SURVEYOR, ACCOUNTANT],
        },
      });
      expect(
        within(asked).getByRole('list', { name: 'Your links to “Gym card”' }),
      ).toHaveTextContent(
        'It ends either way: paused after a restore, it cannot be turned back on while this is Only me.',
      );
      fireEvent.click(
        within(asked).getByRole('radio', {
          name: 'Keep them: the people they are for can still open it',
        }),
      );
      fireEvent.click(within(asked).getByRole('button', { name: 'Make them Only me' }));
      const notice = await screen.findByRole('dialog', { name: 'Only you can open this' });
      fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
      // Only Library card's are kept: only it can still be opened by them.
      expect(
        await screen.findByText(
          '3 documents now Only me. Your 2 links to them are kept: the people they are for can still open “Library card”. Another has ended: paused after a restore, it could not be turned back on.',
        ),
      ).toBeInTheDocument();
      expect(state.ownLinksOf).toEqual({ 'doc-a': [], 'doc-b': [SURVEYOR, ACCOUNTANT] });
    });

    /** Only those with links chosen: Gym card and Library card, made Only me. */
    async function onlyThoseWithLinks(over: Partial<FakeState> = {}) {
      const state = at('/documents', {
        timezone: 'UTC',
        documents: [
          doc({ id: 'doc-a', title: 'Gym card', owner_member_id: 'me' }),
          doc({ id: 'doc-b', title: 'Library card', owner_member_id: 'me' }),
          doc({ id: 'doc-c', title: 'Old card', owner_member_id: 'me' }),
        ],
        ownLinksOf: { 'doc-a': [ATTORNEY], 'doc-b': [SURVEYOR, ACCOUNTANT] },
        ...over,
      });
      const t = await table();
      await waitFor(() => expect(titles(t)).toHaveLength(3));
      for (const name of ['Gym card', 'Library card']) {
        fireEvent.click(within(t).getByRole('checkbox', { name: `Select “${name}”` }));
      }
      const bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
      fireEvent.click(within(bar).getByRole('button', { name: 'Visibility' }));
      const sheet = screen.getByRole('dialog', { name: 'Visibility of 2 documents' });
      fireEvent.click(within(sheet).getByRole('button', { name: 'Only me' }));
      fireEvent.click(within(sheet).getByRole('button', { name: 'Continue' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog', { name: 'Make 2 documents Only me?' })).getByRole(
          'button',
          { name: 'Change visibility' },
        ),
      );
      const asked = await screen.findByRole('alertdialog', {
        name: 'Your links to these documents',
      });
      return { state, asked };
    }

    it('every one chosen with links: the sentence said the first time is said, from the answers to the question (F1)', async () => {
      const { state, asked } = await onlyThoseWithLinks();
      fireEvent.click(within(asked).getByRole('button', { name: 'Make them Only me' }));
      const notice = await screen.findByRole('dialog', { name: /^Only you can open this/ });
      expect(notice).toHaveTextContent(PRIVATE_NOTICE_BODY);
      fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
      expect(
        await screen.findByText('2 documents now Only me. Your 3 links to them have ended.'),
      ).toBeInTheDocument();
      expect(state.privateNoticesShown).toEqual(['doc-a', 'doc-b']);
    });

    it('the sentence said the first time is the one said, though another’s answer comes first (F1)', async () => {
      // Gym card has had it: its answer says only what is true now.
      const { asked } = await onlyThoseWithLinks({ privateNoticesShown: ['doc-a'] });
      fireEvent.click(within(asked).getByRole('button', { name: 'Make them Only me' }));
      const notice = await screen.findByRole('dialog', { name: /^Only you can open this/ });
      expect(notice).toHaveTextContent(PRIVATE_NOTICE_BODY);
    });

    it('a collection’s link holding two of them is one link; links others made are said by document, never added up (F2, F3)', async () => {
      // The surveyor's link is the collection's, holding both.
      const { asked } = await onlyThoseWithLinks({
        ownLinksOf: { 'doc-a': [SURVEYOR], 'doc-b': [SURVEYOR, ACCOUNTANT] },
        othersLinksOf: { 'doc-a': 1, 'doc-b': 1 },
      });
      expect(asked).toHaveTextContent(
        '2 of these have 2 links of yours that send them outside the family.',
      );
      expect(asked).toHaveTextContent('Links others made to them stop.');
      expect(asked).not.toHaveTextContent(/The 2 links others made/);
      fireEvent.click(within(asked).getByRole('button', { name: 'Make them Only me' }));
      const notice = await screen.findByRole('dialog', { name: /^Only you can open this/ });
      fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
      expect(
        await screen.findByText('2 documents now Only me. Your 2 links to them have ended.'),
      ).toBeInTheDocument();
      cleanup();
      // Links others made to one of them: how many, and to which.
      const one = await onlyThoseWithLinks({ othersLinksOf: { 'doc-b': 2 } });
      expect(one.asked).toHaveTextContent('The 2 links others made to “Library card” stop.');
    });

    it('a link taken back while it is asked is counted as the vault counted it (F2)', async () => {
      const { state, asked } = await onlyThoseWithLinks();
      // The accountant's link, taken back meanwhile: Library card has one now.
      (state.ownLinksOf as Record<string, OwnLinkToEnd[]>)['doc-b'] = [SURVEYOR];
      fireEvent.click(within(asked).getByRole('button', { name: 'Make them Only me' }));
      const notice = await screen.findByRole('dialog', { name: /^Only you can open this/ });
      fireEvent.click(within(notice).getByRole('button', { name: 'I understand' }));
      expect(
        await screen.findByText('2 documents now Only me. Your 2 links to them have ended.'),
      ).toBeInTheDocument();
    });
  });

  it('says, before it asks, that Only me documents would be seen by more people (W7)', async () => {
    at('/documents', {
      documents: [
        doc({ id: 'doc-a', title: 'Diary', owner_member_id: 'me', visibility: 'private' }),
        doc({ id: 'doc-b', title: 'Gym card', owner_member_id: 'me' }),
      ],
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(2));
    for (const name of ['Diary', 'Gym card']) {
      fireEvent.click(within(t).getByRole('checkbox', { name: `Select “${name}”` }));
    }
    const bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
    fireEvent.click(within(bar).getByRole('button', { name: 'Visibility' }));
    const sheet = screen.getByRole('dialog', { name: 'Visibility of 2 documents' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adults only' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Continue' }));
    const ask = screen.getByRole('alertdialog', { name: 'Make 2 documents Adults only?' });
    expect(ask).toHaveAccessibleDescription(
      'The teens and viewers will not see them. 1 of these is Only me now: Adults only lets every adult see it.',
    );
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
    // To Everyone, the same, in its words.
    fireEvent.click(within(bar).getByRole('button', { name: 'Visibility' }));
    const again = screen.getByRole('dialog', { name: 'Visibility of 2 documents' });
    fireEvent.click(within(again).getByRole('button', { name: 'Everyone in the family' }));
    fireEvent.click(within(again).getByRole('button', { name: 'Continue' }));
    expect(
      screen.getByRole('alertdialog', { name: 'Let everyone in the family see 1 document?' }),
    ).toHaveAccessibleDescription(
      'Anybody with a sign-in here can open them. 1 of these is Only me now: everyone in the family will see it. 1 is Everyone already, and stays as it is.',
    );
  });

  it('a run stopped short says what it did not do, and keeps those chosen (W9)', async () => {
    at('/documents', {
      stepUpNeeded: true,
      documents: [
        doc({ id: 'doc-a', title: 'Diary', owner_member_id: 'me', visibility: 'private' }),
        doc({ id: 'doc-b', title: 'Letters', owner_member_id: 'me', visibility: 'private' }),
      ],
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(2));
    for (const name of ['Diary', 'Letters']) {
      fireEvent.click(within(t).getByRole('checkbox', { name: `Select “${name}”` }));
    }
    const bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
    fireEvent.click(within(bar).getByRole('button', { name: 'Visibility' }));
    const sheet = screen.getByRole('dialog', { name: 'Visibility of 2 documents' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Everyone in the family' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Continue' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Change visibility',
      }),
    );
    // Out of Only me asks who is asking; not answered.
    const prompt = await screen.findByRole('dialog', { name: 'Just checking it is you' });
    fireEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    expect(
      await screen.findByText(
        'Nothing was changed: you did not confirm it is you. 2 documents are still chosen.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(selected()).toBe('2 selected'));
    expect(within(t).getByRole('checkbox', { name: 'Select “Diary”' })).toBeChecked();
    expect(within(t).getByRole('checkbox', { name: 'Select “Letters”' })).toBeChecked();
  });

  it('puts many into a collection at once', async () => {
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    fireEvent.click(
      within(t).getByRole('checkbox', { name: 'Select “Barclays statement, September 2026”' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add to a collection' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add 2 documents to a collection' });
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Add to “Travel”' }));
    await within(sheet).findByText('2 documents added to “Travel”.');
    const put = state.calls.find((c) => c.method === 'POST' && c.url.endsWith('/items'));
    expect(put?.body).toEqual({ document_ids: ['doc-2', 'doc-4'] });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done' }));
    expect(await screen.findByText('2 documents added to “Travel”.')).toBeInTheDocument();
  });

  it('a row is a link to its document; boxes are labelled, and the header’s chooses every row shown', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    // The keyboard's way to a document is its title, a real link.
    expect(within(t).getByRole('link', { name: "Mansoor's passport" })).toHaveAttribute(
      'href',
      '/documents/doc-1',
    );
    const all = within(t).getByRole('checkbox', { name: 'Select all 4 shown' });
    act(() => all.focus());
    fireEvent.click(all);
    expect(within(t).getAllByRole('checkbox', { checked: true })).toHaveLength(5);
    expect(selected()).toBe('4 selected');
    // How many are chosen is said as it changes (W1).
    expect(screen.getByText('4 selected', { selector: '.visually-hidden' })).toHaveAttribute(
      'role',
      'status',
    );
    // One taken out: the header's is neither, said as mixed.
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    expect((all as HTMLInputElement).indeterminate).toBe(true);
    expect(all).not.toBeChecked();
    fireEvent.click(all);
    expect(all).toBeChecked();
    fireEvent.click(all);
    expect(within(t).queryAllByRole('checkbox', { checked: true })).toEqual([]);
    expect(
      screen.getByText('Tick documents to do something with many at once.'),
    ).toBeInTheDocument();
    // A click on the row, not on its box, opens it: beside the list, which
    // stays where it is.
    fireEvent.click(within(t).getByText('Desk drawer'));
    const aside = await screen.findByRole('dialog', { name: "Sara's visa" });
    expect(within(aside).getByRole('heading', { name: "Sara's visa", level: 2 })).toHaveFocus();
    expect(window.location.pathname).toBe('/documents');
  });

  it('is one stop for Tab: the arrows move between its cells, and what to do with the chosen comes straight after it (W1)', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    /** What Tab can reach in the grid. */
    const stops = () =>
      [...t.querySelectorAll<HTMLElement>('[tabindex], a, button, input')].filter(
        (el) => el.tabIndex >= 0,
      );
    // One, the first row's box.
    const first = within(t).getByRole('checkbox', {
      name: 'Select “Barclays statement, September 2026”',
    });
    expect(stops()).toEqual([first]);
    act(() => first.focus());
    fireEvent.click(first);
    // Right: its title; down: the next row's title; up, and up again: the head.
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    const barclays = within(t).getByRole('link', { name: 'Barclays statement, September 2026' });
    expect(barclays).toHaveFocus();
    fireEvent.keyDown(barclays, { key: 'ArrowDown' });
    const deed = within(t).getByRole('link', { name: 'House deed' });
    expect(deed).toHaveFocus();
    // Still one stop for Tab: wherever the focus last was.
    expect(stops()).toEqual([deed]);
    fireEvent.keyDown(deed, { key: 'ArrowUp' });
    fireEvent.keyDown(barclays, { key: 'ArrowUp' });
    expect(within(t).getByRole('button', { name: /^Title/ })).toHaveFocus();
    // A cell with no control of its own takes the focus itself.
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowDown' });
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(
      within(t).getAllByText('Bank / investment statement')[0]?.closest('td'),
    );
    // Home, End; with Control, the first cell and the last.
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' });
    expect(document.activeElement?.closest('td')).toBe(
      within(t).getAllByRole('row')[1]?.lastElementChild,
    );
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Home' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'End', ctrlKey: true });
    expect(document.activeElement?.closest('td')).toBe(
      within(t).getAllByRole('row').at(-1)?.lastElementChild,
    );
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Home', ctrlKey: true });
    expect(document.activeElement).toBe(
      within(t).getByRole('checkbox', { name: 'Select all 4 shown' }),
    );
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'PageDown' });
    expect(document.activeElement).toBe(
      within(t).getByRole('checkbox', { name: "Select “Sara's visa”" }),
    );
    // After the grid, in the page's order, the next stop is the bar's first action.
    const bar = screen.getByRole('region', { name: 'What to do with the chosen documents' });
    const everything = [
      ...document.querySelectorAll<HTMLElement>('a, button, input, select, [tabindex]'),
    ].filter((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled);
    const from = everything.indexOf(document.activeElement as HTMLElement);
    expect(everything[from + 1]).toBe(within(bar).getAllByRole('button')[0]);
  });

  it('shows the whole of words cut short, on hover and on focus, measured as they are then, and Escape puts them away (W11)', async () => {
    // jsdom lays nothing out: here, every cell's words are wider than it.
    const cut = (el: Element, wide: number) => ((el as HTMLElement).dataset?.clip ? wide : 0);
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
      return cut(this, 400);
    });
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
      return cut(this, 100);
    });
    // The kinds come after the rows.
    let types: () => void = () => undefined;
    at('/documents', {
      hold: (method, path) =>
        method === 'GET' && path === '/api/v1/document-types'
          ? new Promise<void>((go) => {
              types = go;
            })
          : undefined,
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const tip = () => document.querySelector('.clip-tip');
    const place = within(t).getByText('Desk drawer');
    // No cell is a stop for Tab of its own.
    expect(place).not.toHaveAttribute('tabindex', '0');
    fireEvent.mouseOver(place);
    expect(tip()).toHaveTextContent('Desk drawer');
    // Said on the page already: not a second time to a screen reader.
    expect(tip()).toHaveAttribute('aria-hidden', 'true');
    fireEvent.mouseOut(place);
    expect(tip()).toBeNull();
    // By the arrows, the cell is focused, and its words shown.
    const box = within(t).getByRole('checkbox', { name: "Select “Sara's visa”" });
    act(() => box.focus());
    for (let i = 0; i < 8; i++) {
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowRight' });
    }
    expect(document.activeElement).toBe(place.closest('td'));
    expect(tip()).toHaveTextContent('Desk drawer');
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
    expect(tip()).toBeNull();
    // The kinds arrive: the Kind cell is measured as it is now.
    act(() => types());
    await waitFor(() => expect(within(t).getAllByText('Passport').length).toBeGreaterThan(0));
    for (let i = 0; i < 6; i++) {
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowLeft' });
    }
    expect(document.activeElement?.textContent).toBe('Passport');
    expect(tip()).toHaveTextContent('Passport');
    // A title's words are its link's, which takes the focus itself.
    const link = within(t).getByRole('link', { name: 'Barclays statement, September 2026' });
    act(() => link.focus());
    expect(tip()).toHaveTextContent('Barclays statement, September 2026');
    act(() => link.blur());
    expect(tip()).toBeNull();
  });

  it('the arrows leave the scrolling to the table, which scrolls only as far as it must (F2)', async () => {
    at('/documents', {}, 'owner', MID);
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    // No scroll-padding: with it, a browser scrolls a pinned cell or the head
    // "into view" as it takes the focus — back to the left, and up.
    const wrap = t.closest('.tbl-wrap') as HTMLElement;
    expect(wrap.style.scrollPaddingLeft).toBe('');
    expect(wrap.style.scrollPaddingTop).toBe('');
    // Nor its own scroll, which puts a row out of sight in the middle of the box.
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    const first = within(t).getByRole('checkbox', {
      name: 'Select “Barclays statement, September 2026”',
    });
    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(within(t).getByRole('checkbox', { name: 'Select “House deed”' })).toHaveFocus();
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowUp' });
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowUp' });
    expect(within(t).getByRole('checkbox', { name: 'Select all 4 shown' })).toHaveFocus();
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
  });

  it('a focused cell is scrolled clear of the pinned box and title (W3)', async () => {
    at('/documents', {}, 'owner', MID);
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const wrap = t.closest('.tbl-wrap') as HTMLDivElement;
    // A box 600 px wide, its left at 0, scrolled 300 px across; the box and
    // title pinned over its first 212 px; and the Kind cell, at 80-176, under them.
    let left = 300;
    Object.defineProperty(wrap, 'scrollLeft', {
      configurable: true,
      get: () => left,
      set: (v: number) => {
        left = v;
      },
    });
    Object.defineProperty(wrap, 'clientWidth', { configurable: true, get: () => 600 });
    Object.defineProperty(wrap, 'clientHeight', { configurable: true, get: () => 400 });
    const rect = (l: number, w: number, top = 60) =>
      ({ left: l, right: l + w, top, bottom: top + 40, width: w, height: 40 }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this === wrap) return rect(0, 600, 0);
      if (this.matches('thead')) return rect(0, 1000, 0);
      if (this.matches('thead .col-pick')) return rect(0, 44, 0);
      if (this.matches('thead .col-title')) return rect(44, 168, 0);
      if (this.matches('td') && this.textContent === 'Passport') return rect(80, 96);
      return rect(400, 50);
    });
    const kind = within(t).getAllByText('Passport')[0]?.closest('td') as HTMLElement;
    act(() => kind.focus());
    // Scrolled back by what the pinned columns covered: 212 - 80.
    expect(left).toBe(300 - 132);
  });

  it('a click beside a row’s box is the box’s; and Back from a document finds what was chosen, and every page shown (W4)', async () => {
    const many = Array.from({ length: 130 }, (_, i) =>
      doc({
        id: `doc-${String(i).padStart(3, '0')}`,
        title: `Statement ${String(i).padStart(3, '0')}`,
      }),
    );
    at('/documents', { documents: many, collections: [] });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(100));
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    await waitFor(() => expect(titles(t)).toHaveLength(130));
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “Statement 120”' }));
    // A near miss on the next box: its cell, not the box.
    const cell = within(t)
      .getByRole('checkbox', { name: 'Select “Statement 121”' })
      .closest('td') as HTMLElement;
    fireEvent.click(cell);
    expect(window.location.pathname).toBe('/documents');
    // To a document — beside the list, then as its own page — and Back.
    fireEvent.click(within(t).getByRole('link', { name: 'Statement 125' }));
    const aside = await screen.findByRole('dialog', { name: 'Statement 125' });
    fireEvent.click(within(aside).getByRole('link', { name: 'Open as a page' }));
    await screen.findByRole('heading', { name: 'Statement 125', level: 1 });
    act(() => window.history.back());
    const again = await table();
    await waitFor(() => expect(titles(again)).toHaveLength(130));
    expect(within(again).getByRole('checkbox', { name: 'Select “Statement 120”' })).toBeChecked();
    expect(selected()).toBe('1 selected');
  }, 60_000);

  it('a new sort or filter starts the choosing again', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    expect(selected()).toBe('1 selected');
    fireEvent.click(within(t).getByRole('button', { name: /^Person/ }));
    // The rows again, in their new order: none of them chosen.
    await waitFor(() => expect(window.location.search).toBe('?sort=person'));
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    expect(within(t).getByRole('checkbox', { name: 'Select “House deed”' })).not.toBeChecked();
    expect(selected()).toBeNull();
  });

  it('Clear selection and Dismiss give the focus back to the header’s box (W13)', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const all = within(t).getByRole('checkbox', { name: 'Select all 4 shown' });
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    const clear = screen.getByRole('button', { name: 'Clear selection' });
    act(() => clear.focus());
    fireEvent.click(clear);
    await waitFor(() => expect(all).toHaveFocus());
    // After an action, its outcome; Dismiss, and back to the box.
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move to the Trash' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Move to the Trash' }),
    );
    const dismiss = await screen.findByRole('button', { name: 'Dismiss' });
    act(() => dismiss.focus());
    fireEvent.click(dismiss);
    await waitFor(() =>
      expect(within(t).getByRole('checkbox', { name: 'Select all 3 shown' })).toHaveFocus(),
    );
  });

  it('the Columns menu shuts when the focus leaves it (W14)', async () => {
    at('/documents');
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    const kind = screen.getByRole('checkbox', { name: 'Kind' });
    act(() => kind.focus());
    expect(screen.getByRole('group', { name: 'Columns shown' })).toBeInTheDocument();
    // Within it, it stays.
    act(() => screen.getByRole('checkbox', { name: 'Person' }).focus());
    expect(screen.getByRole('group', { name: 'Columns shown' })).toBeInTheDocument();
    act(() => filterButton(screen.getByRole('group', { name: 'Filters' }), 'Person').focus());
    expect(screen.queryByRole('group', { name: 'Columns shown' })).not.toBeInTheDocument();
  });

  it('a press on a column’s name in the Columns menu shows or hides it, and the menu stays (F1)', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const columns = screen.getByRole('button', { name: 'Columns' });
    press(columns);
    expect(columns).toHaveFocus();
    // Its name, not its box: words that cannot take the focus.
    press(within(screen.getByRole('group', { name: 'Columns shown' })).getByText('Location'));
    const menu = screen.getByRole('group', { name: 'Columns shown' });
    expect(within(menu).getByRole('checkbox', { name: 'Location' })).not.toBeChecked();
    expect(headers(t)).not.toContain('Location');
    // And from another column's box, in focus: the same.
    act(() => within(menu).getByRole('checkbox', { name: 'Kind' }).focus());
    press(within(menu).getByText('Location'));
    expect(screen.getByRole('group', { name: 'Columns shown' })).toBeInTheDocument();
    expect(headers(t)).toContain('Location');
  });

  it('is one stop for Tab still, after its last column goes, or its last row (F3)', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    // The last column's cell — before the ⋯, pinned at the end (0.9.0) —
    // then that column hidden.
    const first = within(t).getByRole('checkbox', {
      name: 'Select “Barclays statement, September 2026”',
    });
    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'End' });
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowLeft' });
    expect(document.activeElement?.closest('td')).not.toHaveClass('col-more');
    const last = headers(t).at(-1) as string;
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('checkbox', { name: last }));
    expect(headers(t)).not.toContain(last);
    const deed = within(t).getByRole('checkbox', { name: 'Select “House deed”' });
    act(() => deed.focus());
    expect(gridStops(t)).toEqual([deed]);
    // The last row's box, then that row moved to the Trash; Dismiss.
    const visa = within(t).getByRole('checkbox', { name: "Select “Sara's visa”" });
    act(() => visa.focus());
    fireEvent.click(visa);
    fireEvent.click(screen.getByRole('button', { name: 'Move to the Trash' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Move to the Trash' }),
    );
    const dismiss = await screen.findByRole('button', { name: 'Dismiss' });
    await waitFor(() => expect(titles(t)).toHaveLength(3));
    act(() => dismiss.focus());
    fireEvent.click(dismiss);
    const all = within(t).getByRole('checkbox', { name: 'Select all 3 shown' });
    await waitFor(() => expect(all).toHaveFocus());
    expect(gridStops(t)).toEqual([all]);
  });

  it('an empty table is still a stop for Tab; and with the last documents gone, Dismiss gives the focus to the heading (F4)', async () => {
    at('/documents', { documents: [] });
    let t = await table();
    await screen.findByText('Nothing here yet.');
    // Not the header's box, which has nothing to choose: the first sort —
    // and, after it, the line at its edge (0.9.0, TW).
    expect(within(t).getByRole('checkbox', { name: /^Select all/ })).toBeDisabled();
    expect(gridStops(t)).toEqual([
      within(t).getByRole('button', { name: /^Title/ }),
      within(t).getByRole('separator', { name: 'Width of Title' }),
    ]);
    cleanup();

    at('/documents');
    t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select all 4 shown' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move to the Trash' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Move to the Trash' }),
    );
    const dismiss = await screen.findByRole('button', { name: 'Dismiss' });
    await screen.findByText('Nothing here yet.');
    act(() => dismiss.focus());
    fireEvent.click(dismiss);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Documents', level: 1 })).toHaveFocus(),
    );
  });

  it('the next person to sign in at this tab, pressing Back, finds none of the last one’s choices (F5)', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    expect(selected()).toBe('1 selected');
    fireEvent.click(within(t).getByRole('link', { name: 'House deed' }));
    const aside = await screen.findByRole('dialog', { name: 'House deed' });
    fireEvent.click(within(aside).getByRole('link', { name: 'Open as a page' }));
    await screen.findByRole('heading', { name: 'House deed', level: 1 });
    // Signed out, from the document.
    fireEvent.click(screen.getByRole('button', { name: /^Your account/ }));
    const signOut = await screen.findByRole('menuitem', { name: 'Sign out' });
    await act(async () => {
      fireEvent.click(signOut);
    });
    // Sara signs in, at the same tab.
    const fake = globalThis.fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      String(input instanceof Request ? input.url : input).includes('/api/v1/auth/password')
        ? Promise.resolve(Response.json({ ...TOKENS, member_id: 'm-2', role: 'adult' }))
        : fake(input, init),
    );
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'sara@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct horse battery' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    // Back: the table as Sara has it, nothing of Mansoor's chosen.
    act(() => window.history.back());
    const again = await table();
    const deed = await within(again).findByRole('checkbox', { name: 'Select “House deed”' });
    expect(deed).not.toBeChecked();
    expect(selected()).toBeNull();
  });

  it('a "+1" collection names the rest: in a tip, and to a screen reader (W10)', async () => {
    at('/documents', {
      collections: [TRAVEL, { ...TRAVEL, id: 'collection-x', name: 'Tax', items: ['doc-3'] }],
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const visa = within(t).getByRole('link', { name: "Sara's visa" }).closest('tr') as HTMLElement;
    const cell = within(visa).getByText('Tax').closest('td') as HTMLElement;
    // Heard whole: "Tax, Travel", never "+1".
    expect(within(cell).getByText(', Travel')).toHaveClass('visually-hidden');
    expect(within(cell).getByText('+1')).toHaveAttribute('aria-hidden', 'true');
    // Shown whole on hover, though nothing is cut.
    fireEvent.mouseOver(within(cell).getByText('+1'));
    expect(document.querySelector('.clip-tip')).toHaveTextContent('Tax, Travel');
  });

  it('a tip goes with its row, though the pointer never left it', async () => {
    at('/documents', {
      collections: [TRAVEL, { ...TRAVEL, id: 'collection-x', name: 'Tax', items: ['doc-3'] }],
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const visa = within(t).getByRole('link', { name: "Sara's visa" }).closest('tr') as HTMLElement;
    fireEvent.mouseOver(within(visa).getByText('+1'));
    expect(document.querySelector('.clip-tip')).toHaveTextContent('Tax, Travel');
    // The row to the Trash, the pointer where it was: nothing says it left.
    fireEvent.click(within(visa).getByRole('checkbox', { name: "Select “Sara's visa”" }));
    fireEvent.click(screen.getByRole('button', { name: 'Move to the Trash' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Move to the Trash' }),
    );
    await waitFor(() => expect(titles(t)).toHaveLength(3));
    expect(document.querySelector('.clip-tip')).toBeNull();
  });

  it('after Show more, the focus is on the first of the new rows; the button is never off to one side (W2)', async () => {
    const many = Array.from({ length: 130 }, (_, i) =>
      doc({
        id: `doc-${String(i).padStart(3, '0')}`,
        title: `Statement ${String(i).padStart(3, '0')}`,
      }),
    );
    let release: () => void = () => undefined;
    let holding = false;
    at('/documents', {
      documents: many,
      collections: [],
      hold: (method, path) =>
        holding && method === 'GET' && path === '/api/v1/documents'
          ? new Promise<void>((go) => {
              release = go;
            })
          : undefined,
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(100));
    const more = screen.getByRole('button', { name: 'Show more' });
    expect(t.closest('.tbl-wrap')).not.toContainElement(more);
    act(() => more.focus());
    holding = true;
    fireEvent.click(more);
    // While it is on its way the button keeps the focus: not disabled, said so.
    const loading = await screen.findByRole('button', { name: 'Loading more…' });
    expect(loading).toHaveAttribute('aria-disabled', 'true');
    expect(loading).not.toBeDisabled();
    expect(loading).toHaveFocus();
    holding = false;
    act(() => release());
    await waitFor(() => expect(titles(t)).toHaveLength(130));
    await waitFor(() =>
      expect(within(t).getByRole('link', { name: 'Statement 100' })).toHaveFocus(),
    );
  }, 60_000);

  it('shows more after the last page’s cursor, and says how many there are', async () => {
    const many = Array.from({ length: 130 }, (_, i) =>
      doc({
        id: `doc-${String(i).padStart(3, '0')}`,
        title: `Statement ${String(i).padStart(3, '0')}`,
      }),
    );
    const state = at('/documents', { documents: many, collections: [] });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(100));
    expect(screen.getByText('130 documents')).toBeInTheDocument();
    expect(screen.getByText('100 of 130 shown')).toBeInTheDocument();
    // No collections: no column and no filter for them.
    expect(headers(t)).not.toContain('Collections');
    expect(screen.queryByRole('button', { name: /^Collection: / })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    await waitFor(() => expect(titles(t)).toHaveLength(130));
    expect(lastQuery(state).get('cursor')).toBe('100');
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  }, 60_000);

  it('says plainly when there is nothing, and when the vault cannot be reached', async () => {
    at('/documents', { documents: [] });
    const t = await table();
    expect(await within(t).findByText('Nothing here yet.')).toBeInTheDocument();
    cleanup();
    at('/documents', {
      refuseWith: (method, path) =>
        method === 'GET' && path === '/api/v1/documents'
          ? { status: 500, code: 'internal', message: 'Something went wrong in the vault.' }
          : undefined,
    });
    expect(await screen.findByText('Something went wrong in the vault.')).toBeInTheDocument();
    expect(
      within(await table()).getByText('The documents could not be loaded.'),
    ).toBeInTheDocument();
  });

  it('is the same table between 768 and 1023 px', async () => {
    at('/documents', {}, 'owner', MID);
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    expect(t.querySelector('th.col-title')).not.toBeNull();
    expect(t.querySelector('th.col-pick')).not.toBeNull();
    await expectAccessible();
  });

  it('has nothing axe finds, with documents chosen and an action open', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    await expectAccessible();
    fireEvent.click(within(t).getByRole('checkbox', { name: 'Select “House deed”' }));
    await expectAccessible();
    fireEvent.click(screen.getByRole('button', { name: 'Move to the Trash' }));
    await expectAccessible();
  });
  it('each row has a ⋯, pinned at the right, offering what the phone list’s ⋯ does (0.9.0)', async () => {
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    // The last column: the ⋯, named for a screen reader, never a sort.
    const last = within(t).getAllByRole('columnheader').at(-1) as HTMLElement;
    expect(last).toHaveClass('col-more');
    expect(last).toHaveTextContent('Actions');
    expect(within(last).queryByRole('button')).toBeNull();
    for (const title of titles(t)) {
      const more = within(t).getByRole('button', { name: `Actions for “${title}”` });
      expect(more.closest('td')).toHaveClass('col-more');
    }
    const more = within(t).getByRole('button', { name: 'Actions for “House deed”' });
    more.focus();
    fireEvent.click(more);
    const menu = await screen.findByRole('menu', { name: 'Actions for “House deed”' });
    // Drawn out of its sticky cell, which kept it under the table's sticky
    // header (0.9.0, the owner's screenshot): at the end of the page's main
    // landmark, with nothing of the table around it.
    expect(menu.closest('td, tr, table, .tbl-wrap')).toBeNull();
    expect(menu.closest('main')).not.toBeNull();
    const items = within(menu)
      .getAllByRole('menuitem')
      .map((i) => i.textContent);
    expect(items).toEqual(
      expect.arrayContaining(['Open', 'Edit details', 'Add to a collection', 'Move to the Trash']),
    );
    // Not a collection's page: nothing to take out of; and no longer needed is the details'.
    expect(items).not.toContain('Remove from this collection');
    expect(items).not.toContain('Mark as no longer needed');
    // A press inside the menu is the menu's: the row does not open.
    fireEvent.click(menu);
    expect(window.location.pathname).toBe('/documents');
    await expectAccessible();
    // Add to a collection, from the row's ⋯ as from the phone list's.
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Add to a collection' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add “House deed” to a collection' });
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Add to “Travel”' }));
    expect(await within(sheet).findByText('“House deed” is in “Travel” now.')).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(more).toHaveFocus());
    expect(state.collections?.[0]?.items).toEqual(['doc-1', 'doc-3', 'doc-4']);

    // Moved to the Trash from it: said above the table; the focus on the next row's ⋯.
    fireEvent.click(within(t).getByRole('button', { name: "Actions for “Mansoor's passport”" }));
    const again = await screen.findByRole('menu', { name: "Actions for “Mansoor's passport”" });
    fireEvent.click(within(again).getByRole('menuitem', { name: 'Move to the Trash' }));
    const sure = await screen.findByRole('alertdialog', { name: 'Move to the Trash?' });
    fireEvent.click(within(sure).getByRole('button', { name: 'Move to the Trash' }));
    await waitFor(() => expect(titles(t)).not.toContain("Mansoor's passport"));
    const said = await screen.findByText(
      "“Mansoor's passport” moved to the Trash. You can bring it back from there.",
    );
    expect(said.closest('td')).toBeNull();
    expect(document.activeElement).toHaveAccessibleName(/^Actions for “/);
    expect(document.activeElement?.closest('td')).toHaveClass('col-more');
    await expectAccessible();
  });
});

describe('the Documents table’s columns, balanced and widened (0.9.0, TW)', () => {
  const KEY = 'fdv.documents.columns.me';
  const NAMES = [
    'Title',
    'Kind',
    'Person',
    'Issued',
    'Expires',
    'Status',
    'Visibility',
    'Location',
    'Collections',
  ];
  const line = (t: HTMLElement, name: string) =>
    within(t).getByRole('separator', { name: `Width of ${name}` });
  const now = (el: HTMLElement) => Number(el.getAttribute('aria-valuenow'));
  /** Long enough for a sort, which goes through the address, to have been drawn. */
  const settled = () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
  const sortOf = (t: HTMLElement, name: string) =>
    (
      within(t)
        .getByRole('button', { name: new RegExp(`^${name}`) })
        .closest('th') as HTMLElement
    ).getAttribute('aria-sort');
  /** The window this wide: what the table's room is worked out from before it is measured. */
  const windowOf = (px: number) =>
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: px });
  let was = 1024;
  beforeEach(() => {
    was = window.innerWidth;
  });
  afterEach(() => windowOf(was));

  it('starts each column as wide as what it usually says, the title what is left (1,650 px)', async () => {
    windowOf(1650);
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    // A line at the edge of each column's header, the title's too — never the box's, nor the ⋯'s.
    expect(within(t).getAllByRole('separator')).toHaveLength(NAMES.length);
    expect(t.querySelector('th.col-pick [role="separator"]')).toBeNull();
    expect(t.querySelector('th.col-more [role="separator"]')).toBeNull();
    const widths = Object.fromEntries(NAMES.map((n) => [n, now(line(t, n))]));
    expect(widths).toEqual({
      Title: 262,
      Kind: 162,
      Person: 92,
      Issued: 106,
      Expires: 106,
      Status: 184,
      Visibility: 118,
      Location: 122,
      Collections: 132,
    });
    const title = line(t, 'Title');
    expect(title).toHaveAttribute('aria-orientation', 'vertical');
    expect(title).toHaveAttribute('aria-valuemin', '160');
    expect(title).toHaveAttribute('aria-valuemax', '960');
    // The table as wide as its box (the window less the sidebar, the
    // page's padding and the box's border), each column as wide as its line says.
    expect(t.style.width).toBe('1384px');
    const cols = [...t.querySelectorAll<HTMLElement>('colgroup col')].map((c) => c.style.width);
    expect(cols).toEqual(['44px', ...NAMES.map((n) => `${widths[n] ?? 0}px`), '56px']);
    // Its header in shorter words, whole on one line; its name in full elsewhere.
    expect(within(t).getByRole('button', { name: /^Visibility/ })).toBeInTheDocument();
    await expectAccessible();
  });

  it('at 1,024 px, keeps every column whole and the title at 240 px: the box scrolls sideways', async () => {
    windowOf(1024);
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    expect(now(line(t, 'Title'))).toBe(240);
    expect(now(line(t, 'Kind'))).toBe(162);
    expect(now(line(t, 'Status'))).toBe(184);
    // Wider than its box (758 px): it scrolls, the box and the title staying put.
    expect(Number.parseInt(t.style.width, 10)).toBeGreaterThan(758);
  });

  it('gives a hidden column’s room back to the rest', async () => {
    windowOf(1650);
    localStorage.setItem(HIDDEN_COLUMNS_KEY, JSON.stringify(['location', 'collections']));
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    expect(within(t).queryByRole('separator', { name: 'Width of Location' })).toBeNull();
    expect(now(line(t, 'Title'))).toBeGreaterThan(262);
    expect(now(line(t, 'Kind'))).toBeGreaterThan(162);
    expect(t.style.width).toBe('1384px');
  });

  it('a line dragged widens its column, the rest giving way; kept once let go, and never a sort', async () => {
    windowOf(1650);
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const asked = documentCalls(state).length;
    const title = line(t, 'Title');
    const col = t.querySelectorAll<HTMLElement>('colgroup col')[1] as HTMLElement;
    fireEvent.pointerDown(title, { clientX: 500, pointerId: 1 });
    fireEvent.pointerMove(title, { clientX: 560, pointerId: 1 });
    // Drawn as it moves, the others giving way; not yet kept.
    expect(col.style.width).toBe('322px');
    expect(Number.parseInt(t.style.width, 10)).toBe(1384);
    expect(localStorage.getItem(KEY)).toBeNull();
    fireEvent.pointerUp(title, { clientX: 580, pointerId: 1 });
    await waitFor(() => expect(now(title)).toBe(342));
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}')).toEqual({ title: 342 });
    // Let go over the header: no sort, nothing asked of the vault again.
    fireEvent.click(title);
    await settled();
    expect(sortOf(t, 'Title')).toBe('ascending');
    expect(window.location.search).toBe('');
    expect(documentCalls(state)).toHaveLength(asked);
    // Never past its bounds.
    fireEvent.pointerDown(title, { clientX: 500, pointerId: 2 });
    fireEvent.pointerMove(title, { clientX: -900, pointerId: 2 });
    fireEvent.pointerUp(title, { clientX: -900, pointerId: 2 });
    await waitFor(() => expect(now(title)).toBe(160));
    fireEvent.pointerDown(title, { clientX: 0, pointerId: 3 });
    fireEvent.pointerMove(title, { clientX: 2500, pointerId: 3 });
    fireEvent.pointerUp(title, { clientX: 5000, pointerId: 3 });
    await waitFor(() => expect(now(title)).toBe(960));
    // A press that never moves changes nothing.
    const kind = line(t, 'Kind');
    fireEvent.pointerDown(kind, { clientX: 700, pointerId: 4 });
    fireEvent.pointerUp(kind, { clientX: 700, pointerId: 4 });
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}')).toEqual({ title: 960 });
  });

  it('a line in focus moves with the arrows, Shift four times as far, Home and End; never the grid’s', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const title = line(t, 'Title');
    act(() => title.focus());
    const press = (key: string, shiftKey = false) => fireEvent.keyDown(title, { key, shiftKey });
    press('ArrowRight');
    expect(now(title)).toBe(256);
    press('ArrowRight', true);
    expect(now(title)).toBe(320);
    press('ArrowLeft');
    expect(now(title)).toBe(304);
    press('ArrowLeft', true);
    expect(now(title)).toBe(240);
    press('Home');
    expect(now(title)).toBe(160);
    press('End');
    expect(now(title)).toBe(960);
    // Each a move of the line, not of the grid's focus.
    expect(title).toHaveFocus();
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}')).toEqual({ title: 960 });
    // ↓ is the grid's: to the first row's title.
    press('ArrowDown');
    expect(document.activeElement).toHaveClass('cell-title');
    expect(sortOf(t, 'Title')).toBe('ascending');
  });

  it('a double click, or Enter, fits a column to the widest of what it shows', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    // jsdom has no layout: words 7 px a letter, measured only as they are
    // measured to fit, all on one line.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const el = this as HTMLElement;
      const w =
        el.matches('.clip, .th-sort') && el.style.width === 'max-content'
          ? (el.textContent?.length ?? 0) * 7
          : 0;
      return { left: 0, top: 0, right: w, bottom: 20, width: w, height: 20 } as DOMRect;
    });
    // With each cell's own padding (jsdom's is a pixel each side).
    const widest = (i: number) =>
      Math.max(
        ...[...t.querySelectorAll('tr')].map((r) => {
          const cell = r.children[i] as HTMLElement;
          const c = cell.querySelector('.clip, .th-sort');
          const cs = getComputedStyle(cell);
          const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
          return c ? (c.textContent?.length ?? 0) * 7 + pad : 0;
        }),
      );
    const kind = line(t, 'Kind');
    fireEvent.doubleClick(kind);
    // The box's column, then the title's, then Kind's.
    const fit = Math.max(72, widest(2));
    expect(fit).toBeGreaterThan(72);
    await waitFor(() => expect(now(kind)).toBe(fit));
    // Measured, then each as it was.
    expect(t.querySelector('.clip[style], .th-sort[style]')).toBeNull();
    const title = line(t, 'Title');
    act(() => title.focus());
    fireEvent.keyDown(title, { key: 'Enter' });
    await waitFor(() => expect(now(title)).toBe(Math.max(160, widest(1))));
    expect(window.location.search).toBe('');
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}')).toEqual({
      kind: fit,
      title: Math.max(160, widest(1)),
    });
  });

  it('remembers each person’s widths, within each column’s bounds', async () => {
    localStorage.setItem(KEY, JSON.stringify({ title: 5000, kind: 300, person: 'wide', x: 9 }));
    localStorage.setItem('fdv.documents.columns.m-2', JSON.stringify({ status: 400 }));
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    expect(now(line(t, 'Title'))).toBe(960);
    expect(now(line(t, 'Kind'))).toBe(300);
    expect(now(line(t, 'Person'))).toBe(92);
    // Somebody else's, on this device, are theirs.
    expect(now(line(t, 'Status'))).toBe(184);
  });

  it('with storage blocked, starts as it starts, and still moves for this visit', async () => {
    const blocked = (key: string) => key.startsWith('fdv.documents.columns');
    const getItem = Object.getOwnPropertyDescriptor(Storage.prototype, 'getItem')
      ?.value as Storage['getItem'];
    const setItem = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem')
      ?.value as Storage['setItem'];
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
      if (blocked(key)) throw new Error('blocked');
      return getItem.call(this, key);
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, v) {
      if (blocked(key)) throw new Error('blocked');
      setItem.call(this, key, v);
    });
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const title = line(t, 'Title');
    expect(now(title)).toBe(240);
    fireEvent.keyDown(title, { key: 'ArrowRight' });
    expect(now(title)).toBe(256);
  });

  it('Reset column widths, in the Columns menu, puts every column back as it starts', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    fireEvent.keyDown(line(t, 'Title'), { key: 'End' });
    fireEvent.keyDown(line(t, 'Kind'), { key: 'ArrowRight' });
    expect(localStorage.getItem(KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    const menu = screen.getByRole('group', { name: 'Columns shown' });
    fireEvent.click(within(menu).getByRole('button', { name: 'Reset column widths' }));
    expect(now(line(t, 'Title'))).toBe(240);
    expect(now(line(t, 'Kind'))).toBe(162);
    expect(localStorage.getItem(KEY)).toBeNull();
    // Which columns are shown is the menu's other business: left as it was.
    expect(headers(t)).toHaveLength(NAMES.length);
  });

  it('a header still sorts by a click; its line never does', async () => {
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    fireEvent.click(line(t, 'Kind'));
    fireEvent.doubleClick(line(t, 'Kind'));
    await settled();
    expect(sortOf(t, 'Kind')).toBeNull();
    expect(window.location.search).toBe('');
    fireEvent.click(within(t).getByRole('button', { name: /^Kind/ }));
    await waitFor(() => expect(sortOf(t, 'Kind')).toBe('ascending'));
    expect(lastQuery(state).get('sort')).toBe('kind');
  });

  it('a header’s line is a stop for Tab beside its sort, while that is the grid’s stop', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const stops = () =>
      within(t)
        .getAllByRole('separator')
        .filter((s) => s.tabIndex === 0)
        .map((s) => s.getAttribute('aria-label'));
    // The grid's stop in a row: no line is one.
    expect(stops()).toEqual([]);
    act(() =>
      within(t)
        .getByRole('button', { name: /^Title/ })
        .focus(),
    );
    expect(stops()).toEqual(['Width of Title']);
    act(() => within(t).getByRole('button', { name: /^Kind/ }).focus());
    expect(stops()).toEqual(['Width of Kind']);
    // In focus itself, it stays the stop beside its sort.
    act(() => line(t, 'Kind').focus());
    expect(stops()).toEqual(['Width of Kind']);
    expect(gridStops(t)).toEqual([
      within(t).getByRole('button', { name: /^Kind/ }),
      line(t, 'Kind'),
    ]);
    act(() => within(t).getByRole('checkbox', { name: 'Select “House deed”' }).focus());
    expect(stops()).toEqual([]);
  });

  it('a line in focus is scrolled clear of the ⋯ pinned at the right, and of the box and title', async () => {
    at('/documents', {}, 'owner', MID);
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const wrap = t.closest('.tbl-wrap') as HTMLDivElement;
    let left = 300;
    Object.defineProperty(wrap, 'scrollLeft', {
      configurable: true,
      get: () => left,
      set: (v: number) => {
        left = v;
      },
    });
    Object.defineProperty(wrap, 'clientWidth', { configurable: true, get: () => 600 });
    Object.defineProperty(wrap, 'clientHeight', { configurable: true, get: () => 400 });
    // A box 600 px wide; the box and title pinned over its first 284 px, the
    // ⋯ over its last 56; Location's header in sight, its line, astride its
    // edge, partly under the ⋯; Kind's partly under the title.
    const rect = (l: number, w: number) =>
      ({ left: l, right: l + w, top: 0, bottom: 44, width: w, height: 44 }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this === wrap) return rect(0, 600);
      if (this.matches('thead .col-pick')) return rect(0, 44);
      if (this.matches('thead .col-title')) return rect(44, 240);
      if (this.matches('thead .col-more')) return rect(544, 56);
      if (this.matches('thead th')) return rect(300, 100);
      const name = this.getAttribute('aria-label');
      if (name === 'Width of Location') return rect(530, 24);
      if (name === 'Width of Kind') return rect(274, 24);
      return rect(0, 0);
    });
    act(() => line(t, 'Location').focus());
    // Scrolled on by what the ⋯ covered: 530 + 24 - 544.
    expect(left).toBe(310);
    act(() => line(t, 'Kind').focus());
    // Back by what the title covered: 284 - 274.
    expect(left).toBe(300);
  });

  it('a date, who can see it, and a chip cut short are shown whole in a tip', async () => {
    at('/documents', {
      collections: [{ ...TRAVEL, name: 'Everything for the mortgage broker' }],
    });
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const visa = within(t).getByRole('link', { name: "Sara's visa" }).closest('tr') as HTMLElement;
    // jsdom has no layout: the chip's words wider than its box.
    const chip = within(visa).getByText('Everything for the mortgage broker');
    Object.defineProperty(chip, 'scrollWidth', { configurable: true, get: () => 200 });
    Object.defineProperty(chip, 'clientWidth', { configurable: true, get: () => 90 });
    fireEvent.mouseOver(chip);
    expect(document.querySelector('.clip-tip')).toHaveTextContent(
      'Everything for the mortgage broker',
    );
    fireEvent.mouseOut(chip);
    const date = within(visa).getByText('1 May 2019');
    expect(date).toHaveAttribute('data-clip', '1 May 2019');
    Object.defineProperty(date, 'scrollWidth', { configurable: true, get: () => 90 });
    Object.defineProperty(date, 'clientWidth', { configurable: true, get: () => 60 });
    fireEvent.mouseOver(date);
    expect(document.querySelector('.clip-tip')).toHaveTextContent('1 May 2019');
    expect(within(visa).getByText('Everyone').closest('[data-clip]')).toHaveAttribute(
      'data-clip',
      'Everyone',
    );
  });

  it('is not on a phone: its list is as it was', async () => {
    at('/documents', {}, 'owner', PHONE);
    await screen.findByRole('button', { name: /^Mansoor's passport/ });
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.queryAllByRole('separator')).toEqual([]);
    expect(document.querySelector('.docs-tbl, .col-resize')).toBeNull();
  });

  it('leaves the app’s other tables as they were', async () => {
    at('/activity');
    await waitFor(() => expect(document.querySelector('table.tbl')).not.toBeNull());
    const other = document.querySelector('table.tbl') as HTMLElement;
    expect(document.querySelector('.docs-tbl, .docs-tbl-wrap, .col-resize')).toBeNull();
    expect(within(other).queryAllByRole('separator')).toEqual([]);
  });
});

describe('Documents on a phone (under 768 px)', () => {
  it('the filters sheet keeps the focus in, and Escape puts it away, back on its button (5.41’s sheets)', async () => {
    at('/documents', {}, 'owner', PHONE);
    await screen.findByRole('button', { name: 'Actions for “House deed”' });
    const open = screen.getByRole('button', { name: 'Filters' });
    fireEvent.click(open);
    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true));
    await expectTabKeptIn(sheet);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Filters' })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(open).toHaveFocus());
  });

  it('is today’s rows, with the filters and the sort in a sheet, and Select as today', async () => {
    const state = at('/documents', {}, 'owner', PHONE);
    await screen.findByRole('heading', { name: 'Documents', level: 1 });
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    // Each row, with its ⋯ as everywhere.
    expect(
      await screen.findByRole('button', { name: 'Actions for “House deed”' }),
    ).toBeInTheDocument();
    expect(screen.getByText('4 documents')).toBeInTheDocument();
    const open = screen.getByRole('button', { name: 'Filters' });
    fireEvent.click(open);
    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    // Each filter's choices to tick, there at once (0.9.0-dev.92).
    const status = within(sheet).getByRole('group', { name: 'Status' });
    fireEvent.click(within(status).getByRole('checkbox', { name: 'Expired' }));
    await waitFor(() => expect(window.location.search).toBe('?status=expired'));
    await waitFor(() => expect(lastQuery(state).get('status')).toBe('expired'));
    fireEvent.change(within(sheet).getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'expires:desc' },
    });
    await waitFor(() =>
      expect(window.location.search).toBe('?sort=expires&dir=desc&status=expired'),
    );
    // The sheet's boxes, each filter a fieldset of its own: accessible.
    expect(within(status).getByRole('checkbox', { name: 'Expired' })).toBeChecked();
    await expectAccessible();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Filters (1)' })).toHaveFocus());

    // Select, as today: into a collection, and nothing else.
    fireEvent.click(screen.getByRole('button', { name: 'Select' }));
    expect(screen.getByRole('button', { name: 'Add to a collection' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move to the Trash' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: "Select “Sara's visa”" })).toBeInTheDocument();
  });

  it('a viewer’s sheet has no sort by where originals are kept', async () => {
    at('/documents', { documents: [{ ...PASSPORT }] }, 'viewer', PHONE);
    await screen.findByRole('button', { name: /^Mansoor's passport/ });
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    const sort = within(screen.getByRole('dialog', { name: 'Filters' })).getByRole('combobox', {
      name: 'Sort by',
    });
    const labels = within(sort)
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(labels.some((l) => l?.startsWith('Location'))).toBe(false);
    expect(labels).toContain('Title, A to Z');
    // And no Select: a viewer has nothing to put anywhere.
    expect(screen.queryByRole('button', { name: 'Select' })).not.toBeInTheDocument();
  });
});

describe('categories in sight in the Documents table (0.9.0-dev.106)', () => {
  it('filters by one category or several, in their own order, each with its icon and a chip', async () => {
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const filters = screen.getByRole('group', { name: 'Filters' });
    expect(filterSays(filters, 'Category')).toBe('All categories');
    const boxes = within(openFilter(filters, 'Category')).getAllByRole('checkbox');
    expect(boxes.map((b) => b.closest('.check')?.textContent)).toEqual([
      'Identity',
      'Legal',
      'Property & vehicle',
      'Financial',
      'Tax',
      'Insurance',
      'Medical',
      'Education',
      'Bills & utilities',
      'Work',
      'Pets',
      'Other',
    ]);
    // Each its icon before its name, decorative: the name is what is heard.
    for (const b of boxes) {
      const icon = b.closest('.check')?.querySelector('svg.category-icon');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    }
    tick(filters, 'Category', 'Property & vehicle');
    await waitFor(() => expect(titles(t)).toEqual(['House deed']));
    expect(window.location.search).toBe('?category=property');
    expect(lastQuery(state).getAll('category')).toEqual(['property']);
    // Several: any of them, each given once.
    tick(filters, 'Category', 'Identity');
    await waitFor(() =>
      expect(titles(t)).toEqual(['House deed', "Mansoor's passport", "Sara's visa"]),
    );
    expect(window.location.search).toBe('?category=identity&category=property');
    expect(lastQuery(state).getAll('category')).toEqual(['identity', 'property']);
    const chips = screen.getByRole('group', { name: 'Filters chosen' });
    expect(
      within(chips)
        .getAllByRole('button', { name: /^Take off the filter/ })
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual([
      'Take off the filter Category: Identity',
      'Take off the filter Category: Property & vehicle',
    ]);
    await expectAccessible();
  });

  it('a cabinet folder’s category is the filter’s own choice: ticked there, one chip each, never a second', async () => {
    const state = at('/documents?category=financial,property');
    const t = await table();
    await waitFor(() =>
      expect(titles(t)).toEqual(['Barclays statement, September 2026', 'House deed']),
    );
    expect(lastQuery(state).getAll('category')).toEqual(['financial', 'property']);
    const filters = screen.getByRole('group', { name: 'Filters' });
    expect(ticked(filters, 'Category')).toEqual(['Property & vehicle', 'Financial']);
    fireEvent.keyDown(document, { key: 'Escape' });
    const chips = screen.getByRole('group', { name: 'Filters chosen' });
    expect(
      within(chips)
        .getAllByRole('button', { name: /^Take off the filter/ })
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual([
      'Take off the filter Category: Financial',
      'Take off the filter Category: Property & vehicle',
    ]);
    expect(within(chips).queryByText(/Topic/)).not.toBeInTheDocument();
    // Taken off by its chip, as any other choice.
    fireEvent.click(
      within(chips).getByRole('button', { name: 'Take off the filter Category: Financial' }),
    );
    await waitFor(() => expect(titles(t)).toEqual(['House deed']));
    expect(window.location.search).toBe('?category=property');
    // One outside the twelve is kept, never widened to every document: a
    // document's category may be any words. Its own box, ticked, and a chip.
    cleanup();
    const odd = at('/documents?category=hobbies');
    const none = await table();
    await waitFor(() => expect(lastQuery(odd).getAll('category')).toEqual(['hobbies']));
    expect(await screen.findByText('Nothing matches these filters.')).toBeVisible();
    expect(ticked(screen.getByRole('group', { name: 'Filters' }), 'Category')).toEqual(['hobbies']);
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Take off the filter Category: hobbies' }));
    await waitFor(() => expect(titles(none)).toHaveLength(4));
    expect(window.location.search).toBe('');
  });

  it('names a category called like an object’s own in words, in its cell and its chip', async () => {
    const odd = { ...PASSPORT, id: 'doc-odd', title: 'Odd one', category: 'constructor' };
    at('/documents?category=constructor', { documents: [odd] });
    const t = await table();
    await waitFor(() => expect(titles(t)).toEqual(['Odd one']));
    expect(screen.getByText('Category: constructor')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Columns shown' })).getByRole('checkbox', {
        name: 'Category',
      }),
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    const row = within(t).getByRole('link', { name: 'Odd one' }).closest('tr') as HTMLElement;
    const cell = within(row).getByText('constructor');
    // Words, and no icon: it is none of the twelve.
    expect(cell.querySelector('svg.category-icon')).toBeNull();
  });

  it('a Category column beside Kind, shown from Columns, with its icon, and sorted by its name', async () => {
    const state = at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    // Hidden until shown: the owner's window keeps every column it had whole.
    expect(headers(t)).not.toContain('Category');
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Columns shown' })).getByRole('checkbox', {
        name: 'Category',
      }),
    );
    expect(headers(t).slice(0, 3)).toEqual(['Title', 'Kind', 'Category']);
    fireEvent.keyDown(document, { key: 'Escape' });
    const deed = within(t).getByRole('link', { name: 'House deed' }).closest('tr') as HTMLElement;
    const cell = within(deed).getByText('Property & vehicle');
    expect(cell.querySelector('svg.category-icon')).toHaveAttribute('aria-hidden', 'true');
    // Sorted by its name: Financial, Identity, Property & vehicle.
    fireEvent.click(within(t).getByRole('button', { name: /^Category/ }));
    await waitFor(() => expect(window.location.search).toBe('?sort=category'));
    await waitFor(() => expect(lastQuery(state).get('sort')).toBe('category'));
    await waitFor(() =>
      expect(titles(t)).toEqual([
        'Barclays statement, September 2026',
        "Mansoor's passport",
        "Sara's visa",
        'House deed',
      ]),
    );
    expect(t).toHaveAccessibleName('Documents, sorted by Category, A to Z');
    // Remembered on this device, as any column shown.
    cleanup();
    at('/documents');
    expect(headers(await table())).toContain('Category');
  });

  it('lists the kinds under their categories’ headings in the Kind filter', async () => {
    at('/documents');
    const t = await table();
    await waitFor(() => expect(titles(t)).toHaveLength(4));
    const filters = screen.getByRole('group', { name: 'Filters' });
    const box = openFilter(filters, 'Kind');
    const identity = within(box).getByRole('group', { name: 'Identity' });
    expect(within(identity).getByRole('checkbox', { name: 'Passport' })).toBeInTheDocument();
    const financial = within(box).getByRole('group', { name: 'Financial' });
    expect(
      within(financial).getByRole('checkbox', { name: 'Bank / investment statement' }),
    ).toBeInTheDocument();
    // The headings in the categories' own order.
    const heads = within(box)
      .getAllByRole('group')
      .map((g) => g.getAttribute('aria-labelledby'))
      .map((id) => (id ? document.getElementById(id)?.textContent : null));
    expect(heads.indexOf('Identity')).toBeLessThan(heads.indexOf('Financial'));
  });
});
