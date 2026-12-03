import { describe, expect, it } from 'vitest';
import {
  CATEGORY_ICONS,
  CATEGORY_KEYS,
  categoryIcon,
  kindsByCategory,
  kindsGrouped,
} from './categories.js';
import { categoriesWords } from './cabinet.js';
import { CATEGORY_LABELS, categoryLabel, categoryName } from './tokens.js';

describe('categories in sight (0.9.0-dev.106)', () => {
  it('gives each of the twelve categories one icon, by its Lucide name', () => {
    expect(Object.keys(CATEGORY_ICONS)).toEqual(Object.keys(CATEGORY_LABELS));
    expect(CATEGORY_KEYS).toHaveLength(12);
    expect(categoryIcon('identity')).toBe('id-card');
    expect(categoryIcon('medical')).toBe('stethoscope');
    expect(categoryIcon('other')).toBe('folder');
    // Lucide's names: lower case, words joined by hyphens.
    for (const name of Object.values(CATEGORY_ICONS)) expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
    // Each its own.
    expect(new Set(Object.values(CATEGORY_ICONS)).size).toBe(12);
  });

  it('gives none for no category, or one it has never heard of', () => {
    expect(categoryIcon(null)).toBeNull();
    expect(categoryIcon(undefined)).toBeNull();
    expect(categoryIcon('')).toBeNull();
    expect(categoryIcon('hobbies')).toBeNull();
    expect(categoryIcon('toString')).toBeNull();
  });

  it('groups kinds under their categories, in the categories’ order, each kept in its own order', () => {
    const kinds = [
      { key: 'payslip', category: 'work' },
      { key: 'passport', category: 'identity' },
      { key: 'gym', category: 'other' },
      { key: 'will', category: 'legal' },
      { key: 'driving_licence', category: 'identity' },
      { key: 'odd', category: 'hobbies' },
      { key: 'loose', category: null },
      { key: 'boat_papers', category: 'property' },
    ];
    const groups = kindsByCategory(kinds);
    expect(groups.map((g) => g.category)).toEqual([
      'identity',
      'legal',
      'property',
      'work',
      'other',
      'hobbies',
    ]);
    expect(groups[0]?.label).toBe('Identity');
    expect(groups[0]?.kinds.map((k) => k.key)).toEqual(['passport', 'driving_licence']);
    // None given: Other.
    expect(groups.find((g) => g.category === 'other')?.kinds.map((k) => k.key)).toEqual([
      'gym',
      'loose',
    ]);
    // One this app does not know: after the twelve, named by its key.
    expect(groups.at(-1)?.label).toBe('hobbies');
    expect(kindsByCategory([])).toEqual([]);
  });

  it('lists them flat for a native select, each with its group', () => {
    const flat = kindsGrouped([
      { key: 'gas', label: 'Gas bill', category: 'bills' },
      { key: 'passport', label: 'Passport', category: 'identity' },
    ]);
    expect(flat.map((k) => [k.key, k.group])).toEqual([
      ['passport', 'Identity'],
      ['gas', 'Bills & utilities'],
    ]);
  });

  it('names a category by the twelve’s own keys only: one named like an object’s own is words', () => {
    expect(categoryLabel('medical')).toBe('Medical');
    expect(categoryLabel(null)).toBe('Unsorted');
    expect(categoryLabel('Scrapbook')).toBe('Scrapbook');
    for (const odd of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect(categoryLabel(odd)).toBe(odd);
      expect(categoryName(odd)).toBe(odd);
      expect(typeof categoryLabel(odd)).toBe('string');
    }
    expect(categoriesWords('constructor,tax')).toBe('constructor or Tax');
    const groups = kindsByCategory([{ key: 'odd', label: 'Odd', category: 'constructor' }]);
    expect(groups.map((g) => g.label)).toEqual(['constructor']);
    expect(kindsGrouped([{ key: 'odd', label: 'Odd', category: 'toString' }])[0]?.group).toBe(
      'toString',
    );
  });
});
