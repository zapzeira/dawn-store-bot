'use strict';

const { randomUUID } = require('node:crypto');

const PRIORITIES = new Set(['normal', 'alta', 'urgente']);

function ensureSupportTickets(db) {
  if (!db || typeof db !== 'object') throw new TypeError('Banco de dados inválido.');
  if (!db.supportTickets || typeof db.supportTickets !== 'object' || Array.isArray(db.supportTickets)) {
    db.supportTickets = {};
  }
  return db.supportTickets;
}

function appendHistory(ticket, action, actorId, details = '') {
  ticket.history ||= [];
  ticket.history.push({
    action: String(action).slice(0, 40),
    actorId: actorId ? String(actorId) : null,
    details: String(details || '').slice(0, 500),
    createdAt: new Date().toISOString()
  });
  if (ticket.history.length > 100) ticket.history.splice(0, ticket.history.length - 100);
}

function createSupportTicket(db, input) {
  const tickets = ensureSupportTickets(db);
  const required = ['guildId', 'userId', 'channelId', 'title', 'description'];
  for (const field of required) {
    if (!String(input?.[field] || '').trim()) throw new TypeError('Campo obrigatório ausente: ' + field);
  }
  const existing = Object.values(tickets).find(ticket =>
    ticket.guildId === input.guildId && ticket.userId === input.userId && ticket.status === 'open'
  );
  if (existing) throw new Error('O cliente já possui um ticket de suporte aberto.');
  const id = 'DSQ-' + Date.now().toString(36).toUpperCase() + '-' + randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  const ticket = {
    id,
    type: 'support',
    guildId: String(input.guildId),
    userId: String(input.userId),
    username: String(input.username || 'Cliente').slice(0, 80),
    channelId: String(input.channelId),
    title: String(input.title).trim().slice(0, 100),
    description: String(input.description).trim().slice(0, 1500),
    robloxUsername: String(input.robloxUsername || '').trim().slice(0, 40),
    status: 'open',
    queue: 'duvidas',
    assignedTo: null,
    assignedRole: null,
    priority: 'normal',
    escalated: false,
    notes: [],
    tags: [],
    history: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    resolvedAt: null,
    resolvedBy: null,
    resolution: null
  };
  appendHistory(ticket, 'created', input.userId, 'Ticket criado no canal público de dúvidas.');
  tickets[id] = ticket;
  return ticket;
}

function getSupportTicketByChannel(db, channelId) {
  return Object.values(ensureSupportTickets(db)).find(ticket => ticket.channelId === String(channelId)) || null;
}

function getOpenSupportTicketByUser(db, guildId, userId) {
  return Object.values(ensureSupportTickets(db)).find(ticket =>
    ticket.guildId === String(guildId) &&
    ticket.userId === String(userId) &&
    ticket.status === 'open'
  ) || null;
}

function requireTicket(db, ticketId) {
  const ticket = ensureSupportTickets(db)[String(ticketId || '').trim()];
  if (!ticket) throw new Error('Ticket de suporte não encontrado.');
  return ticket;
}

function assignSupportTicket(db, ticketId, actorId, roleName = 'Suporte de Dúvidas') {
  const ticket = requireTicket(db, ticketId);
  if (ticket.status !== 'open') throw new Error('O ticket não está aberto.');
  ticket.assignedTo = String(actorId);
  ticket.assignedRole = String(roleName).slice(0, 80);
  ticket.updatedAt = new Date().toISOString();
  appendHistory(ticket, 'assigned', actorId, 'Atendimento assumido por ' + ticket.assignedRole + '.');
  return ticket;
}

function escalateSupportTicket(db, ticketId, actorId, reason = '') {
  const ticket = requireTicket(db, ticketId);
  if (ticket.status !== 'open') throw new Error('O ticket não está aberto.');
  ticket.queue = 'geral';
  ticket.escalated = true;
  ticket.escalatedAt = new Date().toISOString();
  ticket.escalatedBy = String(actorId);
  ticket.escalationReason = String(reason || '').trim().slice(0, 500);
  ticket.assignedTo = null;
  ticket.assignedRole = null;
  ticket.updatedAt = new Date().toISOString();
  appendHistory(ticket, 'escalated', actorId, ticket.escalationReason || 'Encaminhado para Suporte Geral.');
  return ticket;
}

