'use strict';
// The list of applications: which company, which role, which day, which answer.
// The file is a CSV that the student can open in a spreadsheet, and that other programs can write too.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { CsvProblem, parseCsv, writeCsv, readValue, encodeValue } = require('./csv.cjs');
const { parseDay, monthFirst, readDay, addDays } = require('./days.cjs');
const { words, companyKey, sameOffer, similarName } = require('./matching.cjs');
const { Problem } = require('./problem.cjs');
const { readBytes, realFile, backupOf, isOurs, replace, withLock } = require('./store.cjs');

const COLUMNS = ['date', 'company', 'role', 'location', 'link', 'score', 'status', 'cv_used', 'note'];
const NEEDED = ['date', 'company', 'status'];
const STATUSES = ['found', 'prepared', 'approved', 'sent', 'answered', 'interview', 'refused', 'accepted', 'skipped'];
const COUNTED_AS_SENT = new Set(['sent', 'answered', 'interview', 'refused', 'accepted']);
const FOLLOW_UP_DAYS = 8;
const LOCK_WAIT = 5000;

const STATUS_WORDS = new Map(Object.entries({
  found: 'trouve trouvee',
  prepared: 'prepare preparee',
  approved: 'approuve approuvee valide validee',
  sent: 'envoye envoyee postule postulee applied',
  answered: 'reponse repondu',
  interview: 'entretien',
  refused: 'refus refuse refusee rejected rejete rejetee',
  accepted: 'accepte acceptee',
  skipped: 'ignore ignoree',
}).flatMap(([status, others]) => [status, ...others.split(' ')].map((word) => [word, status])));

// The known status for "sent", "Sent" or "envoyé". Otherwise null.
const statusFrom = (text) => STATUS_WORDS.get(words(text).join(' ')) ?? null;

class Duplicate extends Problem {
  constructor(matches) {
    super('This application is already in the file.');
    this.matches = matches;
  }
}

class Changed extends Problem {
  constructor() { super('The file changed in the meantime.'); }
}

// The list is not the one that the tool wrote last: an undo would also take away what someone else wrote.
class ChangedOutside extends Problem {
  constructor(known, rows) {
    super(known ? 'Your list was changed by hand or by another program after the last change of Internship Tracker. Nothing was undone.'
      : 'The last change of this list was made by an older version, which did not note what it wrote. Something may have been added by hand since. Nothing was undone.');
    Object.assign(this, rows);
  }
}

// ---- Where the file is ----

function locate({ option, env = process.env, cwd = process.cwd(), home = os.homedir() } = {}) {
  const chosen = option || env.INTERNSHIP_FILE;
  if (chosen) return { file: path.resolve(cwd, chosen.replace(/^~(?=[\\/])/, () => home)), chosen: true };
  const here = path.join(cwd, 'applications.csv');
  return { file: fs.existsSync(here) ? here : path.join(home, 'internships', 'applications.csv'), chosen: false };
}

// ---- Reading ----

function decode(bytes, file) {
  if (bytes.subarray(0, 4).toString('latin1') === 'PK\u0003\u0004') {
    throw new Problem(`${file} is an Excel workbook, not a CSV file. In Excel, use "Save As" and choose "CSV UTF-8".`);
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    if (!text.includes('\0')) return text;
  } catch { /* explained below */ }
  throw new Problem(`${file} is not a UTF-8 text file. In Excel, use "Save As" and choose "CSV UTF-8". Nothing was changed.`);
}

