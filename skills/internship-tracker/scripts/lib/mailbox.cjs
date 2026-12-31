'use strict';
// Reads mail from a file: an export of Gmail (.mbox), one .eml, or a JSON list written by Claude.
// A mailbox of several gigabytes is read piece by piece, and the content of its attachments is skipped.
const fs = require('node:fs');
const { offsetOn } = require('./clock.cjs');
const { localToday } = require('./days.cjs');
const { MAX_TEXT, parseMessage, ownWords, tidy } = require('./mime.cjs');
const { Problem } = require('./problem.cjs');

const CHUNK = 1024 * 1024;
const MAX_MESSAGE = 1024 * 1024; // what is kept of one message
const LONG_RUN = 2500; // after so many long lines without a space, it is the content of an attachment
const MAX_JSON = 50 * 1024 * 1024;

function* linesOf(file, size) {
  const handle = fs.openSync(file, 'r');
  let rest = [];
  let waiting = 0;
  try {
    for (;;) {
      const block = Buffer.allocUnsafe(size);
      const piece = block.subarray(0, fs.readSync(handle, block, 0, size, null));
      if (!piece.length) break;
      let from = 0;
      for (let end = piece.indexOf(10); end !== -1; end = piece.indexOf(10, from)) {
        const line = piece.subarray(from, end + 1);
        yield rest.length ? Buffer.concat([...rest, line]) : line;
        rest = [];
        waiting = 0;
        from = end + 1;
      }
      // A line that never ends is kept only up to a limit.
      if (from < piece.length && waiting < MAX_MESSAGE) { rest.push(Buffer.from(piece.subarray(from))); waiting += piece.length - from; }
    }
    if (rest.length) yield Buffer.concat(rest);
  } finally { fs.closeSync(handle); }
}

const isEmpty = (line) => line.length <= 2 && (line[0] === 10 || line[0] === 13);
const startsMessage = (line) => line[0] === 70 && line.toString('latin1', 0, 5) === 'From ';

// The bytes of each message. An mbox file separates them with a line "From ..." after an empty line.
function* messagesOf(file, mbox, chunk) {
  let [kept, size, run, afterEmpty, started] = [[], 0, 0, true, !mbox];
  for (const line of linesOf(file, chunk)) {
    if (mbox && afterEmpty && startsMessage(line)) {
      if (size) yield Buffer.concat(kept);
      [kept, size, run, afterEmpty, started] = [[], 0, 0, false, true];
      continue;
    }
    afterEmpty = isEmpty(line);
    if (!started) {
      if (afterEmpty) continue;
      throw new Problem(`${file} does not look like an mbox file: its first line must start with "From ".`);
    }
    run = line.length > 60 && !line.includes(32) ? run + 1 : 0;
    // Of a very long message, only the names of the other attachments are still useful.
    if (run > LONG_RUN || (size > MAX_MESSAGE && (size > MAX_MESSAGE * 1.5 || !/^(?:--|content-|\s+(?:file)?name|\r?\n)/i.test(line.toString('latin1', 0, 40))))) continue;
    const text = mbox && line[0] === 62 && /^>+From /.test(line.toString('latin1', 0, 40)) ? line.subarray(1) : line;
    kept.push(Buffer.from(text));
    size += text.length;
  }
  if (size) yield Buffer.concat(kept);
}

function addresses(text) {
  const found = [];
  for (const [, inQuotes, name, address, bare] of text.slice(0, 4000).matchAll(/(?:"((?:[^"\\]|\\.){0,200})"|([^,;<>"]{0,200}))\s*<([^<>\s@]+@[^<>\s@]+)>|([^\s,;<>"@]+@[^\s,;<>"@]+)/g)) {
    found.push({ name: tidy((inQuotes ?? name ?? '').replace(/\\(.)/g, '$1')).replace(/^['\s]+|['\s]+$/g, ''), address: (address || bare).toLowerCase() });
  }
  return found;
}

// day: on the calendar of the student. writtenDay: as the program that sent the mail wrote it, with its own clock.
function moment(text, offsetAt) {
  const [, plain, hour] = /^\s*(\d{4}-\d\d-\d\d)(?:[T ]([\d:.]+))?\s*$/.exec(text) || [];
  const date = new Date(plain ? `${plain}T${hour || '12:00'}Z` : text);
  if (Number.isNaN(date.getTime())) return { at: null, day: '', writtenDay: '' };
  const day = plain || localToday(date, offsetAt(date));
  const [, sign, hours, minutes] = /([+-])(\d\d):?(\d\d)(?:\s*\([^)]*\))?\s*$/.exec(plain ? '' : text) || [];
  const offset = (Number(hours) * 60 + Number(minutes)) * (sign === '-' ? -1 : 1);
  return { at: date.getTime(), day, writtenDay: Math.abs(offset) <= 900 && !Object.is(offset, -0) ? localToday(date, offset) : day };
}

const LABELS = { sent: /^(?:sent|envoy[ée]s?|messages envoy[ée]s)$/i, ignored: /^(?:drafts?|brouillons?|spam|junk|ind[ée]sirables?)$/i };

function finish({ id, thread, date, from, to, subject, text, labels, sent, ...more }, offsetAt) {
  const has = (kind) => labels.some((label) => LABELS[kind].test(label.trim()));
  const [sender = { name: '', address: '' }] = addresses(from);
  return {
    id, thread: thread || id, ...moment(date, offsetAt), from: sender, to: addresses(to), subject: subject.slice(0, 500),
    text: ownWords(text.slice(0, MAX_TEXT * 3)).slice(0, MAX_TEXT), sent: sent ?? (has('sent') || undefined), ignored: has('ignored'), delivered: [], auto: false, bounce: false, ...more,
  };
}

