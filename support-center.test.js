'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const support = require('./support-center');

function makeDb() {
  return { supportTickets: {} };
}

function makeTicket(db) {
  return support.createSupportTicket(db, {
    guildId: 'guild-1',
    userId: 'customer-1',
    username: 'Cliente',
    channelId: 'channel-1',
    title: 'Dúvida sobre pedido',
    description: 'Quero entender como funciona o atendimento.'
  });
}

test('creates a ticket and blocks a second open ticket from the same customer', () => {
  const db = makeDb();
  const ticket = makeTicket(db);
  assert.equal(ticket.status, 'open');
  assert.equal(ticket.queue, 'duvidas');
  assert.throws(() => makeTicket(db), /já possui um ticket/);
});

test('assigns, escalates, resolves and reopens a ticket while preserving history', () => {
  const db = makeDb();
  const ticket = makeTicket(db);
  support.assignSupportTicket(db, ticket.id, 'staff-1');
  support.escalateSupportTicket(db, ticket.id, 'staff-1', 'Caso precisa de análise superior');
  assert.equal(ticket.queue, 'geral');
  assert.equal(ticket.assignedTo, null);
  support.resolveSupportTicket(db, ticket.id, 'manager-1', 'Dúvida esclarecida');
  assert.equal(ticket.status, 'resolved');
  support.reopenSupportTicket(db, ticket.id, 'customer-1', 'Ainda tenho uma pergunta');
  assert.equal(ticket.status, 'open');
  assert.ok(ticket.history.some(item => item.action === 'escalated'));
  assert.ok(ticket.history.some(item => item.action === 'reopened'));
});

test('transfers tickets, enforces SLA, retrieves private notes and accepts one customer rating', () => {
  const db = makeDb();
  const ticket = makeTicket(db);
  support.transferSupportTicket(db, ticket.id, 'staff-1', 'staff-2', 'Suporte Geral');
  assert.equal(ticket.assignedTo, 'staff-2');
  support.addSupportNote(db, ticket.id, 'staff-2', 'Verificar comprovante no painel interno.');
  assert.equal(support.getSupportNotes(db, ticket.id).length, 1);
  support.setSupportSla(db, 5);
  assert.equal(support.isSupportTicketOverdue(ticket, 5, Date.parse(ticket.createdAt) + 6 * 60000), true);
  assert.throws(() => support.setSupportSla(db, 2), /entre 5 e 1440/);
  support.resolveSupportTicket(db, ticket.id, 'staff-2', 'Explicado ao cliente');
  const rating = support.rateSupportTicket(db, ticket.id, 'customer-1', 5, 'Atendimento excelente.');
  assert.equal(rating.score, 5);
  assert.throws(() => support.rateSupportTicket(db, ticket.id, 'customer-1', 4), /já foi avaliado/);
});

test('stores voluntary requests to join Support General and lets leadership decide them', () => {
  const db = makeDb();
  const request = support.requestSupportGeneral(db, 'staff-1', 'Quero assumir casos mais complexos.');
  assert.equal(request.status, 'pending');
  assert.throws(() => support.requestSupportGeneral(db, 'staff-1', 'Outra solicitação'), /pendente/);
  assert.equal(support.listSupportGeneralRequests(db).length, 1);
  const decided = support.decideSupportGeneralRequest(db, 'staff-1', 'leader-1', true, 'Aprovado após avaliação.');
  assert.equal(decided.status, 'approved');
  assert.equal(support.listSupportGeneralRequests(db).length, 0);
});

test('stores private notes, tags and priority and summarizes the queues', () => {
  const db = makeDb();
  const ticket = makeTicket(db);
  support.addSupportNote(db, ticket.id, 'staff-1', 'Conferir com a supervisão.');
  support.addSupportTag(db, ticket.id, 'staff-1', 'pix');
  support.setSupportPriority(db, ticket.id, 'staff-1', 'urgente');
  const summary = support.summarizeSupportTickets(db, 'guild-1');
  assert.equal(ticket.notes.length, 1);
  assert.deepEqual(ticket.tags, ['pix']);
  assert.equal(summary.urgent, 1);
  assert.equal(summary.waitingDoubts, 1);
});
