---
tags:
  - app-state
  - state
  - store
  - flownet
  - reference
  - ux

summary: |
  The reference for `@fnet/app-state`: the Flownet node that keeps the state of an application
  in one store, read and written by paths such as `cart.items`. It covers what the node is for,
  paths and finders, the four writes and what each leaves untouched, reading, listening
  (`subscribe`, `watch`, `batch`), a store of its own, how a framework is bound to it, the
  measured speed, the limits and the symptoms. It has no dependency and knows no framework;
  `@fnet/react-app-state` is its binding for React.

queries:
  # Questions
  - "What is @fnet/app-state?"
  - "How do I keep the state of an application in Flownet?"
  - "How do I update a nested value in the state by a path?"
  - "How do I change one item of an array in the state?"
  - "What is a finder in @fnet/app-state?"
  - "How do I listen to changes of the state?"
  - "How do I listen to one value of the state only?"
  - "How do I make several changes and tell the listeners once?"
  - "Why is a part of the screen not drawn again when another part of the state changes?"
  - "Can I use the state without React?"
  - "How do I bind a framework to @fnet/app-state?"
  - "Can two applications on one page have a state each?"
  - "How fast is @fnet/app-state?"
  - "Does @fnet/app-state use Redux?"

  # Noun/keyword phrases
  - "@fnet/app-state"
  - "path addressed store"
  - "state management node"
  - "createStore"
  - "store.update store.add store.remove store.clear"
  - "store.subscribe store.watch store.batch"
  - "finder function"
  - "items.[] path segment"
  - "structural sharing"
  - "framework neutral state"
  - "useSyncExternalStore store"

  # Imperative/task forms
  - "Update a value in the state by its path"
  - "Add an item to an array in the state"
  - "Remove an item from an array in the state"
  - "Watch one path of the state"
  - "Batch several writes"
  - "Create a store of its own for a test"
  - "Write a binding for another framework"

  # Symptoms
  - "A path is a text such as 'cart.items'"
  - "the listener is not called after I changed an object of the state"
  - "store.update returns false"
  - "a key with a dot in its name cannot be read"
  - "finder is not a function"
---

# `@fnet/app-state`

The reference for `@fnet/app-state` 0.1.1, the first release, run on Node.js 24.12. Every
example here is a test in `tests/store.test.mjs` or was run as written.

## What it is for

An application has a state: who is signed in, what is in the cart, which screen is shown.
Many parts read it, some parts write it, and the parts that draw the screen have to know when
what they read has changed.

`@fnet/app-state` keeps that state in one store.

- **It is addressed by paths.** `store.update('cart.total', 10)` says where and what. There
  is no action to declare and no reducer to write.
- **A write copies only the way to the change.** Everything beside that way is the very same
  object as before. A reader finds out whether its part changed with `===`, which costs
  nothing, and a part of the screen that reads `user` is not drawn again when `cart` changes.
- **It knows no framework and has no dependency.** The store is about 250 lines of
  JavaScript. A flow, a server, a React component and a web component can share one store;
  what binds a framework to it is a few lines (see "Binding a framework").

`@fnet/react-app-state` is the binding for React. It was a store of its own on Redux until
0.1.25; from the next release it is this store with hooks around it, under the same names.

## Install and import

```bash
npm install @fnet/app-state
```

```js
import store, { createStore, valueAt } from '@fnet/app-state';
```

| Export | Is |
| --- | --- |
| `default` | one store, shared by everything that imports the module: the state of the application |
| `createStore(initial?)` | a store of its own (see "A store of its own") |
| `valueAt(object, path?)` | the value at a path in any object; the read the store uses |

## Paths

A path is a text of keys joined by dots: `user.profile.name`.

| In a path | Means |
| --- | --- |
| `cart.total` | the key `total` of the object at `cart` |
| `cart.items.0.price` | the item at index 0 of the array at `cart.items` |
| `cart.items.[].price` | `price` in the items of that array which a finder accepts |
| `cart.items..price` | the same; an empty segment is `[]` |
| no path, or `''` | the whole state |

