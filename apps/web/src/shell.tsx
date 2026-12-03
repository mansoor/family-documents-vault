import { leaveThen, release } from './leave-guard.js';
import { hasDrafts } from './note-drafts.js';
import {
  can,
  categoryIcon,
  categoryLabel,
  roleLabel,
  type Capabilities,
  type CategoryIconName,
  type Role,
} from '@fdv/shared';
import {
  startTransition,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { quiet, type Member } from './api.js';
import { AutoLock } from './auto-lock.js';
import { useApp, useLoad } from './app-context.js';
import { progressOf, running, useUploads } from './batch-store.js';
import { collectionsOffered } from './collections.js';
import { beside } from './DocActions.js';
import { PersonAvatar } from './person-avatar.js';
import { storedRole } from './session.js';
import { shortcutsOn, useShortcutsOn } from './shortcuts.js';
import { CollapseButton, ResizeHandle, useSidebar } from './sidebar.js';
import { setThemeChoice, THEME_CHOICES, useThemeChoice } from './theme.js';
import { Caret, ConfirmDialog, useSheetFocus } from './ui.js';
import { useFamilyZone } from './family-time.js';
import { FlyoutProvider, useFlyouts } from './flyout-context.js';
import { frontOf } from './flyout-store.js';

/**
 * The app's shell (Phase 6, R1): one layout around every signed-in screen.
 *
 *  - 1024 px and wider: a bar on top across the whole window, with the
 *    household's name, search (`/`), Add (`n`) and the account menu; Add is
 *    a menu since bulk intake (I1): one document, or many. Under it a
 *    sidebar of sections, always there, as wide as it is dragged, or folded
 *    to its icons (sidebar.tsx);
 *  - 768–1023 px, and 600 px tall or more: the same, the sidebar narrowed
 *    to its icons, each named and with its name beside it on hover or focus;
 *  - narrower, or shorter (a phone on its side): today's bottom bar, and a
 *    menu at the top left that opens a drawer with the other sections.
 *
 * Each section is shown only to whom its screen is for, by the checks the
 * screens themselves make. The screens inside keep their own layout: R2 to
 * R5 redesign them.
 */

export type ShellMode = 'wide' | 'mid' | 'phone';

const WIDE = '(min-width: 1024px)';
/**
 * The icons' rail needs about 590 px of height for an owner's sections, and
 * does not scroll (it would cut off the names drawn beside it): a window
 * shorter than this — a phone turned on its side, a laptop zoomed to 150% —
 * has the phone's layout, whose drawer reaches every section (the review).
 */
const MID = '(min-width: 768px) and (min-height: 600px)';

function readMode(): ShellMode {
  // No media queries (jsdom): the phone's layout, the one every screen had.
  if (typeof window.matchMedia !== 'function') return 'phone';
  if (window.matchMedia(WIDE).matches) return 'wide';
  if (window.matchMedia(MID).matches) return 'mid';
  return 'phone';
}

function watchMode(changed: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const lists = [WIDE, MID].map((q) => window.matchMedia(q));
  for (const l of lists) l.addEventListener('change', changed);
  return () => {
    for (const l of lists) l.removeEventListener('change', changed);
  };
}

/** Which of the three layouts the window is wide enough for, kept up as it changes. */
export function useShellMode(): ShellMode {
  return useSyncExternalStore(watchMode, readMode, () => 'phone');
}

// ------------------------------------------------------------------ icons

type IconName =
  | 'home'
  | 'documents'
  | 'people'
  | 'collections'
  | 'notes'
  | 'attention'
  | 'inbox'
  | 'sharing'
  | 'activity'
  | 'trash'
  | 'settings'
  | 'search'
  | 'plus'
  | 'menu'
  | 'close'
  | 'signOut'
  | 'lock'
  | 'file'
  | 'files'
  // A category's (0.9.0-dev.106), by the name the phone's Lucide gives it.
  | CategoryIconName;

/** Each drawn in strokes, as the app's own bin is: emoji differ on every phone. */
const DRAWN: Record<IconName, ReactNode> = {
  home: (
    <>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6 9v11h4.5v-5.5h3V20H18V9" />
    </>
  ),
  documents: (
    <>
      <path d="M6.5 3.5h7.5l4.5 4.5v12.5h-12z" />
      <path d="M14 3.5V8h4.5" />
      <path d="M9.5 12.5h5M9.5 16h5" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19.5c.6-3.2 2.7-5 5.5-5s4.9 1.8 5.5 5" />
      <circle cx="17" cy="9.5" r="2.3" />
      <path d="M16.5 14.6c2.2.2 3.6 1.9 4 4.9" />
    </>
  ),
  collections: <path d="M3.5 6.5h6l2 2.5h9v10.5h-17z" />,
  notes: (
    <>
      <path d="M5.5 3.5h13v12l-5 5h-8z" />
      <path d="M13.5 20.5v-5h5" />
      <path d="M8.5 8h7M8.5 11.5h7" />
    </>
  ),
  attention: (
    <>
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z" />
      <path d="M10 20.5h4" />
    </>
  ),
  inbox: (
    <>
      <path d="M3.5 13.5 6 5.5h12l2.5 8v6h-17z" />
      <path d="M3.5 13.5h5l1 2.5h5l1-2.5h5" />
    </>
  ),
  sharing: (
    <>
      <path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1" />
      <path d="M13.5 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1" />
    </>
  ),
  activity: <path d="M3 12.5h4.5l2.5-6 4 12 2.5-6H21" />,
  trash: (
    <>
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </>
  ),
  settings: (
    <>
      <path d="M4 6.5h10M18 6.5h2M4 12h3M11 12h9M4 17.5h8M16 17.5h4" />
      <circle cx="16" cy="6.5" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="14" cy="17.5" r="2" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  signOut: (
    <>
      <path d="M10 4.5H5.5v15H10" />
      <path d="m14 8 4 4-4 4M18 12H9" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  file: (
    <>
      <path d="M6.5 3.5h7.5l4.5 4.5v12.5h-12z" />
      <path d="M14 3.5V8h4.5" />
    </>
  ),
  files: (
    <>
      <path d="M8.5 6.5h7l4 4v10h-11z" />
      <path d="M15.5 6.5v4h4" />
      <path d="M5.5 17.5v-14h7" />
    </>
  ),
  // The twelve categories (0.9.0-dev.106, CATEGORY_ICONS), drawn as the rest are.
  'id-card': (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="10.5" r="2" />
      <path d="M5.8 16c.5-1.5 1.7-2.4 3.2-2.4s2.7.9 3.2 2.4" />
      <path d="M14.5 10h4M14.5 13.5h3" />
    </>
  ),
  scale: (
    <>
      <path d="M12 4v16M8 20h8M4.5 7h15" />
      <path d="M7 7 4 13.5a3 3 0 0 0 6 0z" />
      <path d="m17 7-3 6.5a3 3 0 0 0 6 0z" />
    </>
  ),
  house: (
    <>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6 9v11h12V9" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  landmark: (
    <>
      <path d="M3.5 9.5 12 4.5l8.5 5z" />
      <path d="M6 12.5v5M10 12.5v5M14 12.5v5M18 12.5v5" />
      <path d="M3.5 20.5h17" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3.5h12v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5z" />
      <path d="M9 8.5h6M9 12h6M9 15.5h4" />
    </>
  ),
  shield: <path d="M12 3.5 19 6v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z" />,
  stethoscope: (
    <>
      <path d="M6.5 3.5H5V9a4 4 0 0 0 8 0V3.5h-1.5" />
      <path d="M9 13v2.5a4.5 4.5 0 0 0 9 0V14" />
      <circle cx="18" cy="12" r="2" />
    </>
  ),
  'graduation-cap': (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5L12 14z" />
      <path d="M6.5 11.5V16c1.5 1.4 3.5 2 5.5 2s4-.6 5.5-2v-4.5" />
      <path d="M21.5 9.5v5" />
    </>
  ),
  zap: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />,
  briefcase: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M9 7.5v-2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M3.5 12.5h17" />
    </>
  ),
  'paw-print': (
    <>
      <circle cx="6.5" cy="10.5" r="1.8" />
      <circle cx="10" cy="6.5" r="1.8" />
      <circle cx="14.5" cy="6.5" r="1.8" />
      <circle cx="18" cy="10.5" r="1.8" />
      <path d="M8.5 17.5c0-2.5 1.7-4.5 3.7-4.5s3.8 2 3.8 4.5c0 1.6-1.4 2.5-3.8 2.5s-3.7-.9-3.7-2.5z" />
    </>
  ),
  folder: <path d="M3.5 6.5h6l2 2.5h9v10.5h-17z" />,
};

function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {DRAWN[name]}
    </svg>
  );
}

