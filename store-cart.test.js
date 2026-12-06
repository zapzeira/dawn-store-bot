'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_STORE_CART_ITEMS,
  STORE_CART_TTL_MS,
  createStoreCart,
  isStoreCartExpired,
  addStoreCartFruit,
  storeCartTotal
} = require('./store-cart');

test('creates an isolated cart for one user and server', () => {
  const cart = createStoreCart('user-1', 'guild-1', 1000);
  assert.deepEqual(cart.items, []);
  assert.equal(cart.userId, 'user-1');
  assert.equal(cart.guildId, 'guild-1');
  assert.equal(isStoreCartExpired(cart, 1000 + STORE_CART_TTL_MS - 1), false);
  assert.equal(isStoreCartExpired(cart, 1000 + STORE_CART_TTL_MS + 1), true);
});

test('allows up to four distinct fruits and rejects duplicates', () => {
  const cart = createStoreCart('user-1', 'guild-1');
  for (const fruit of ['Dragon', 'Tiger', 'Gas', 'Control']) {
    assert.equal(addStoreCartFruit(cart, fruit).ok, true);
  }
  assert.equal(cart.items.length, MAX_STORE_CART_ITEMS);
  assert.equal(addStoreCartFruit(cart, 'Gas').code, 'duplicate');
  assert.equal(addStoreCartFruit(cart, 'Buddha').code, 'limit');
  assert.deepEqual(cart.items, ['Dragon', 'Tiger', 'Gas', 'Control']);
});

test('calculates the complete cart value and rejects missing prices', () => {
  const total = storeCartTotal(['Dragon', 'Gas', 'Tiger'], fruit => ({
    Dragon: 150, Gas: 30, Tiger: 32
  })[fruit]);
  assert.equal(total, 212);
  assert.throws(() => storeCartTotal(['Unknown'], () => null), /Preço inválido/);
});