A path is parsed once and kept, so the same path costs one lookup the next time.

## Finders

`[]` stands for the items of an array. A **finder** says which items: a function that gets
an item and answers yes or no.

```js
store.update('items.[].done', true, item => item.id === 2);
```

- A path with two `[]` takes a list of two finders, in the order of the path. Each item the
  first accepts is searched with the second:

  ```js
  store.update('groups.[].kids.[].v', 9, [group => group.open, kid => kid.id === 2]);
  ```

- **Without a finder, `[]` means every item**: `store.update('items.[].done', true)` marks
  all of them.

## Writes

Each write answers `true` when the state changed and `false` when it did not.

| Write | Does |
| --- | --- |
| `update(path, value, finder?)` | sets the value at the path. What is missing on the way is created as an object |
| `add(path, value, finder?)` | with `[]` as the last segment, puts the value at the end of the array there (and creates the array). On any other path it sets the value, as `update` does |
| `remove(path, finder?)` | with `[]` as the last segment, takes the items the finder accepts out of the array. A path that ends in a key removes that key |
| `clear()` | empties the state |

```js
const store = createStore({ items: [{ id: 1, n: 'a' }, { id: 2, n: 'b' }] });

store.update('a.b.c', 1);                               // { a: { b: { c: 1 } }, items: [...] }
store.update('items.[].n', 'B', item => item.id === 2); // the second item is { id: 2, n: 'B' }
store.update('items.[]', { id: 2, n: 'bb' }, item => item.id === 2); // the item is replaced
store.update('items.0.n', 'A');                         // by index; the array stays an array

store.add('items.[]', { id: 3 });                       // three items
store.add('fresh.list.[]', 1);                          // { list: [1] } is created

store.remove('items.[]', item => item.id === 1);        // two items
store.remove('items', item => item.id === 3);           // the same, said without []
store.remove('a.b.c');                                  // the key c is gone
store.remove('items.0');                                // the first item is gone
```

Details that are easy to get wrong:

- `update('u.v')` with no value keeps the key `v`, with the value `undefined`.
- A write through an array that is not there changes nothing and creates nothing:
  `update('none.[].v', 1)` answers `false`.
- `remove('items.[]')` without a finder removes every item; the empty array stays.
- A value that is not an object and lies on the way is replaced: with `{ n: 1 }`,
  `update('n.deep', 2)` gives `{ n: { deep: 2 } }`.

## What a write leaves alone

```js
const store = createStore({ user: { name: 'Ada' }, cart: { items: [{ id: 1 }], total: 0 } });
const before = store.getState();

store.update('cart.total', 10);
const after = store.getState();

after === before;                       // false: the state is a new object
after.cart === before.cart;             // false: cart is on the way to the change
after.user === before.user;             // true:  user is beside it
after.cart.items === before.cart.items; // true:  so are the items
before.cart.total;                      // 0: the state before is not touched
```

The same holds inside an array: after `update('items.[].n', 'B', finder)`, the items the
finder did not accept are the same objects.

**A write that changes nothing keeps the state.** `update('a.b', 1)` when `a.b` is already
`1` answers `false`, `getState()` is the same object, and no listener is told. So writing the
same value again costs no drawing.

## Reading

| Read | Gives |
| --- | --- |
| `store.get(path)` | the value at the path, `undefined` when the path leads nowhere |
| `store.get()` | the whole state |
| `store.getState()` | the whole state; the same object until a write changes something |

What a read gives is the object in the state, not a copy. Do not change it in place: the
store does not see such a change and tells nobody (see "Limits").

## Listening

```js
const stop = store.subscribe((state, previous) => { ... });  // every change
const stopWatching = store.watch('user.name', (value, previous) => { ... }); // one path

stop();          // each returns the function that stops it
stopWatching();
```

