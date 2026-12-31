'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { parseDay, readDays, addDays, daysBetween, longDay } = require('../skills/internship-tracker/scripts/lib/days.cjs');

const TODAY = '2026-12-31';

test('days are understood in English and in French', () => {
  for (const [text, day] of [
    ['today', '2026-12-31'], ['Today', '2026-12-31'], ['yesterday', '2026-12-30'],
    ["aujourd'hui", '2026-12-31'], ['aujourd’hui', '2026-12-31'], ['AUJOURDHUI', '2026-12-31'],
    ['hier', '2026-12-30'], ['avant-hier', '2026-12-29'], ['avant hier', '2026-12-29'], ['day before yesterday', '2026-12-29'],
    ['2026-12-23', '2026-12-23'], [' 2026-12-23 ', '2026-12-23'], ['2026/12/23', '2026-12-23'],
    ['23/12/2026', '2026-12-23'], ['23-12-2026', '2026-12-23'], ['23.12.2026', '2026-12-23'], ['3/4/2026', '2026-04-03'], ['23/12/26', '2026-12-23'],
    ['23 December 2026', '2026-12-23'], ['December 23, 2026', '2026-12-23'], ['23 dec 2026', '2026-12-23'], ['Dec 23rd 2026', '2026-12-23'],
    ['23 décembre 2026', '2026-12-23'], ['23 DECEMBRE 2026', '2026-12-23'], ['le 23 décembre 2026', '2026-12-23'], ['1er août 2026', '2026-08-01'],
    ['mercredi 23 décembre 2026', '2026-12-23'], ['Wednesday 23 December', '2026-12-23'], ['on the 23rd of December', '2026-12-23'],
    ['5 mai 2026', '2026-05-05'], ['5 May 2026', '2026-05-05'], ['2 juin 2026', '2026-06-02'], ['2 juillet 2026', '2026-07-02'], ['2 févr. 2026', '2026-02-02'],
  ]) assert.equal(parseDay(text, TODAY), day, text);
});

test('without a year, it is the last time that day came', () => {
  assert.equal(parseDay('23/12', '2026-12-31'), '2026-12-23');
  assert.equal(parseDay('23 december', '2027-01-02'), '2026-12-23');
  assert.equal(parseDay('2 janvier', '2027-01-02'), '2027-01-02');
  assert.equal(parseDay('29/02', '2027-01-02'), '2024-02-29');
});

test('a day that does not exist, or a text that is not a day, is refused', () => {
  for (const text of ['', '   ', '2026-02-30', '31/11/2026', '12/23/2026', '2026-13-01', '2026-00-10', '0/5/2026', 'soon', '23', '2026', '20261223', 'december', '23 smarch 2026', '2026-12-23x', 'toString', 'constructor']) {
    assert.equal(parseDay(text, TODAY), null, text);
  }
});

test('adding days crosses months, years, leap days and clock changes', () => {
  assert.equal(addDays('2026-12-23', 8), '2026-12-31');
  assert.equal(addDays('2026-12-30', 8), '2027-01-07');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-28', 1), '2026-03-29');
  assert.equal(addDays('2026-10-25', 1), '2026-10-26');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(daysBetween('2026-12-23', '2026-12-31'), 8);
  assert.equal(daysBetween('2026-12-31', '2026-12-23'), -8);
});

test('a day is written in full, with the right day of the week', () => {
  assert.equal(longDay('2026-12-23'), 'Wednesday 23 December 2026');
  assert.equal(longDay('2024-02-29'), 'Thursday 29 February 2024');
});

test('today is the day on the wall of the student, not the day in London', () => {
  const lib = path.join(__dirname, '..', 'skills', 'internship-tracker', 'scripts', 'lib', 'clock.cjs');
  // 26 hours apart: at every moment, at least one of the two is not on the UTC day.
  for (const [zone, hours] of [['Etc/GMT-14', 14], ['Etc/GMT+12', -12]]) {
    const wall = () => new Date(Date.now() + hours * 3600000).toISOString().slice(0, 10);
    const before = wall();
    const { stdout } = spawnSync(process.execPath, ['-p', `require(${JSON.stringify(lib)}).makeClock()()`], { encoding: 'utf8', env: { ...process.env, TZ: zone } });
    assert.ok([before, wall()].includes(stdout.trim()), `${zone}: ${stdout.trim()}`);
  }
});

test('a list of days from a spreadsheet: day first, except when the list itself shows month first', () => {
  assert.deepEqual(readDays(['23/12/2026', '05/12/2026', '2026-12-01', '', 'soon'], TODAY), ['2026-12-23', '2026-12-05', '2026-12-01', '', '']);
  assert.deepEqual(readDays(['12/23/2026', '12/05/2026', '2026-12-01'], TODAY), ['2026-12-23', '2026-12-05', '2026-12-01']);
  assert.deepEqual(readDays(['05/12/2026', '1/2/2026'], TODAY), ['2026-12-05', '2026-02-01']);
  assert.deepEqual(readDays(['12/23/2026', '23/12/2026'], TODAY), ['', '2026-12-23'], 'mixed: day first, and no guess for the other');
  assert.deepEqual(readDays(['2026-12-23T10:30:00Z', '2026-12-23 10:30', 'Dec 23, 2026', 'yesterday'], TODAY), ['2026-12-23', '2026-12-23', '2026-12-23', '']);
});