/**
 * A category's icon (0.9.0-dev.106), before its name wherever it is said:
 * decorative, as the name is always there. None for no category, or one this
 * app does not know.
 */
export function CategoryIcon(props: { category: string | null | undefined; size?: number }) {
  const name = categoryIcon(props.category);
  return name ? <Icon name={name} size={props.size ?? 16} className="category-icon" /> : null;
}

/** A category's name with its icon before it: "Identity", drawn. */
export function CategoryName(props: { category: string | null | undefined; label?: string }) {
  return (
    <span className="category-name">
      <CategoryIcon category={props.category} />
      {props.label ?? categoryLabel(props.category ?? null)}
    </span>
  );
}

// ------------------------------------------------------------- sections

export interface Section {
  key: string;
  label: string;
  to: string;
  icon: IconName;
  /** What waits for this person there (the Inbox), when anything does. */
  count?: number;
  /** Whether a path is this section's, for `aria-current`. */
  owns: (path: string) => boolean;
}

const under = (base: string) => (path: string) => path === base || path.startsWith(`${base}/`);

/**
 * What the sidebar lists for this person, in its order, each where the
 * screen behind it is theirs: the same checks the screens and today's
 * Settings rows make. Settings is apart, at the bottom (`SETTINGS`).
 *
 * Documents opens the Documents table (R2); on a wide screen, where there
 * is no Search in the bar, search's results are Documents' too.
 */