- `subscribe` hears every change, with the state and the state before it.
- `watch` hears only when the value at its path is another one (`Object.is`). A change
  somewhere else in the state does not call it. Many watchers of one path cost one read of
  that path for a change.
- Listeners are told at once, inside the write, before it returns. Listeners hear before
  watchers.
- A listener may write. That state is told after the current one, so every listener hears
  every state once and in order.

### batch

```js
store.batch(() => {
  store.update('a', 1);
  store.update('b', 2);
});
```

The writes happen one after another, and the listeners are told once, after the function is
done. A watcher gets the value from before the batch as its previous value. A batch inside a
batch belongs to the outer one. `batch` returns what the function returns.

## A store of its own

```js
const store = createStore({ step: 1 });
```

The default export is one store for the whole application, which is what most parts want.
`createStore` is for what must not share it: two applications on one page, a component that
is used twice, a test.

## Binding a framework

A framework needs two things to draw from a store, and both are here:

- `subscribe(listener)`, to hear that something changed, returning the function that stops it
- `getState()`, which answers the very same object until something does change

That is the contract of React's `useSyncExternalStore`, and of the stores of Svelte, Vue and
Solid in spirit. For React the whole binding is:

```js
import { useSyncExternalStore } from 'react';
import store from '@fnet/app-state';

const useValue = (path) => useSyncExternalStore(store.subscribe, () => store.get(path));
```

A component that calls `useValue('user.name')` is drawn again when that name changes and not
when the cart does, because `store.get('user.name')` answers the same value for every other
change. `@fnet/react-app-state` is this, with selectors and the names the earlier releases
had. Outside a framework, `watch` does the same job:

```js
store.watch('cart.total', total => { badge.textContent = total; });
```

## Speed

Measured with `frun bench` on an Apple M4 Max, Node.js 24.12, a state of about 1,200
objects (1,000 items in one array, 200 keys in one object):

| Write | Time |
| --- | --- |
| a key four levels deep | 0.25 µs |
| the same, with 100 listeners | 0.5 µs |
| the same, with 100 watchers of another path | 0.3 µs |
| one of 1,000 items, found by a finder | 6 µs |
| add an item to 1,000 and remove it | 10 µs |

The cost of a write is the length of its path, plus the length of each array it goes through
(a finder is asked about every item). It does not grow with the rest of the state.

The store this replaces in `@fnet/react-app-state` 0.1.25 ran the same writes on Redux
Toolkit. With `NODE_ENV=production` the two are equally fast (0.19 µs and 6 µs there). Without
it, Redux Toolkit checks the whole state on every write, and the same writes took 13 to 15
**milli**seconds each on this state.

## Limits

- **A key with a dot in its name cannot be addressed.** `a.b` is always the key `b` in `a`.
- **`[]` is for writes.** In a read it leads nowhere: `store.get('items.[]')` is `undefined`.
  Read the array and search it.
- **The state is not frozen.** An object changed in place (`store.get('user').name = 'x'`)
  is changed, but the store does not know: no listener is told and `===` still says "the
  same". Write through the store.
- **Listeners are told inside the write.** A slow listener makes the write slow. Use `batch`
  for several writes in a row.
- **No history and no developer tools.** The store keeps the current state only.

## Symptoms

| Symptom | Cause | Do |
| --- | --- | --- |
| `A path is a text such as 'cart.items', but number was given.` | the path is not a text | give the path as a text |
| a listener is not called after an object of the state was changed | the object was changed in place | `store.update(path, value)` |
| `update` answers `false` | the value at the path is already that value, or the path goes through an array that is not there | nothing; or create the array first |
| a part of the screen is drawn on every change | it reads the whole state, or builds a new object in its selector | read the smallest path it needs |
| every item changed, not one | `[]` without a finder means every item | give the finder |

## Tests

| Command | Runs |
| --- | --- |
| `frun test` | `tests/store.test.mjs` on the source, with the Node.js test runner |
| `frun bench` | `tests/bench.mjs`, the table under "Speed" |
