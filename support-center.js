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

function getSupportNotes(db, ticketId) {
  const ticket = requireTicket(db, ticketId);
  return [...(ticket.notes || [])];
}

function transferSupportTicket(db, ticketId, actorId, targetId, roleName = 'Suporte') {
  const ticket = requireTicket(db, ticketId);
  if (ticket.status !== 'open') throw new Error('O ticket não está aberto.');
  if (!String(targetId || '').trim()) throw new TypeError('Atendente de destino inválido.');
  ticket.previousAssignee = ticket.assignedTo || null;
  ticket.assignedTo = String(targetId);
  ticket.assignedRole = String(roleName).slice(0, 80);
  ticket.updatedAt = new Date().toISOString();
  appendHistory(ticket, 'transferred', actorId, 'Atendimento transferido para ' + ticket.assignedRole + ' (' + targetId + ').');
  return ticket;
}

function rateSupportTicket(db, ticketId, actorId, score, comment = '') {
  const ticket = requireTicket(db, ticketId);
  const value = Number(score);
  if (String(actorId) !== ticket.userId) throw new Error('Somente o cliente que abriu o ticket pode avaliar.');
  if (ticket.status !== 'resolved') throw new Error('O atendimento precisa estar resolvido para receber avaliação.');
  if (ticket.rating) throw new Error('Este atendimento já foi avaliado.');
  if (!Number.isInteger(value) || value < 1 || value > 5) throw new TypeError('A nota deve ficar entre 1 e 5.');
  ticket.rating = {
    score: value,
    comment: String(comment || '').trim().slice(0, 500),
    createdAt: new Date().toISOString()
  };
  ticket.updatedAt = ticket.rating.createdAt;
  appendHistory(ticket, 'customer_rated', actorId, 'Cliente avaliou o atendimento com ' + value + '/5.');
  return ticket.rating;
}

function isSupportTicketOverdue(ticket, slaMinutes = 60, now = Date.now()) {
  if (!ticket || ticket.status !== 'open') return false;
  const created = Date.parse(ticket.createdAt || '');
  const sla = Number(slaMinutes);
  return Number.isFinite(created) && Number.isFinite(sla) && sla > 0 && now - created > sla * 60000;
}

function setSupportSla(db, minutes) {
  const value = Number(minutes);
  if (!Number.isInteger(value) || value < 5 || value > 1440) {
    throw new TypeError('O SLA deve ser um número inteiro entre 5 e 1440 minutos.');
  }
  if (!db.settings || typeof db.settings !== 'object' || Array.isArray(db.settings)) db.settings = {};
  db.settings.supportSlaMinutes = value;
  return value;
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

function supportGeneralRequests(db) {
  if (!db.settings || typeof db.settings !== 'object' || Array.isArray(db.settings)) db.settings = {};
  if (!Array.isArray(db.settings.supportGeneralRequests)) db.settings.supportGeneralRequests = [];
  return db.settings.supportGeneralRequests;
}

function requestSupportGeneral(db, userId, reason = '') {
  const requests = supportGeneralRequests(db);
  const existing = requests.find(item => item.userId === String(userId) && item.status === 'pending');
  if (existing) throw new Error('Você já tem uma solicitação pendente.');
  const request = {
    id: 'SGR-' + randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase(),
    userId: String(userId),
    reason: String(reason || '').trim().slice(0, 500),
    status: 'pending',
    createdAt: new Date().toISOString(),
    decidedAt: null,
    decidedBy: null,
    decisionReason: null
  };
  requests.push(request);
  if (requests.length > 500) requests.splice(0, requests.length - 500);
  return request;
}

function listSupportGeneralRequests(db, status = 'pending') {
  return supportGeneralRequests(db)
    .filter(item => !status || item.status === status)
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, 50);
}

function decideSupportGeneralRequest(db, userId, actorId, accepted, reason = '') {
  const requests = supportGeneralRequests(db);
  const request = requests.find(item => item.userId === String(userId) && item.status === 'pending');
  if (!request) throw new Error('Não existe solicitação pendente deste membro.');
  request.status = accepted ? 'approved' : 'declined';
  request.decidedAt = new Date().toISOString();
  request.decidedBy = String(actorId);
  request.decisionReason = String(reason || '').trim().slice(0, 500);
  return request;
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
    assigned: open.filter(ticket => ticket.assignedTo).length,
    overdue: open.filter(ticket => isSupportTicketOverdue(ticket, db.settings?.supportSlaMinutes || 60)).length,
    averageResolutionMinutes: resolved.length
      ? resolved.reduce((sum, ticket) => sum + Math.max(0, (Date.parse(ticket.resolvedAt) - Date.parse(ticket.createdAt)) / 60000), 0) / resolved.length
      : null,
    averageRating: all.filter(ticket => Number.isInteger(ticket.rating?.score) && ticket.rating.score >= 1 && ticket.rating.score <= 5).length
      ? all.filter(ticket => Number.isInteger(ticket.rating?.score) && ticket.rating.score >= 1 && ticket.rating.score <= 5).reduce((sum, ticket) => sum + ticket.rating.score, 0) / all.filter(ticket => Number.isInteger(ticket.rating?.score) && ticket.rating.score >= 1 && ticket.rating.score <= 5).length
      : null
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
  getSupportNotes,
  transferSupportTicket,
  rateSupportTicket,
  isSupportTicketOverdue,
  setSupportSla,
  requestSupportGeneral,
  listSupportGeneralRequests,
  decideSupportGeneralRequest,
  listOpenSupportTickets,
  summarizeSupportTickets
};
