'use strict';
// Days, never hours: a day is the text YYYY-MM-DD, on the calendar of the student's own computer.

const MONTHS = [
  ['january', 'janvier'], ['february', 'fevrier'], ['march', 'mars'], ['april', 'avril'], ['may', 'mai'], ['june', 'juin'],
  ['july', 'juillet'], ['august', 'aout'], ['september', 'septembre'], ['october', 'octobre'], ['november', 'novembre'], ['december', 'decembre'],
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WORDS = new Map([
  ['today', 0], ["aujourd'hui", 0], ['aujourdhui', 0], ['yesterday', -1], ['hier', -1],
  ['day before yesterday', -2], ['avant-hier', -2], ['avant hier', -2],
]);
// Words that say nothing about the day in "on Wednesday the 23rd of December" or "le mercredi 23 décembre".
const FILLER = /\b(?:on|the|of|le|du|de|(?:mon|tues|wednes|thurs|fri|satur|sun)day|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b|,/g;

const two = (number) => String(number).padStart(2, '0');
const isoDay = (date) => date.toISOString().slice(0, 10);
const capital = (word) => word[0].toUpperCase() + word.slice(1);

// "offset" is how many minutes the clock is ahead of UTC (see clock.cjs).
const localToday = (now, offset) => isoDay(new Date(now.getTime() + offset * 60000));

// The day as text, or null when it does not exist in the calendar (30 February).
function makeDay(year, month, day) {
  if (year < 2000 || year > 2099) return null;
  const text = `${year}-${two(month)}-${two(day)}`;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && isoDay(date) === text ? text : null;
}

// Without a year: the last time that day came.
function lastTime(month, day, today) {
  const year = Number(today.slice(0, 4));
  for (let back = 0; back <= 8; back++) {
    const found = makeDay(year - back, month, day);
    if (found && found <= today) return found;
  }
  return null;
}

function monthNumber(word) {
  if (word.length < 3) return 0;
  const found = MONTHS.flatMap((names, index) => (names.some((name) => name.startsWith(word)) ? [index + 1] : []));
  return found.length === 1 ? found[0] : 0;
}

// "today", "hier", "2026-12-23", "23/12/2026" (day first), "23 December", "23 décembre 2026". Otherwise null.
function parseDay(input, today) {
  const text = String(input ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'").toLowerCase().trim();
  if (WORDS.has(text)) return addDays(today, WORDS.get(text));

  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
  if (iso) return makeDay(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const numbers = /^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?$/.exec(text);
  if (numbers) return finish(Number(numbers[1]), Number(numbers[2]), numbers[3], today);

  const words = text.replace(FILLER, ' ').trim().split(/\s+/);
  const named = /^(\d{1,2})(?:st|nd|rd|th|er)? ([a-z]+)\.?(?: (\d{4}))?$/.exec(words.join(' '))
    || /^(\d{1,2})(?:st|nd|rd|th|er)? ([a-z]+)\.?(?: (\d{4}))?$/.exec([words[1], words[0], ...words.slice(2)].join(' '));
  const month = named ? monthNumber(named[2]) : 0;
  return month ? finish(Number(named[1]), month, named[3], today) : null;
}

function finish(day, month, year, today) {
  if (!year) return lastTime(month, day, today);
  return makeDay(year.length === 2 ? 2000 + Number(year) : Number(year), month, day);
}

// Some spreadsheets write 12/23/2026, the month first. A list shows it when a middle number is over 12, and no first number is.
function monthFirst(texts) {
  const pairs = texts.map((text) => /^\s*(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}\b/.exec(text)).filter(Boolean);
  return pairs.some(([, , second]) => second > 12) && !pairs.some(([, first]) => first > 12);
}

// A day written in a file. "yesterday" means nothing there, and the hour is ignored. '' when it is not understood.
function readDay(text, today, swap = false) {
  if (!/\d/.test(text)) return '';
  const day = text.trim().replace(/(?:T|\s+)\d{1,2}:\d{2}.*$/i, '');
  return parseDay(swap ? day.replace(/^(\d{1,2})([-/.])(\d{1,2})(?=[-/.])/, '$3$2$1') : day, today) || '';
}

function readDays(texts, today) {
  const swap = monthFirst(texts);
  return texts.map((text) => readDay(text, today, swap));
}

const utc = (day) => Date.parse(`${day}T00:00:00Z`);
const addDays = (day, count) => isoDay(new Date(utc(day) + count * 86400000));
const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / 86400000);

function longDay(day) {
  const date = new Date(utc(day));
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${capital(MONTHS[date.getUTCMonth()][0])} ${date.getUTCFullYear()}`;
}

module.exports = { localToday, parseDay, monthFirst, readDay, readDays, addDays, daysBetween, longDay };
