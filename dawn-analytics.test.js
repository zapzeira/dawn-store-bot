'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeStaffPerformance } = require('./dawn-analytics');

test('counts support assignments, resolutions, escalations and reopenings', () => {
  const db = {
    ratings: [{ staffId: 's1', score: 5, createdAt: '2026-12-05T10:08:00.000Z' }],
    auditLogs: [
      { action: 'support_ticket_claimed', actorId: 's1', createdAt: '2026-12-05T10:00:00.000Z' },
      { action: 'support_ticket_resolved', actorId: 's1', createdAt: '2026-12-05T10:05:00.000Z' },
      { action: 'support_ticket_escalated', actorId: 's2', createdAt: '2026-12-05T10:06:00.000Z' },
      { action: 'support_ticket_reopened', actorId: 's1', createdAt: '2026-12-05T10:07:00.000Z' }
    ]
  };
  const metrics = summarizeStaffPerformance(db, [
    { id: 's1', name: 'Agente', role: 'Suporte de Dúvidas' },
    { id: 's2', name: 'Líder', role: 'Suporte Geral' }
  ]);
  const agent = metrics.find(item => item.id === 's1');
  const lead = metrics.find(item => item.id === 's2');
  assert.equal(agent.supportClaimed, 1);
  assert.equal(agent.supportResolved, 1);
  assert.equal(agent.supportReopened, 1);
  assert.equal(lead.supportEscalated, 1);
  assert.equal(agent.averageRating, 5);
  assert.equal(agent.ratingCount, 1);
});
