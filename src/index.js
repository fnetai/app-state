import createStore from './store.js';

/**
 * @fnet/app-state: the state of an application, read and written by paths.
 *
 * The default export is one store, shared by everything that imports this module: the state
 * of the application. `createStore` makes a store of its own, for a part that must not share
 * (two applications on one page, a test).
 */
const store = createStore();

export { createStore };
export { valueAt } from './path.js';

export default store;