export function sectionsFor(who: {
  role: Role;
  caps: Capabilities | null;
  mode: ShellMode;
  /** A viewer given collections, or one who made some before (5.33). */
  givenCollections: boolean;
  /** What waits in the Inbox for this person; null until known. */
  waiting: number | null;
}): Section[] {
  const { role, caps } = who;
  const out: Section[] = [
    { key: 'home', label: 'Home', to: '/', icon: 'home', owns: (p) => p === '/' },
    {
      key: 'documents',
      label: 'Documents',
      to: '/documents',
      icon: 'documents',
      owns: (p) => under('/documents')(p) || (who.mode !== 'phone' && p === '/search'),
    },
  ];
  // Notes kept on their own (0.9.0, N1): written by whoever files
  // documents, and read by whoever is given them, a viewer included.
  if (caps?.features.notes === true) {
    out.push({ key: 'notes', label: 'Notes', to: '/notes', icon: 'notes', owns: under('/notes') });
  }
  if (collectionsOffered(caps, role) || (caps?.features.collections && who.givenCollections)) {
    out.push({
      key: 'collections',
      label: 'Collections',
      to: '/collections',
      icon: 'collections',
      owns: under('/collections'),
    });
  }
  // Reminders are for those who look after the documents: a viewer changes none.
  if (can(role, 'reminder.manage')) {
    out.push({
      key: 'attention',
      label: 'Needs attention',
      to: '/reminders',
      icon: 'attention',
      owns: (p) => p === '/reminders' || p === '/household-questions',
    });
  }
  // What waits before it is a document: the files sent to an owner or an
  // adult (5.23), and since I1 what anybody who adds documents uploaded
  // many at once — a teen's own uploads included.
  if (inboxFor(role, caps)) {
    out.push({
      key: 'inbox',
      label: 'Inbox',
      to: '/inbox',
      icon: 'inbox',
      ...(who.waiting ? { count: who.waiting } : {}),
      owns: under('/inbox'),
    });
  }
  // The family's own details are for the family (5.3): a viewer is given documents.
  // Beside Sharing, who the documents are for and with (the owner's order, 1 Nov 2026).
  if (can(role, 'family.details')) {
    out.push({
      key: 'people',
      label: 'People',
      to: '/people',
      icon: 'people',
      owns: under('/people'),
    });
  }
  if (can(role, 'document.share')) {
    out.push({
      key: 'sharing',
      label: 'Sharing',
      to: '/sharing',
      icon: 'sharing',
      owns: under('/sharing'),
    });
  }
  if (can(role, 'audit.read')) {
    out.push({
      key: 'activity',
      label: 'Activity',
      to: '/activity',
      icon: 'activity',
      owns: under('/activity'),
    });
  }
  if (can(role, 'document.edit')) {
    out.push({ key: 'trash', label: 'Trash', to: '/trash', icon: 'trash', owns: under('/trash') });
  }
  return out;
}

/** Whether somebody has an Inbox: files sent to them, or uploads of their own (I1). */
export function inboxFor(role: Role, caps: Capabilities | null): boolean {
  return (
    (caps?.features.upload_requests === true && can(role, 'upload_request.create')) ||
    (caps?.features.batches === true && can(role, 'document.add'))
  );
}

export const SETTINGS: Section = {
  key: 'settings',
  label: 'Settings',
  to: '/settings',
  icon: 'settings',
  owns: under('/settings'),
};

/** What the phone's bottom bar has: Home, Search and People stay there, not in the drawer. */
const ON_THE_BAR = new Set(['home', 'people', 'attention']);

// ------------------------------------------------------------- the shell

/** Where the shell's own keys are not to fire: typing, or anything over the page. */
function busyElsewhere(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return true;
  const t = e.target;
  if (
    t instanceof HTMLElement &&
    (t.isContentEditable || t.closest('input, textarea, select, [contenteditable="true"]'))
  ) {
    return true;
  }
  return document.querySelector('[aria-modal="true"], [role="menu"]') !== null;
}

/**
 * The shell, with the documents open beside the list (flyout-context.tsx):
 * held here, beside the app's context, so they stay as the person moves
 * between pages, and drawn by `desk` (the app's FlyoutDesk) over the page.
 */
export function AppShell(props: { desk?: ReactNode }) {
  const { session } = useApp();
  return (
    <FlyoutProvider memberId={session.info?.member_id ?? null}>
      <Shell desk={props.desk} />
    </FlyoutProvider>
  );
}

