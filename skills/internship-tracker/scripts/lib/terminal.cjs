'use strict';
// Text for the terminal. The cells of the file are data: no control character of theirs may reach the screen.
const { daysBetween, longDay } = require('./days.cjs');

const clean = (text) => String(text ?? '').replace(/[\r\n\t\u2028\u2029]+/g, ' ').replace(/[\p{Cc}\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu, '');
const count = (number, one, many = `${one}s`) => `${number.toLocaleString('en')} ${number === 1 ? one : many}`;
const title = ({ company, role }) => clean(role ? `${company}: ${role}` : company);

function ago(day, today) {
  const days = daysBetween(day, today);
  if (days < 0) return `in ${count(-days, 'day')}`;
  return ['today', 'yesterday'][days] || `${days} days ago`;
}

const dayAndAgo = (day, today) => `${longDay(day)} (${ago(day, today)})`;

// The name, then what is known about it, then the link.
function card(row, first = '', indent = '     ') {
  const facts = [row.status || 'no status', row.location, row.cv_used && `CV: ${row.cv_used}`].filter(Boolean).map(clean).join(', ');
  return [`  ${first}${title(row)}`, `${indent}${facts}`, ...[row.link, row.note].filter(Boolean).map((text) => `${indent}${clean(text)}`)];
}

const numbered = (rows) => rows.flatMap((row, index) => card(row, `${index + 1}. `));

function table(rows) {
  const cells = rows.map((row) => [row.date || row.dateText || 'no day', row.status || 'no status', row.company, row.role].map(clean));
  const widths = [0, 1, 2].map((column) => Math.min(30, Math.max(0, ...cells.map((line) => line[column].length))));
  return cells.map((line) => `  ${line.map((cell, column) => (column < 3 ? cell.padEnd(widths[column]) : cell)).join('  ')}`.trimEnd());
}

module.exports = { clean, count, title, ago, dayAndAgo, card, numbered, table };
