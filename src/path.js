/**
 * A path names a place in the state: `cart.items`, `user.name`.
 *
 * A segment written `[]` (or left empty, as in `cart.items..price`) stands for the items of
 * the array found there. Which items is said by a finder, a function that gets an item and
 * answers yes or no; a path with two such segments takes two finders, in the order of the
 * path. Without a finder for it, the segment means every item.
 */

// The segment that stands for the items of an array.
export const ITEMS = Symbol('items');

const parsed = new Map();

/**
 * The segments of a path. Parsed once for each path and kept.
 *
 * @param {string} path
 * @returns {Array<string|symbol>}
 */
export function segmentsOf(path) {
  if (path === undefined || path === null || path === '') return [];
  if (typeof path !== 'string') {
    throw new TypeError(`A path is a text such as 'cart.items', but ${typeof path} was given.`);
  }

  let segments = parsed.get(path);
  if (!segments) {
    segments = path.split('.').map(segment => (segment === '' || segment === '[]' ? ITEMS : segment));
    parsed.set(path, segments);
  }
  return segments;
}

/**
 * The finders of a write, as a list in the order of the path.
 *
 * @param {Function|Function[]|undefined} finder
 * @returns {Function[]}
 */
export function findersOf(finder) {
  if (typeof finder === 'function') return [finder];
  if (Array.isArray(finder)) return finder;
  return [];
}

/**
 * The value at a path, or undefined when the path leads nowhere.
 * An item of an array is read by its index: `cart.items.0.price`.
 *
 * @param {any} state
 * @param {string} [path]
 * @returns {any}
 */
export function valueAt(state, path) {
  const segments = segmentsOf(path);
  let current = state;
  for (const segment of segments) {
    if (current === undefined || current === null || segment === ITEMS) return undefined;
    current = current[segment];
  }
  return current;
}
