import {
  CAREGIVER_MARK,
  collectionItemHint,
  COLLECTION_HINT_PRIVATE,
  COLLECTION_HINT_TEENS,
  placeWords,
  seesLocation,
  shortName,
  tagDetail,
  tagKey,
  tagLabelKey,
  tagWords,
  type CollectionAudience,
  type CollectionView,
  type DocumentSort,
  type DocumentTypeView,
  type DocumentView,
  type LinksChoiceNeeded,
  type OwnLinkToEnd,
  type SortDirection,
  type Visibility,
  type VisibilityChange,
  documentName,
  NOTE_KIND,
  NO_ISSUER,
  NO_ISSUER_GIVEN,
  HOUSEHOLD_MEMBER_FILTER,
  NOBODY_MEMBER_FILTER,
  NOT_SURE_YET,
  THE_HOUSEHOLD,
  SENSITIVE_LABEL,
  CATEGORY_LABELS,
  categoryLabel,
  kindsByCategory,
  rangeWords,
} from '@fdv/shared';
import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { Link, NavigationType, useNavigationType, useSearchParams } from 'react-router';
import { api, type Member } from '../api.js';
import { describeError, useApp, useLoad } from '../app-context.js';
import { AddToCollection, collectionsOffered } from '../collections.js';
import {
  bulkOffer,
  columnsFor,
  documentsCount,
  FILTER_KEYS,
  filtersOn,
  MOST_AT_ONCE,
  PAGE_SIZE,
  paramsOf,
  PICK_WIDTH,
  queryOf,
  readHidden,
  COLLECTION_HIDDEN_BY_DEFAULT,
  COLLECTION_HIDDEN_COLUMNS_KEY,
  HIDDEN_COLUMNS_KEY,
  STATUS_WORDS,
  tableDate,
  viewFrom,
  VISIBILITY_CHOICES,
  VISIBILITY_WORDS,
  writeHidden,
  maySelect,
  type BulkOffer,
  type Chooser,
  type Column,
  type ColumnKey,
  type FilterKey,
  type FolderKey,
  type TableView,
  keysOf,
  spelledAsKnown,
  withoutFilters,
} from '../documents-table.js';
import {
  ColumnHandle,
  columnWidths,
  columnWidthsKey,
  COLUMN_SIZES,
  fitWidth,
  measureColumn,
  readKeptWidths,
  revealLine,
  useTableRoom,
  writeKeptWidths,
  type KeptWidths,
} from '../column-widths.js';
import { useIssuersVersion } from '../issuer-store.js';
import { storedRole } from '../session.js';
import { CategoryIcon, moveInMenu, useShellMode } from '../shell.js';
import { plainClick, useChangesBeside, useFlyouts, useOpenDocument } from '../flyout-context.js';
import { None, OutcomeNote, PickAll, useGrid, type Outcome } from '../table-grid.js';
import { ADDRESS_ROOM, ChipRow, MultiFilter, useAtOnce, type Chip } from '../multi-filter.js';
import {
  Button,
  Check,
  ConfirmDialog,
  ErrorNote,
  LockIcon,
  Pills,
  Select,
  Sheet,
  StatusBadge,
  TopBar,
  TrashIcon,
  useSheetFocus,
  Caret,
} from '../ui.js';
import { DocRow } from './Home.js';
import {
  beside,
  DocActions,
  mayChange,
  trashedWords,
  useTrashedNote,
  type Removed,
} from '../DocActions.js';
import { tagsChanged, useTagsVersion } from '../tag-store.js';
import { TagField } from '../tags.js';
import { useSelect } from './SearchPeople.js';
import { LinksChoiceDialog, linksAsk, linksChoice, type LinksAsk } from './Visibility.js';
import { familyZoneNow } from '../family-time.js';
import { followDownload, saveFile } from '../save-file.js';
import { CabinetDocuments, PinSheet, ViewToggle } from '../cabinet.js';
import { BulkPlaceField, bulkFolderOf, bulkPlaceWords, LEAVE_PLACE } from '../original-place.js';

/**
 * Documents (Phase 6, R2): every document the reader may see.
 *
 *  - From 768 px, a table: a column for each thing a document says, each a
 *    sort (`aria-sort`); a Columns menu, remembered on this device; filters
 *    for whose, what kind, its status, who can see it, its collection and
 *    a tag; and boxes to choose many, with what may be done with all of
 *    them at once. Each column as wide as what it usually says, the title
 *    what is left, and each one's edge dragged or moved with the keys
 *    (0.9.0, TW: column-widths.tsx). Where they do not fit, the table
 *    scrolls sideways in its own box, the box and the title staying where
 *    they are.
 *  - On a phone, today's list of rows, the filters in a sheet, and Select as
 *    today: into a collection.
 *
 * The address holds the sort and the filters, so a link shows the same
 * view and Back goes to the one before. Where the original is kept is the
 * household's (5.41): a viewer or a guest has no Location column, no sort
 * or filter by it, and no way to set it.
 */
export function DocumentsScreen() {
  const { caps } = useApp();
  const [params] = useSearchParams();
  // My cabinet (0.9.0, C1): the same documents, as the reader files them.
  if (params.get('show') === 'cabinet' && caps?.features.cabinets === true) {
    return <CabinetDocuments />;
  }
  return <TableScreen />;
}

/** Documents as the table: the page as it has always been. */
function TableScreen() {
  const mode = useShellMode();
  const { caps, session } = useApp();
  const role = storedRole();
  const [params, setParams] = useSearchParams();
  const known = useKnown();
  // A tag a link asks in another case is the household's own (0.9.0-dev.92).
  const view = spelledAsKnown(viewFrom(params, role), known.tags);
  const setView = (next: TableView) => setParams(paramsOf(next));
  const info = session.info;
  const holder: Holder | null = info
    ? { household: info.household_id, member: info.member_id }
    : null;
  // Documents, without the notes: they have their own page (the owner's tidy-up of 11 Nov 2026).
  const pages = usePages(view, holder, true);
  const who: Chooser = {
    role,
    memberId: session.info?.member_id ?? null,
    collections: collectionsOffered(caps, role),
  };

  return mode === 'phone' ? (
    <PhoneDocuments view={view} setView={setView} pages={pages} who={who} known={known} />
  ) : (
    <TableDocuments
      view={view}
      setView={setView}
      pages={pages}
      who={who}
      known={known}
      holder={holder}
    />
  );
}

/** The household as this reader is given it: what the filters offer and the cells name. */
export function useKnown(): Known {
  const { authVersion, caps } = useApp();
  const hasCollections = caps?.features.collections === true;
  const { data: members, error: membersError } = useLoad(
    async (t) => (await api.members(t)).items,
    [authVersion],
  );
  const { data: types, error: typesError } = useLoad(
    async (t) => (await api.documentTypes(t)).items,
    [authVersion],
  );
  const { data: collections, error: collectionsError } = useLoad(
    async (t) => (hasCollections ? (await api.collections(t)).items : []),
    [authVersion, hasCollections],
  );
  // Every tag the reader can see, for the filters by a tag and by a detail's label (T1):
  // since 0.9.0-dev.103 the most recently used first, and read again when a
  // tag is added, taken off, renamed or deleted in this tab, and as the
  // filter is opened (somebody else's, or another tab's).
  const tagChanges = useTagsVersion();
  const recentFirst = caps?.features.recent_tags === true;
  const {
    data: tags,
    error: tagsError,
    reload: reloadTags,
  } = useLoad(
    async (t) =>
      (
        await api.tags(
          t,
          undefined,
          recentFirst ? { limit: 1000, sort: 'recent' } : { limit: 1000 },
        )
      ).items.map((x) => x.tag),
    [authVersion, tagChanges, recentFirst],
  );
  return {
    settled: members !== null && types !== null && collections !== null && tags !== null,
    failed: membersError ?? typesError ?? collectionsError ?? tagsError,
    members: members ?? [],
    // First names, or whole ones where two first names match (5.17c).
    names: shortName(members ?? []),
    types: types ?? [],
    collections: collections ?? [],
    tags: tags ?? [],
    sensitive: caps?.features.sensitive_documents === true,
    reloadTags: () => void reloadTags(),
  };
}

// ------------------------------------------------------------- a collection's

/**
 * A collection's documents (0.9.0; the owner's ask of 24 Oct), on its page:
 * the Documents table itself — its columns, sorts, filters, boxes, the bar
 * for the chosen, a ⋯ on each row, and its phone layout — for the documents
 * in this one collection. They come from the table's own call with the
 * collection as its filter: what the vault gives this reader of it, by the
 * rules its page has always given them (`seenDocument`, out of the Trash, in
 * a collection they may see), and counted the same; nothing is decided here.
 *
 * Its maker, in its audience (A18), may take documents out from a row's ⋯
 * and from the bar for the chosen — at once, the page saying so with Undo.
 * Its maker is told, too, who in its audience is not given each one (5.14),
 * worked out from the document as the vault works it out.
 */
export interface TableScope {
  collection: {
    id: string;
    name: string;
    audience: CollectionAudience;
    /** The reader made it: told who of its audience is not given each one. */
    mine: boolean;
  };
  /** Its maker, in its audience: may take documents out of it (A18). */
  mayRemove: boolean;
  /** What it says with nothing in it, in its own words. */
  empty: string;
  /**
   * Taken out, from a row's ⋯ or the bar for the chosen: the page says so,
   * with Undo. From the bar, which goes with them, the focus is the page's
   * to give; from a row's ⋯, it is on the next row already.
   */
  onRemoved: (removed: Removed[], from: 'row' | 'bar') => void;
  /** What is in it, or how it stands, changed here: the collection is loaded again. */
  onChanged: () => void;
}

export function CollectionDocuments(props: {
  scope: TableScope;
  /** The household as the reader is given it: the page's, which its Print shares. */
  known: Known;
  /** Moved on by the page when what is in it changed there (Add documents, Undo). */
  refresh: number;
}) {
  const { scope, refresh } = props;
  const mode = useShellMode();
  const { caps, session } = useApp();
  const role = storedRole();
  const [params, setParams] = useSearchParams();
  // Its sort and filters in the address, as Documents' are; never which
  // collection, which is the page's own.
  const view: TableView = {
    ...spelledAsKnown(viewFrom(params, role), props.known.tags),
    collection: [],
  };
  const setView = (next: TableView) =>
    setParams(paramsOf({ ...next, collection: [] }), { replace: true });
  const info = session.info;
  const holder: Holder | null = info
    ? { household: info.household_id, member: info.member_id }
    : null;
  const pages = usePages({ ...view, collection: [scope.collection.id] }, holder);
  const { reload } = pages;
  const seen = useRef(refresh);
  useEffect(() => {
    if (seen.current === refresh) return;
    seen.current = refresh;
    reload();
  }, [refresh, reload]);
  const { known } = props;
  const who: Chooser = {
    role,
    memberId: info?.member_id ?? null,
    collections: collectionsOffered(caps, role),
  };
  return mode === 'phone' ? (
    <PhoneDocuments
      view={view}
      setView={setView}
      pages={pages}
      who={who}
      known={known}
      scope={scope}
    />
  ) : (
    <TableDocuments
      view={view}
      setView={setView}
      pages={pages}
      who={who}
      known={known}
      holder={holder}
      scope={scope}
    />
  );
}

/** Who in a collection's audience is not given a document in it, in a cell's few words. */
const HINT_WORDS: Record<string, string> = {
  [COLLECTION_HINT_TEENS]: 'Teens',
  [COLLECTION_HINT_PRIVATE]: 'Everyone but you',
};

/** The hint for a row, for the collection's maker alone (5.14); null for anybody else. */
function hintOf(scope: TableScope | undefined, doc: DocumentView): string | null {
  if (!scope?.collection.mine) return null;
  return collectionItemHint(scope.collection.audience, doc);
}

/**
 * What the filters offer and the cells name: the household as this reader
 * is given it. A collection's Add documents (Phase 6) offers the same.
 */
export interface Known {
  members: Member[];
  /** How a person is named in a cell: their first name, or more where two share it. */
  names: Map<string, string>;
  types: DocumentTypeView[];
  collections: CollectionView[];
  tags: string[];
  /** Whether the vault has Sensitive (0.9.0, AIR2): then its filter is offered. */
  sensitive?: boolean;
  /** Everything above has come (printing a collection waits for it). */
  settled?: boolean;
  /** What could not be loaded, said where it matters. */
  failed?: string | null;
  /** The tags read again (0.9.0-dev.103): as the filter by a tag or a detail is opened. */
  reloadTags?: () => void;
}

// ------------------------------------------------------------- the pages

interface Pages {
  items: DocumentView[];
  /** How many the filters give in all; null until the first page comes. */
  total: number | null;
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  /** The next page, after the cursor: the first of its documents' ids, or null. */
  more: () => Promise<string | null>;
  /** The view again, as far as it was shown (after an action). */
  reload: () => void;
}

/** Who is signed in: whose choices a history entry may give back. */
interface Holder {
  household: string;
  member: string;
}

/**
 * What this page's entry in the browser's history keeps of a view (the
 * review's W4): what was chosen, and how many were shown — so that Back
 * from a document is the table as it was left, not its first page afresh.
 * Whose it is, too: the next person to sign in at this tab, and press
 * Back, finds none of the last person's choices (the second round's F5).
 */
interface Kept extends Holder {
  key: string;
  picked: string[];
  shown: number;
}

const KEPT = 'fdvDocuments';

