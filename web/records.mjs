// The records page and the title that grows with the ferry. Pure rules: no DOM, no physics.
// The page reads what the C ferry and the laboratory already show; its own key only ever grows,
// so nothing closes again when the ferry is flown once more. Rules: docs/records.md.
export const KEY = 'lift-pilot.records.v1';
export const HOPS = 5;
export const SHELVES = /** @type {const} */ (['strips', 'scenes', 'feats', 'lab']);
/** @typedef {'strips' | 'scenes' | 'feats' | 'lab'} Shelf */
/** @typedef {{ open: Set<string>, shown: Set<string>, far: number }} Store */
/** @typedef {{ kind: string, outs: number }} Hop one finished hop, as the yard lists it */
/** @typedef {{ id: string, shelf: Shelf, open: true, fresh: boolean } | { shelf: Shelf, open: false, clue: string }} Card */

/** The scenes in the order they open; the last two are the two endings at the yard. */
export const SCENE_IDS = ['hangar', 'weir', 'orchard', 'buyer', 'mill', 'doors', 'end0', 'end1'];
/** @type {{ id: string, shelf: Shelf }[]} */
export const ITEMS = [
  ...Array.from({ length: HOPS }, (_, i) => `strip.${i + 1}`).map((id) => ({
    id,
    shelf: /** @type {const} */ ('strips'),
  })),
  ...['way.quarry', 'way.ridge'].map((id) => ({ id, shelf: /** @type {const} */ ('strips') })),
  ...SCENE_IDS.map((k) => ({ id: `scene.${k}`, shelf: /** @type {const} */ ('scenes') })),
  ...['clean', 'wings', 'whole'].map((k) => ({
    id: `feat.${k}`,
    shelf: /** @type {const} */ ('feats'),
  })),
  ...['land', 'practice', 'glide', 'phugoid', 'pitch'].map((k) => ({
    id: `lab.${k}`,
    shelf: /** @type {const} */ ('lab'),
  })),
];
const known = new Set(ITEMS.map((i) => i.id));

/** @param {string | null} raw @returns {Store} */
export function parse(raw) {
  /** @param {unknown} list */
  const ids = (list) =>
    new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string' && known.has(x)) : []);
  try {
    const o = JSON.parse(raw || 'null');
    if (o?.v === 1)
      return {
        open: ids(o.open),
        shown: ids(o.shown),
        far: Number.isInteger(o.far) ? Math.max(0, Math.min(HOPS, o.far)) : 0,
      };
  } catch {
    // A broken value starts an empty record.
  }
  return { open: new Set(), shown: new Set(), far: 0 };
}
/** @param {Store} s */
export const text = (s) =>
  JSON.stringify({ v: 1, open: [...s.open].sort(), shown: [...s.shown].sort(), far: s.far });

/** Opens one item. Unknown names are ignored. @param {Store} s @param {string} id */
export function add(s, id) {
  if (!known.has(id) || s.open.has(id)) return false;
  s.open.add(id);
  return true;
}
/** A hop ended: a strip counts when the glider landed on it, not when the trailer brought her.
 * @param {Store} s @param {Hop[]} log every hop of this ferry so far */
export function hop(s, log) {
  const last = log[log.length - 1];
  if (!last) return;
  s.far = Math.max(s.far, Math.min(HOPS, log.length));
  if (last.kind !== 'trailer') add(s, `strip.${log.length}`);
  if (last.kind !== 'trailer' && last.outs === 0) add(s, 'feat.clean');
  if (log.length < HOPS) return;
  if (log.every((h) => h.kind !== 'trailer')) add(s, 'feat.wings');
  if (log.every((h) => h.outs === 0)) add(s, 'feat.whole');
}
/** Rounded down, so 100 means every item. @param {Store} s @param {Shelf} [shelf] */
export function tally(s, shelf) {
  const list = ITEMS.filter((i) => !shelf || i.shelf === shelf);
  const open = list.filter((i) => s.open.has(i.id)).length;
  return { open, all: list.length, percent: Math.floor((open * 100) / list.length) };
}
/** A closed card carries its clue only: no id, no name, no picture. @param {Store} s @param {Shelf} shelf @returns {Card[]} */
export const cards = (s, shelf) =>
  ITEMS.filter((i) => i.shelf === shelf).map(({ id }, n) =>
    s.open.has(id)
      ? { id, shelf, open: true, fresh: !s.shown.has(id) }
      : { shelf, open: false, clue: `rec.clue.${shelf}.${n}` },
  );
/** The title picture: how far down the valley the club's glider has ever come (0-5). @param {Store} s */
export const stage = (s) => s.far;
