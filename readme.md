# @fnet/app-state

The state of an application in one store, read and written by paths.

```js
import store from '@fnet/app-state';

store.update('cart.total', 10);
store.add('cart.items.[]', { id: 1, name: 'Tea' });
store.update('cart.items.[].name', 'Green tea', item => item.id === 1);

store.get('cart.items.0.name');                    // 'Green tea'

store.watch('cart.total', total => console.log(total));
```

- **Paths, not actions.** A write says where and what. `[]` stands for the items of an
  array, and a finder (a function that answers yes or no for an item) says which.
- **A write copies only the way to the change.** Everything beside it is the same object as
  before, so a reader knows with `===` whether its part changed, and a part of the screen
  that reads `user` is not drawn again when `cart` changes.
- **No dependency, no framework.** A flow, a server and a component can share one store.
  `@fnet/react-app-state` binds it to React; binding another framework takes a few lines.

## API

| | |
| --- | --- |
| `store.get(path?)` | the value at a path; the whole state without one |
| `store.update(path, value, finder?)` | set a value; what is missing on the way is created |
| `store.add(path, value, finder?)` | `items.[]`: put a value at the end of the array |
| `store.remove(path, finder?)` | remove a key, or the items a finder accepts |
| `store.clear()` | empty the state |
| `store.batch(fn)` | several writes, told once |
| `store.subscribe(listener)` | hear every change; returns the function that stops it |
| `store.watch(path, listener)` | hear when one value changes; returns the function that stops it |
| `store.getState()` | the whole state, the same object until a write changes something |
| `createStore(initial?)` | a store of its own |

Each write answers whether anything changed. A write of the value that is already there
changes nothing and tells nobody.

## With React

```js
import { useSyncExternalStore } from 'react';
import store from '@fnet/app-state';

const useValue = (path) => useSyncExternalStore(store.subscribe, () => store.get(path));
```

## More

The reference, with every case and the measured speed:
[.justai/expert/reference/app-state.md](https://github.com/fnetai/app-state/blob/main/.justai/expert/reference/app-state.md).

`frun test` runs the tests, `frun bench` the benchmark.