function Shell(props: { desk?: ReactNode }) {
  const { caps, session, authVersion, markAuthChanged, lock } = useApp();
  // The family's clock, asked once a sign-in for every screen (0.9.0, TZ).
  useFamilyZone();
  const mode = useShellMode();
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();
  const role: Role = session.info?.role ?? storedRole();
  const canAdd = can(role, 'document.add');
  const mayReview = caps?.features.upload_requests === true && can(role, 'upload_request.create');
  // Many documents at once (I1): Add is a menu, and the Inbox counts what waits of yours.
  const many = caps?.features.batches === true && canAdd;
  const givenOnly = caps?.features.collections === true && !collectionsOffered(caps, role);

  // Who is signed in, for the account menu: the family's list names them
  // to themselves, a guest included (5.34).
  const { data: me } = useLoad(
    async (t) => {
      const people = (await quiet.members(t)).items;
      return people.find((m) => m.is_me) ?? null;
    },
    [authVersion],
  );
  // What waits in the Inbox. The files sent to them, asked again on every
  // move: filing or refusing one is a move back to the Inbox. Their own
  // uploads not yet decided (I1), asked when something changes them — an
  // accept, a removal, files arriving — and when the window is come back
  // to, never on every move (the I1 review). Not asked at all of anybody else.
  // Counted by the vault in one count, never by fetching the list.
  const [upload] = useUploads();
  const [lookedBack, setLookedBack] = useState(0);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== 'hidden') setLookedBack((n) => n + 1);
    };
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  const { data: sentWaiting } = useLoad(
    async (t) => (mayReview ? (await quiet.incoming(t)).items.length : 0),
    [authVersion, mayReview, pathname],
  );
  const { data: mineWaiting } = useLoad(
    async (t) => (many ? (await quiet.batchCounts(t)).waiting : 0),
    [authVersion, many, upload.changed, lookedBack],
  );
  const waiting = sentWaiting === null || mineWaiting === null ? null : sentWaiting + mineWaiting;
  // A viewer's collections are only those given to them (5.33).
  const { data: given } = useLoad(
    async (t) => (givenOnly ? (await quiet.collections(t)).items.length > 0 : false),
    [authVersion, givenOnly],
  );

  const sections = sectionsFor({
    role,
    caps,
    mode,
    givenCollections: given === true,
    waiting: mayReview || many ? (waiting ?? null) : null,
  });

  const [drawer, setDrawer] = useState(false);
  const hamburger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const add = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const keysOn = useShortcutsOn();

  // The drawer is for this page, on a phone: a move closes it (focus then
  // goes to the new page), and so does a window grown past it.
  const [drawerAt, setDrawerAt] = useState(pathname);
  if (drawerAt !== pathname) {
    setDrawerAt(pathname);
    if (drawer) setDrawer(false);
  }
  if (drawer && mode !== 'phone') setDrawer(false);

  // A new page: focus on its heading, so a screen reader says where they
  // are, and the page from its top. Not on the first page, and not when the
  // screen put focus somewhere itself (Search's field, a status it says).
  // A place on the page asked for by the address (/settings#two-step) is
  // gone to instead, and focus with it: not the top (the review).
  const shown = useRef(pathname);
  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    const box = content.current;
    if (!box) return;
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      box.contains(active) &&
      (active.matches('input, textarea, select') || active.getAttribute('tabindex') === '-1')
    ) {
      return;
    }
    const asked =
      hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (asked && box.contains(asked)) {
      asked.scrollIntoView?.();
      if (!asked.hasAttribute('tabindex')) asked.setAttribute('tabindex', '-1');
      asked.focus({ preventScroll: true });
      return;
    }
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const heading = box.querySelector<HTMLElement>('h1') ?? box.querySelector<HTMLElement>('main');
    if (!heading) return;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }, [pathname, hash]);

  // `/` goes to the search box and `n` to Add: focus only, never away from
  // the page, so a key pressed by mistake loses nothing half-typed (WCAG
  // 2.1.4, the review). Add is a menu button since bulk intake (I1): `n`
  // puts focus on it, and never opens it. Never while typing, over a sheet,
  // a dialog or a menu, nor a key held down; nothing on a phone, which has
  // no bar on top to go to; and nothing at all once turned off in Settings
  // (shortcuts.ts).
  // Listened for as the shell is drawn, not after: a key pressed the moment
  // it is on the screen is heard (as useSheetFocus does).
  const latest = useRef(mode);
  useLayoutEffect(() => {
    latest.current = mode;
  });
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' && e.key !== 'n') return;
      if (e.repeat || latest.current === 'phone' || !shortcutsOn() || busyElsewhere(e)) return;
      const to = e.key === '/' ? search.current : add.current;
      // `n` for somebody who adds nothing: there is no Add.
      if (!to) return;
      e.preventDefault();
      to.focus();
      if (to instanceof HTMLInputElement) to.select();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Something unsaved is asked about first (the N1 review: leave-guard.tsx).
  const signOut = () =>
    new Promise<void>((done) => leaveThen(() => void signOutNow().then(done), done));
  const signOutNow = async () => {
    await session.signOut();
    // One render for both, the sign-in page and nobody signed in: apart,
    // the gate saw nobody signed in at the old address first (a move is a
    // transition) and sent them to the welcome page instead.
    startTransition(() => {
      markAuthChanged();
      void navigate('/sign-in', { replace: true });
    });
  };

  const skip = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = content.current?.querySelector<HTMLElement>('main') ?? content.current;
    if (!target) return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus();
  };

  const household = caps?.branding.display_name ?? 'Family Document Vault';

  // Lock (0.9.0-dev.86), where the vault offers it: something unsaved is
  // asked about first, as for signing out — notes not yet saved among them,
  // whose drafts are let go of as it locks.
  const [discardNotes, setDiscardNotes] = useState(false);
  const lockButtonRef = useRef<HTMLButtonElement>(null);
  const pressLock = () => {
    const who = session.info;
    if (who && hasDrafts(who)) setDiscardNotes(true);
    else leaveThen(() => void lock());
  };
  const lockButton = caps?.features.session_lock === true && (
    <LockButton compact={mode !== 'wide'} onLock={pressLock} ref={lockButtonRef} />
  );

  const account = (
    <AccountMenu me={me ?? null} role={role} compact={mode !== 'wide'} onSignOut={signOut} />
  );
  const phone = mode === 'phone';
  // From 1024 px the sidebar is as wide as it was dragged, or folded to its
  // icons and open over the page while hovered or focused (sidebar.tsx).
  // The page beside it, whose start moves as it folds and opens.
  const page = useRef<HTMLDivElement>(null);
  const side = useSidebar(mode, page);
  const wide = mode === 'wide';
  const narrow = mode === 'mid' || (side.rail && !side.peek);
  // The tray at the right edge, when documents are open beside the list:
  // the page keeps clear of it.
  const flyouts = useFlyouts();
  const tray = flyouts !== null && flyouts.set.items.length > 0 && !flyouts.narrow;
  // Narrower than 700 px, one covers the screen: nothing behind it is
  // reachable until it is minimised or closed (it is not a modal dialog,
  // so the page is fenced off here).
  const covered = flyouts !== null && flyouts.narrow && frontOf(flyouts.set) !== null;

  // Many documents on their way, away from their page (the I1 review): how
  // far, with a way back to it — said politely as it goes on and as it ends,
  // not for every file.
  const onItsPage = pathname === '/add/many';
  const going = running(upload);
  const ended = (upload.phase === 'done' || upload.phase === 'stopped') && !upload.seen;
  const far = progressOf(upload);
  const files = (n: number) => `${n} ${n === 1 ? 'file' : 'files'}`;
  // Stopped short — the vault busy, the connection gone, Stop pressed, a
  // batch that takes no more — is not finished: how far it got, of all of
  // them, and Send the rest while some can still go (the I1 check).
  const short = upload.phase === 'stopped' && (far.waiting > 0 || upload.problem !== null);
  const rest = far.waiting > 0 ? '. Send the rest' : '';
  const strip =
    onItsPage || !upload.batch
      ? null
      : going
        ? `Uploading ${Math.min(far.arrived + 1, far.total)} of ${far.total}`
        : ended && short
          ? `Upload stopped: ${far.arrived} of ${files(upload.chosen.length)} arrived${rest}`
          : ended
            ? `Upload finished: ${files(far.arrived)} arrived`
            : null;
  const stripSaid =
    onItsPage || !upload.batch
      ? ''
      : going
        ? 'Your upload carries on. Follow it from Uploading, at the top of the page.'
        : ended && short
          ? `Your upload stopped: ${far.arrived} of ${files(upload.chosen.length)} arrived in “${upload.batch.label}”${rest}.`
          : ended
            ? `Your upload has finished: ${files(far.arrived)} arrived in “${upload.batch.label}”.`
            : '';

  // One tree at every width, the page always in the same place in it: a
  // window turned or resized across 768 px keeps what is on the page (a
  // half-filled form) rather than drawing it again from nothing.
  //
  // From 768 px the bar on top is the window's whole width, the household's
  // name at its left (the owner's ask): it stays where it is whatever the
  // sidebar below it does, folded, opened or dragged.
  return (
    <div
      className={`shell shell-${mode}${side.shellClass}${tray ? ' has-tray' : ''}`}
      style={side.shellStyle}
    >
      <a className="skip-link" href="#main-content" onClick={skip}>
        Skip to main content
      </a>
      {/* Lock by itself after a while away (0.9.0-dev.87): its timers, and its minute's warning. */}
      <AutoLock />
      {phone ? (
        <header key="phone" className="phone-bar" inert={covered}>
          <button
            ref={hamburger}
            type="button"
            className="icon-btn"
            aria-label="Menu"
            aria-haspopup="dialog"
            aria-expanded={drawer}
            onClick={() => setDrawer(true)}
          >
            <Icon name="menu" size={24} />
          </button>
          <Link to="/" className="phone-title">
            <span className="muted">Household</span>
            <strong>{household}</strong>
          </Link>
          {lockButton}
          {account}
        </header>
      ) : (
        <header key="bar" className="app-bar" inert={covered}>
          <Brand household={household} home />
          <SearchBox field={search} keysOn={keysOn} />
          <span className="app-bar-gap" />
          {canAdd && <AddControl link={add} keysOn={keysOn} many={many} />}
          {lockButton}
          {account}
        </header>
      )}
      {phone ? null : (
        <nav
          className="sidebar"
          aria-label="Sections"
          inert={covered}
          {...(wide ? side.navProps : {})}
        >
          <SectionList sections={sections} path={pathname} narrow={narrow} />
          <div className="side-gap" />
          {wide ? (
            // Fold it, or open it again, above Settings; and its edge to drag.
            <>
              <div className="side-foot side-foot-wide">
                <CollapseButton side={side} />
                <SectionList sections={[SETTINGS]} path={pathname} narrow={narrow} />
              </div>
              {!side.rail && <ResizeHandle side={side} />}
            </>
          ) : (
            <SectionList sections={[SETTINGS]} path={pathname} narrow={narrow} foot />
          )}
        </nav>
      )}
      <div className="shell-main" ref={page} inert={covered}>
        {upload.batch && (
          <p className="visually-hidden" role="status">
            {stripSaid}
          </p>
        )}
        {strip && upload.batch && (
          <aside className="upload-strip" aria-label="Your upload">
            <Link to="/add/many">
              {strip} · “{upload.batch.label}”
            </Link>
          </aside>
        )}
        <div id="main-content" className="shell-content" ref={content}>
          <Outlet />
        </div>
      </div>
      {props.desk}
      {phone && <BottomBar canAdd={canAdd} sections={sections} path={pathname} inert={covered} />}
      {discardNotes && (
        <ConfirmDialog
          title="Lock, and let go of notes not saved?"
          confirmLabel="Lock"
          cancelLabel="Keep writing"
          returnFocus={lockButtonRef}
          onCancel={() => setDiscardNotes(false)}
          onConfirm={() => {
            setDiscardNotes(false);
            // Asked here, for every note: the page's own question is not asked again.
            void release().then(() => lock());
          }}
        >
          Notes you haven’t saved aren’t kept while the vault is locked. Save them first to keep
          them.
        </ConfirmDialog>
      )}
      {phone && drawer && (
        <Drawer
          household={household}
          sections={sections.filter((s) => s.key !== 'home' && (!canAdd || !ON_THE_BAR.has(s.key)))}
          path={pathname}
          me={me ?? null}
          role={role}
          returnFocus={hamburger}
          onClose={() => setDrawer(false)}
          onSignOut={signOut}
        />
      )}
    </div>
  );
}

