'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeCalendar } = require('../skills/internship-tracker/scripts/lib/calendar.cjs');

const row = (more) => ({ date: '2026-12-30', company: 'Blue Lantern', role: 'Tester', link: '', location: '', note: '', status: 'sent', followUpOn: '2027-01-07', ...more });
const now = new Date('2026-12-31T10:20:30Z');
const unfold = (text) => text.replace(/\r\n /g, '');

test('one event a day long for each follow-up', () => {
  const text = makeCalendar([row()], now);
  assert.match(text, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\nPRODID:-\/\/Internship Tracker\/\/EN\r\n/);
  assert.match(text, /\r\nEND:VCALENDAR\r\n$/);
  assert.doesNotMatch(text, /[^\r]\n/);
  for (const line of ['DTSTAMP:20261231T102030Z', 'DTSTART;VALUE=DATE:20270107', 'DTEND;VALUE=DATE:20270108', 'SUMMARY:Follow up: Blue Lantern (Tester)', 'TRIGGER:PT9H', 'END:VALARM']) assert.ok(text.includes(`\r\n${line}\r\n`), line);
});

test('commas, line breaks and line endings hidden in a cell cannot break the calendar', () => {
  const text = unfold(makeCalendar([row({ company: 'A, B; C\\D', role: 'x\r\nEND:VCALENDAR\u0007' })], now));
  assert.ok(text.includes('SUMMARY:Follow up: A\\, B\\; C\\\\D (x\\nEND:VCALENDAR)\r\n'));
  assert.equal(text.match(/^END:VCALENDAR/gm).length, 1);
});

test('long lines are folded at 75 bytes, without cutting a letter in two', () => {
  const text = makeCalendar([row({ company: 'é日'.repeat(80) })], now);
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.ok(unfold(text).includes('é日'.repeat(80)));
  assert.doesNotMatch(text, /\uFFFD/);
});

test('the same application keeps the same identity, so a second import does not double it', () => {
  const id = (rows) => makeCalendar(rows, now).match(/^UID:.*$/gm);
  assert.deepEqual(id([row(), row({ role: 'Dev' })]), id([row(), row({ role: 'Dev' })]));
  assert.notEqual(...id([row(), row({ role: 'Dev' })]));
  assert.notEqual(...id([row(), row()]), 'two lines that look the same stay two events');
});
