import { categoryRank } from './cabinet-draw.js';
import { CATEGORY_LABELS } from './tokens.js';

/**
 * The twelve categories in sight (0.9.0-dev.106): an icon for each, and the
 * kinds of document grouped under them wherever a kind is chosen from a
 * list. The categories themselves stay fixed (`CATEGORY_LABELS`).
 */

/**
 * Each category's icon, by its name in Lucide (lucide.dev): the web draws its
 * own strokes under the same names, and the phone maps them to
 * lucide-react-native. Decorative only — the category's name is always said
 * beside it.
 */
export const CATEGORY_ICONS = {
  identity: 'id-card',
  legal: 'scale',
  property: 'house',
  financial: 'landmark',
  tax: 'receipt',
  insurance: 'shield',
  medical: 'stethoscope',
  education: 'graduation-cap',
  bills: 'zap',
  work: 'briefcase',
  pets: 'paw-print',
  other: 'folder',
} as const satisfies Record<string, string>;

export type CategoryIconName = (typeof CATEGORY_ICONS)[keyof typeof CATEGORY_ICONS];

/** A category's icon; none for no category, or one this app has never heard of. */
export function categoryIcon(category: string | null | undefined): CategoryIconName | null {
  if (!category || !Object.hasOwn(CATEGORY_ICONS, category)) return null;
  return CATEGORY_ICONS[category as keyof typeof CATEGORY_ICONS];
}

/** The categories' keys, in their own order: Identity first, Other last. */
export const CATEGORY_KEYS: readonly string[] = Object.keys(CATEGORY_LABELS);

/** Kinds of one category, under its heading. */
export interface KindGroup<T> {
  category: string;
  /** The category's name, its heading: "Property & vehicle". */
  label: string;
  kinds: T[];
}

/**
 * Kinds of document under their categories' headings, in the categories' own
 * order (`CATEGORY_LABELS`), each kept in the order it was given within its
 * category. A household's own kinds go under theirs as the built-in ones do;
 * a kind of no category under Other, and one of a category this app does not
 * know after the twelve, under its key.
 */
export function kindsByCategory<T extends { category?: string | null | undefined }>(
  kinds: readonly T[],
): Array<KindGroup<T>> {
  const by = new Map<string, T[]>();
  for (const k of kinds) {
    const c = k.category || 'other';
    const list = by.get(c);
    if (list) list.push(k);
    else by.set(c, [k]);
  }
  return [...by]
    .sort(([a], [b]) => categoryRank(a) - categoryRank(b) || a.localeCompare(b))
    .map(([category, list]) => ({
      category,
      label: CATEGORY_LABELS[category] ?? category,
      kinds: list,
    }));
}

/**
 * The same kinds as one list, each with its category's name as its group:
 * what a native select draws as `<optgroup>`s, in order.
 */
export function kindsGrouped<T extends { category?: string | null | undefined }>(
  kinds: readonly T[],
): Array<T & { group: string }> {
  return kindsByCategory(kinds).flatMap((g) => g.kinds.map((k) => ({ ...k, group: g.label })));
}
