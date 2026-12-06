// Run with: node --test tests/   (or: frun test)
import { test } from 'node:test';
import assert from 'node:assert/strict';

import shared, { createStore, valueAt } from '../src/index.js';

const byId = (id) => (item) => item.id === id;

test('update sets a value and creates what is missing on the way', () => {
  const store = createStore();
  assert.equal(store.update('a.b.c', 1), true);
  assert.deepEqual(store.getState(), { a: { b: { c: 1 } } });
  assert.equal(store.get('a.b.c'), 1);
  assert.equal(store.get('a.x.y'), undefined);
  assert.equal(store.get(), store.getState());
});

test('only the way to the change is new; what is beside it stays the same object', () => {
  const store = createStore({ user: { name: 'Ada' }, cart: { items: [{ id: 1 }], total: 0 } });
  const before = store.getState();

  store.update('cart.total', 10);
  const after = store.getState();

  assert.notEqual(after, before);
  assert.notEqual(after.cart, before.cart);
  assert.equal(after.user, before.user);
  assert.equal(after.cart.items, before.cart.items);
  assert.deepEqual(before.cart.total, 0, 'the state before is not touched');
});

test('a write that changes nothing keeps the state and tells nobody', () => {
  const store = createStore({ a: { b: 1 }, list: [{ id: 1, done: true }] });
  const before = store.getState();
  let told = 0;
  store.subscribe(() => told++);

  assert.equal(store.update('a.b', 1), false);
  assert.equal(store.update('list.[].done', true, byId(1)), false);
  assert.equal(store.remove('a.nope'), false);
  assert.equal(store.remove('list.[]', byId(9)), false);
  assert.equal(store.getState(), before);
  assert.equal(told, 0);
});

test('update with undefined keeps the key', () => {
  const store = createStore();
  store.update('u.v');
  assert.deepEqual(Object.keys(store.get('u')), ['v']);
  assert.equal(store.get('u.v'), undefined);
});

test('update in the items of an array a finder accepts', () => {
  const store = createStore({ items: [{ id: 1, n: 'a' }, { id: 2, n: 'b' }] });
  const first = store.get('items.0');

  store.update('items.[].n', 'B', byId(2));
  assert.deepEqual(store.get('items'), [{ id: 1, n: 'a' }, { id: 2, n: 'B' }]);
  assert.equal(store.get('items.0'), first, 'the item that was not found is the same object');

  store.update('items.[]', { id: 2, n: 'bb' }, byId(2));
  assert.deepEqual(store.get('items.1'), { id: 2, n: 'bb' });
});

test('an empty segment means the same as []', () => {
  const store = createStore({ items: [{ id: 1, n: 'a' }] });
  store.update('items..n', 'z', byId(1));
  assert.equal(store.get('items.0.n'), 'z');
});

test('[] without a finder means every item', () => {
  const store = createStore({ items: [{ id: 1, done: false }, { id: 2, done: false }] });
  store.update('items.[].done', true);
  assert.deepEqual(store.get('items').map(item => item.done), [true, true]);
});

test('two arrays on the way take two finders, for every item the first accepts', () => {
  const store = createStore({
    groups: [
      { open: true, kids: [{ id: 1, v: 0 }, { id: 2, v: 0 }] },
      { open: false, kids: [{ id: 1, v: 0 }, { id: 2, v: 0 }] },
      { open: true, kids: [{ id: 1, v: 0 }, { id: 2, v: 0 }] }
    ]
  });

  store.update('groups.[].kids.[].v', 9, [group => group.open, byId(2)]);

  assert.deepEqual(store.get('groups').map(group => group.kids.map(kid => kid.v)), [[0, 9], [0, 0], [0, 9]]);
});

test('a write through an array that is not there changes nothing', () => {
  const store = createStore({ a: 1 });
  const before = store.getState();

  assert.equal(store.update('none.[].v', 1, () => true), false);
  assert.equal(store.update('deep.er.[].v', 1), false);
  assert.equal(store.add('none.[].tags.[]', 'x'), false);
  assert.equal(store.remove('none.[].v'), false);
  assert.equal(store.getState(), before);
});

test('an item of an array is written by its index, and the array stays an array', () => {
  const store = createStore({ items: [{ n: 'a' }, { n: 'b' }] });
  store.update('items.1.n', 'B');
  assert.ok(Array.isArray(store.get('items')));
  assert.deepEqual(store.get('items'), [{ n: 'a' }, { n: 'B' }]);
});

test('add puts a value at the end of an array, and creates the array', () => {
  const store = createStore({ items: [{ id: 1 }] });
  store.add('items.[]', { id: 2 });
  store.add('fresh.list.[]', 1);
  store.add('k.m', 5);

  assert.deepEqual(store.get('items'), [{ id: 1 }, { id: 2 }]);
  assert.deepEqual(store.get('fresh'), { list: [1] });
  assert.equal(store.get('k.m'), 5);
});

test('add into an array inside the items a finder accepts', () => {
  const store = createStore({ lists: [{ id: 1, tags: ['a'] }, { id: 2, tags: [] }] });
  store.add('lists.[].tags.[]', 'b', byId(1));
  assert.deepEqual(store.get('lists'), [{ id: 1, tags: ['a', 'b'] }, { id: 2, tags: [] }]);
});

