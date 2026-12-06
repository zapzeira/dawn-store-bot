'use strict';

const MAX_STORE_CART_ITEMS = 4;
const STORE_CART_TTL_MS = 15 * 60 * 1000;

function createStoreCart(userId, guildId, now = Date.now()) {
  if (!userId || !guildId) throw new TypeError('Carrinho precisa de usuário e servidor.');
  return { userId, guildId, items: [], createdAt: now, updatedAt: now };
}

function isStoreCartExpired(cart, now = Date.now()) {
  return !cart || !Number.isFinite(cart.updatedAt) ||
    now - cart.updatedAt > STORE_CART_TTL_MS;
}

function addStoreCartFruit(cart, fruit, now = Date.now()) {
  if (!cart || !Array.isArray(cart.items)) throw new TypeError('Carrinho inválido.');
  const name = String(fruit || '').trim();
  if (!name) throw new TypeError('Escolha uma fruta válida.');
  if (cart.items.includes(name)) {
    return { ok: false, code: 'duplicate', message: 'Essa fruta já está no seu carrinho.' };
  }
  if (cart.items.length >= MAX_STORE_CART_ITEMS) {
    return { ok: false, code: 'limit', message: 'O limite do carrinho é de quatro frutas.' };
  }
  cart.items.push(name);
  cart.updatedAt = now;
  return { ok: true, items: [...cart.items] };
}

function storeCartTotal(items, priceForFruit) {
  if (!Array.isArray(items) || typeof priceForFruit !== 'function') {
    throw new TypeError('Informe as frutas e uma função para consultar os preços.');
  }
  return items.reduce((total, fruit) => {
    const price = Number(priceForFruit(fruit));
    if (!Number.isFinite(price) || price <= 0) {
      throw new RangeError('Preço inválido ou não cadastrado para ' + fruit + '.');
    }
    return Math.round((total + price + Number.EPSILON) * 100) / 100;
  }, 0);
}

module.exports = {
  MAX_STORE_CART_ITEMS,
  STORE_CART_TTL_MS,
  createStoreCart,
  isStoreCartExpired,
  addStoreCartFruit,
  storeCartTotal
};
