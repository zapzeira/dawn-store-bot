'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MODERATION_ROLE_DEFINITIONS,
  HIERARCHY_GROUPS,
  buildStaffManualSections
} = require('./staff-structure');

test('defines exactly five distinct moderation roles in descending order', () => {
  assert.equal(MODERATION_ROLE_DEFINITIONS.length, 5);
  assert.equal(new Set(MODERATION_ROLE_DEFINITIONS.map(role => role.key)).size, 5);
  assert.equal(new Set(MODERATION_ROLE_DEFINITIONS.map(role => role.name)).size, 5);
  assert.deepEqual(MODERATION_ROLE_DEFINITIONS.map(role => role.key), [
    'modChief', 'modSupervisor', 'modCoordinator', 'modInspector', 'modSenior'
  ]);
});

test('public hierarchy omits the owner role and both bot roles', () => {
  const text = HIERARCHY_GROUPS.map(group => group.label).join('\n');
  assert.match(text, /Supervisor \(Dawn\)/);
  assert.match(text, /Supervisor \(Head\)/);
  assert.match(text, /Supervisor \(Admin\)/);
  assert.doesNotMatch(text, /Dawnnight-owner|DAWN STORE|Loritta/i);
});

test('manual describes each new moderation role and renders known commands', () => {
  const sections = buildStaffManualSections([
    { name: 'staff-promover', description: 'Promove um membro um nível.' },
    { name: 'suporte-assumir', description: 'Assume o ticket de suporte.' }
  ]);
  const rendered = sections.map(section => section.title + '\n' + section.description).join('\n');
  for (const role of MODERATION_ROLE_DEFINITIONS) assert.ok(rendered.includes(role.name));
  assert.match(rendered, /\/staff-promover/);
  assert.match(rendered, /\/suporte-assumir/);
});
