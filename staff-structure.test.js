'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MODERATION_ROLE_DEFINITIONS,
  PROMOTION_PATH,
  HIERARCHY_GROUPS,
  STAFF_COMMAND_GROUPS,
  buildStaffManualSections
} = require('./staff-structure');

test('defines the five current intermediate roles and the agreed progression periods', () => {
  assert.equal(MODERATION_ROLE_DEFINITIONS.length, 5);
  assert.deepEqual(MODERATION_ROLE_DEFINITIONS.map(role => role.key), [
    'modChief', 'supervisorRecruits', 'dedicatedInspector', 'modSenior', 'recruitMod'
  ]);
  assert.equal(PROMOTION_PATH.find(step => step.from === '🔰 Recruta (Vigilante)').minimumDays, 7);
  assert.equal(PROMOTION_PATH.find(step => step.from === '🔨 Moderadores (Punidores)').minimumDays, 30);
  assert.equal(PROMOTION_PATH.find(step => step.from === '⭐ Moderador Sênior').minimumDays, 37);
});

test('published hierarchy uses the current role names and omits owner and bots', () => {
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
  assert.ok(text.indexOf('Supervisor (Dawn)') < text.indexOf('Dev Geral'));
});

test('manual explains punishment duties, sales tickets and form review as separate jobs', () => {
  const sections = buildStaffManualSections([]);
  const rendered = sections.map(section => section.title + '\n' + section.description).join('\n');
  assert.match(rendered, /Moderadores \(Punidores\).*timeout, expulsão e gerenciamento de mensagens/s);
  assert.match(rendered, /Moderador Sênior.*tickets de compra\/troca/s);
  assert.match(rendered, /análise-formulários/);
  assert.match(rendered, /mantém os dois cargos ao mesmo tempo/);
  assert.match(rendered, /Diretor da DAWN STORE/);
  assert.match(rendered, /Subdiretor e braço direito do Diretor/);
});

test('manual explains the recruit branch and progression timeframes', () => {
  const sections = buildStaffManualSections([]);
  const rendered = sections.map(section => section.title + '\n' + section.description).join('\n');
  assert.match(rendered, /pode escolher entre seguir na trilha de moderação \(Moderadores\/Punidores\) ou na trilha de atendimento \(Suporte de Dúvidas\)/);
  assert.match(rendered, /37 dias/);
  assert.match(rendered, /30 dias/);
  assert.match(rendered, /7 dias/);
});

test('manual renders descriptions for configured staff commands', () => {
  const sections = buildStaffManualSections([
    { name: 'staff-trilha', description: 'Define a função de um membro.' },
    { name: 'staff-cargos-configurar', description: 'Confere os cargos.' },
    { name: 'staff-permissoes-configurar', description: 'Atualiza os acessos.' },
    { name: 'suporte-assumir', description: 'Assume o ticket de suporte.' }
  ]);
  const rendered = sections.map(section => section.title + '\n' + section.description).join('\n');
  assert.match(rendered, /\/staff-trilha/);
  assert.match(rendered, /\/staff-cargos-configurar/);
  assert.match(rendered, /\/staff-permissoes-configurar/);
  assert.match(rendered, /\/suporte-assumir/);
  assert.match(rendered, /Atualiza os acessos/);
});

test('every slash command group has unique names and lists the permission setup command', () => {
  const all = STAFF_COMMAND_GROUPS.flatMap(group => group.commands);
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.includes('staff-permissoes-configurar'));
});

test('manual groups cover every registered slash command', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('./index.js'), 'utf8');
  const names = [...source.matchAll(/new SlashCommandBuilder\(\)\s*\.setName\((['"])(.*?)\1\)/g)]
    .map(match => match[2]);
  const listed = STAFF_COMMAND_GROUPS.flatMap(group => group.commands);
  const missing = names.filter(name => !listed.includes(name));
  assert.deepEqual(missing, []);
});