function fromBytes(bytes, name, offsetAt) {
  const { isMail, raw, header, subject, text, attachments } = parseMessage(bytes);
  if (!isMail) return null;
  const id = raw('message-id') || `${raw('date')} ${raw('from')} ${raw('subject')}`.trim() || name;
  return finish({
    id, thread: raw('x-gm-thrid') || /<[^<>]+>/.exec(`${raw('references')} ${raw('in-reply-to')}`)?.[0], date: raw('date'), from: header('from'), to: ['to', 'cc', 'bcc'].map(header).filter(Boolean).join(', '),
    subject, text, attachments, labels: header('x-gmail-labels').split(','), delivered: addresses(header('delivered-to')).map(({ address }) => address),
    auto: /auto-replied/i.test(raw('auto-submitted')) || /auto_reply/i.test(raw('precedence')),
    bounce: /report-type\s*=\s*"?delivery-status/i.test(raw('content-type')),
  }, offsetAt);
}

function fromJson(text, name, offsetAt) {
  let list;
  try { list = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Problem(`${name} is not valid JSON.`); }
  if (!Array.isArray(list)) throw new Problem(`${name} must be a list of messages: [{ "date", "from", "to", "subject", "text", "attachments", "sent" }]`);
  const word = (value) => (Array.isArray(value) ? value.filter((part) => typeof part === 'string').join(', ') : typeof value === 'string' ? value : '');
  return list.map((one, index) => {
    if (!one || typeof one !== 'object' || Array.isArray(one)) throw new Problem(`${name}: message ${index + 1} is not an object.`);
    const id = String(one.id ?? `${word(one.date)} ${word(one.from)} ${word(one.subject)}`).slice(0, 500);
    return finish({
      id, thread: one.threadId ? String(one.threadId).slice(0, 500) : '', date: word(one.date), from: word(one.from), to: [word(one.to), word(one.cc)].filter(Boolean).join(', '),
      subject: tidy(word(one.subject)).replace(/\n/g, ' '), text: tidy(word(one.text).slice(0, MAX_TEXT * 3)), sent: typeof one.sent === 'boolean' ? one.sent : undefined,
      attachments: (Array.isArray(one.attachments) ? one.attachments : []).map((file) => word(file && typeof file === 'object' ? file.filename ?? file.name : file).slice(0, 200)).filter(Boolean).slice(0, 50),
      labels: (Array.isArray(one.labels) ? one.labels : []).map(word),
    }, offsetAt);
  });
}

function startOf(file) {
  const handle = fs.openSync(file, 'r');
  const bytes = Buffer.alloc(8);
  try { return bytes.toString('latin1', 0, fs.readSync(handle, bytes, 0, 8, 0)); } finally { fs.closeSync(handle); }
}

function* readFile(file, chunk, offsetAt) {
  const start = startOf(file);
  if (start.startsWith('PK') || start.startsWith('\x1f\x8b')) throw new Problem(`${file} is compressed. Unzip it first, then give the .mbox file that is inside.`);
  if (/\.json$/i.test(file)) {
    if (fs.statSync(file).size > MAX_JSON) throw new Problem(`${file} is too big for a JSON list. Use the .mbox export.`);
    yield* fromJson(fs.readFileSync(file, 'utf8'), file, offsetAt);
    return;
  }
  const mbox = /\.mbox$/i.test(file) || start.startsWith('From ');
  if (!mbox && !/\.eml$/i.test(file)) throw new Problem(`${file} is not a mail file. Give an .mbox, .eml or .json file.`);
  let count = 0;
  for (const bytes of messagesOf(file, mbox, chunk)) {
    count += 1;
    const mail = fromBytes(bytes, `${file} ${count}`, offsetAt);
    if (mail) yield mail;
  }
}

// { mails: the messages one by one, me(): the addresses of the student, known once the mails are read }
function readMail(source, { chunk = CHUNK, me = [], offsetAt = offsetOn() } = {}) {
  if (source !== '-') {
    let stat;
    try { stat = fs.statSync(source); } catch { throw new Problem(`This file does not exist: ${source}`); }
    if (stat.isDirectory()) throw new Problem(`This is a folder: ${source}. Give the .mbox, .eml or .json file that is inside.`);
  }
  // The student is who sends the sent messages. Without that sign: who receives the mail, then who is in most messages.
  const votes = [new Map(), new Map(), new Map()];
  const vote = (index, address) => { if (address) votes[index].set(address, (votes[index].get(address) || 0) + 1); };
  const winner = (box) => [...box].sort((a, b) => b[1] - a[1])[0]?.[0];
  function* counted() {
    for (const mail of source === '-' ? fromJson(fs.readFileSync(0, 'utf8'), 'The input', offsetAt) : readFile(source, chunk, offsetAt)) {
      if (mail.sent) vote(0, mail.from.address);
      for (const address of mail.delivered) vote(1, address);
      for (const address of new Set([mail.from, ...mail.to].map((one) => one.address))) vote(2, address);
      yield mail;
    }
  }
  const guess = () => { const found = votes.map(winner).find(Boolean); return found ? [found] : []; };
  return { mails: counted(), me: () => (me.length ? me.map((address) => address.toLowerCase()) : guess()) };
}

module.exports = { readMail };
