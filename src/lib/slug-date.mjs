// Sort key from a page slug. Shared by the site (src/lib/pages.ts) and the Luma sync (scripts/sync-luma.mjs).

const MONTHS = {};
const MONTH_NAMES = [
  ['jan', 'january', 'gener', 'enero'],
  ['feb', 'february', 'febrer', 'febrero'],
  ['mar', 'march', 'març', 'marzo'],
  ['apr', 'april', 'abril'],
  ['may', 'maig', 'mayo'],
  ['jun', 'june', 'juny', 'junio'],
  ['jul', 'july', 'juliol', 'julio'],
  ['aug', 'august', 'agost', 'agosto'],
  ['sep', 'september', 'setembre', 'septiembre'],
  ['oct', 'october', 'octubre'],
  ['nov', 'november', 'novembre', 'noviembre'],
  ['dec', 'december', 'desembre', 'diciembre'],
];
MONTH_NAMES.forEach((names, index) => names.forEach((name) => (MONTHS[name] = index + 1)));

/**
 * Sort key from a slug such as "jan-jun-2024" (202406) or "events-2025" (202512, end of year).
 * The last month in the slug counts, so a range sorts by the month it ends.
 * @param {string} path
 * @returns {number}
 */
export function slugDate(path) {
  const tokens = (path.split('/').pop() ?? '').toLowerCase().split('-');
  const year = Number(tokens.find((token) => /^\d{4}$/.test(token)) ?? 0);
  const months = tokens.map((token) => MONTHS[token]).filter(Boolean);
  return year * 100 + (months.length ? months[months.length - 1] : 12);
}