function readKept(key: string, holder: Holder | null): Kept | null {
  if (!holder) return null;
  try {
    const state = window.history.state as Record<string, unknown> | null;
    const k = state?.[KEPT] as Partial<Kept> | undefined;
    return k &&
      k.key === key &&
      k.household === holder.household &&
      k.member === holder.member &&
      Array.isArray(k.picked) &&
      typeof k.shown === 'number'
      ? (k as Kept)
      : null;
  } catch {
    return null;
  }
}

function writeKept(k: Kept): void {
  try {
    const state = (window.history.state as Record<string, unknown> | null) ?? {};
    window.history.replaceState({ ...state, [KEPT]: k }, '');
  } catch {
    // Not kept: Back shows the first page, nothing chosen.
  }
}

/**
 * The row last opened from the table, and the view it was opened from (R5's
 * keyboard paths): Back to that view gives it the focus again, as its
 * history entry gives back what was chosen and how many were shown (W4).
 */
let lastOpened: { search: string; id: string } | null = null;

function rememberOpened(id: string): void {
  // The page's path too: a collection's table (0.9.0) is not Documents'.
  lastOpened = { search: window.location.pathname + window.location.search, id };
}

function forgetOpened(): void {
  lastOpened = null;
}

/**
 * Come back (the browser's Back, or the document's own) to the view a
 * document was opened from: once its row is drawn again, it has the focus,
 * after the shell has given the page's heading it. Read once, as the list
 * comes back, and let go: a page loaded afresh has none.
 */