// Excel writes semicolons instead of commas in French and in several other languages.
function parseTable(text, file) {
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  const body = text.slice(bom.length);
  if (!body.trim()) return { bom, delimiter: ',', records: parseCsv(body), header: -1, columns: new Map() };
  const firstLine = body.trimStart().split(/[\r\n]/, 1)[0];
  for (const delimiter of [',', ';', '\t']) {
    const names = firstLine.split(delimiter).map((name) => name.replace(/"/g, '').trim().toLowerCase());
    if (!NEEDED.every((name) => names.includes(name))) continue;
    try {
      const records = parseCsv(body, delimiter);
      const header = records.findIndex(({ cells }) => cells.some(({ value }) => value.trim()));
      const columns = new Map();
      records[header].cells.forEach(({ value }, index) => {
        const name = value.trim().toLowerCase();
        if (!columns.has(name)) columns.set(name, index);
      });
      const table = { bom, delimiter, records, header, columns };
      table.monthFirst = monthFirst(records.map((record) => valueOf(table, record, 'date')));
      return table;
    } catch (error) {
      if (!(error instanceof CsvProblem)) throw error;
      throw new Problem(`${error.message} in ${file}. Open the file in a text editor and close the quote. Nothing was changed.`);
    }
  }
  throw new Problem(`The first line of ${file} must name the columns: ${COLUMNS.join(',')} (at least ${NEEDED.join(', ')}). To bring in a list with other names: internship-tracker import <file.csv>`);
}

function fromBytes(bytes, file) {
  const text = bytes ? decode(bytes, file) : '';
  const version = bytes ? createHash('sha256').update(bytes).digest('hex').slice(0, 16) : 'new';
  return { file, exists: bytes !== null, bytes, version, table: parseTable(text, file) };
}

const load = (file) => fromBytes(readBytes(file), file);
const textOf = ({ bom, delimiter, records }) => bom + writeCsv(records, delimiter);

function valueOf(table, record, name) {
  const cell = record.cells[table.columns.get(name) ?? -1];
  return cell ? readValue(cell.value).trim() : '';
}

function toRow(table, record, id, { today, followUpDays }) {
  const row = { id: String(id) };
  for (const name of COLUMNS) row[name] = valueOf(table, record, name);
  const written = row.date;
  row.date = readDay(written, today, table.monthFirst);
  if (written && !row.date) row.dateText = written; // a day that cannot be read is shown, never guessed
  row.statusGroup = statusFrom(row.status) ?? 'other'; // "envoyé" counts as sent, and its cell stays as it is
  row.followUpOn = row.statusGroup === 'sent' && row.date ? addDays(row.date, followUpDays) : null;
  row.due = row.followUpOn !== null && row.followUpOn <= today;
  row.sentCounted = COUNTED_AS_SENT.has(row.statusGroup);
  return row;
}

// Every application, in the order of the file. An empty line is not an application.
function rowsOf({ table }, context) {
  return table.records.flatMap((record, id) => (
    id > table.header && record.cells.some(({ value }) => value.trim()) ? [toRow(table, record, id, context)] : []));
}

// ---- Checking what the student gives ----

const LONGEST = { company: 200, role: 300, location: 200, link: 2000, cv_used: 300, note: 5000 };

function cleanText(value, name) {
  if (typeof value !== 'string') throw new Problem(`"${name}" must be a text.`, name);
  const lines = value.replace(/\r\n?/g, '\n');
  const text = (name === 'note' ? lines : lines.replace(/\s+/g, ' ')).replace(/(?![\n\t])[\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069]/gu, '').trim();
  if (text.length > (LONGEST[name] ?? 100)) throw new Problem(`"${name}" is too long: ${LONGEST[name] ?? 100} characters at most.`, name);
  return text;
}

// Only web and email links. "www.example.com/jobs" is completed, anything else is refused.
function checkLink(text) {
  if (!text) return '';
  let link = text;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/.test(text)) link = `https://${text}`;
  else if (/^[^\s:/@]+@[\w-]+(\.[\w-]+)+$/.test(text)) link = `mailto:${text}`;
  try {
    if (/^(https?:\/\/|mailto:)\S+$/i.test(link) && new URL(link)) return link;
  } catch { /* explained below */ }
  throw new Problem('The link must start with https://, http:// or mailto:', 'link');
}

function checkValue(name, value, today) {
  const text = cleanText(value, name);
  if (name === 'link') return checkLink(text);
  if (name === 'company' && !text) throw new Problem('The name of the company is missing.', 'company');
  if (name === 'status') {
    const status = statusFrom(text);
    if (!status) throw new Problem(`Unknown status: "${text}". Choose one of: ${STATUSES.join(', ')}.`, 'status');
    return status;
  }
  if (name === 'date') {
    const day = parseDay(text, today);
    if (!day) throw new Problem(`This day is not understood: "${text}". Write today, yesterday, 2026-12-23 or 23/12/2026 (day first).`, 'date');
    if (day > today) throw new Problem(`${day} is in the future. Give the day you applied.`, 'date');
    return day;
  }
  return text;
}

// ---- Writing ----

const EDITABLE = COLUMNS.filter((name) => name !== 'score');

// Reads the file, lets "edit" change the table, and writes the result. If another program wrote in the file
// in the meantime, starts again from the new content.
function change(file, edit, { wait = LOCK_WAIT } = {}) {
  const target = realFile(file);
  for (let attempt = 0; attempt < 10; attempt++) {
    const done = withLock(target, wait, (lock) => {
      const loaded = load(target);
      if (!loaded.exists && fs.existsSync(backupOf(target))) {
        throw new Problem(`${target} is missing, but its backup is still there. To bring it back: internship-tracker undo. To start a new list, move ${path.basename(backupOf(target))} to another folder first.`);
      }
      if (loaded.table.header === -1) addHeader(loaded.table);
      if (!loaded.exists) loaded.table.bom = '\uFEFF'; // Excel needs it to show the accents
      const before = loaded.exists ? loaded.bytes : Buffer.from(textOf(loaded.table));
      const result = edit(loaded);
      if (!result.changed) return result;
      const after = Buffer.from(textOf(loaded.table));
      return replace(target, { expected: loaded.bytes, before, after, lock }) ? result : null;
    });
    if (done) return done;
  }
  throw new Problem(`Another program keeps changing ${target}. Nothing was changed. Close it and try again.`);
}

function addHeader(table) {
  table.records = [{ cells: COLUMNS.map((name) => ({ raw: name, value: name })), ending: '\n' }];
  table.header = 0;
  table.columns = new Map(COLUMNS.map((name, index) => [name, index]));
}

function setCell(table, record, name, value) {
  const index = table.columns.get(name);
  if (index === undefined) {
    throw new Problem(`Your file has no column named "${name}". Add ",${name}" at the end of its first line, or leave this value out.`, name);
  }
  while (record.cells.length <= index) record.cells.push({ raw: '', value: '' });
  const raw = encodeValue(value, table.delimiter);
  record.cells[index] = { raw, value: value && parseCsv(raw, table.delimiter)[0].cells[0].value };
}

function append(table, values) {
  const endings = table.records.map(({ ending }) => ending).filter(Boolean);
  const windows = endings.filter((ending) => ending === '\r\n').length;
  const ending = windows * 2 > endings.length ? '\r\n' : endings.find((other) => other !== '\r\n') || '\n';
  const last = table.records[table.records.length - 1];
  if (!last.ending) last.ending = ending;
  const record = { cells: Array.from({ length: table.records[table.header].cells.length }, () => ({ raw: '', value: '' })), ending };
  for (const [name, value] of Object.entries(values)) if (value) setCell(table, record, name, value);
  table.records.push(record);
  return table.records.length - 1;
}

// Adds one application. Throws Duplicate when it is already there, unless "again" is true.
function addTo(loaded, input, { again = false, ...context }) {
  const values = {};
  for (const name of EDITABLE) values[name] = checkValue(name, input[name] ?? { date: 'today', status: 'sent' }[name] ?? '', context.today);
  const rows = rowsOf(loaded, context);
  const matches = rows.filter((row) => sameOffer(row, values));
  if (matches.length && !again) throw new Duplicate(matches);
  const sameCompany = rows.filter((row) => companyKey(row.company) === companyKey(values.company));
  const similar = rows.filter((row) => similarName(row.company, values.company));
  const id = append(loaded.table, values);
  return { changed: true, created: !loaded.exists, sameCompany, similar, row: toRow(loaded.table, loaded.table.records[id], id, context) };
}

function addApplication(file, input, { today, followUpDays = FOLLOW_UP_DAYS, again, wait } = {}) {
  return change(file, (loaded) => addTo(loaded, input, { today, followUpDays, again }), { wait });
}

// Several changes written together, so that one undo cancels them all. "work" receives the tools below. It may run again
// when another program writes in the list at the same moment.
function changeList(file, work, { today, followUpDays = FOLLOW_UP_DAYS, wait } = {}) {
  const context = { today, followUpDays };
  return change(file, (loaded) => {
    const { table } = loaded;
    let changed = false;
    const recordOf = (row) => table.records[Number(row.id)];
    const value = work({
      rows: () => rowsOf(loaded, context),
      written: (row) => ({ status: valueOf(table, recordOf(row), 'status'), date: valueOf(table, recordOf(row), 'date') }),
      add(input, again) { const { row } = addTo(loaded, input, { ...context, again }); changed = true; return row; },
      update(before, changes) { const result = updateIn(loaded, before, changes, context); changed ||= result.changed; return result.row; },
      restore(row, values) { for (const [name, text] of Object.entries(values)) setCell(table, recordOf(row), name, String(text)); changed = true; },
      remove(row) { table.records.splice(Number(row.id), 1); changed = true; },
    });
    return { changed, value };
  }, { wait }).value;
}

// Adds a list that was already checked (see import.cjs). "select" receives the rows of the file and returns what to add.
function addMany(file, select, { today, followUpDays = FOLLOW_UP_DAYS, wait } = {}) {
  return change(file, (loaded) => {
    const added = select(rowsOf(loaded, { today, followUpDays }));
    for (const values of added) append(loaded.table, values);
    return { changed: added.length > 0, added };
  }, { wait });
}

// Changes one application. "pick" receives the rows and the version of the file, and returns the row to change.
// "wanted" is the new values, or a function that makes them from the present row.
function updateApplication(file, pick, wanted, { today, followUpDays = FOLLOW_UP_DAYS, wait } = {}) {
  if (!fs.existsSync(file) && !fs.existsSync(backupOf(realFile(file)))) throw new Problem(`This file does not exist: ${file}`);
  return change(file, (loaded) => {
    const before = pick(rowsOf(loaded, { today, followUpDays }), loaded.version);
    return updateIn(loaded, before, typeof wanted === 'function' ? wanted(before) : wanted, { today, followUpDays });
  }, { wait });
}

function updateIn({ table }, before, changes, context) {
  const values = {};
  for (const name of EDITABLE) {
    // An old value that is not valid may stay, but a new value must be valid.
    if (changes[name] === undefined || changes[name] === before[name] || (name === 'date' && changes.date === before.dateText)) continue;
    values[name] = checkValue(name, changes[name], context.today);
    if (values[name] === before[name] || (name === 'status' && values.status === before.statusGroup)) delete values[name];
  }
  // The day is the day of the application: an offer found on Monday and sent on Thursday was sent on Thursday.
  if (values.status === 'sent' && !before.sentCounted && changes.date === undefined && before.date !== context.today) values.date = context.today;
  const record = table.records[Number(before.id)];
  for (const [name, value] of Object.entries(values)) setCell(table, record, name, value);
  return { changed: Object.keys(values).length > 0, before, row: toRow(table, record, before.id, context) };
}

// Puts the backup back. The present file becomes the backup, so a second undo cancels the first one.
// Throws ChangedOutside when the list was written by someone else since the last change, unless "force" is true.
function undo(file, { today, followUpDays = FOLLOW_UP_DAYS, wait = LOCK_WAIT, force = false } = {}) {
  const target = realFile(file);
  const nothing = () => new Problem('There is nothing to undo: no earlier version of the file was kept.');
  if (!fs.existsSync(backupOf(target))) throw nothing();
  return withLock(target, wait, (lock) => {
    const backup = readBytes(backupOf(target));
    const now = readBytes(target);
    if (!backup || now?.equals(backup)) throw nothing();
    const list = (bytes) => rowsOf(fromBytes(bytes, target), { today, followUpDays });
    const earlier = list(backup);
    let present = [];
    try { present = now ? list(now) : []; } catch { /* the present file is broken: undo is there to repair it */ }
    const rows = { removed: missingFrom(earlier, present), restored: missingFrom(present, earlier) };
    const ours = now ? isOurs(target, now) : true;
    if (!ours && !force) throw new ChangedOutside(ours === false, rows);
    if (!replace(target, { expected: now, before: now || backup, after: backup, lock })) throw new Changed();
    return rows;
  });
}

// The rows of "list" that are not in "others".
function missingFrom(others, list) {
  const key = (row) => JSON.stringify(COLUMNS.map((name) => row[name]));
  const count = new Map();
  for (const row of others) count.set(key(row), (count.get(key(row)) || 0) + 1);
  return list.filter((row) => {
    const left = count.get(key(row)) || 0;
    count.set(key(row), left - 1);
    return left <= 0;
  });
}

module.exports = {
  COLUMNS, STATUSES, FOLLOW_UP_DAYS, Problem, Duplicate, Changed, ChangedOutside,
  statusFrom, cleanText, checkLink, locate, decode, load, rowsOf, addApplication, addMany, updateApplication, changeList, undo,
};
