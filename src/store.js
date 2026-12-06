import { segmentsOf, findersOf, valueAt } from './path.js';
import * as write from './write.js';

/**
 * @typedef {Object} Store
 * @property {() => any} getState - The whole state. The same object until a write changes something.
 * @property {(path?: string) => any} get - The value at a path; the whole state without a path.
 * @property {(path: string, value?: any, finder?: Function|Function[]) => boolean} update - Set the value at a path. Answers whether anything changed.
 * @property {(path: string, value: any, finder?: Function|Function[]) => boolean} add - Put a value at the end of an array (`items.[]`), or set it. Answers whether anything changed.
 * @property {(path: string, finder?: Function|Function[]) => boolean} remove - Remove a key, or the items of an array a finder accepts. Answers whether anything changed.
 * @property {() => boolean} clear - Empty the state. Answers whether anything changed.
 * @property {<T>(writes: (store: Store) => T) => T} batch - Several writes, told once.
 * @property {(listener: (state: any, previous: any) => void) => () => void} subscribe - Hear of every change. Call what it returns to stop.
 * @property {(path: string, listener: (value: any, previous: any) => void) => () => void} watch - Hear when the value at one path changes. Call what it returns to stop.
 */

/**
 * A store: one state, read and written by paths, and told to whoever listens.
 *
 * It knows nothing about what draws the screen. A binding for a framework (React, or any
 * other) needs two things from it and both are here: `subscribe`, to hear that the state
 * changed, and `getState`, which answers the very same object until it does.
 *
 * @param {Object} [initial] - The state to start with.
 * @returns {Store} The store.
 */
export default function createStore(initial = {}) {
  let state = initial;
  let batching = 0;
  let before;

  const listeners = new Set();

  // The paths that are watched. A path is read once for a change, however many watch it.
  const watched = new Map();

  let telling = false;
  let more = false;

  // Tell the listeners, then the watchers whose path has another value. A listener may write:
  // that state is told after this one, so everyone hears every state once and in order.
  const tell = (previous) => {
    if (telling) {
      more = true;
      return;
    }

    telling = true;
    try {
      let from = previous;
      do {
        more = false;
        const now = state;

        for (const listener of [...listeners]) listener(now, from);

        for (const entry of [...watched.values()]) {
          const value = valueAt(now, entry.path);
          if (Object.is(value, entry.known)) continue;
          const known = entry.known;
          entry.known = value;
          for (const watcher of [...entry.watchers]) watcher.listener(value, known);
        }

        from = now;
      } while (more);
    } finally {
      telling = false;
    }
  };

  // Take the next state. Listeners hear of it at once, or at the end of a batch.
  const take = (next) => {
    if (Object.is(next, state)) return false;
    const previous = state;
    state = next;
    if (batching === 0) tell(previous);
    return true;
  };

  const store = {
    /** The whole state. The same object until a write changes something. */
    getState: () => state,

    /** The value at a path; the whole state without a path. */
    get: (path) => valueAt(state, path),

    /** Set the value at a path. Returns whether anything changed. */
    update: (path, value, finder) => take(write.update(state, segmentsOf(path), value, findersOf(finder))),

    /** Put a value at the end of an array (`items.[]`), or set it. Returns whether anything changed. */
    add: (path, value, finder) => take(write.add(state, segmentsOf(path), value, findersOf(finder))),

    /** Remove a key, or the items of an array a finder accepts. Returns whether anything changed. */
    remove: (path, finder) => take(write.remove(state, segmentsOf(path), findersOf(finder))),

    /** Empty the state. Returns whether anything changed. */
    clear: () => take(Object.keys(state || {}).length === 0 ? state : {}),

    /**
     * Several writes, told once. Listeners hear after the function is done, and only if the
     * state then differs from what it was before.
     */
    batch: (writes) => {
      if (batching === 0) before = state;
      batching++;
      try {
        return writes(store);
      } finally {
        batching--;
        if (batching === 0 && !Object.is(before, state)) {
          const previous = before;
          before = undefined;
          tell(previous);
        }
      }
    },

    /**
     * Hear of every change. The listener gets the state and the one before it.
     * @returns {Function} Call it to stop listening.
     */
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /**
     * Hear when the value at one path changes. The listener gets the value and the one
     * before it; it is not called for a change somewhere else in the state.
     * @returns {Function} Call it to stop listening.
     */
    watch: (path, listener) => {
      let entry = watched.get(path);
      if (!entry) {
        entry = { path, known: valueAt(state, path), watchers: new Set() };
        watched.set(path, entry);
      }

      const watcher = { listener };
      entry.watchers.add(watcher);

      return () => {
        entry.watchers.delete(watcher);
        if (entry.watchers.size === 0 && watched.get(path) === entry) watched.delete(path);
      };
    }
  };

  return store;
}
