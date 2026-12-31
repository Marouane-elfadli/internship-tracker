'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { decodeAs } = require('../skills/internship-tracker/scripts/lib/western.cjs');

test('the curly quotes, the dash and the euro sign of an old Western text are read by every version of Node', () => {
  assert.equal(decodeAs('windows-1252', Buffer.from([0x6C, 0x92, 0xE9, 0x74, 0xE9, 0x20, 0x96, 0x20, 0x80])), 'l’été – €');
  assert.equal(decodeAs('iso-8859-1', Buffer.from([0x9C, 0x75, 0x66])), 'œuf');
  assert.equal(decodeAs('utf-8', Buffer.from('l’été')), 'l’été');
});