/**
 * The mark, the household's name, and the app's under it. In the bar on top
 * (`home`) it is a link to Home, each line kept to one: a long name ends in
 * "…", the whole of it still its words and in its title.
 */
function Brand(props: { household: string; home?: boolean; children?: ReactNode }) {
  const inside = (
    <>
      <span className="brand-mark" aria-hidden="true">
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3 4 6v6c0 4.4 3.4 8.3 8 9 4.6-.7 8-4.6 8-9V6z" />
        </svg>
      </span>
      <span className="brand-words">
        <span className="brand-name" title={props.home ? props.household : undefined}>
          {props.household}
        </span>
        {/* Said apart, "The Seikh family Family Document Vault"; not drawn. */}{' '}
        <span className="brand-sub" title={props.home ? 'Family Document Vault' : undefined}>
          Family Document Vault
        </span>
      </span>
      {props.children}
    </>
  );
  return props.home ? (
    <Link to="/" className="brand">
      {inside}
    </Link>
  ) : (
    <div className="brand">{inside}</div>
  );
}

function SectionList(props: {
  sections: Section[];
  path: string;
  /** 768–1023 px: the icon alone, its name beside it on hover or focus. */
  narrow?: boolean;
  foot?: boolean;
  first?: RefObject<HTMLAnchorElement | null>;
  /** One was chosen (the drawer closes, even on the page it is on). */
  onPick?: () => void;
}) {
  return (
    <ul className={`side-list${props.foot ? ' side-foot' : ''}`}>
      {props.sections.map((s, i) => (
        <li key={s.key}>
          <SectionLink
            section={s}
            here={s.owns(props.path)}
            narrow={props.narrow === true}
            linkRef={i === 0 ? props.first : undefined}
            onPick={props.onPick}
          />
        </li>
      ))}
    </ul>
  );
}

