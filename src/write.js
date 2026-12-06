import { ITEMS } from './path.js';

/**
 * The three writes: update, add, remove.
 *
 * None of them changes what it is given. Each returns the next state, in which only the
 * objects on the way to the place that changed are new; everything beside that way is the
 * very same object as before. So a reader can tell what changed by comparing with `===`,
 * and a part of a screen that reads `user` is not drawn again when `cart` changes.
 *
 * A write that changes nothing returns the state it was given.
 */

const isIndex = (segment) => /^(0|[1-9]\d*)$/.test(segment);
const isContainer = (value) => value !== null && typeof value === 'object';
// Without a finder for it, an array segment means every item.
const accepts = (finder, item) => (typeof finder === 'function' ? !!finder(item) : true);

// A copy of an object or an array with one key set.
function withKey(node, key, value) {
  if (Array.isArray(node)) {
    const copy = node.slice();
    copy[key] = value;
    return copy;
  }
  return { ...node, [key]: value };
}

// A copy of an object or an array without one key.
function withoutKey(node, key) {
  if (Array.isArray(node)) {
    return isIndex(key) ? node.filter((_, index) => index !== Number(key)) : node;
  }
  const { [key]: removed, ...rest } = node;
  return rest;
}

// Whether a key keeps what it has. Below the last segment, the same value means that nothing
// was found further on (a path through an array that is not there), so nothing is created on
// the way. At the last segment a key that is not there yet is set, even to undefined.
function unchanged(base, key, next, last) {
  return Object.is(next, base[key]) && (!last || Object.hasOwn(base, key));
}

// The items a finder accepts go through `change`; the array is new only if an item is.
function mapItems(items, finder, change) {
  let changed = false;
  const next = items.map(item => {
    if (!accepts(finder, item)) return item;
    const result = change(item);
    if (!Object.is(result, item)) changed = true;
    return result;
  });
  return changed ? next : items;
}

/**
 * Set the value at a path. What is missing on the way is created as an object.
 * Through an array (`[]`) the value is set in each item its finder accepts; with `[]` as the
 * last segment those items are replaced by the value.
 */
export function update(node, segments, value, finders, at = 0, finderAt = 0) {
  if (at === segments.length) return value;

  const segment = segments[at];

  if (segment === ITEMS) {
    // Nothing to find in what is not an array.
    if (!Array.isArray(node)) return node;
    return mapItems(node, finders[finderAt], item => update(item, segments, value, finders, at + 1, finderAt + 1));
  }

  const base = isContainer(node) ? node : {};
  const next = update(base[segment], segments, value, finders, at + 1, finderAt);

  if (unchanged(base, segment, next, at === segments.length - 1)) return node;
  return withKey(base, segment, next);
}

/**
 * Add a value. With `[]` as the last segment the value is put at the end of the array there
 * (an array is created when there is none). On any other path it is set, as update does.
 */
export function add(node, segments, value, finders, at = 0, finderAt = 0) {
  if (at === segments.length) return value;

  const segment = segments[at];

  if (segment === ITEMS) {
    if (at === segments.length - 1) return [...(Array.isArray(node) ? node : []), value];
    // Nothing to add into where there is no array.
    if (!Array.isArray(node)) return node;
    return mapItems(node, finders[finderAt], item => add(item, segments, value, finders, at + 1, finderAt + 1));
  }

  const base = isContainer(node) ? node : {};
  const next = add(base[segment], segments, value, finders, at + 1, finderAt);

  if (unchanged(base, segment, next, at === segments.length - 1)) return node;
  return withKey(base, segment, next);
}

/**
 * Remove what is at a path. With `[]` as the last segment the items the finder accepts leave
 * the array; a path that ends in a key removes that key (or, when an array is there and a
 * finder is given, the items the finder accepts). A path that leads nowhere removes nothing.
 */
export function remove(node, segments, finders, at = 0, finderAt = 0) {
  if (at === segments.length) return node;

  const segment = segments[at];
  const last = at === segments.length - 1;

  if (segment === ITEMS) {
    if (!Array.isArray(node)) return node;
    const finder = finders[finderAt];

    if (last) {
      const kept = node.filter(item => !accepts(finder, item));
      return kept.length === node.length ? node : kept;
    }
    return mapItems(node, finder, item => remove(item, segments, finders, at + 1, finderAt + 1));
  }

  if (!isContainer(node) || !Object.hasOwn(node, segment)) return node;

  if (last) {
    const finder = finders[finderAt];
    if (Array.isArray(node[segment]) && typeof finder === 'function') {
      const kept = node[segment].filter(item => !finder(item));
      return kept.length === node[segment].length ? node : withKey(node, segment, kept);
    }
    return withoutKey(node, segment);
  }

  const next = remove(node[segment], segments, finders, at + 1, finderAt);
  return Object.is(next, node[segment]) ? node : withKey(node, segment, next);
}
