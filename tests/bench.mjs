// Times the writes of the store. Run with: node tests/bench.mjs   (or: frun bench)
import { createStore } from '../src/index.js';

const items = () => Array.from({ length: 1000 }, (_, id) => ({ id, name: 'item ' + id, done: false, meta: { a: 1, b: 2 } }));
const initial = () => ({
  user: { profile: { name: 'Ada', settings: { theme: 'light', size: 1 } } },
  cart: { items: items(), total: 0 },
  other: Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['k' + i, { v: i }]))
});

const time = (label, count, write) => {
  write(0);
  const start = performance.now();
  for (let i = 1; i <= count; i++) write(i);
  const ms = performance.now() - start;
  console.log(label.padEnd(46) + ms.toFixed(1).padStart(8) + ' ms' + (ms * 1000 / count).toFixed(2).padStart(9) + ' µs a write');
};

let store = createStore(initial());
time('a key four levels deep', 200000, i => store.update('user.profile.settings.size', i));
time('one of 1,000 items, found by a finder', 5000, i => store.update('cart.items.[].done', i % 2 === 0, item => item.id === 500));
time('add an item to 1,000 and remove it', 5000, i => {
  store.add('cart.items.[]', { id: -i });
  store.remove('cart.items.[]', item => item.id === -i);
});

store = createStore(initial());
let told = 0;
for (let k = 0; k < 100; k++) store.subscribe(() => told++);
time('a key four levels deep, 100 listeners', 100000, i => store.update('user.profile.settings.size', i));

store = createStore(initial());
for (let k = 0; k < 100; k++) store.watch('cart.total', () => told++);
time('the same, 100 watchers of another path', 100000, i => store.update('user.profile.settings.size', i));
