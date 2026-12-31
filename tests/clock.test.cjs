'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { systemOffset, makeClock } = require('../skills/internship-tracker/scripts/lib/clock.cjs');
const { localToday } = require('../skills/internship-tracker/scripts/lib/days.cjs');

const windows = (hex) => ({ platform: 'win32', env: {}, run: () => `\r\nHKEY_LOCAL_MACHINE\\SYSTEM\r\n    ActiveTimeBias    REG_DWORD    ${hex}\r\n\r\n` });
const unix = (text) => ({ platform: 'linux', env: {}, run: () => text });
const node = 0 - new Date().getTimezoneOffset(); // never -0, on a computer in UTC

test('the system says how far the clock is from UTC, because the time zones inside Node can be old', () => {
  for (const [system, minutes] of [[windows('0x0'), 0], [windows('0xffffffc4'), 60], [windows('0x12c'), -300], [windows('0xfffffeb6'), 330], [unix('+0100\n'), 60], [unix('-0330\n'), -210], [unix('+0000\n'), 0]]) {
    assert.equal(systemOffset(system), minutes);
  }
});

test('without a clear answer of the system, or with a TZ chosen by the student, Node decides', () => {
  const stop = () => { throw new Error('no such program'); };
  for (const system of [windows('0x7fffffff'), windows('nothing'), unix(''), unix('CET'), { platform: 'win32', env: {}, run: stop }]) assert.equal(systemOffset(system), node);
  assert.equal(systemOffset({ platform: 'linux', env: { TZ: 'Asia/Tokyo' }, run: stop }), node);
});

test('the day changes at midnight on the clock of the student: 23:30 is today, 00:30 is tomorrow', () => {
  const at = (text, offset) => localToday(new Date(text), offset);
  assert.deepEqual([at('2026-12-31T23:30:00Z', 0), at('2027-01-01T00:30:00Z', 0)], ['2026-12-31', '2027-01-01']);
  assert.deepEqual([at('2026-12-31T22:30:00Z', 60), at('2026-12-31T23:30:00Z', 60)], ['2026-12-31', '2027-01-01']);
  assert.deepEqual([at('2027-01-01T04:30:00Z', -300), at('2027-01-01T05:30:00Z', -300)], ['2026-12-31', '2027-01-01']);
});

test('the page asks the system once a minute at most, and still changes day at midnight', () => {
  let now = Date.parse('2026-12-31T23:59:30Z');
  let asked = 0;
  let offset = 0;
  const clock = makeClock({ now: () => now, ask: () => { asked += 1; return offset; } });
  assert.deepEqual([clock(), clock(), asked], ['2026-12-31', '2026-12-31', 1]);
  now += 31000;
  assert.deepEqual([clock(), asked], ['2027-01-01', 1]);
  now += 30000;
  offset = -60;
  assert.deepEqual([clock(), asked], ['2026-12-31', 2]);
});