function resolveSupportTicket(db, ticketId, actorId, resolution = '') {
  const ticket = requireTicket(db, ticketId);
  if (ticket.status !== 'open') throw new Error('O ticket já foi resolvido.');
  ticket.status = 'resolved';
  ticket.resolvedAt = new Date().toISOString();
  ticket.resolvedBy = String(actorId);
  ticket.resolution = String(resolution || '').trim().slice(0, 700);
  ticket.updatedAt = ticket.resolvedAt;
  appendHistory(ticket, 'resolved', actorId, ticket.resolution || 'Atendimento marcado como resolvido.');
  return ticket;
}

function reopenSupportTicket(db, ticketId, actorId, reason = '') {
  const ticket = requireTicket(db, ticketId);
  if (ticket.status !== 'resolved') throw new Error('Somente tickets resolvidos podem ser reabertos.');
  ticket.status = 'open';
  ticket.resolvedAt = null;
  ticket.resolvedBy = null;
  ticket.resolution = null;
  ticket.updatedAt = new Date().toISOString();
  appendHistory(ticket, 'reopened', actorId, String(reason || 'Atendimento reaberto.').slice(0, 500));
  return ticket;
}

function addSupportNote(db, ticketId, actorId, note) {
  const ticket = requireTicket(db, ticketId);
  const value = String(note || '').trim();
  if (!value) throw new TypeError('A nota interna não pode ficar vazia.');
  ticket.notes ||= [];
  ticket.notes.push({
    actorId: String(actorId),
    note: value.slice(0, 1000),
    createdAt: new Date().toISOString()
  });
  if (ticket.notes.length > 50) ticket.notes.splice(0, ticket.notes.length - 50);
  ticket.updatedAt = new Date().toISOString();
  appendHistory(ticket, 'internal_note', actorId, 'Nota interna adicionada.');
  return ticket;
}

function setSupportPriority(db, ticketId, actorId, priority) {
  const value = String(priority || '').toLowerCase();
  if (!PRIORITIES.has(value)) throw new TypeError('Prioridade inválida.');
  const ticket = requireTicket(db, ticketId);
  if (ticket.status !== 'open') throw new Error('O ticket não está aberto.');
  ticket.priority = value;
  ticket.updatedAt = new Date().toISOString();
  appendHistory(ticket, 'priority_changed', actorId, 'Prioridade alterada para ' + value + '.');
  return ticket;
}

function addSupportTag(db, ticketId, actorId, tag) {
  const ticket = requireTicket(db, ticketId);
  const value = String(tag || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 24);
  if (!value) throw new TypeError('Etiqueta inválida.');
  ticket.tags ||= [];
  if (!ticket.tags.includes(value)) ticket.tags.push(value);
  ticket.tags = ticket.tags.slice(0, 10);
  ticket.updatedAt = new Date().toISOString();
  appendHistory(ticket, 'tag_added', actorId, 'Etiqueta: ' + value);
  return ticket;
}

function listOpenSupportTickets(db, guildId, queue = null) {
  return Object.values(ensureSupportTickets(db))
    .filter(ticket => ticket.guildId === String(guildId) && ticket.status === 'open' && (!queue || ticket.queue === queue))
    .sort((a, b) => {
      const priority = { urgente: 0, alta: 1, normal: 2 };
      return (priority[a.priority] ?? 2) - (priority[b.priority] ?? 2) ||
        (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0);
    });
}

function summarizeSupportTickets(db, guildId) {
  const all = Object.values(ensureSupportTickets(db)).filter(ticket => ticket.guildId === String(guildId));
  const open = all.filter(ticket => ticket.status === 'open');
  const resolved = all.filter(ticket => ticket.status === 'resolved');
  return {
    total: all.length,
    open: open.length,
    resolved: resolved.length,
    waitingDoubts: open.filter(ticket => ticket.queue === 'duvidas' && !ticket.assignedTo).length,
    waitingGeneral: open.filter(ticket => ticket.queue === 'geral' && !ticket.assignedTo).length,
    urgent: open.filter(ticket => ticket.priority === 'urgente').length,
    high: open.filter(ticket => ticket.priority === 'alta').length,
    assigned: open.filter(ticket => ticket.assignedTo).length
  };
}

module.exports = {
  PRIORITIES,
  ensureSupportTickets,
  createSupportTicket,
  getSupportTicketByChannel,
  getOpenSupportTicketByUser,
  assignSupportTicket,
  escalateSupportTicket,
  resolveSupportTicket,
  reopenSupportTicket,
  addSupportNote,
  setSupportPriority,
  addSupportTag,
  listOpenSupportTickets,
  summarizeSupportTickets
};
