'use strict';
// The follow-ups as a calendar file (iCalendar, RFC 5545): one event a day long, with a reminder at 9 in the morning.
const { createHash } = require('node:crypto');
const { addDays } = require('./days.cjs');
const { companyKey } = require('./matching.cjs');

const MARK = 'PRODID:-//Internship Tracker//EN';

const escapeText = (text) => String(text).replace(/\r\n?/g, '\n').replace(/(?!\n)\p{Cc}/gu, '').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');

// A line is at most 75 bytes. It continues on the next line after a space.
function fold(line) {
  const parts = [''];
  let size = 0;
  for (const letter of line) {
    const bytes = Buffer.byteLength(letter);
    if (size + bytes > 75) { parts.push(''); size = 1; }
    parts[parts.length - 1] += letter;
    size += bytes;
  }
  return parts.join('\r\n ');
}

function makeCalendar(rows, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const seen = new Map();
  const events = rows.flatMap((row) => {
    const key = JSON.stringify([companyKey(row.company), row.role, row.link, row.date]);
    seen.set(key, (seen.get(key) || 0) + 1);
    const id = createHash('sha256').update(`${key}${seen.get(key)}`).digest('hex').slice(0, 32);
    const summary = escapeText(`Follow up: ${row.company}${row.role ? ` (${row.role})` : ''}`);
    const details = [`Sent on ${row.date}, no answer in your list yet.`, row.link].filter(Boolean).join('\n');
    return [
      'BEGIN:VEVENT', `UID:${id}@internship-tracker`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${row.followUpOn.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${addDays(row.followUpOn, 1).replaceAll('-', '')}`,
      `SUMMARY:${summary}`, `DESCRIPTION:${escapeText(details)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${summary}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT',
    ];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', MARK, 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].map((line) => `${fold(line)}\r\n`).join('');
}

module.exports = { MARK, makeCalendar };
