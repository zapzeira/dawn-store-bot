'use strict';

const { randomUUID, randomInt } = require('node:crypto');

const MAX_AUDIT_ENTRIES = 5000;

function appendAuditEntry(db, input) {
  if (!db || typeof db !== 'object') throw new TypeError('Banco inválido.');
  if (!Array.isArray(db.auditLogs)) db.auditLogs = [];

  const action = String(input.action || '').trim().slice(0, 64);
  if (!action) throw new TypeError('A ação de auditoria é obrigatória.');

  const meta = {};
  if (input.meta && typeof input.meta === 'object' && !Array.isArray(input.meta)) {
    for (const [key, value] of Object.entries(input.meta).slice(0, 20)) {
      if (typeof value === 'string') meta[String(key).slice(0, 40)] = value.slice(0, 200);
      else if (typeof value === 'number' && Number.isFinite(value)) meta[String(key).slice(0, 40)] = value;
      else if (typeof value === 'boolean' || value === null) meta[String(key).slice(0, 40)] = value;
    }
  }

  const entry = {
    id: randomUUID(),
    action,
    actorId: input.actorId ? String(input.actorId).slice(0, 32) : null,
    targetId: input.targetId ? String(input.targetId).slice(0, 32) : null,
    orderId: input.orderId ? String(input.orderId).slice(0, 40) : null,
    guildId: input.guildId ? String(input.guildId).slice(0, 32) : null,
    details: String(input.details || '').slice(0, 900),
    meta,
    createdAt: input.createdAt || new Date().toISOString()
  };

  db.auditLogs.push(entry);
  if (db.auditLogs.length > MAX_AUDIT_ENTRIES) {
    db.auditLogs.splice(0, db.auditLogs.length - MAX_AUDIT_ENTRIES);
  }
  return entry;
}