function useBackToOpened(
  rows: readonly DocumentView[],
  find: (id: string) => HTMLElement | null | undefined,
) {
  const navigation = useNavigationType();
  const [returningTo] = useState(() =>
    navigation === NavigationType.Pop &&
    lastOpened?.search === window.location.pathname + window.location.search
      ? lastOpened.id
      : null,
  );
  const returning = useRef(returningTo);
  const finder = useRef(find);
  useLayoutEffect(() => {
    finder.current = find;
  });
  useEffect(forgetOpened, []);
  const ids = rows.map((d) => d.id).join(',');
  useEffect(() => {
    const id = returning.current;
    if (!id || !ids.split(',').includes(id)) return;
    const timer = window.setTimeout(() => {
      const target = finder.current(id);
      if (!target) return;
      returning.current = null;
      target.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ids]);
}

/** A view's pages: the first, then each Show more asks for the next after the cursor. */
function usePages(view: TableView, holder: Holder | null, withoutNotes = false): Pages {
  const apart = withoutNotes ? { notes: 'exclude' as const } : {};
  const { withToken } = useApp();
  const key = paramsOf(view).toString();
  const household = holder?.household ?? null;
  const member = holder?.member ?? null;
  const [got, setGot] = useState<{
    key: string;
    items: DocumentView[];
    next: string | null;
    total: number | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [asked, setAsked] = useState(0);
  // As many as were shown, when the same view is asked again after an action.
  const shown = useRef<{ key: string | null; count: number }>({ key: null, count: 0 });

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError(null);
      const asWas = viewFrom(new URLSearchParams(key), storedRole());
      // As many as were shown: after an action, or back from a document.
      const want =
        shown.current.key === key
          ? shown.current.count
          : (readKept(key, household && member ? { household, member } : null)?.shown ?? PAGE_SIZE);
      try {
        let r = await withToken((t) =>
          api.documents(t, {
            ...queryOf(asWas, { limit: Math.min(MOST_AT_ONCE, Math.max(PAGE_SIZE, want)) }),
            ...apart,
          }),
        );
        if (cancelled || !r) return;
        let items = r.items;
        let next = r.next_cursor;
        const total = r.total ?? null;
        while (next && items.length < want) {
          const cursor = next;
          const had = items;
          r = await withToken((t) =>
            api.documents(t, {
              ...queryOf(asWas, { cursor, limit: Math.min(MOST_AT_ONCE, want - had.length) }),
              ...apart,
            }),
          );
          if (cancelled || !r) return;
          items = [...had, ...r.items.filter((d) => !had.some((x) => x.id === d.id))];
          next = r.next_cursor;
        }
        shown.current = { key, count: items.length };
        setGot({ key, items, next, total });
        setError(null);
      } catch (err) {
        if (!cancelled) setError(describeError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
    // `apart` is the page's own, never changing while it is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, asked, withToken, household, member]);

  const current = got && got.key === key ? got : null;
  const more = async (): Promise<string | null> => {
    if (!current?.next || loadingMore) return null;
    setLoadingMore(true);
    try {
      const r = await withToken((t) =>
        api.documents(t, { ...queryOf(view, { cursor: current.next }), ...apart }),
      );
      setError(null);
      if (!r) return null;
      const fresh = r.items.filter((d) => !current.items.some((x) => x.id === d.id));
      setGot((g) =>
        g && g.key === key
          ? {
              key,
              items: [...g.items, ...fresh],
              next: r.next_cursor,
              total: r.total ?? g.total,
            }
          : g,
      );
      shown.current = { key, count: current.items.length + fresh.length };
      return fresh[0]?.id ?? null;
    } catch (err) {
      setError(describeError(err));
      return null;
    } finally {
      setLoadingMore(false);
    }
  };

  return {
    items: current?.items ?? [],
    total: current?.total ?? null,
    loading: (loading || current === null) && error === null,
    error,
    hasMore: Boolean(current?.next),
    loadingMore,
    more,
    reload: () => setAsked((n) => n + 1),
  };
}

// ------------------------------------------------------------- words

/** How a sort's two ways read, for a column of this kind. */
export function directionWords(sort: DocumentSort): Record<SortDirection, string> {
  switch (sort) {
    case 'issued':
    case 'expires':
    case 'dated':
      return { asc: 'earliest first', desc: 'latest first' };
    case 'status':
      return { asc: 'most pressing first', desc: 'least pressing first' };
    case 'visibility':
      return { asc: 'Everyone first', desc: 'Only me first' };
    default:
      return { asc: 'A to Z', desc: 'Z to A' };
  }
}

export const SORT_LABELS: Record<DocumentSort, string> = {
  title: 'Title',
  kind: 'Kind',
  // Its category, by its name (0.9.0-dev.106).
  category: 'Category',
  person: 'Person',
  issued: 'Issued',
  expires: 'Expires',
  status: 'Status',
  visibility: 'Visibility',
  collections: 'Collections',
  location: 'Location',
  // Where the original is, as a place in a cabinet (C3).
  original_place: 'Filed in',
  // A cabinet folder's order (C1): issued, else added. No column of its own.
  dated: 'Date',
};

export function titleOf(doc: Pick<DocumentView, 'title' | 'type_key' | 'note_name'>): string {
  // A note with no title by its first words (the N1 re-check).
  return documentName(doc, 'Scan · needs a name');
}

function countWords(pages: Pages, view: TableView): string {
  // Not loaded, and not on its way: said above, not Loading for ever (R5).
  if (pages.total === null) return pages.error ? '' : 'Loading your documents…';
  const n = documentsCount(pages.total);
  return filtersOn(view) > 0 ? `${n} match these filters` : n;
}

/** What each filter with nothing chosen means: its button's words then. */
export const FILTER_ANY: Record<FilterKey, string> = {
  person: 'All people',
  kind: 'All kinds',
  category: 'All categories',
  status: 'Any status',
  visibility: 'Anyone can see',
  collection: 'All collections',
  tag: 'All tags',
  label: 'Any detail',
  sensitive: 'Sensitive or not',
};

/**
 * Each filter's choices, any of which may be ticked (0.9.0-dev.92): each
 * named in words, never an id or a key. One chosen that is not among them
 * (a hidden kind, a tag a link asked for) is still offered, by its name.
 */
export function filterChoices(
  key: FilterKey,
  known: Known,
  view: Pick<TableView, FilterKey>,
  /** Documents' own table has no notes, so no Note among its kinds. */
  withNotes = true,
): Array<{ value: string; label: string; group?: string; category?: string }> {
  switch (key) {
    case 'person':
      return [
        // The household's, and those nobody is chosen for yet (0.9.0).
        { value: HOUSEHOLD_MEMBER_FILTER, label: THE_HOUSEHOLD },
        ...known.members.map((m) => ({ value: m.id, label: m.display_name })),
        { value: NOBODY_MEMBER_FILTER, label: NOT_SURE_YET },
      ];
    case 'kind': {
      const kinds = known.types
        .filter((t) => !t.hidden || view.kind.includes(t.key))
        .filter((t) => withNotes || t.key !== NOTE_KIND)
        .sort((a, b) => a.label.localeCompare(b.label));
      // Under their categories, A to Z within each (0.9.0-dev.106).
      return kindsByCategory(kinds).flatMap((g) =>
        g.kinds.map((t) => ({
          value: t.key,
          label: t.label,
          group: g.label,
          category: g.category,
        })),
      );
    }
    case 'category':
      // The twelve, in their own order (0.9.0-dev.106).
      return Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
        value,
        label,
        category: value,
      }));
    case 'status':
      return Object.entries(STATUS_WORDS).map(([value, label]) => ({ value, label }));
    case 'visibility':
      return (['household', 'adults', 'private'] as const).map((v) => ({
        value: v,
        label: VISIBILITY_WORDS[v],
      }));
    case 'collection':
      return [
        ...known.collections.map((c) => ({ value: c.id, label: c.name })),
        { value: 'none', label: 'In no collection' },
      ];
    case 'tag':
      // A detail tag as it is shown: "Locker · 12" (0.9.0, T1).
      return [...new Set([...known.tags, ...view.tag])].map((t) => ({
        value: t,
        label: tagWords(t).text,
      }));
    case 'label':
      // Every document with a detail of this label, whatever its value (T1).
      return detailLabels(known.tags, view.label);
    case 'sensitive':
      // Sensitive, all said (0.9.0, AIR2).
      return [
        { value: 'yes', label: SENSITIVE_LABEL },
        { value: 'no', label: 'Not sensitive' },
      ];
  }
}

/**
 * A value chosen, in words, as its chip says it: by the reader's own names
 * where the value is one of theirs, else a word that names nothing of
 * anybody's (a person or a collection the reader is not given).
 */
export function choiceWords(key: FilterKey, value: string, known: Known): string {
  const offered = filterChoices(key, known, {
    person: [],
    kind: [value],
    category: [],
    status: [],
    visibility: [],
    collection: [],
    tag: [value],
    label: [value],
    sensitive: [],
  });
  return offered.find((c) => c.value === value)?.label ?? unknownWords(key, value);
}

/**
 * A value a filter cannot name, in words that name nothing of anybody's:
 * a person or a collection the reader is not given (or gone, or not yet
 * loaded), never their id; a tag or a detail by itself.
 */
export function unknownWords(key: FilterKey, value: string): string {
  switch (key) {
    case 'person':
      return 'someone in the family';
    case 'kind':
      return 'another kind';
    case 'category':
      return categoryLabel(value);
    case 'collection':
      return 'a collection';
    case 'status':
      return 'another status';
    case 'visibility':
      return 'another audience';
    case 'sensitive':
      return value === 'yes' ? SENSITIVE_LABEL : 'Not sensitive';
    case 'tag':
      return tagWords(value).text;
    case 'label':
      return value;
  }
}

/** The find box's name, for the filters whose lists grow long. */
const FIND_WORDS: Partial<Record<FilterKey, string>> = {
  kind: 'Find a kind',
  tag: 'Find a tag',
  label: 'Find a detail',
  person: 'Find a person',
  collection: 'Find a collection',
};

/**
 * One of the table's filters, as a list of boxes (0.9.0-dev.92): named in
 * words, never more than the vault takes or the address carries.
 */
function TableFilter(props: {
  k: FilterKey;
  id: string;
  view: TableView;
  known: Known;
  withNotes: boolean;
  inline?: boolean;
  onChange: (values: string[]) => void;
}) {
  const { k, view } = props;
  return (
    <MultiFilter
      id={props.id}
      inline={props.inline}
      label={FILTER_LABELS[k]}
      any={FILTER_ANY[k]}
      values={view[k]}
      // A category's icon before its name, and before each kind's heading
      // (0.9.0-dev.106).
      options={filterChoices(k, props.known, view, props.withNotes).map((o) =>
        o.category === undefined
          ? o
          : k === 'category'
            ? { ...o, icon: <CategoryIcon category={o.category} /> }
            : { ...o, groupIcon: <CategoryIcon category={o.category} /> },
      )}
      unknown={(v) => unknownWords(k, v)}
      find={FIND_WORDS[k]}
      field={k}
      room={ADDRESS_ROOM - paramsOf(view).toString().length}
      onOpen={k === 'tag' || k === 'label' ? props.known.reloadTags : undefined}
      onChange={props.onChange}
    />
  );
}

/** The labels of the detail tags the reader can see: "Locker", by "locker". */
function detailLabels(
  tags: readonly string[],
  chosen: readonly string[],
): Array<{ value: string; label: string }> {
  const labels = new Map<string, string>();
  for (const t of tags) {
    const shown = tagWords(t).label;
    const d = tagDetail(t);
    if (shown && d) labels.set(tagLabelKey(d.label), shown);
  }
  for (const c of chosen) if (!labels.has(tagLabelKey(c))) labels.set(tagLabelKey(c), c);
  return [...labels]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([value, label]) => ({ value, label }));
}

/**
 * The choices made in the table's filters, a chip each (0.9.0-dev.92):
 * "Person: Sam", "Kind: Passport", each taken off by itself.
 */
export function choiceChips(
  view: TableView,
  setView: (v: TableView) => void,
  known: Known,
  keys: readonly FilterKey[],
): Chip[] {
  return keys.flatMap((k) =>
    view[k].map((v) => ({
      key: `${k}:${v}`,
      words: `${FILTER_LABELS[k]}: ${choiceWords(k, v, known)}`,
      clear: () => setView({ ...view, [k]: view[k].filter((x) => x !== v) }),
    })),
  );
}

export const FILTER_LABELS: Record<FilterKey, string> = {
  person: 'Person',
  kind: 'Kind',
  category: 'Category',
  status: 'Status',
  visibility: 'Visibility',
  collection: 'Collection',
  tag: 'Tag',
  label: 'Detail',
  sensitive: SENSITIVE_LABEL,
};

/**
 * The filters there is something to choose in: no collections, no collection
 * filter — nor on a collection's own page (`scoped`), whose collection it is.
 */
function filtersFor(known: Known, scoped = false): FilterKey[] {
  return FILTER_KEYS.filter(
    (k) =>
      (k !== 'collection' || (!scoped && known.collections.length > 0)) &&
      (k !== 'tag' || known.tags.length > 0) &&
      (k !== 'label' || known.tags.some((t) => tagDetail(t) !== null)) &&
      (k !== 'sensitive' || known.sensitive === true),
  );
}

/**
 * What a cabinet's folder asked that the table has no filter for (0.9.0,
 * C1): a date range, who issued it, where it is kept, Essential. Each said
 * as chips, an issuer one each (0.9.0-dev.92), each taken off by itself;
 * and, where the folder asked for its notes too, that the table's count may
 * differ. Its people, kinds, categories (since 0.9.0-dev.106) and tags are
 * the table's own filters' choices, chips of their own.
 */
export function useFolderChips(view: TableView, setView: (v: TableView) => void): Chip[] {
  const f = view.folder;
  const k = f.keys;
  // Who issued it, by the household's names (0.9.0-dev.91): read only where a folder asks it.
  const { authVersion, caps } = useApp();
  const asksIssuer = Boolean(k.issuer) && caps?.features.cabinet_issuer === true;
  const issuerChanges = useIssuersVersion();
  const { data: issuers } = useLoad(
    async (t) => (asksIssuer ? (await api.issuerGroups(t)).items : []),
    [authVersion, asksIssuer, issuerChanges],
  );
  const issuerChipWords = (key: string) =>
    key === NO_ISSUER
      ? NO_ISSUER_GIVEN
      : `From ${issuers?.find((g) => g.key === key || g.members.some((m) => m.key === key))?.name ?? key}`;
  /** One of a folder's issuers taken off, the rest kept. */
  const withoutKey = (k: 'issuer', key: string) => {
    const rest = keysOf(f.keys[k]).filter((x) => x !== key);
    const keys = { ...f.keys };
    if (rest.length > 0) keys[k] = rest.join(',');
    else delete keys[k];
    setView({ ...view, folder: { ...f, keys } });
  };
  const without = (...drop: FolderKey[]) => {
    const keys = { ...k };
    for (const d of drop) delete keys[d];
    setView({ ...view, folder: { ...f, keys } });
  };
  const range = (from: FolderKey, to: FolderKey, label: string) => {
    const words = rangeWords(k[from], k[to]);
    return words ? [{ key: from, words: `${label} ${words}`, clear: () => without(from, to) }] : [];
  };
  return [
    ...range('dated_from', 'dated_to', 'Dated'),
    ...range('issued_from', 'issued_to', 'Issued'),
    ...range('added_from', 'added_to', 'Added'),
    ...range('expires_from', 'expires_to', 'Expires'),
    ...(k.issued_by
      ? [{ key: 'issued_by', words: `From ${k.issued_by}`, clear: () => without('issued_by') }]
      : []),
    // Who issued it, by key, as the household names it (0.9.0-dev.91).
    ...keysOf(k.issuer).map((key) => ({
      key: `issuer:${key}`,
      words: issuerChipWords(key),
      clear: () => withoutKey('issuer', key),
    })),
    ...(k.location
      ? [{ key: 'location', words: `Kept at ${k.location}`, clear: () => without('location') }]
      : []),
    ...(k.original_place
      ? [
          {
            key: 'original_place',
            words: `Filed in ${k.original_place}`,
            clear: () => without('original_place'),
          },
        ]
      : []),
    // The folder its papers came from (0.9.0, C4).
    ...(k.source_folder
      ? [
          {
            key: 'source_folder',
            words: `From the folder ‘${k.source_folder}’`,
            clear: () => without('source_folder'),
          },
        ]
      : []),
    ...(k.essential
      ? [
          {
            key: 'essential',
            words: k.essential === 'true' ? 'Essential' : 'Not Essential',
            clear: () => without('essential'),
          },
        ]
      : []),
  ];
}

/** Said where a folder asked for its notes too (C1): the table's count may differ. */
function FolderPartial({ view }: { view: TableView }) {
  return view.folder.partial ? (
    <p className="muted folder-partial">
      This folder asks for more than the table can show; its count may differ.
    </p>
  ) : null;
}

// ------------------------------------------------------------- wide

function TableDocuments(props: {
  view: TableView;
  setView: (v: TableView) => void;
  pages: Pages;
  who: Chooser;
  known: Known;
  holder: Holder | null;
  /** A collection's page (0.9.0): its documents, a ⋯ on each row, and Remove. */
  scope?: TableScope | undefined;
}) {
  const { view, setView, pages, who, known, holder, scope } = props;
  // Changed beside the list: loaded again, and one moved to the Trash there gone at once.
  const gone = useChangesBeside(pages.reload);
  // A row opens its document beside the list (flyouts).
  const openDocument = useOpenDocument();
  const cabinets = useApp().caps?.features.cabinets === true;
  // A collection's own table remembers its columns apart, and starts without
  // Collections (0.9.0): every row there is in that one.
  const hiddenKey = scope ? COLLECTION_HIDDEN_COLUMNS_KEY : HIDDEN_COLUMNS_KEY;
  const [hidden, setHidden] = useState<Set<ColumnKey>>(() =>
    readHidden(hiddenKey, scope ? COLLECTION_HIDDEN_BY_DEFAULT : []),
  );
  const places = useApp().caps?.features.original_place === true;
  const columns = columnsFor(who.role, { collections: known.collections.length > 0, places });
  const shown = columns.filter((c) => c.key === 'title' || !hidden.has(c.key));
  // On a collection's page, for its maker: who of its audience is not given
  // each one (5.14) — never for an Only me collection, which is theirs alone.
  const hints = scope?.collection.mine === true && scope.collection.audience !== 'only_me';
  // A ⋯ on every row, pinned at the right (0.9.0): Documents' and a collection's.
  const extraWidth = (hints ? HINT_WIDTH : 0) + MORE_WIDTH;
  const extraCols = (hints ? 1 : 0) + 1;
  const selectable = maySelect(who) || scope?.mayRemove === true;
  const viewKey = paramsOf(view).toString();
  // What is chosen, for this view: a new sort or filter starts again, and
  // Back from a document finds it as it was (W4).
  const [picked, setPicked] = useState<{ key: string; ids: ReadonlySet<string> }>(() => ({
    key: viewKey,
    ids: new Set(readKept(viewKey, holder)?.picked ?? []),
  }));
  const pickedIds =
    picked.key === viewKey ? picked.ids : new Set<string>(readKept(viewKey, holder)?.picked ?? []);
  const chosen = pages.items.filter((d) => pickedIds.has(d.id));
  const setPickedIds = (ids: ReadonlySet<string>) => setPicked({ key: viewKey, ids });
  // What the last action came to, said until it is put away or the view changes.
  const [said, setSaid] = useState<{ key: string; outcome: Outcome } | null>(null);
  const outcome = said?.key === viewKey ? said.outcome : null;
  const setOutcome = (o: Outcome | null) => setSaid(o ? { key: viewKey, outcome: o } : null);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const pickAllRef = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const tips = useClipTips(pages.items);
  const grid = useGrid(table, wrap, [
    pages.items.map((d) => d.id).join(','),
    shown.map((c) => c.key).join(','),
    String(selectable),
  ]);

  // Each column's width (0.9.0, TW): as wide as what it usually says, the
  // title what is left within a range — or as this person left it, here.
  const mode = useShellMode();
  const room = useTableRoom(wrap, mode);
  const widthsKey = columnWidthsKey(scope ? 'collection' : 'documents', holder?.member ?? null);
  const [keptWidths, setKeptWidths] = useState(() => ({
    key: widthsKey,
    kept: readKeptWidths(widthsKey),
  }));
  const kept = keptWidths.key === widthsKey ? keptWidths.kept : readKeptWidths(widthsKey);
  const pinnedWidth = (selectable ? PICK_WIDTH : 0) + extraWidth;
  const shownKeys = shown.map((c) => c.key);
  const layout = (k: KeptWidths) => {
    const w = columnWidths(shownKeys, room - pinnedWidth, k);
    return { w, total: shownKeys.reduce((sum, key) => sum + (w[key] ?? 0), pinnedWidth) };
  };
  const { w: widths, total: tableWidth } = layout(kept);
  const cols = useRef(new Map<ColumnKey, HTMLTableColElement>());
  /** The table drawn with one column this wide: while its edge is dragged, without React. */
  const drawWidth = (key: ColumnKey, w: number) => {
    const next = layout({ ...kept, [key]: w });
    for (const [k, col] of cols.current) {
      const px = next.w[k];
      if (px !== undefined) col.style.width = `${px}px`;
    }
    if (table.current) table.current.style.width = `${next.total}px`;
  };
  const keepWidths = (next: KeptWidths) => {
    setKeptWidths({ key: widthsKey, kept: next });
    writeKeptWidths(widthsKey, next);
  };
  const setWidth = (key: ColumnKey, w: number) => {
    drawWidth(key, w);
    keepWidths({ ...kept, [key]: w });
  };
  /**
   * A header's line is a stop for Tab only while its header is the grid's
   * stop (W1: the grid is one stop): Tab from a header's sort goes to its
   * line, and on out of the table.
   */
  const syncHandles = () => {
    for (const h of table.current?.querySelectorAll<HTMLElement>('thead .col-resize') ?? []) {
      const sort = h.closest('th')?.querySelector<HTMLElement>('.th-sort');
      h.tabIndex = sort?.tabIndex === 0 ? 0 : -1;
    }
  };
  useLayoutEffect(syncHandles);

  // Kept in this page's history entry as it changes (W4).
  const pickedKey = [...pickedIds].join(',');
  const count = pages.items.length;
  const household = holder?.household ?? null;
  const member = holder?.member ?? null;
  useEffect(() => {
    if (pages.loading || count === 0 || !household || !member) return;
    writeKept({
      key: viewKey,
      household,
      member,
      picked: pickedKey ? pickedKey.split(',') : [],
      shown: count,
    });
  }, [viewKey, pickedKey, count, pages.loading, household, member]);

  const sortBy = (key: ColumnKey) => {
    const sort: DocumentSort = key;
    setView({ ...view, sort, dir: view.sort === sort && view.dir === 'asc' ? 'desc' : 'asc' });
  };
  const setFilter = (key: FilterKey, values: string[]) => setView({ ...view, [key]: values });
  const anyFilter = filtersOn(view) > 0;
  const filterKeys = filtersFor(known, scope !== undefined);
  const folderChips = useFolderChips(view, setView);
  const filtersRef = useRef<HTMLDivElement>(null);

  const toggleColumn = (key: ColumnKey, on: boolean) => {
    const next = new Set(hidden);
    if (on) next.delete(key);
    else next.add(key);
    setHidden(next);
    writeHidden(next, hiddenKey);
  };

  const pick = (id: string, on: boolean) => {
    const next = new Set(pickedIds);
    if (on) next.add(id);
    else next.delete(id);
    setPickedIds(next);
  };
  const allPicked = pages.items.length > 0 && chosen.length === pages.items.length;
  const somePicked = chosen.length > 0 && !allPicked;
  const pickAll = (on: boolean) =>
    setPickedIds(on ? new Set(pages.items.map((d) => d.id)) : new Set());

  /**
   * Where the focus goes when what had it goes (W13): the header's box, the
   * next thing to choose with; or, for somebody who chooses nothing, the
   * table's own place in it. With no documents left to choose from — the
   * last of them moved to the Trash — the page's heading (F4): never
   * nowhere.
   */
  const backToTable = () => {
    if (pickAllRef.current && !pickAllRef.current.disabled) pickAllRef.current.focus();
    else if (pages.items.length === 0 || !grid.focusActive()) heading.current?.focus();
  };

  /** An action came back: what it did, what it could not, and the list again. */
  const finished = (o: Outcome) => {
    if (!o.said && o.failed.length === 0 && o.untouched.length === 0) {
      // All done, and said by the page (a collection's toast, 0.9.0): nothing
      // to say here, and the focus is the page's to give.
      flushSync(() => {
        setOutcome(null);
        setPickedIds(new Set());
      });
      pages.reload();
      return;
    }
    flushSync(() => {
      setOutcome(o);
      // What failed, or was never reached, stays chosen, to try again; the
      // rest is done with.
      setPickedIds(new Set([...o.failed.map((f) => f.id), ...o.untouched]));
    });
    pages.reload();
    // The dialog gives the focus back as it closes; then it comes here, where
    // what happened is said, as the button that asked may be gone.
    window.setTimeout(() => outcomeRef.current?.focus(), 0);
  };

  const openRow = (e: ReactMouseEvent<HTMLTableRowElement>, d: DocumentView) => {
    const id = d.id;
    const target = e.target as HTMLElement;
    // The box's cell is the box's (W4): a near miss on it chooses nothing,
    // and opens nothing.
    // Nor the ⋯'s cell, and what its menu and sheets hold (0.9.0).
    if (target.closest('a, button, input, label, select, td.col-pick, td.col-more')) return;
    // A word being chosen to copy is not a click on the row.
    if (window.getSelection?.()?.toString()) return;
    // Beside the list; with Ctrl, ⌘, Shift or the middle button, its page
    // elsewhere, as its name's link does. The focus comes back to its name;
    // from its own page, Back finds its row.
    openDocument(id, {
      title: titleOf(d),
      event: e,
      from: e.currentTarget.querySelector<HTMLElement>('.cell-title'),
      toPage: () => rememberOpened(id),
    });
  };

  // Back from a document opened here: the focus on its row again, after the
  // shell has given the page's heading it (R5).
  useBackToOpened(pages.items, (id) =>
    table.current?.querySelector<HTMLElement>(`tr[data-id="${id}"] .cell-title`),
  );

  /** The next page; then, by whatever asked for it, the first of it (W2). */
  const showMore = async () => {
    const first = await pages.more();
    if (!first) return;
    window.setTimeout(() => {
      table.current?.querySelector<HTMLElement>(`tr[data-id="${first}"] .cell-title`)?.focus();
    }, 0);
  };

  const words = directionWords(view.sort);

  /**
   * What a row's ⋯ had to say, said above the table, as what an action on
   * many came to is (its cell has no room): politely, the focus where the ⋯
   * left it.
   */
  const [rowError, setRowError] = useState<string | null>(null);
  const sayRow = (words: string, failed = false) => {
    if (failed) {
      setRowError(words);
      return;
    }
    setRowError(null);
    setOutcome({ said: words, failedHead: null, failed: [], untouched: [] });
  };
  /** A row's ⋯ changed something: the table again, and the collection with it. */
  const rowChanged = () => {
    pages.reload();
    scope?.onChanged();
  };

  // A collection's table is a part of its page, under the page's own heading
  // (0.9.0); Documents' is the page.
  const Wrap = scope ? 'section' : 'main';
  return (
    <Wrap
      className={scope ? 'coll-table' : 'page page-table'}
      aria-busy={pages.loading}
      {...(scope ? { 'aria-labelledby': 'collection-items-h' } : {})}
    >
      <div className="table-head">
        {scope ? (
          <h2 ref={heading} id="collection-items-h" tabIndex={-1} className="section-h">
            In this collection
          </h2>
        ) : (
          <h1 ref={heading} tabIndex={-1}>
            Documents
          </h1>
        )}
        {/* Table or Cabinet, right-most (24 Nov 2026). */}
        {!scope && cabinets && <ViewToggle current="table" />}
      </div>
      {/* The filters, and Columns at the row's end where the count was (the
          count is in the bar at the foot). Columns is beside the Filters
          group, never in it: the group takes the focus (tabIndex -1), and a
          press on a column's name in the menu would move it there, shutting
          the menu. */}
      <div className="filters-row">
        <div ref={filtersRef} className="filters" role="group" aria-label="Filters" tabIndex={-1}>
          {filterKeys.map((k) => (
            <TableFilter
              key={k}
              k={k}
              id={`filter-${k}`}
              view={view}
              known={known}
              withNotes={scope !== undefined}
              onChange={(v) => setFilter(k, v)}
            />
          ))}
        </div>
        <div className="filters-tool">
          <ColumnsMenu
            columns={columns}
            hidden={hidden}
            onChange={toggleColumn}
            onReset={() => keepWidths({})}
          />
        </div>
      </div>
      {/* Always there, so the focus has somewhere to go when the last chip does. */}
      <ChipRow
        label="Filters chosen"
        chips={[...choiceChips(view, setView, known, FILTER_KEYS), ...folderChips]}
        onClearAll={() => setView(withoutFilters(view))}
        fallback={filtersRef}
        note={view.folder.partial ? <FolderPartial view={view} /> : undefined}
      />
      <ErrorNote message={pages.error ?? rowError} />
      {outcome && (
        <OutcomeNote
          ref={outcomeRef}
          outcome={outcome}
          onDismiss={() => {
            flushSync(() => setOutcome(null));
            backToTable();
          }}
        />
      )}
      <div
        ref={wrap}
        className={scope ? 'tbl-wrap docs-tbl-wrap coll-tbl-wrap' : 'tbl-wrap docs-tbl-wrap'}
        // No scroll-padding: with it, a browser scrolls a pinned cell or the
        // head "into view" each time it is focused, back to the left and up
        // (F2). `reveal` keeps the focus clear of them instead (W3).
        onMouseOver={tips.show}
        onMouseOut={tips.hide}
        onKeyDown={tips.escape}
      >
        <table
          ref={table}
          className="tbl docs-tbl"
          role="grid"
          style={{ width: tableWidth }}
          onKeyDown={grid.onKeyDown}
          onFocus={(e) => {
            grid.onFocus(e);
            syncHandles();
            if ((e.target as HTMLElement).matches('.col-resize')) {
              revealLine(wrap.current, e.target);
            }
            tips.show(e);
          }}
          onBlur={tips.hide}
        >
          <caption className="visually-hidden">
            {scope ? `In “${scope.collection.name}”` : 'Documents'}, sorted by{' '}
            {SORT_LABELS[view.sort]}, {words[view.dir]}
          </caption>
          <colgroup>
            {selectable && <col style={{ width: PICK_WIDTH }} />}
            {shown.map((c) => (
              <Fragment key={c.key}>
                <col
                  ref={(el) => {
                    if (el) cols.current.set(c.key, el);
                    else cols.current.delete(c.key);
                  }}
                  style={{ width: widths[c.key] }}
                />
                {hints && c.key === 'title' && <col style={{ width: HINT_WIDTH }} />}
              </Fragment>
            ))}
            <col style={{ width: MORE_WIDTH }} />
          </colgroup>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className="col-pick">
                  <PickAll
                    ref={pickAllRef}
                    count={pages.items.length}
                    checked={allPicked}
                    mixed={somePicked}
                    onChange={pickAll}
                  />
                </th>
              )}
              {shown.map((c, i) => (
                <Fragment key={c.key}>
                  <HeaderCell
                    column={c}
                    view={view}
                    pinned={c.key === 'title'}
                    offset={selectable ? PICK_WIDTH : 0}
                    // Each header over the next, so its line, astride the
                    // edge between them, is over the next one's start.
                    layer={HEAD_LAYER - i}
                    last={i === shown.length - 1}
                    width={widths[c.key] ?? COLUMN_SIZES[c.key].base}
                    onSort={() => sortBy(c.key)}
                    onDrag={(w) => drawWidth(c.key, w)}
                    onWidth={(w) => setWidth(c.key, w)}
                  />
                  {/* Beside the title, in sight: not a sort, but what the
                      collection's maker is told of each (5.14). */}
                  {hints && c.key === 'title' && (
                    <th scope="col" style={{ zIndex: HEAD_LAYER }}>
                      Not seen by
                    </th>
                  )}
                </Fragment>
              ))}
              <th scope="col" className="col-more">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {pages.items
              .filter((d) => !gone.has(d.id))
              .map((d) => {
                const hint = hints ? hintOf(scope, d) : null;
                return (
                  <tr
                    key={d.id}
                    data-id={d.id}
                    className={pickedIds.has(d.id) ? 'picked' : undefined}
                    onClick={(e) => openRow(e, d)}
                    onAuxClick={(e) => {
                      if (e.button === 1) openRow(e, d);
                    }}
                  >
                    {selectable && (
                      <td className="col-pick">
                        <label className="pick-cell">
                          <input
                            type="checkbox"
                            checked={pickedIds.has(d.id)}
                            onChange={(e) => pick(d.id, e.target.checked)}
                          />
                          <span className="visually-hidden">Select “{titleOf(d)}”</span>
                        </label>
                      </td>
                    )}
                    {shown.map((c) => (
                      <Fragment key={c.key}>
                        <Cell
                          column={c}
                          doc={d}
                          known={known}
                          offset={selectable ? PICK_WIDTH : 0}
                        />
                        {hints && c.key === 'title' && (
                          <td>
                            {hint ? (
                              <Clip text={hint} always>
                                <span className="collection-hint">
                                  {HINT_WORDS[hint] ?? 'Some people'}
                                </span>
                              </Clip>
                            ) : (
                              <None />
                            )}
                          </td>
                        )}
                      </Fragment>
                    ))}
                    <td className="col-more">
                      <RowMore
                        doc={d}
                        types={known.types}
                        scope={scope}
                        onSay={sayRow}
                        onChanged={rowChanged}
                        onTrashed={(title) => sayRow(trashedWords(title))}
                      />
                    </td>
                  </tr>
                );
              })}
            {pages.items.length === 0 && (
              <tr className="empty-row">
                <td colSpan={shown.length + (selectable ? 1 : 0) + extraCols}>
                  {pages.loading
                    ? 'Loading your documents…'
                    : pages.error
                      ? 'The documents could not be loaded.'
                      : anyFilter
                        ? 'Nothing matches these filters.'
                        : (scope?.empty ?? 'Nothing here yet.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {/* Outside the box that scrolls sideways, so it is never off to one side (W2). */}
      {pages.hasMore && (
        <div className="tbl-more">
          <button
            type="button"
            className="btn btn-quiet"
            aria-disabled={pages.loadingMore || undefined}
            onClick={() => {
              if (!pages.loadingMore) void showMore();
            }}
          >
            {pages.loadingMore ? 'Loading more…' : 'Show more'}
          </button>
          <span className="muted">
            {pages.items.length} of {pages.total ?? '…'} shown
          </span>
        </div>
      )}
      {/* How many are chosen, said as it changes (W1). */}
      <p className="visually-hidden" role="status">
        {chosen.length > 0 ? `${chosen.length} selected` : ''}
      </p>
      {chosen.length > 0 && (
        <BulkBar
          chosen={chosen}
          who={who}
          known={known}
          rows={pages.items}
          scope={scope}
          onClear={() => {
            flushSync(() => setPickedIds(new Set()));
            backToTable();
          }}
          onFinished={finished}
        />
      )}
      {/* The bar at the foot: kept while documents are chosen, out of sight
          and holding only the count, so its status is never taken away and
          a new count — a filter changed — is still said. */}
      <div className={chosen.length > 0 ? 'visually-hidden' : 'tablefoot'}>
        {chosen.length === 0 && (
          <span>
            {selectable
              ? 'Tick documents to do something with many at once.'
              : 'Open a document to read or download it.'}
          </span>
        )}
        <span className="muted table-count tablefoot-count" role="status">
          {countWords(pages, view)}
        </span>
        {chosen.length === 0 && (
          <span className="tablefoot-sort">
            Sorted by {SORT_LABELS[view.sort].toLowerCase()}, {words[view.dir]}
          </span>
        )}
      </div>
      {tips.tip}
    </Wrap>
  );
}

/** A collection's column for who is not given each (its maker's), and the ⋯'s, in px. */
const HINT_WIDTH = 132;
const MORE_WIDTH = 56;
/**
 * The layer of the first header that scrolls; each after it one lower, all
 * under the pinned ones' (styles.css), inside the table's box.
 */
const HEAD_LAYER = 20;

/**
 * A row's ⋯ in the table (0.9.0): what every list's ⋯ offers, and Print
 * (the owner's ask of 24 Nov 2026) — on a collection's page, with Remove
 * from this collection for its maker. Its menu and sheets are the cell's,
 * so what is done in them is theirs alone: never the grid's arrows, the
 * row's click that opens the document, nor its tip. Their keys, though,
 * drawn out of the cell, reach the page — their Escape and their Tab are
 * heard there (`useSheetFocus`) — as nothing of the table acts on a key
 * from outside its cells.
 */
function RowMore(props: {
  doc: DocumentView;
  types: DocumentTypeView[];
  scope: TableScope | undefined;
  onSay: (words: string, failed?: boolean) => void;
  onChanged: () => void;
  onTrashed: (title: string) => void;
}) {
  const { doc, scope } = props;
  const theirs = (e: SyntheticEvent) => {
    if (!(e.target as HTMLElement).matches('button.more')) e.stopPropagation();
  };
  const theirKeys = (e: SyntheticEvent) => {
    if (e.currentTarget.contains(e.target as Node)) theirs(e);
  };
  return (
    <div
      className="cell-more"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={theirKeys}
      onFocus={theirs}
      onMouseOver={(e) => e.stopPropagation()}
    >
      <DocActions
        documentId={doc.id}
        title={titleOf(doc)}
        doc={doc}
        collection={
          scope
            ? { id: scope.collection.id, name: scope.collection.name, mayChange: scope.mayRemove }
            : undefined
        }
        onChanged={props.onChanged}
        onTrashed={props.onTrashed}
        onRemoved={scope ? (removed) => scope.onRemoved([removed], 'row') : undefined}
        say={props.onSay}
        types={props.types}
        print
      />
    </div>
  );
}

function HeaderCell(props: {
  column: Column;
  view: TableView;
  pinned: boolean;
  offset: number;
  /** Its layer, over the header after it: a pinned one's is styles.css's. */
  layer: number;
  /** Beside the ⋯: its line inside its own edge, not astride it. */
  last: boolean;
  width: number;
  onSort: () => void;
  /** Its edge dragged: drawn, not yet kept. */
  onDrag: (w: number) => void;
  /** Its width set, and kept. */
  onWidth: (w: number) => void;
}) {
  const { column, view } = props;
  const th = useRef<HTMLTableCellElement>(null);
  const on = view.sort === column.key;
  const sort = on ? (view.dir === 'asc' ? 'ascending' : 'descending') : undefined;
  const size = COLUMN_SIZES[column.key];
  return (
    <th
      ref={th}
      scope="col"
      className={
        `${column.end ? 'end ' : ''}${props.pinned ? 'col-title' : ''}`.trim() || undefined
      }
      style={props.pinned ? { left: props.offset } : { zIndex: props.layer }}
      aria-sort={sort}
    >
      <button type="button" className="th-sort" onClick={props.onSort}>
        <span className="th-words">{column.head ?? column.label}</span>
        <span className="sort-mark" aria-hidden="true">
          {on ? (view.dir === 'asc' ? '▲' : '▼') : ''}
        </span>
      </button>
      <ColumnHandle
        label={`Width of ${column.label}`}
        width={props.width}
        min={size.min}
        max={size.max}
        last={props.last}
        onDrag={props.onDrag}
        onDone={props.onWidth}
        onFit={() => {
          if (th.current) props.onWidth(fitWidth(column.key, measureColumn(th.current)));
        }}
      />
    </th>
  );
}

/**
 * Words that may be cut short: the whole of them on hover and on focus
 * (`useClipTips`) — `always` where some of them are never drawn at all (a
 * "+1" collection).
 */
function Clip({
  text,
  always,
  className,
  children,
}: {
  text: string;
  always?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span
      className={className ? `clip ${className}` : 'clip'}
      data-clip={text}
      data-clip-always={always ? '' : undefined}
    >
      {children ?? text}
    </span>
  );
}

function Cell(props: { column: Column; doc: DocumentView; known: Known; offset: number }) {
  const { column, doc, known } = props;
  const openAside = useFlyouts();
  switch (column.key) {
    case 'title':
      return (
        <td className="col-title" style={{ left: props.offset }}>
          <Link
            className="cell-title"
            to={`/documents/${doc.id}`}
            onClick={(e) => {
              // A plain click opens it beside the list; Ctrl, ⌘, Shift or
              // the middle button are the link's own: its page, elsewhere.
              // Back from its own page finds its row (remembered only on
              // the way there).
              if (!openAside || !plainClick(e)) {
                rememberOpened(doc.id);
                return;
              }
              e.preventDefault();
              openAside.open(doc.id, {
                title: titleOf(doc),
                from: e.currentTarget,
                toPage: () => rememberOpened(doc.id),
              });
            }}
          >
            <Clip text={titleOf(doc)} />
          </Link>
        </td>
      );
    case 'kind': {
      const label = known.types.find((t) => t.key === doc.type_key)?.label;
      return <td>{label ? <Clip text={label} /> : <None />}</td>;
    }
    case 'category': {
      // Its icon before its name (0.9.0-dev.106).
      const label = doc.category ? categoryLabel(doc.category) : null;
      return (
        <td>
          {label ? (
            <Clip text={label}>
              <CategoryIcon category={doc.category} />
              {label}
            </Clip>
          ) : (
            <None />
          )}
        </td>
      );
    }
    case 'person': {
      const name = doc.owner_member_id
        ? known.names.get(doc.owner_member_id)
        : doc.household_owned === true
          ? THE_HOUSEHOLD
          : undefined;
      return <td>{name ? <Clip text={name} /> : <None />}</td>;
    }
    case 'issued':
      return (
        <td className="end nowrap">
          {doc.issued ? <Clip text={tableDate(doc.issued)} /> : <None />}
        </td>
      );
    case 'expires':
      return (
        <td className="end nowrap">
          {doc.expires ? <Clip text={tableDate(doc.expires)} /> : <None />}
        </td>
      );
    case 'status':
      return (
        <td>
          {doc.status.value === 'valid' ? (
            <Clip text="Nothing to renew">
              <span className="muted">Nothing to renew</span>
            </Clip>
          ) : (
            <Clip text={doc.status.label}>
              <StatusBadge status={doc.status} />
            </Clip>
          )}
        </td>
      );
    case 'visibility':
      return (
        <td className="nowrap">
          {/* Somebody else's Only me, seen as their caregiver (H1b), says so. */}
          <Clip text={doc.caregiver === true ? CAREGIVER_MARK : VISIBILITY_WORDS[doc.visibility]}>
            <span className="vis">
              {doc.visibility === 'private' && <LockIcon />}
              {doc.caregiver === true ? CAREGIVER_MARK : VISIBILITY_WORDS[doc.visibility]}
            </span>
          </Clip>
        </td>
      );
    case 'location':
      return <td>{doc.physical_location ? <Clip text={doc.physical_location} /> : <None />}</td>;
    case 'original_place': {
      // Its place in a cabinet (0.9.0, C3), as one line.
      const line = doc.original_place ? placeWords(doc.original_place) : null;
      return <td>{line ? <Clip text={line} /> : <None />}</td>;
    }
    case 'collections': {
      const names = (doc.collections ?? []).map((c) => c.name);
      return (
        <td>
          {names.length === 0 ? (
            <None />
          ) : (
            <Clip text={names.join(', ')} always={names.length > 1} className="clip-chips">
              <span className="chip">{names[0]}</span>
              {/* The rest, in a tip and to a screen reader (W10). */}
              {names.length > 1 && (
                <>
                  <span className="chip" aria-hidden="true">
                    +{names.length - 1}
                  </span>
                  <span className="visually-hidden">, {names.slice(1).join(', ')}</span>
                </>
              )}
            </Clip>
          )}
        </td>
      );
    }
  }
}

/**
 * Columns: which the table shows, remembered on this device. The title
 * always is. A disclosure: the button says whether it is open, Escape or a
 * click outside closes it, and the focus goes back to the button.
 */
function ColumnsMenu(props: {
  columns: Column[];
  hidden: ReadonlySet<ColumnKey>;
  onChange: (key: ColumnKey, on: boolean) => void;
  /** Every column's width as it starts (0.9.0, TW). */
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);
  return (
    <div
      className="columns-wrap"
      // Shut when the focus goes somewhere else, so it never sits over what
      // has it (W14). Only then: a press on a column's name, which cannot
      // take the focus, leaves it going nowhere — and is the column's, to
      // show or hide (F1). A click outside shuts it by itself, above.
      onBlur={(e) => {
        if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="btn btn-quiet btn-small"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        Columns
      </button>
      {open && (
        <div id={id} ref={box} className="columns-menu" role="group" aria-label="Columns shown">
          {props.columns
            .filter((c) => c.key !== 'title')
            .map((c) => (
              <Check
                key={c.key}
                id={`column-${c.key}`}
                checked={!props.hidden.has(c.key)}
                label={c.label}
                onChange={(on) => props.onChange(c.key, on)}
              />
            ))}
          <button
            type="button"
            className="btn btn-quiet btn-small columns-reset"
            onClick={props.onReset}
          >
            Reset column widths
          </button>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------- whole words

/** The tip's widest (as styles.css draws it), and the room it wants below the words. */
const TIP_WIDTH = 320;
const TIP_ROOM = 80;

/**
 * The whole of what a cell cuts short, beside it, on hover and on focus —
 * every cell takes the focus by the grid's arrows (`useGrid`), not as a
 * stop for Tab. Whether the words are cut is measured then, so a kind or a
 * name that came after the rows, or a font that came late, is measured as
 * it now is (W11). Escape puts it away (WCAG 1.4.13). It repeats words that
 * are on the page already, so a screen reader is not told them twice. A
 * row that goes — to the Trash, say — takes its tip with it, though the
 * pointer never left it (no mouseout comes from what is gone).
 */
function useClipTips(rows: readonly DocumentView[]) {
  const [tip, setTip] = useState<{
    text: string;
    /** The row it is of; null for the head's. */
    row: string | null;
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);
  const shown = tip && (tip.row === null || rows.some((d) => d.id === tip.row)) ? tip : null;
  const over = (el: Element) =>
    el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
  // Or a chip in it, cut short in its own box (0.9.0, TW).
  const cut = (el: HTMLElement) => over(el) || [...el.querySelectorAll('.chip')].some(over);
  const clipOf = (target: EventTarget | null): HTMLElement | null => {
    if (!(target instanceof HTMLElement)) return null;
    return target.closest<HTMLElement>('[data-clip]') ?? target.querySelector('[data-clip]');
  };
  const show = (e: ReactMouseEvent | ReactFocusEvent) => {
    const el = clipOf(e.target);
    if (!el || !(el.dataset.clipAlways !== undefined || cut(el))) return;
    const r = el.getBoundingClientRect();
    // Beside the words, and all of it in the window: above them when there
    // is no room below.
    const left = Math.max(8, Math.min(r.left, window.innerWidth - TIP_WIDTH - 8));
    const below = r.bottom + 4 + TIP_ROOM < window.innerHeight;
    setTip({
      text: el.dataset.clip ?? '',
      row: el.closest<HTMLElement>('tr[data-id]')?.dataset.id ?? null,
      left,
      ...(below ? { top: r.bottom + 4 } : { bottom: window.innerHeight - r.top + 4 }),
    });
  };
  const hide = () => setTip(null);
  const escape = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape' && shown) setTip(null);
  };
  return {
    show,
    hide,
    escape,
    tip: shown ? (
      <div
        className="clip-tip"
        aria-hidden="true"
        style={{ left: shown.left, top: shown.top, bottom: shown.bottom }}
      >
        {shown.text}
      </div>
    ) : null,
  };
}

// ------------------------------------------------------------- many at once

type Acting =
  | 'collect'
  | 'pin'
  | 'location'
  | 'tag-add'
  | 'tag-remove'
  | 'visibility'
  | 'confirm-visibility'
  | 'links'
  | 'trash'
  | null;

/** What the vault says once a change is made: "Only you can open this" (SEC-19). */
type Notice = { title: string; body: string };

/** A change of who can see many: what it did, could not, and never reached; its notice. */
interface VisibilityRun {
  done: DocumentView[];
  failed: Outcome['failed'];
  untouched: DocumentView[];
  told: Notice | null;
}

/** Set aside by its call: asked about once, for all, when the rest are done. */
const ASIDE = Symbol('set aside');

/**
 * The one question, for many made Only me at once (5.41): "2 of these have 3
 * links of yours that send them outside the family. …" — each link once, a
 * collection's link though it holds more than one of them.
 */
function linksQuestion(docs: number, links: number): string {
  const them = docs === 1 ? 'it' : 'them';
  return `${docs === 1 ? '1 of these has' : `${docs} of these have`} ${
    links === 1 ? 'a link of yours that sends' : `${links} links of yours that send`
  } ${them} outside the family. Choose whether ${
    links === 1 ? 'it ends or is' : 'they end or are'
  } kept, now that ${docs === 1 ? 'it is' : 'they are'} Only me.`;
}

/**
 * What became of the person's own links to those made Only me, as the vault
 * said it of each (its answer's `links`): ended, or kept — but for one a
 * restore paused, which ends either way. Each link once, a collection's link
 * though it held more than one of them; and, where a document's links changed
 * while it was asked, as many as the vault said. Kept, it names who the
 * people they are for can still open: those whose links were kept.
 */
function linksWords(
  documents: Array<{ id: string; title: string; links: OwnLinkToEnd[] }>,
  replies: ReadonlyMap<string, VisibilityChange>,
): string | null {
  const ended = new Set<string>();
  const kept = new Set<string>();
  let endedElse = 0;
  let keptElse = 0;
  const keptTo: string[] = [];
  let settled = 0;
  for (const d of documents) {
    const now = replies.get(d.id)?.links;
    if (!now?.yours_now || now.yours === 0) continue;
    settled += 1;
    if (now.yours_now === 'kept') keptTo.push(d.title);
    if (now.yours === d.links.length) {
      for (const l of d.links) (now.yours_now === 'kept' && !l.will_end ? kept : ended).add(l.id);
    } else if (now.yours_now === 'kept') keptElse += now.yours;
    else endedElse += now.yours;
  }
  const k = kept.size + keptElse;
  const e = ended.size + endedElse;
  if (k + e === 0) return null;
  const it = settled === 1 ? 'it' : 'them';
  const count = (n: number) => (n === 1 ? '1 link' : `${n} links`);
  if (k === 0) return `Your ${count(e)} to ${it} ${e === 1 ? 'has' : 'have'} ended.`;
  const open =
    keptTo.length === settled
      ? it
      : keptTo.length === 1
        ? `“${keptTo[0] ?? ''}”`
        : `${keptTo.length} of them`;
  return `Your ${count(k)} to ${it} ${k === 1 ? 'is' : 'are'} kept: the people ${
    k === 1 ? 'it is' : 'they are'
  } for can still open ${open}.${
    e > 0
      ? ` ${e === 1 ? 'Another has' : `${e} others have`} ended: paused after a restore, ${
          e === 1 ? 'it' : 'they'
        } could not be turned back on.`
      : ''
  }`;
}

/**
 * Said once a document is Only me, to the person who made it so, with links
 * of their own, after the first time (visibility.ts): what is true now, with
 * these words, instead of the sentence that has to be said the first time.
 */
const TOLD_BEFORE = 'Nobody else in the family can open it.';

/**
 * Of the vault's notices for many made Only me, the one to say (SEC-19): one
 * that carries the sentence that has to be said the first time — which the
 * vault says once for each document, so never lost — else the first there is.
 */
function noticeOf(notices: Array<Notice | null | undefined>): Notice | null {
  const given = notices.filter((n): n is Notice => Boolean(n));
  return given.find((n) => !n.body.startsWith(TOLD_BEFORE)) ?? given[0] ?? null;
}

/**
 * The bar under the table while documents are chosen: how many, and what may
 * be done with all of them (`bulkOffer`) — into a collection, where they are
 * kept, who can see them, to the Trash — each through the vault's own call
 * for one document, as the ⋯ does. Who can see them, and the Trash, are asked
 * about first.
 */
function BulkBar(props: {
  chosen: DocumentView[];
  who: Chooser;
  known: Known;
  rows: DocumentView[];
  /** On a collection's page (0.9.0): Remove from this collection, for its maker. */
  scope?: TableScope | undefined;
  onClear: () => void;
  onFinished: (o: Outcome) => void;
}) {
  const { chosen, who, scope } = props;
  const { withToken, guarded, caps } = useApp();
  // Download (0.9.0, DL): one file as itself, several as one ZIP.
  const [downloading, setDownloading] = useState(false);
  const [downloadProblem, setDownloadProblem] = useState<string | null>(null);
  const zips = caps?.features.zip_download === true;
  const onlyOne = chosen.length === 1 ? chosen[0] : undefined;
  const oneFile =
    onlyOne !== undefined && onlyOne.latest_version_id !== null && onlyOne.type_key !== 'note';
  const mayDownload = oneFile || (zips && chosen.length > 0);
  // Pinned into a folder of their own cabinet (0.9.0, C2): their arrangement, any paper they see.
  const mayPin = caps?.features.cabinet_pins === true && chosen.every((d) => !d.deleted_at);
  const n = chosen.length;
  const offer: BulkOffer = bulkOffer(who, chosen);
  const tooMany = n > MOST_AT_ONCE;
  const [acting, setActing] = useState<Acting>(null);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const [to, setTo] = useState<Visibility | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Into Only me: those whose links the vault asked about, and the one question (5.41).
  const [linksAsked, setLinksAsked] = useState<{
    docs: DocumentView[];
    documents: Array<{ id: string; title: string; links: OwnLinkToEnd[]; others: number }>;
    ask: LinksAsk;
  } | null>(null);
  // What the run came to before the question, said with what came after it.
  const first = useRef<VisibilityRun | null>(null);
  const pending = useRef<Outcome | null>(null);
  const collectButton = useRef<HTMLButtonElement>(null);
  const pinButton = useRef<HTMLButtonElement>(null);
  const locationButton = useRef<HTMLButtonElement>(null);
  const tagsButton = useRef<HTMLButtonElement>(null);
  const visibilityButton = useRef<HTMLButtonElement>(null);
  const trashButton = useRef<HTMLButtonElement>(null);
  const busy = progress !== null;

  /**
   * Each, one after another, through the vault's call for one: what went
   * through and what did not, by name and in the vault's words. `null` from
   * a call is a question about who is asking that was not answered, or a
   * sign-in that has ended: the rest are left as they are, and said to be.
   * `ASIDE` is one the vault has a question about, asked once for all of
   * them when the rest are done (their own links, into Only me).
   */
  const each = async (docs: DocumentView[], act: (doc: DocumentView) => Promise<unknown>) => {
    const done: DocumentView[] = [];
    const failed: Outcome['failed'] = [];
    const aside: DocumentView[] = [];
    for (const [i, doc] of docs.entries()) {
      setProgress({ done: i, of: docs.length });
      try {
        const r = await act(doc);
        if (r === null) return { done, failed, untouched: docs.slice(i), aside };
        if (r === ASIDE) aside.push(doc);
        else done.push(doc);
      } catch (err) {
        failed.push({ id: doc.id, title: titleOf(doc), why: describeError(err) });
      }
    }
    return { done, failed, untouched: [] as DocumentView[], aside };
  };

  /**
   * What a run that stopped short says of those it never reached (W9):
   * how many, why, and that they are still chosen.
   */
  const leftWords = (done: number, left: number, doneWhat: string, why: string) => {
    if (left === 0) return '';
    const still = left === 1 ? 'it is still chosen' : 'they are still chosen';
    return done === 0
      ? `Nothing was ${doneWhat}: ${why}. ${documentsCount(left)} ${left === 1 ? 'is' : 'are'} still chosen.`
      : `The other ${left} ${left === 1 ? 'was' : 'were'} not ${doneWhat}: ${why}, and ${still}.`;
  };
  const said = (...parts: Array<string | null>) => parts.filter((p) => p).join(' ') || null;

  const finish = (o: Outcome) => {
    flushSync(() => {
      setProgress(null);
      setActing(null);
    });
    props.onFinished(o);
  };

  /** Said above those it could not do: 'None of the 3 could be …', '1 of the 3 could not be …'. */
  const failedHead = (failed: number, of: number, done: string) =>
    of === 1
      ? `It could not be ${done}:`
      : failed === of
        ? `None of the ${of} could be ${done}:`
        : `${failed} of the ${of} could not be ${done}:`;

  const signedOut = 'your sign-in ended';

  const trash = async () => {
    const r = await each(chosen, (d) => withToken((t) => api.deleteDocument(t, d.id)));
    finish({
      said: said(
        r.done.length > 0
          ? `${documentsCount(r.done.length)} moved to the Trash. You can bring ${r.done.length === 1 ? 'it' : 'them'} back from there.`
          : null,
        leftWords(r.done.length, r.untouched.length, 'moved to the Trash', signedOut),
      ),
      failedHead: failedHead(r.failed.length, n, 'moved to the Trash'),
      failed: r.failed,
      untouched: r.untouched.map((d) => d.id),
    });
  };

  /**
   * Where the chosen are kept: the words, each through its own edit as the
   * page saw it; then a folder of the reader's cabinet for all of them at
   * once (0.9.0, C3) — after the words, whose edits ask for the versions
   * the page has.
   */
  const setLocation = async (where: string, folder: string | null | undefined) => {
    const r = where
      ? await each(chosen, (d) =>
          withToken((t) => api.updateDocument(t, d.id, { physical_location: where }, d.etag)),
        )
      : { done: [], failed: [] as Outcome['failed'], untouched: [] as DocumentView[], aside: [] };
    let filed: string | null = null;
    if (folder !== undefined && r.untouched.length === 0) {
      setProgress({ done: 0, of: 1 });
      try {
        const placed = await withToken((t) =>
          api.setOriginalPlaces(t, { document_ids: chosen.map((d) => d.id), folder_id: folder }),
        );
        if (placed) filed = bulkPlaceWords(placed, folder);
      } catch (err) {
        r.failed.push({ id: '', title: 'The folder', why: describeError(err) });
      }
    }
    finish({
      said: said(
        r.done.length > 0 ? `${documentsCount(r.done.length)} now kept in “${where}”.` : null,
        filed,
        leftWords(r.done.length, r.untouched.length, 'changed', signedOut),
      ),
      failedHead: failedHead(r.failed.length, n, 'changed'),
      failed: r.failed,
      untouched: r.untouched.map((d) => d.id),
    });
  };

  /**
   * A tag added to, or taken off, the chosen documents the person may change
   * (0.9.0, T1): each through its own edit, with its own ETag, so one changed
   * meanwhile is refused alone and listed, and the rest go through. Those
   * not theirs to change are left as they are, and named.
   */
  const tagged = async (mode: 'add' | 'remove', tag: string) => {
    const mine = chosen.filter((d) => mayChange(who.role, who.memberId, d));
    const notMine = chosen.filter((d) => !mayChange(who.role, who.memberId, d));
    const key = tagKey(tag);
    const asWas: DocumentView[] = [];
    const r = await each(mine, (d) => {
      const has = d.tags.some((t) => tagKey(t) === key);
      if (mode === 'add' ? has : !has) {
        asWas.push(d);
        return Promise.resolve(true);
      }
      const tags = mode === 'add' ? [...d.tags, tag] : d.tags.filter((t) => tagKey(t) !== key);
      return withToken((t) => api.updateDocument(t, d.id, { tags }, d.etag));
    });
    const changed = r.done.length - asWas.filter((d) => r.done.includes(d)).length;
    // The filter by a tag offers it (or no longer does) at once.
    if (changed > 0) tagsChanged();
    const shown = `“${tagWords(tag).text}”`;
    const already = asWas.length;
    finish({
      said: said(
        changed > 0
          ? mode === 'add'
            ? `${shown} added to ${documentsCount(changed)}.`
            : `${shown} taken off ${documentsCount(changed)}.`
          : r.failed.length === 0 && r.untouched.length === 0
            ? 'Nothing changed.'
            : null,
        already > 0
          ? mode === 'add'
            ? `${already} had it already.`
            : `${already} did not have it.`
          : null,
        notMine.length > 0
          ? `Left as ${notMine.length === 1 ? 'it was' : 'they were'}, not yours to change: ${notMine
              .map((d) => `“${titleOf(d)}”`)
              .join(', ')}.`
          : null,
        leftWords(changed, r.untouched.length, 'changed', signedOut),
      ),
      failedHead: failedHead(r.failed.length, mine.length, 'changed'),
      failed: r.failed,
      untouched: r.untouched.map((d) => d.id),
    });
  };

  /**
   * Out of this collection (0.9.0), by its maker: each by the vault's call
   * for one, as a row's ⋯ takes it out — at once, no question; what went is
   * said by the page with Undo, and what could not is listed here, still
   * chosen. The documents themselves are untouched.
   */
  const removeFromCollection = async () => {
    if (!scope) return;
    const id = scope.collection.id;
    const r = await each(chosen, (d) =>
      withToken(async (t) => {
        await api.removeFromCollection(t, id, d.id);
        return true;
      }),
    );
    finish({
      said: said(leftWords(r.done.length, r.untouched.length, 'taken out', signedOut)),
      failedHead: failedHead(r.failed.length, n, 'taken out'),
      failed: r.failed,
      untouched: r.untouched.map((d) => d.id),
    });
    if (r.done.length > 0) {
      scope.onRemoved(
        r.done.map((d) => ({ id: d.id, title: titleOf(d) })),
        'bar',
      );
    }
  };

  const changing = to ? chosen.filter((d) => d.visibility !== to) : [];
  // Only me documents that would be seen by more people (W7).
  const widened = to && to !== 'private' ? changing.filter((d) => d.visibility === 'private') : [];

  /**
   * What a change of who can see them came to: said — with what became of
   * the person's own links, and those left as they were — and the vault's
   * notice said once, first (SEC-19).
   */
  const report = (
    r: VisibilityRun,
    more: { links?: string | null; leftAside?: DocumentView[] } = {},
  ) => {
    if (!to) return;
    const aside = more.leftAside ?? [];
    pending.current = {
      said: said(
        r.done.length > 0 ? `${documentsCount(r.done.length)} now ${VISIBILITY_WORDS[to]}.` : null,
        more.links ?? null,
        leftWords(r.done.length, r.untouched.length, 'changed', 'you did not confirm it is you'),
        leftWords(
          r.done.length,
          aside.length,
          'changed',
          'you did not say what becomes of your links to them',
        ),
      ),
      failedHead: failedHead(r.failed.length, changing.length, 'changed'),
      failed: r.failed,
      untouched: [...r.untouched, ...aside].map((d) => d.id),
    };
    if (r.told) {
      const told = r.told;
      flushSync(() => {
        setProgress(null);
        setActing(null);
        setNotice(told);
      });
      return;
    }
    finish(pending.current);
  };

  const setVisibility = async () => {
    if (!to) return;
    let told: Notice | null = null;
    // Into Only me, the vault asks first about any of the person's own links
    // that still send one (5.41): those documents are set aside, and asked
    // about once, for all of them, when the rest are done.
    const asks = new Map<string, LinksChoiceNeeded>();
    let asking: unknown = null;
    const r = await each(changing, async (d) => {
      try {
        const result = await guarded((t) => api.setVisibility(t, d.id, to));
        if (result?.notice) told ??= result.notice;
        return result;
      } catch (err) {
        const asked = to === 'private' ? linksChoice(err) : null;
        if (!asked) throw err;
        asks.set(d.id, asked);
        asking ??= err;
        return ASIDE;
      }
    });
    if (r.aside.length === 0) {
      report({ ...r, told });
      return;
    }
    // The household's clock, for when each link ends, as one document's question has it.
    const clock = await linksAsk(asking, withToken);
    const documents = r.aside.map((d) => ({
      id: d.id,
      title: titleOf(d),
      links: asks.get(d.id)?.links ?? [],
      others: asks.get(d.id)?.others ?? 0,
    }));
    const all = [...asks.values()];
    const links = documents.flatMap((d) => d.links);
    first.current = { ...r, told };
    flushSync(() => {
      setProgress(null);
      setLinksAsked({
        docs: r.aside,
        documents,
        ask: {
          links,
          keep_allowed: all.every((a) => a.keep_allowed),
          // Each document's own count, with no ids to tell one link from
          // another: the dialog says them by document, never added up.
          others: Math.max(0, ...all.map((a) => a.others)),
          message: linksQuestion(documents.length, new Set(links.map((l) => l.id)).size),
          timezone: clock?.timezone ?? familyZoneNow(),
        },
      });
      setActing('links');
    });
  };

  /** The person's answer about their links: those set aside, sent again with it. */
  const answerLinks = async (ownLinks: 'end' | 'keep') => {
    const asked = linksAsked;
    const before = first.current;
    if (!to || !asked || !before) return;
    // What the vault said of each: its links now, and its notice — the
    // sentence that has to be said the first time, if none was before (F1).
    const replies = new Map<string, VisibilityChange>();
    const r = await each(asked.docs, async (d) => {
      const result = await guarded((t) => api.setVisibility(t, d.id, to, ownLinks));
      if (result) replies.set(d.id, result);
      return result;
    });
    setLinksAsked(null);
    first.current = null;
    report(
      {
        done: [...before.done, ...r.done],
        failed: [...before.failed, ...r.failed],
        untouched: [...before.untouched, ...r.untouched],
        told: before.told ?? noticeOf([...replies.values()].map((x) => x.notice)),
      },
      { links: linksWords(asked.documents, replies) },
    );
  };

  /** Put away: those set aside stay as they were, and chosen; the rest is said. */
  const leaveLinks = () => {
    const asked = linksAsked;
    const before = first.current;
    setLinksAsked(null);
    first.current = null;
    if (!asked || !before) {
      setActing(null);
      return;
    }
    report(before, { leftAside: asked.docs });
  };

  /**
   * The chosen ones downloaded (DL): one with a file as itself, as its ⋯'s
   * Download gives it; several as one ZIP of those the reader may download,
   * with an index. Either may first ask who is asking — a Sensitive one, an
   * Essential or an Only me.
   */
  const download = async () => {
    setDownloading(true);
    setDownloadProblem(null);
    try {
      if (oneFile && onlyOne) {
        const versions = await withToken((t) => api.versions(t, onlyOne.id));
        const current = versions?.items[0];
        if (!current) {
          setDownloadProblem('This document has no file to download.');
          return;
        }
        const blob = await guarded((t) => api.content(t, current.id));
        if (blob) saveFile(blob, current.filename);
        return;
      }
      // A ticket first (DL review): whatever the ZIP would refuse or ask is
      // said here; then the browser saves it to disk as it comes.
      const ticket = await guarded((t) =>
        api.downloadZipTicket(t, { document_ids: chosen.map((d) => d.id) }),
      );
      if (ticket) followDownload(api.downloadTicketUrl(ticket));
    } catch (err) {
      setDownloadProblem(describeError(err));
    } finally {
      setDownloading(false);
    }
  };

  const what = documentsCount(n);
  return (
    <>
      <div className="bulkbar" role="region" aria-label="What to do with the chosen documents">
        <span className="bulk-count">{n} selected</span>
        {mayDownload && (
          <button
            type="button"
            className="btn btn-bulk"
            disabled={busy || downloading}
            onClick={() => void download()}
          >
            {downloading ? 'Preparing the download…' : 'Download'}
          </button>
        )}
        {offer.collect && (
          <button
            ref={collectButton}
            type="button"
            className="btn btn-bulk"
            disabled={busy || tooMany}
            onClick={() => setActing('collect')}
          >
            Add to a collection
          </button>
        )}
        {mayPin && (
          <button
            ref={pinButton}
            type="button"
            className="btn btn-bulk"
            disabled={busy || tooMany}
            onClick={() => setActing('pin')}
          >
            Pin to a folder…
          </button>
        )}
        {offer.location && (
          <button
            ref={locationButton}
            type="button"
            className="btn btn-bulk"
            disabled={busy || tooMany}
            onClick={() => setActing('location')}
          >
            Set where it’s kept
          </button>
        )}
        {offer.tags && (
          <TagsMenu
            button={tagsButton}
            disabled={busy || tooMany}
            onChoose={(mode) => setActing(mode === 'add' ? 'tag-add' : 'tag-remove')}
          />
        )}
        {offer.visibility.length > 0 && (
          <button
            ref={visibilityButton}
            type="button"
            className="btn btn-bulk"
            disabled={busy || tooMany}
            onClick={() => {
              setTo(offer.visibility[0] ?? null);
              setActing('visibility');
            }}
          >
            Visibility
          </button>
        )}
        {scope?.mayRemove && (
          <button
            type="button"
            className="btn btn-bulk"
            disabled={busy || tooMany}
            onClick={() => void removeFromCollection()}
          >
            {progress && acting === null
              ? `Removing ${progress.done + 1} of ${progress.of}…`
              : 'Remove from this collection'}
          </button>
        )}
        {offer.trash && (
          <button
            ref={trashButton}
            type="button"
            className="btn btn-bulk btn-bulk-danger"
            disabled={busy || tooMany}
            onClick={() => setActing('trash')}
          >
            <TrashIcon />
            Move to the Trash
          </button>
        )}
        <span className="bulk-gap" />
        <button type="button" className="btn btn-bulk" disabled={busy} onClick={props.onClear}>
          Clear selection
        </button>
        {(tooMany || offer.notes.length > 0 || downloadProblem) && (
          <div className="bulk-notes">
            {downloadProblem && <ErrorNote message={downloadProblem} />}
            {tooMany && <p>Up to {MOST_AT_ONCE} at once: choose fewer to go on.</p>}
            {offer.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        )}
      </div>
      {acting === 'collect' && (
        <CollectSheet
          ids={chosen.map((d) => d.id)}
          what={what}
          returnFocus={collectButton}
          onClose={(news) => {
            setActing(null);
            if (news) props.onFinished({ said: news, failedHead: null, failed: [], untouched: [] });
          }}
        />
      )}
      {acting === 'pin' && (
        <PinSheet
          documentIds={chosen.map((d) => d.id)}
          what={what}
          returnFocus={pinButton}
          onClose={(news) => {
            setActing(null);
            if (news) props.onFinished({ said: news, failedHead: null, failed: [], untouched: [] });
          }}
        />
      )}
      {acting === 'location' && (
        <LocationSheet
          what={what}
          rows={props.rows}
          progress={progress}
          returnFocus={locationButton}
          onSet={(where, folder) => void setLocation(where, folder)}
          onCancel={() => setActing(null)}
        />
      )}
      {(acting === 'tag-add' || acting === 'tag-remove') && (
        <TagsSheet
          mode={acting === 'tag-add' ? 'add' : 'remove'}
          chosen={chosen}
          mine={chosen.filter((d) => mayChange(who.role, who.memberId, d))}
          progress={progress}
          returnFocus={tagsButton}
          onRun={(mode, tag) => void tagged(mode, tag)}
          onCancel={() => setActing(null)}
        />
      )}
      {acting === 'visibility' && (
        <Sheet
          label={`Visibility of ${what}`}
          busy={false}
          returnFocus={visibilityButton}
          onClose={() => setActing(null)}
        >
          <div className="card stack">
            <h2 style={{ fontSize: 20 }}>Visibility of {what}</h2>
            <Pills
              label="Visibility"
              value={to}
              options={offer.visibility.map((v) => ({
                value: v,
                label: VISIBILITY_CHOICES[v].label,
              }))}
              onChange={setTo}
            />
            {to && <p className="muted">{VISIBILITY_CHOICES[to].means}</p>}
            <div className="row">
              <Button disabled={!to} onClick={() => setActing('confirm-visibility')}>
                Continue
              </Button>
              <Button kind="quiet" onClick={() => setActing(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </Sheet>
      )}
      {acting === 'confirm-visibility' && to && (
        <ConfirmDialog
          title={
            to === 'household'
              ? `Let everyone in the family see ${documentsCount(changing.length)}?`
              : `Make ${documentsCount(changing.length)} ${VISIBILITY_WORDS[to]}?`
          }
          confirmLabel="Change visibility"
          busyLabel={progress ? `Changing ${progress.done + 1} of ${progress.of}…` : 'Changing…'}
          busy={busy}
          returnFocus={visibilityButton}
          onConfirm={() => void setVisibility()}
          onCancel={() => setActing(null)}
        >
          <p>
            {VISIBILITY_CHOICES[to].means}
            {/* Only me, seen by more people: said, with how many (W7). */}
            {widened.length > 0 &&
              ` ${widened.length} of these ${widened.length === 1 ? 'is' : 'are'} Only me now: ${
                to === 'adults'
                  ? `Adults only lets every adult see ${widened.length === 1 ? 'it' : 'them'}.`
                  : `everyone in the family will see ${widened.length === 1 ? 'it' : 'them'}.`
              }`}
            {n > changing.length &&
              ` ${n - changing.length} ${n - changing.length === 1 ? 'is' : 'are'} ${VISIBILITY_WORDS[to]} already, and stay${n - changing.length === 1 ? 's' : ''} as ${n - changing.length === 1 ? 'it is' : 'they are'}.`}
          </p>
        </ConfirmDialog>
      )}
      {acting === 'links' && linksAsked && (
        // The one question for all of them, as one document's is asked (5.41).
        <LinksChoiceDialog
          ask={linksAsked.ask}
          documents={linksAsked.documents}
          busy={busy}
          busyLabel={progress ? `Changing ${progress.done + 1} of ${progress.of}…` : 'Changing…'}
          returnFocus={visibilityButton}
          onChoose={(ownLinks) => void answerLinks(ownLinks)}
          onCancel={leaveLinks}
        />
      )}
      {acting === 'trash' && (
        <ConfirmDialog
          title={`Move ${what} to the Trash?`}
          confirmLabel="Move to the Trash"
          busyLabel={progress ? `Moving ${progress.done + 1} of ${progress.of}…` : 'Moving…'}
          icon={<TrashIcon />}
          danger
          busy={busy}
          returnFocus={trashButton}
          onConfirm={() => void trash()}
          onCancel={() => setActing(null)}
        >
          <p>
            {n === 1 ? 'It leaves' : 'They leave'} every list, search and reminder. You can bring{' '}
            {n === 1 ? 'it' : 'them'} back from the Trash.
          </p>
        </ConfirmDialog>
      )}
      {notice && (
        <Sheet
          label={notice.title}
          busy={false}
          returnFocus={visibilityButton}
          onClose={() => {
            setNotice(null);
            if (pending.current) props.onFinished(pending.current);
          }}
        >
          <section className="card stack" role="alert" aria-labelledby="bulk-notice-h">
            <h2 id="bulk-notice-h" style={{ fontSize: 18 }}>
              {notice.title}
            </h2>
            <p>{notice.body}</p>
            <Button
              onClick={() => {
                setNotice(null);
                if (pending.current) props.onFinished(pending.current);
              }}
            >
              I understand
            </Button>
          </section>
        </Sheet>
      )}
    </>
  );
}

/** Into a collection, all at once or none (5.15): the ⋯'s sheet, for many. */
function CollectSheet(props: {
  ids: string[];
  what: string;
  returnFocus: RefObject<HTMLButtonElement | null>;
  onClose: (said: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const said = useRef<string | null>(null);
  const close = () => props.onClose(said.current);
  return (
    <Sheet
      label={`Add ${props.what} to a collection`}
      busy={busy}
      returnFocus={props.returnFocus}
      onClose={close}
    >
      <AddToCollection
        documentIds={props.ids}
        what={props.what}
        onClose={close}
        onBusy={setBusy}
        onAdded={(news) => {
          said.current = news;
        }}
      />
    </Sheet>
  );
}

/**
 * Tags, in the bar for the chosen (0.9.0, T1): one menu button, so the bar
 * keeps to one line — Add a tag… and Remove a tag… in its menu. Down or Up
 * opens it at its first or last item, the arrows, Home and End move in it,
 * and Escape shuts it with the focus back on Tags, as the Add menu does.
 */
function TagsMenu(props: {
  button: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  onChoose: (mode: 'add' | 'remove') => void;
}) {
  const { button, disabled, onChoose } = props;
  const [menu, setMenu] = useState<{ start: 'first' | 'last'; at: CSSProperties } | null>(null);
  const id = useId();
  const open = (start: 'first' | 'last') => setMenu({ start, at: beside(button.current) });
  return (
    <>
      <button
        ref={button}
        type="button"
        className="btn btn-bulk"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={menu !== null}
        aria-controls={menu ? id : undefined}
        onClick={() => (menu ? setMenu(null) : open('first'))}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          open(e.key === 'ArrowUp' ? 'last' : 'first');
        }}
      >
        Tags
        <Caret />
      </button>
      {menu && (
        <TagsMenuBox
          id={id}
          start={menu.start}
          at={menu.at}
          returnFocus={button}
          onChoose={(mode) => {
            setMenu(null);
            onChoose(mode);
          }}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}

function TagsMenuBox(props: {
  id: string;
  start: 'first' | 'last';
  at: CSSProperties;
  returnFocus: RefObject<HTMLElement | null>;
  onChoose: (mode: 'add' | 'remove') => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const last = useRef<HTMLButtonElement>(null);
  useSheetFocus(box, {
    start: props.start === 'last' ? last : first,
    onEscape: props.onClose,
    returnFocus: props.returnFocus,
  });
  return (
    <div
      className="menu-layer"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div ref={box} className="menu-box tags-box" style={props.at}>
        <div id={props.id} role="menu" aria-label="Tags" onKeyDown={moveInMenu}>
          <button
            ref={first}
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => props.onChoose('add')}
          >
            Add a tag…
          </button>
          <button
            ref={last}
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => props.onChoose('remove')}
          >
            Remove a tag…
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * A tag for the chosen documents (0.9.0, T1): one to add, typed with the
 * tags the person can see offered; or one of theirs to take off. Done to
 * those the person may change; the rest are said to be left as they are.
 */
function TagsSheet(props: {
  mode: 'add' | 'remove';
  chosen: DocumentView[];
  mine: DocumentView[];
  progress: { done: number; of: number } | null;
  returnFocus: RefObject<HTMLButtonElement | null>;
  onRun: (mode: 'add' | 'remove', tag: string) => void;
  onCancel: () => void;
}) {
  const busy = props.progress !== null;
  const [picked, setPicked] = useState<string | null>(null);
  const n = props.mine.length;
  const what = documentsCount(n);
  const notMine = props.chosen.length - n;
  const heading = props.mode === 'add' ? `Add a tag to ${what}` : `Remove a tag from ${what}`;
  // The tags on the documents the person may change, each once, most used first.
  const theirs = new Map<string, { tag: string; count: number }>();
  for (const d of props.mine) {
    for (const t of d.tags) {
      const had = theirs.get(tagKey(t));
      theirs.set(tagKey(t), { tag: had?.tag ?? t, count: (had?.count ?? 0) + 1 });
    }
  }
  const onThem = [...theirs.values()].sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
  );
  const busyWords = props.progress
    ? `Changing ${props.progress.done + 1} of ${props.progress.of}…`
    : null;
  return (
    <Sheet label={heading} busy={busy} returnFocus={props.returnFocus} onClose={props.onCancel}>
      <div className="card stack">
        <h2 style={{ fontSize: 20 }}>{heading}</h2>
        {notMine > 0 && (
          <p className="muted">
            {notMine} of the {props.chosen.length} you chose {notMine === 1 ? 'isn’t' : 'aren’t'}{' '}
            yours to change: {notMine === 1 ? 'it is' : 'they are'} left as{' '}
            {notMine === 1 ? 'it is' : 'they are'}.
          </p>
        )}
        {props.mode === 'add' ? (
          <TagField
            id="bulk-tag"
            label="Tag"
            have={[]}
            busy={busy}
            action={busyWords ?? `Add to ${what}`}
            onAdd={(tag) => {
              props.onRun('add', tag);
              return Promise.resolve(false);
            }}
          />
        ) : onThem.length === 0 ? (
          <p>None of them has a tag.</p>
        ) : (
          <Pills
            label="Which tag"
            value={picked}
            options={onThem.map((t) => ({
              value: t.tag,
              label: `${tagWords(t.tag).text} (${t.count})`,
            }))}
            onChange={setPicked}
          />
        )}
        <div className="row">
          {props.mode === 'remove' && onThem.length > 0 && (
            <Button
              disabled={busy || picked === null}
              onClick={() => {
                if (picked) props.onRun('remove', picked);
              }}
            >
              {busyWords ?? `Remove from ${what}`}
            </Button>
          )}
          <Button kind="quiet" disabled={busy} onClick={props.onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

/** Where the paper originals of the chosen are kept: one place for all of them. */
function LocationSheet(props: {
  what: string;
  rows: DocumentView[];
  progress: { done: number; of: number } | null;
  returnFocus: RefObject<HTMLButtonElement | null>;
  /**
   * The words for all of them (none: left as they are), and a folder of the
   * reader's cabinet (0.9.0, C3): its id, null to take them out of their
   * folders, undefined to leave them as they are.
   */
  onSet: (where: string, folder: string | null | undefined) => void;
  onCancel: () => void;
}) {
  const [where, setWhere] = useState('');
  const [folder, setFolder] = useState(LEAVE_PLACE);
  const [missing, setMissing] = useState(false);
  const busy = props.progress !== null;
  const places = [
    ...new Set(props.rows.map((d) => d.physical_location?.trim()).filter((p): p is string => !!p)),
  ].sort((a, b) => a.localeCompare(b));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const chosen = bulkFolderOf(folder);
    if (!where.trim() && chosen === undefined) {
      setMissing(true);
      return;
    }
    props.onSet(where.trim(), chosen);
  };
  return (
    <Sheet
      label={`Where the paper originals of ${props.what} are kept`}
      busy={busy}
      returnFocus={props.returnFocus}
      onClose={props.onCancel}
    >
      <form className="card stack" onSubmit={submit} noValidate>
        <h2 style={{ fontSize: 20 }}>Set where {props.what} are kept</h2>
        <div className="field">
          <label htmlFor="bulk-location">Where the paper originals are kept</label>
          <input
            id="bulk-location"
            type="text"
            value={where}
            list="bulk-location-places"
            maxLength={500}
            placeholder="Fire safe, in the study"
            aria-invalid={missing || undefined}
            aria-describedby="bulk-location-note"
            onChange={(e) => {
              setWhere(e.target.value);
              setMissing(false);
            }}
          />
          <datalist id="bulk-location-places">
            {places.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <span id="bulk-location-note" className="muted">
            The same place for all {props.what}: what was written before is replaced.
          </span>
        </div>
        {/* Or a folder of the reader's own cabinet (0.9.0, C3), beside the words. */}
        <BulkPlaceField
          value={folder}
          onChange={(v) => {
            setFolder(v);
            setMissing(false);
          }}
        />
        <ErrorNote message={missing ? 'Say where they are kept.' : null} />
        <div className="row">
          <Button type="submit" disabled={busy}>
            {props.progress
              ? `Setting ${props.progress.done + 1} of ${props.progress.of}…`
              : `Set for ${props.what}`}
          </Button>
          <Button kind="quiet" disabled={busy} onClick={props.onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

// ------------------------------------------------------------- phone

/**
 * On a phone, today's rows: each with its ⋯, the filters and the sort in a
 * sheet, and Select as today, into a collection. On a collection's page
 * (0.9.0), under the page's own heading: Select takes them out of it too, for
 * its maker, and its maker is told who of its audience is not given each.
 */
function PhoneDocuments(props: {
  view: TableView;
  setView: (v: TableView) => void;
  pages: Pages;
  who: Chooser;
  known: Known;
  scope?: TableScope | undefined;
}) {
  const { view, pages, known, scope } = props;
  // Changed beside the list: loaded again, and one moved to the Trash there gone at once.
  const gone = useChangesBeside(pages.reload);
  const { withToken } = useApp();
  // A row opens its document beside the list (flyouts).
  const openDocument = useOpenDocument();
  // Out of this collection, as the table's bar takes them out: each by the
  // vault's call for one; what went is said by the page, with Undo.
  const [removeError, setRemoveError] = useState<string | null>(null);
  const select = useSelect(
    props.who.collections,
    scope?.mayRemove
      ? {
          run: async (ids) => {
            setRemoveError(null);
            const gone: Removed[] = [];
            const failed: string[] = [];
            for (const id of ids) {
              const d = pages.items.find((x) => x.id === id);
              try {
                const r = await withToken(async (t) => {
                  await api.removeFromCollection(t, scope.collection.id, id);
                  return true;
                });
                if (r === null) break;
                gone.push({ id, title: d ? titleOf(d) : 'A document' });
              } catch (err) {
                failed.push(`“${d ? titleOf(d) : 'A document'}”: ${describeError(err)}`);
              }
            }
            if (failed.length > 0) {
              setRemoveError(
                `${failed.length === ids.length ? 'None could be' : `${failed.length} could not be`} taken out: ${failed.join('; ')}`,
              );
            }
            pages.reload();
            if (gone.length > 0) scope.onRemoved(gone, 'bar');
          },
        }
      : undefined,
  );
  const trashed = useTrashedNote();
  useBackToOpened(pages.items, (id) =>
    document.querySelector<HTMLElement>(
      `li[data-doc="${id}"] button.rowbtn, li[data-doc="${id}"] input.pick`,
    ),
  );
  const [filtering, setFiltering] = useState(false);
  const filtersButton = useRef<HTMLButtonElement>(null);
  const on = filtersOn(view);
  const folderChips = useFolderChips(view, props.setView);
  // A row its ⋯ took away (to the Trash) is chosen no longer.
  const { drop } = select;
  const ids = pages.items.map((d) => d.id).join(',');
  const before = useRef<string[]>([]);
  useEffect(() => {
    const now = ids ? ids.split(',') : [];
    drop(before.current.filter((id) => !now.includes(id)));
    before.current = now;
  }, [ids, drop]);

  const placesKept = useApp().caps?.features.original_place === true;
  const sortChoices = (Object.keys(SORT_LABELS) as DocumentSort[])
    .filter((s) => s !== 'location' || seesLocation(props.who.role))
    // By a place in a cabinet (C3): where the vault keeps them, for whoever sees them.
    .filter((s) => s !== 'original_place' || (placesKept && seesLocation(props.who.role)))
    .filter((s) => s !== 'collections' || known.collections.length > 0)
    .flatMap((s) =>
      (['asc', 'desc'] as const).map((d) => ({
        value: `${s}:${d}`,
        label: `${SORT_LABELS[s]}, ${directionWords(s)[d]}`,
      })),
    );
  /** A row's ⋯ changed something: the list again, and the collection with it. */
  const changed = () => {
    pages.reload();
    scope?.onChanged();
  };

  // The sort, shown as chosen at once while the address catches up (0.9.0-dev.92).
  const [sortShown, setSort] = useAtOnce(`${view.sort}:${view.dir}`, (v) => {
    const [sort, dir] = v.split(':') as [DocumentSort, SortDirection];
    props.setView({ ...view, sort, dir });
  });

  const filtersAction = (
    <button
      ref={filtersButton}
      type="button"
      className="btn btn-quiet btn-small"
      aria-haspopup="dialog"
      onClick={() => setFiltering(true)}
    >
      {on > 0 ? `Filters (${on})` : 'Filters'}
    </button>
  );
  const body = (
    <>
      <p className="muted" role="status" tabIndex={-1} data-landing>
        {countWords(pages, view)}
      </p>
      {/* The choices made, and a cabinet folder's other filters (C1): seen, and each taken off, here too. */}
      <ChipRow
        label="Filters chosen"
        chips={[...choiceChips(view, props.setView, known, FILTER_KEYS), ...folderChips]}
        onClearAll={() => props.setView(withoutFilters(view))}
        fallback={filtersButton}
        note={view.folder.partial ? <FolderPartial view={view} /> : undefined}
      />
      <ErrorNote message={pages.error ?? removeError} />
      {(select.on || pages.items.length > 0) && select.bar}
      {trashed.note}
      <ul className="list">
        {pages.items.length === 0 && !pages.loading && (
          <li className="muted">
            {pages.error
              ? 'The documents could not be loaded.'
              : on > 0
                ? 'Nothing matches these filters.'
                : (scope?.empty ?? 'Nothing here yet.')}
          </li>
        )}
        {pages.items
          .filter((d) => !gone.has(d.id))
          .map((d) => (
            <DocRow
              key={d.id}
              doc={d}
              types={known.types}
              pick={select.pick(d.id)}
              hint={hintOf(scope, d)}
              collection={
                scope
                  ? {
                      id: scope.collection.id,
                      name: scope.collection.name,
                      mayChange: scope.mayRemove,
                    }
                  : undefined
              }
              onOpen={(e) =>
                openDocument(d.id, {
                  title: titleOf(d),
                  event: e,
                  toPage: () => rememberOpened(d.id),
                })
              }
              onChanged={changed}
              onTrashed={trashed.onTrashed}
              onRemoved={scope ? (removed) => scope.onRemoved([removed], 'row') : undefined}
              // Print in its ⋯, as in the table's (the owner's ask of 24 Nov 2026).
              print
            />
          ))}
      </ul>
      {pages.hasMore && (
        <Button kind="quiet" disabled={pages.loadingMore} onClick={() => void pages.more()}>
          {pages.loadingMore ? 'Loading more…' : 'Show more'}
        </Button>
      )}
      {select.sheet}
      {filtering && (
        <Sheet
          label="Filters"
          busy={false}
          returnFocus={filtersButton}
          onClose={() => setFiltering(false)}
        >
          <div className="card stack">
            <h2 style={{ fontSize: 20 }}>Filters</h2>
            <Select
              id="phone-sort"
              label="Sort by"
              value={sortShown}
              options={sortChoices}
              onChange={setSort}
            />
            {filtersFor(known, scope !== undefined).map((k) => (
              <TableFilter
                key={k}
                k={k}
                inline
                id={`phone-filter-${k}`}
                view={view}
                known={known}
                withNotes={scope !== undefined}
                onChange={(v) => props.setView({ ...view, [k]: v })}
              />
            ))}
            <p className="muted" role="status">
              {countWords(pages, view)}
            </p>
            <div className="row">
              <Button onClick={() => setFiltering(false)}>Done</Button>
              {on > 0 && (
                <Button kind="quiet" onClick={() => props.setView(withoutFilters(view))}>
                  Clear all
                </Button>
              )}
            </div>
          </div>
        </Sheet>
      )}
    </>
  );

  // A collection's documents: a part of its page, under the page's heading.
  if (scope) {
    return (
      <section aria-labelledby="collection-items-h" className="stack coll-list">
        <div className="row coll-list-head">
          <h2 id="collection-items-h" className="section-h">
            In this collection
          </h2>
          {filtersAction}
        </div>
        {body}
      </section>
    );
  }
  return (
    <main className="page page-top page-wide has-nav">
      <TopBar title="Documents" action={filtersAction} />
      {body}
    </main>
  );
}