function SectionLink({
  section: s,
  here,
  narrow,
  linkRef,
  onPick,
}: {
  section: Section;
  /** This page is the section's: `aria-current`. */
  here: boolean;
  narrow: boolean;
  linkRef?: RefObject<HTMLAnchorElement | null> | undefined;
  onPick?: (() => void) | undefined;
}) {
  // Its name is its words, once: the name drawn beside a narrowed icon
  // (styles.css) is content no screen reader is given (the review). With
  // what waits, said in one piece: "Inbox, 1 waiting".
  return (
    <Link
      ref={linkRef}
      to={s.to}
      onClick={onPick}
      className="side-link"
      data-label={narrow ? s.label : undefined}
      aria-label={s.count !== undefined ? `${s.label}, ${s.count} waiting` : undefined}
      aria-current={here ? 'page' : undefined}
    >
      <Icon name={s.icon} />
      <span className={narrow ? 'visually-hidden' : 'side-label'}>{s.label}</span>
      {s.count !== undefined && (
        <span className="side-count" aria-hidden="true">
          {s.count}
        </span>
      )}
    </Link>
  );
}

/**
 * Search across the vault: Enter opens Search with what was typed, and `/`
 * comes here from anywhere (unless the keys are off on this device).
 */
function SearchBox({
  field,
  keysOn,
}: {
  field: RefObject<HTMLInputElement | null>;
  keysOn: boolean;
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  return (
    <form
      role="search"
      aria-label="Search the vault"
      className="app-search"
      onSubmit={(e) => {
        e.preventDefault();
        const words = q.trim();
        // Something unsaved is asked about first (the N1 review).
        leaveThen(() => {
          void navigate(
            words ? `/search?${new URLSearchParams({ q: words }).toString()}` : '/search',
          );
          setQ('');
        });
      }}
    >
      <Icon name="search" size={18} />
      <label htmlFor="app-search-q" className="visually-hidden">
        Search the vault
      </label>
      <input
        ref={field}
        id="app-search-q"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Names, numbers, or words inside a document"
        autoComplete="off"
        aria-keyshortcuts={keysOn ? '/' : undefined}
      />
      {keysOn && <kbd aria-hidden="true">/</kbd>}
    </form>
  );
}

/**
 * Add, in the bar on top: since bulk intake (I1) a menu button — "One
 * document" (today's add) or "Many documents" (files or a folder, checked
 * in the Inbox). A vault from before batches goes straight to Add, as R1
 * did. `n` puts focus on it. On a phone there is no bar on top: the bottom
 * bar's + is today's add (the owner's choice), and many documents are added
 * from the Inbox's Add many documents, there at every width (the I1 review).
 */
function AddControl({
  link,
  keysOn,
  many,
}: {
  link: RefObject<HTMLElement | null>;
  keysOn: boolean;
  many: boolean;
}) {
  const [menu, setMenu] = useState<{ start: 'first' | 'last'; at: CSSProperties } | null>(null);
  const id = useId();
  if (!many) {
    return (
      <Link
        ref={link as RefObject<HTMLAnchorElement | null>}
        to="/add"
        className="btn btn-primary app-add"
        aria-keyshortcuts={keysOn ? 'n' : undefined}
      >
        <Icon name="plus" size={18} />
        Add
      </Link>
    );
  }
  const open = (start: 'first' | 'last') => setMenu({ start, at: beside(link.current) });
  return (
    <div className="add-wrap">
      <button
        ref={link as RefObject<HTMLButtonElement | null>}
        type="button"
        className="btn btn-primary app-add"
        aria-haspopup="menu"
        aria-expanded={menu !== null}
        aria-controls={menu ? id : undefined}
        aria-keyshortcuts={keysOn ? 'n' : undefined}
        onClick={() => (menu ? setMenu(null) : open('first'))}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          open(e.key === 'ArrowUp' ? 'last' : 'first');
        }}
      >
        <Icon name="plus" size={18} />
        Add
        <Caret />
      </button>
      {menu && (
        <AddMenuBox
          id={id}
          start={menu.start}
          at={menu.at}
          returnFocus={link}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}

/** Up and down a menu's items, round from the end, and Home and End (the account's, the Add's). */
export function moveInMenu(e: ReactKeyboardEvent<HTMLDivElement>) {
  const items = [
    ...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]'),
  ];
  const now = items.findIndex((item) => item === document.activeElement);
  const end = items.length - 1;
  const to = (
    {
      ArrowDown: now < end ? now + 1 : 0,
      ArrowUp: now > 0 ? now - 1 : end,
      Home: 0,
      End: end,
    } as Record<string, number>
  )[e.key];
  if (to === undefined) return;
  e.preventDefault();
  items[to]?.focus();
}

function AddMenuBox(props: {
  id: string;
  start: 'first' | 'last';
  at: CSSProperties;
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLAnchorElement>(null);
  const last = useRef<HTMLAnchorElement>(null);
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
      <div ref={box} className="menu-box add-box" style={props.at}>
        <div id={props.id} role="menu" aria-label="Add" onKeyDown={moveInMenu}>
          <Link
            ref={first}
            to="/add"
            role="menuitem"
            className="menu-item menu-item-two"
            onClick={props.onClose}
          >
            <Icon name="file" />
            <span className="menu-words">
              <span>One document</span>
              <span className="muted">A photo, a scan or a file</span>
            </span>
          </Link>
          <Link
            ref={last}
            to="/add/many"
            role="menuitem"
            className="menu-item menu-item-two"
            onClick={props.onClose}
          >
            <Icon name="files" />
            <span className="menu-words">
              <span>Many documents</span>
              <span className="muted">Files or a folder, checked in your Inbox</span>
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * The theme, quickly, in the account menu (0.9.0): Auto, Light and Dark side
 * by side, the one in use checked — the same three as Settings → Appearance.
 * Choosing one shows it at once and leaves the menu open, so the change is
 * seen with the choice still in sight; the arrows go on to Sign out.
 */
function ThemeItems() {
  const choice = useThemeChoice();
  return (
    <div role="group" aria-labelledby="menu-theme-h" className="menu-theme">
      <span id="menu-theme-h" className="menu-theme-h">
        Theme
      </span>
      <div className="menu-seg">
        {THEME_CHOICES.map((c) => (
          <button
            key={c.value}
            type="button"
            role="menuitemradio"
            aria-checked={choice === c.value}
            className="menu-seg-item"
            onClick={() => setThemeChoice(c.value)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** "Owner", "Adult"; a guest is a viewer the family calls a guest (5.34). */
function roleWords(me: Member | null, role: Role): string {
  return me?.kind === 'guest' ? 'Guest' : roleLabel(role);
}

/**
 * Lock (0.9.0-dev.86): the vault locked at once, in place of the page, until
 * it is confirmed to be them. Its word beside its icon on a wide screen; its
 * icon alone, named, on a narrower one.
 */
function LockButton({
  ref,
  ...props
}: {
  compact: boolean;
  onLock: () => void;
  ref: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      className={props.compact ? 'icon-btn lock-btn' : 'btn btn-quiet lock-btn'}
      aria-label={props.compact ? 'Lock' : undefined}
      title="Lock the vault until you confirm it’s you"
      onClick={props.onLock}
    >
      <Icon name="lock" size={props.compact ? 22 : 18} />
      {!props.compact && 'Lock'}
    </button>
  );
}

/** Your name, then Settings and Sign out (the account menu). */
function AccountMenu(props: {
  me: Member | null;
  role: Role;
  compact: boolean;
  onSignOut: () => Promise<void>;
}) {
  const [menu, setMenu] = useState<{ start: 'first' | 'last'; at: CSSProperties } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const name = props.me?.display_name ?? 'You';
  const open = (start: 'first' | 'last') => setMenu({ start, at: beside(button.current) });
  return (
    <div className="account">
      <button
        ref={button}
        type="button"
        className={props.compact ? 'icon-btn account-btn' : 'btn btn-quiet account-btn'}
        aria-haspopup="menu"
        aria-expanded={menu !== null}
        aria-controls={menu ? id : undefined}
        aria-label={`Your account: ${name}`}
        onClick={() => (menu ? setMenu(null) : open('first'))}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          open(e.key === 'ArrowUp' ? 'last' : 'first');
        }}
      >
        {props.me ? (
          <PersonAvatar person={props.me} size={props.compact ? 34 : 30} />
        ) : (
          <span className="avatar account-blank" aria-hidden="true" />
        )}
        {!props.compact && (
          <>
            <span className="account-name">{name}</span>
            <Caret />
          </>
        )}
      </button>
      {menu && (
        <AccountMenuBox
          id={id}
          name={name}
          role={roleWords(props.me, props.role)}
          start={menu.start}
          at={menu.at}
          returnFocus={button}
          onClose={() => setMenu(null)}
          onSignOut={props.onSignOut}
        />
      )}
    </div>
  );
}

function AccountMenuBox(props: {
  id: string;
  name: string;
  role: string;
  start: 'first' | 'last';
  at: CSSProperties;
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  onSignOut: () => Promise<void>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLAnchorElement>(null);
  const last = useRef<HTMLButtonElement>(null);
  useSheetFocus(box, {
    start: props.start === 'last' ? last : first,
    onEscape: props.onClose,
    returnFocus: props.returnFocus,
  });
  const [busy, setBusy] = useState(false);
  const move = moveInMenu;
  return (
    <div
      className="menu-layer"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div ref={box} className="menu-box account-box" style={props.at}>
        <div className="account-head">
          <strong>{props.name}</strong>
          <span className="muted">{props.role}</span>
        </div>
        <div id={props.id} role="menu" aria-label="Your account" onKeyDown={move}>
          <Link
            ref={first}
            to="/settings"
            role="menuitem"
            className="menu-item"
            onClick={props.onClose}
          >
            <Icon name="settings" />
            Settings
          </Link>
          <ThemeItems />
          <button
            ref={last}
            type="button"
            role="menuitem"
            className="menu-item"
            aria-disabled={busy || undefined}
            onClick={() => {
              if (busy) return;
              setBusy(true);
              // Kept writing instead (leave-guard.tsx): Sign out is there again.
              void props.onSignOut().finally(() => setBusy(false));
            }}
          >
            <Icon name="signOut" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The phone's bar at the bottom, as it was: Home, Search, Add, Needs
 * attention and People, each where it is theirs. Somebody who adds nothing
 * has Documents and their collections there instead.
 */
function BottomBar(props: {
  canAdd: boolean;
  sections: Section[];
  path: string;
  /** Under a document covering the screen. */
  inert?: boolean;
}) {
  const has = (key: string) => props.sections.find((s) => s.key === key);
  const item = (s: Pick<Section, 'key' | 'label' | 'to' | 'icon'>, current: boolean) => (
    <Link key={s.key} to={s.to} className="nav-item" aria-current={current ? 'page' : undefined}>
      <Icon name={s.icon} size={22} />
      <span>{s.label}</span>
    </Link>
  );
  const home = has('home');
  const search = { key: 'search', label: 'Search', to: '/search', icon: 'search' as const };
  const rest = props.canAdd
    ? (['attention', 'people'] as const)
    : (['documents', 'collections'] as const);
  return (
    <nav className="bottomnav" aria-label="Main" inert={props.inert}>
      {home && item(home, home.owns(props.path))}
      {item(search, props.path === '/search')}
      {/* A viewer can open and download, and nothing else: an Add button
          that always refuses is worse than no Add button. */}
      {props.canAdd && (
        <Link to="/add" className="fab" aria-label="Add a document">
          <Icon name="plus" size={26} />
        </Link>
      )}
      {rest.map((key) => {
        const s = has(key);
        return s ? item(s, s.owns(props.path)) : null;
      })}
    </nav>
  );
}

/**
 * The phone's drawer: the sections the bottom bar has no room for, then
 * Settings, then who is signed in and Sign out. A modal: focus starts on
 * the first section and stays inside; Escape, the close button or a tap
 * beside it closes it, and focus goes back to the menu button.
 */
function Drawer(props: {
  household: string;
  sections: Section[];
  path: string;
  me: Member | null;
  role: Role;
  returnFocus: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onSignOut: () => Promise<void>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLAnchorElement>(null);
  useSheetFocus(box, { start: first, onEscape: props.onClose, returnFocus: props.returnFocus });
  const [busy, setBusy] = useState(false);
  return (
    <div
      className="drawer-layer"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div ref={box} className="drawer" role="dialog" aria-modal="true" aria-label="Menu">
        <Brand household={props.household}>
          <button
            type="button"
            className="icon-btn icon-btn-plain"
            aria-label="Close the menu"
            onClick={props.onClose}
          >
            <Icon name="close" />
          </button>
        </Brand>
        <nav aria-label="Sections">
          <SectionList
            sections={props.sections}
            path={props.path}
            first={first}
            onPick={props.onClose}
          />
          <SectionList sections={[SETTINGS]} path={props.path} onPick={props.onClose} foot />
        </nav>
        <div className="side-gap" />
        <div className="drawer-me">
          {props.me && <PersonAvatar person={props.me} size={36} />}
          <span className="drawer-me-words">
            <strong>{props.me?.display_name ?? ''}</strong>
            <span className="muted">{roleWords(props.me, props.role)}</span>
          </span>
          <button
            type="button"
            className="btn btn-quiet"
            aria-disabled={busy || undefined}
            onClick={() => {
              if (busy) return;
              setBusy(true);
              // Kept writing instead (leave-guard.tsx): Sign out is there again.
              void props.onSignOut().finally(() => setBusy(false));
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