function recentAuditEntries(db, limit = 10, sinceMs = 0) {
  const safeLimit = Math.max(1, Math.min(25, Number(limit) || 10));
  const logs = Array.isArray(db?.auditLogs) ? db.auditLogs : [];
  return logs
    .filter(entry => {
      const timestamp = Date.parse(entry?.createdAt || '');
      return Number.isFinite(timestamp) && timestamp >= sinceMs;
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, safeLimit);
}

function summarizeStaffPerformance(db, members, sinceMs = 0) {
  const staff = new Map();

  for (const member of members || []) {
    if (!member?.id) continue;
    staff.set(String(member.id), {
      id: String(member.id),
      name: String(member.name || member.tag || member.id).slice(0, 80),
      role: String(member.role || 'Equipe').slice(0, 80),
      completed: 0,
      claimed: 0,
      firstResponses: 0,
      supportClaimed: 0,
      supportResolved: 0,
      supportEscalated: 0,
      supportReopened: 0,
      friendChecks: 0,
      pixVerified: 0,
      cancelled: 0,
      responseMsTotal: 0,
      responseSamples: 0,
      ratingTotal: 0,
      ratingCount: 0,
      lastActivityAt: null
    });
  }

  const logs = Array.isArray(db?.auditLogs) ? db.auditLogs : [];

  for (const entry of logs) {
    const timestamp = Date.parse(entry?.createdAt || '');
    if (!Number.isFinite(timestamp) || timestamp < sinceMs || !entry?.actorId) continue;

    const creditedStaffId =
      entry.action === 'order_completed' && entry.meta?.assignedTo
        ? String(entry.meta.assignedTo)
        : String(entry.actorId);

    const item = staff.get(creditedStaffId);
    if (!item) continue;

    switch (entry.action) {
      case 'order_completed':
        item.completed += 1;
        break;
      case 'ticket_claimed':
        item.claimed += 1;
        break;
      case 'ticket_first_response':
        item.firstResponses += 1;
        if (Number.isFinite(entry.meta?.responseMs) && entry.meta.responseMs >= 0) {
          item.responseMsTotal += entry.meta.responseMs;
          item.responseSamples += 1;
        }
        break;
      case 'friend_confirmed':
        item.friendChecks += 1;
        break;
      case 'pix_verified':
        item.pixVerified += 1;
        break;
      case 'order_cancelled':
        item.cancelled += 1;
        break;
      case 'support_ticket_claimed':
        item.supportClaimed += 1;
        break;
      case 'support_ticket_resolved':
        item.supportResolved += 1;
        break;
      case 'support_ticket_escalated':
        item.supportEscalated += 1;
        break;
      case 'support_ticket_reopened':
        item.supportReopened += 1;
        break;
      default:
        break;
    }

    if (!item.lastActivityAt || timestamp > Date.parse(item.lastActivityAt)) {
      item.lastActivityAt = entry.createdAt;
    }
  }

  const ratings = Array.isArray(db?.ratings) ? db.ratings : [];

  for (const rating of ratings) {
    const timestamp = Date.parse(rating?.createdAt || '');
    if (!Number.isFinite(timestamp) || timestamp < sinceMs || !rating?.staffId) continue;

    const item = staff.get(String(rating.staffId));
    const score = Number(rating.score);

    if (!item || !Number.isInteger(score) || score < 1 || score > 5) continue;

    item.ratingTotal += score;
    item.ratingCount += 1;
  }

  const result = [...staff.values()].map(item => ({
    ...item,
    averageRating: item.ratingCount ? item.ratingTotal / item.ratingCount : null,
    averageResponseMinutes: item.responseSamples
      ? item.responseMsTotal / item.responseSamples / 60000
      : null
  }));

  result.sort((a, b) =>
    b.completed - a.completed ||
    b.firstResponses - a.firstResponses ||
    b.supportResolved - a.supportResolved ||
    b.supportEscalated - a.supportEscalated ||
    b.supportClaimed - a.supportClaimed ||
    (b.averageRating || 0) - (a.averageRating || 0) ||
    b.claimed - a.claimed ||
    a.name.localeCompare(b.name, 'pt-BR')
  );

  return result;
}

function summarizeStore(db) {
  const orders = Object.values(db?.orders || {});
  const open = orders.filter(order => order?.status === 'open');
  const completed = orders.filter(order => order?.status === 'completed');
  const cancelled = orders.filter(order => order?.status === 'cancelled');

  const gross = completed.reduce((sum, order) => {
    const value = Number(order?.price);
    return sum + (Number.isFinite(value) && value > 0 ? value : 0);
  }, 0);

  let stockTotal = 0;
  let stockReserved = 0;
  let stockAvailable = 0;

  const reservedByItem = new Map();

  for (const order of open) {
    if (order?.type !== 'trade' || !order.account || !order.fruit) continue;

    const key = `${order.account}\u0000${order.fruit}`;
    reservedByItem.set(key, (reservedByItem.get(key) || 0) + 1);
  }

  for (const [account, fruits] of Object.entries(db?.inventories || {})) {
    if (!fruits || typeof fruits !== 'object' || Array.isArray(fruits)) continue;

    for (const [fruit, rawCount] of Object.entries(fruits)) {
      const count = Number.isInteger(rawCount) && rawCount > 0 ? rawCount : 0;
      stockTotal += count;

      const key = `${account}\u0000${fruit}`;
      const reserved = Math.min(count, reservedByItem.get(key) || 0);

      stockReserved += reserved;
      stockAvailable += count - reserved;
    }
  }

  return {
    open: open.length,
    completed: completed.length,
    cancelled: cancelled.length,
    gross,
    stockTotal,
    stockReserved,
    stockAvailable,
    auditCount: Array.isArray(db?.auditLogs) ? db.auditLogs.length : 0,
    waiting: open.filter(order => !order.assignedTo && order.type !== 'doubt').length
  };
}

function drawUniqueWinners(entries, count, randomIndex = randomInt) {
  const pool = [
    ...new Set(
      (entries || []).filter(
        value => typeof value === 'string' && value.length > 0
      )
    )
  ];

  const winners = [];
  const wanted = Math.max(0, Math.min(pool.length, Number(count) || 0));

  while (winners.length < wanted) {
    const index = randomIndex(pool.length);

    if (!Number.isInteger(index) || index < 0 || index >= pool.length) {
      throw new RangeError('Gerador aleatório retornou um índice inválido.');
    }

    winners.push(pool.splice(index, 1)[0]);
  }

  return winners;
}

module.exports = {
  MAX_AUDIT_ENTRIES,
  appendAuditEntry,
  recentAuditEntries,
  summarizeStaffPerformance,
  summarizeStore,
  drawUniqueWinners
};