test('remove takes items out of an array, or a key out of an object', () => {
  const store = createStore({ items: [{ id: 1 }, { id: 2 }, { id: 3 }], k: { m: 5, n: 6 } });

  store.remove('items.[]', byId(1));
  assert.deepEqual(store.get('items'), [{ id: 2 }, { id: 3 }]);

  store.remove('items', byId(3));
  assert.deepEqual(store.get('items'), [{ id: 2 }]);

  store.remove('k.m');
  assert.deepEqual(store.get('k'), { n: 6 });

  store.remove('items.0');
  assert.deepEqual(store.get('items'), []);
});

test('clear empties the state', () => {
  const store = createStore({ a: 1 });
  assert.equal(store.clear(), true);
  assert.deepEqual(store.getState(), {});
  assert.equal(store.clear(), false);
});

test('subscribe hears each change, with the state before it', () => {
  const store = createStore({ n: 0 });
  const heard = [];
  const stop = store.subscribe((state, previous) => heard.push([previous.n, state.n]));

  store.update('n', 1);
  store.update('n', 2);
  stop();
  store.update('n', 3);

  assert.deepEqual(heard, [[0, 1], [1, 2]]);
});

test('watch hears one path only', () => {
  const store = createStore({ user: { name: 'Ada' }, cart: { total: 0 } });
  const heard = [];
  const stop = store.watch('user.name', (value, previous) => heard.push([previous, value]));

  store.update('cart.total', 5);
  store.update('user.name', 'Grace');
  store.update('user.name', 'Grace');
  stop();
  store.update('user.name', 'Lin');

  assert.deepEqual(heard, [['Ada', 'Grace']]);
});

test('the same listener can watch a path twice, and each one stops by itself', () => {
  const store = createStore({ n: 0 });
  let heard = 0;
  const listener = () => heard++;
  const stopFirst = store.watch('n', listener);
  const stopSecond = store.watch('n', listener);

  store.update('n', 1);
  assert.equal(heard, 2);

  stopFirst();
  store.update('n', 2);
  assert.equal(heard, 3);

  stopSecond();
  store.update('n', 3);
  assert.equal(heard, 3);
});

test('a watcher hears once for a batch, with the value from before the batch', () => {
  const store = createStore({ n: 0 });
  const heard = [];
  store.watch('n', (value, previous) => heard.push([previous, value]));

  store.batch(() => { store.update('n', 1); store.update('n', 2); });
  assert.deepEqual(heard, [[0, 2]]);
});

test('batch tells once, and not at all when nothing is different at the end', () => {
  const store = createStore({ a: 0, b: 0 });
  let told = 0;
  store.subscribe(() => told++);

  store.batch(() => {
    store.update('a', 1);
    store.update('b', 2);
    store.batch(() => store.update('a', 3));
  });
  assert.equal(told, 1);
  assert.deepEqual(store.getState(), { a: 3, b: 2 });

  const result = store.batch((s) => { s.update('a', 4); s.update('a', 3); return 'done'; });
  assert.equal(result, 'done');
  assert.equal(told, 2, 'the state is a new object, so it is told, though the values are the same');
});

test('a listener that stops listening while being told does not break the others', () => {
  const store = createStore({ n: 0 });
  const heard = [];
  const stop = store.subscribe(() => { heard.push('first'); stop(); });
  store.subscribe(() => heard.push('second'));

  store.update('n', 1);
  store.update('n', 2);
  assert.deepEqual(heard, ['first', 'second', 'second']);
});

test('a listener that writes: everyone hears each state once, in order', () => {
  const store = createStore({ a: 1 });
  store.subscribe(() => { if (store.get('a') === 2 && store.get('b') === undefined) store.update('b', 1); });
  const seen = [];
  store.subscribe((state, previous) => seen.push([JSON.stringify(previous), JSON.stringify(state)]));

  store.update('a', 2);

  assert.deepEqual(seen, [
    ['{"a":1}', '{"a":2}'],
    ['{"a":2}', '{"a":2,"b":1}']
  ]);
});

test('listeners hear before watchers', () => {
  const store = createStore();
  const order = [];
  store.watch('a', () => order.push('watcher'));
  store.subscribe(() => order.push('listener'));
  store.update('a', 1);
  assert.deepEqual(order, ['listener', 'watcher']);
});

test('the default export is one store, shared', async () => {
  const again = (await import('../src/index.js')).default;
  assert.equal(again, shared);
  shared.update('shared.value', 1);
  assert.equal(again.get('shared.value'), 1);
  shared.clear();
});

test('valueAt reads a path from any object', () => {
  assert.equal(valueAt({ a: { b: [10, 20] } }, 'a.b.1'), 20);
  assert.equal(valueAt({ a: null }, 'a.b'), undefined);
  const whole = { a: 1 };
  assert.equal(valueAt(whole, ''), whole);
  assert.equal(valueAt(whole), whole);
  assert.equal(valueAt({ items: [1] }, 'items.[]'), undefined);
});

test('a path that is not a text is an error that says so', () => {
  const store = createStore();
  assert.throws(() => store.update(42, 1), /A path is a text/);
});
