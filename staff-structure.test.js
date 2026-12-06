'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MODERATION_ROLE_DEFINITIONS,
  PROMOTION_PATH,
  HIERARCHY_GROUPS,
  buildStaffManualSections
} = require('./staff-structure');

test('defines the five current staff roles and the two progression milestones', () => {
  assert.equal(MODERATION_ROLE_DEFINITIONS.length, 5);
  assert.deepEqual(MODERATION_ROLE_DEFINITIONS.map(role => role.key), [
    'modChief', 'supervisorRecruits', 'dedicatedInspector', 'modSenior', 'recruitMod'
  ]);
  assert.equal(PROMOTION_PATH.find(step => step.from === '🔰 Recruta (Vigilante)').minimumDays, 7);
  assert.equal(PROMOTION_PATH.find(step => step.from === '🔨 Moderadores (Punidores)').minimumDays, 30);
  assert.equal(PROMOTION_PATH.find(step => step.from === '⭐ Moderador Sênior').minimumDays, 37);
});

test('public hierarchy follows the updated role names and omits bots and owner role', () => {
  const text = HIERARCHY_GROUPS.map(group => group.label).join('\n');
  for (const title of [
    'Supervisor (Dawn)',
    'Supervisor (Head)',
    'Coordenador Geral',
    'Suporte Geral',
    'Coordenador de Supervisores',
    'Supervisor (Admin)',
    'Supervisores (Ticket On)',
    'Chefe de Moderação',
    'Supervisor dos Recrutas',
    'Inspetor de Membros Dedicados',
    'Moderador Sênior',
    'Moderadores (Punidores)',
    'Suporte de Dúvidas',
    'Recruta (Mod)',
    'Recruta (Vigilante)',
    'Dev Geral'
  ]) assert.ok(text.includes(title), 'missing hierarchy title: ' + title);
  assert.doesNotMatch(text, /Dawnnight-owner|DAWN STORE|Loritta/i);
});

test('manual explains the separate recruit branches and dual support-inspector role', () => {
  const sections = buildStaffManualSections([]);
  const rendered = sections.map(section => section.title + '\n' + section.description).join('\n');
  assert.match(rendered, /pode escolher entre seguir na trilha de moderação \(Moderadores\/Punidores\) ou na trilha de atendimento \(Suporte de Dúvidas\)/);
  assert.match(rendered, /manter os dois cargos ao mesmo tempo/);
  assert.match(rendered, /37 dias/);
  assert.match(rendered, /7 dias/);
});

test('manual renders command descriptions and all groups include the new commands', () => {
  const sections = buildStaffManualSections([
    { name: 'staff-trilha', description: 'Define a função de um membro.' },
    { name: 'staff-cargos-configurar', description: 'Organiza a hierarquia.' },
    { name: 'suporte-assumir', description: 'Assume o ticket de suporte.' }
  ]);
  const rendered = sections.map(section => section.title + '\n' + section.description).join('\n');
  assert.match(rendered, /\/staff-trilha/);
  assert.match(rendered, /\/staff-cargos-configurar/);
  assert.match(rendered, /\/suporte-assumir/);
  assert.match(rendered, /Organiza a hierarquia/);
});

test('each command group has unique names', () => {
  const { STAFF_COMMAND_GROUPS } = require('./staff-structure');
  const all = STAFF_COMMAND_GROUPS.flatMap(group => group.commands);
  assert.equal(new Set(all).size, all.length);
});
