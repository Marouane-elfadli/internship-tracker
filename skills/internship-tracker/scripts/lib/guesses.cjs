'use strict';
// The applications guessed from emails. They wait in "<list>.mail.json", next to the list. The list changes only after an accept.
// This file holds a company, a role, a day, a short subject and a reason for each guess, never the text of an email.
const { createHash } = require('node:crypto');
const { COLUMNS, Problem, Changed, load, rowsOf, changeList } = require('./applications.cjs');
const { daysBetween } = require('./days.cjs');
const { readMail } = require('./mailbox.cjs');
const { similarRole } = require('./matching.cjs');
const { recognise, worthReading, nearCompany, RANK, DAYS_TOGETHER } = require('./recognise.cjs');
const { readBytes, realFile, withLock, writeAlone } = require('./store.cjs');

const WAIT = 5000;
const REASONS = {
  sentCv: ['You sent this email with your CV.', 'Vous avez envoyé ce mail avec votre CV.'],
  noCv: ['It reads like an application, but no CV is attached.', 'Le texte ressemble à une candidature, mais aucun CV n’est joint.'],
  onlyCv: ['A file is attached, but the text does not clearly say that you apply.', 'Un fichier est joint, mais le texte ne dit pas clairement que vous postulez.'],
  unusual: ['It looks like an application, but the address or the words are unusual.', 'Cela ressemble à une candidature, mais l’adresse ou les mots sont inhabituels.'],
  noCompany: ['The name of the company is not clear.', 'Le nom de l’entreprise n’est pas clair.'],
  otherCompany: ['The subject does not name the same company as the address.', 'L’objet ne nomme pas la même entreprise que l’adresse.'],
  followUp: ['You wrote to follow up. The first email was not found.', 'Vous avez relancé cette entreprise. Le premier mail n’a pas été trouvé.'],
  confirmed: ['An email confirms your application.', 'Un mail confirme votre candidature.'],
  onlyAnswer: ['An answer was found, but not your application.', 'Une réponse a été trouvée, mais pas votre candidature.'],
  refused: ['They write that they will not go further.', 'Ils écrivent qu’ils ne donnent pas suite.'],
  accepted: ['It reads like an offer. Read the email to be certain.', 'Cela ressemble à une offre. Lisez le mail pour en être certain.'],
  interview: ['They propose an interview or a call.', 'Ils proposent un entretien ou un appel.'],
  test: ['They ask you to take a test.', 'Ils vous demandent de passer un test.'],
  answered: ['Someone answered your email.', 'Quelqu’un a répondu à votre mail.'],
  unclear: ['The words can mean several things. Read the email.', 'Les mots peuvent dire plusieurs choses. Lisez le mail.'],
  several: ['You applied there more than once. Check which one it is.', 'Vous y avez postulé plusieurs fois. Vérifiez laquelle.'],
  otherRow: ['Your list already has another application to this company.', 'Votre liste contient déjà une autre candidature à cette entreprise.'],
  notSent: ['Your list does not say that it was sent, but an email shows it.', 'Votre liste ne dit pas qu’elle est envoyée, mais un mail le montre.'],
};
const NOT_SENT = new Set(['found', 'prepared', 'approved']);

// ---- The file of guesses ----

const guessesFile = (list) => `${realFile(list).replace(/\.csv$/i, '')}.mail.json`;

function readStore(file) {
  const bytes = readBytes(file);
  if (!bytes) return { scannedAt: null, from: '', to: '', next: 1, items: [] };
  const text = (value) => (typeof value === 'string' ? value : '');
  try {
    const store = JSON.parse(bytes.toString('utf8'));
    const items = store.items.map((item) => ({
      ...item, id: text(item.id), number: Number(item.number), company: text(item.company), role: text(item.role), day: text(item.day), subject: text(item.subject),
      evidence: item.evidence.map(String), done: { ...item.done }, dismissed: { ...item.dismissed },
    }));
    return { scannedAt: store.scannedAt || null, from: text(store.from), to: text(store.to), next: Number(store.next) || items.length + 1, items };
  } catch {
    throw new Problem(`The file of guesses cannot be read: ${file}. Move it away and search your mail again. Your list is not touched.`);
  }
}

const save = (file, store, lock) => writeAlone(file, Buffer.from(`${JSON.stringify(store, null, 1)}\n`), lock);

// ---- The guesses, next to the present list ----

const keyOf = (row) => createHash('sha256').update(JSON.stringify(COLUMNS.map((name) => row[name]))).digest('hex').slice(0, 16);
const apart = (a, b) => (a && b ? Math.abs(daysBetween(a, b)) : 0);

// Which line of the list is this application? One line is one application only.
function findRows(items, rows) {
  const found = new Map();
  const taken = new Set();
  const pass = (certain, accepts) => {
    for (const item of items) {
      if (found.has(item) || !item.company) continue;
      const day = item.day || item.answer?.day || '';
      const possible = rows.filter((row) => !taken.has(row) && accepts(item, row))
        .sort((a, b) => Number(b.sentCounted) - Number(a.sentCounted) || (a.date ? apart(a.date, day) : 9999) - (b.date ? apart(b.date, day) : 9999));
      if (!possible.length) continue;
      found.set(item, { row: possible[0], certain: certain && possible.length === 1 });
      taken.add(possible[0]);
    }
  };
  const same = (item, row) => nearCompany(item.company, row.company) === 2;
  pass(true, (item, row) => [item.done.new, item.done.status].some((done) => done?.key === keyOf(row)));
  pass(true, (item, row) => same(item, row) && item.role && row.role && similarRole(item.role, row.role));
  pass(true, (item, row) => same(item, row) && (!item.role || !row.role) && apart(item.day, row.date) <= DAYS_TOGETHER);
  pass(false, (item, row) => nearCompany(item.company, row.company) === 1 && similarRole(item.role, row.role) && apart(item.day, row.date) <= 10);
  pass(false, (item, row) => item.done.new && same(item, row)); // accepted, then changed by the student
  return found;
}

// What the list does not say yet about an application it already has, or null.
function changeFor(item, { row, certain }) {
  const { answer } = item;
  if (!row.sentCounted) {
    if (!answer && !item.day) return null;
    return { status: answer?.status || 'sent', date: item.day || answer.day, sure: certain && NOT_SENT.has(row.statusGroup) && item.sure && (!answer || answer.sure), why: answer && !answer.sure ? answer.why : 'notSent', subject: item.subject };
  }
  if (!answer || RANK[answer.status] <= RANK[row.statusGroup] || (row.date && row.date > answer.day)) return null;
  return { status: answer.status, date: answer.day, sure: certain && answer.sure, why: certain || !answer.sure ? answer.why : 'several', subject: answer.subject };
}

function guessesOf(store, rows) {
  const found = findRows(store.items, rows);
  const guesses = [];
  for (const item of store.items) {
    const { answer, done, dismissed } = item;
    const match = found.get(item);
    const show = (kind, state, { date, status, sure, why, subject }) => {
      const [en, fr] = REASONS[why] || ['', ''];
      const row = kind === 'status' || state === 'accepted' ? match?.row : undefined;
      guesses.push({
        id: kind === 'new' ? item.id : `${item.id}-s`, number: item.number, kind, sure: sure === true, date, company: item.company || match?.row.company || '', role: item.role, status, reason: { en, fr }, subject,
        ...(row ? { rowId: row.id, row } : {}), state,
      });
    };
    if (!match || done.new) {
      const others = !match && rows.some((row) => nearCompany(row.company, item.company));
      const why = others ? 'otherRow' : !item.sure || !answer ? item.why : answer.why;
      show('new', match ? 'accepted' : dismissed.new ? 'dismissed' : 'open', {
        date: item.day, status: answer?.status || 'sent', sure: item.sure && !others && Boolean(item.day && item.company) && (!answer || answer.sure), why, subject: item.subject,
      });
    }
    if (!match || dismissed.new) continue;
    const change = changeFor(item, match);
    if (change && dismissed.status !== change.status) show('status', 'open', change);
    else if (done.status) show('status', 'accepted', { ...done.status, sure: false });
    else if (change && !done.new) show('status', 'dismissed', change);
  }
  const open = (kind) => guesses.filter((guess) => guess.kind === kind && guess.state === 'open').length;
  const applications = store.items.filter((item) => found.has(item) || !item.dismissed.new);
  return { guesses, counted: { applications: applications.length, known: applications.filter((item) => found.has(item)).length, missing: open('new'), answers: open('status') } };
}

function readGuesses(list, context) {
  const store = readStore(guessesFile(list));
  const { guesses, counted } = guessesOf(store, rowsOf(load(list), context));
  return { scannedAt: store.scannedAt, from: store.from, to: store.to, counted, guesses };
}

// ---- A new search ----

// A short text cut from a long one keeps the long one in memory: this makes a real copy.
const copy = (text) => Buffer.from(text).toString();

function merge(store, { items, returned }, today) {
  store.items = store.items.filter((item) => item.done.new || !returned.includes(item.id));
  for (const item of items) {
    if (item.day > today) Object.assign(item, { day: '', sure: false });
    const seen = store.items.find((old) => old.evidence.some((one) => item.evidence.includes(one)));
    const old = seen || store.items.find((other) => item.company && nearCompany(other.company, item.company) === 2 && similarRole(other.role, item.role) && apart(other.day, item.day) <= DAYS_TOGETHER);
    if (!old) {
      store.items.push({ ...item, number: store.next, done: {}, dismissed: {} });
      store.next += 1;
      continue;
    }
    // What the student accepted or set aside keeps the words they saw.
    if (!old.done.new && !old.dismissed.new && item.day && (!old.day || (seen && item.day <= old.day))) {
      const { company, role, day, sure, why, subject } = item;
      Object.assign(old, { company: company || old.company, role: role || old.role, day, sure, why, subject });
    }
    old.evidence = [...new Set([...old.evidence, ...item.evidence])].slice(0, 50);
    if (item.answer && (!old.answer || RANK[item.answer.status] > RANK[old.answer.status])) old.answer = item.answer;
  }
}

function scanMail(list, source, { since = '', me = [] }, context) {
  const reader = readMail(source, { me });
  const kept = [];
  let [read, from, to] = [0, '', ''];
  for (const mail of reader.mails) {
    if (since && mail.day && mail.day < since) continue;
    read += 1;
    if (mail.day && mail.day <= context.today) {
      if (!from || mail.day < from) from = mail.day;
      if (mail.day > to) to = mail.day;
    }
    if (worthReading(mail)) kept.push({ ...mail, subject: copy(mail.subject), text: copy(mail.text) });
  }
  const file = guessesFile(list);
  return withLock(file, WAIT, (lock) => {
    const store = readStore(file);
    const rows = rowsOf(load(list), context);
    const isKnown = (company) => [...rows, ...store.items].some((one) => nearCompany(one.company, company));
    const found = recognise(kept, reader.me(), isKnown);
    merge(store, found, context.today);
    store.from = store.from && store.from < from ? store.from : from || store.from;
    store.to = to > store.to ? to : store.to;
    store.scannedAt = new Date().toISOString();
    save(file, store, lock);
    return { read, me: reader.me(), returned: found.returned.length, ...readGuesses(list, context) };
  });
}

// ---- What the student decides ----

function accept(item, guess, fields, tools) {
  const status = fields.status || guess.status;
  let row;
  if (guess.kind === 'new') {
    const { company, role, day } = item;
    const input = { company: fields.company ?? guess.company, role: fields.role ?? guess.role, date: fields.date ?? guess.date, status };
    if (!input.date) throw new Problem('The email does not say on which day you applied. Give the day.', 'date');
    row = tools.add(input, fields.again === true);
    item.done.new = { key: keyOf(row), from: { company, role, day } };
    Object.assign(item, { company: row.company, role: row.role, day: row.date });
  } else {
    const before = guess.row;
    const was = tools.written(before);
    // The day in the list is the day of the application, not the day of the answer.
    const date = before.sentCounted ? undefined : fields.date || item.day || before.date || undefined;
    row = tools.update(before, { status, date });
    item.done.status = { key: keyOf(row), was, status: row.statusGroup, date: guess.date, why: '', subject: guess.subject };
  }
  // The student knows better than the email: the same change is not proposed again.
  const wanted = item.answer?.status || 'sent';
  if (row.statusGroup !== wanted) item.dismissed.status = wanted;
  return row;
}

function reopen(item, guess, tools) {
  const kind = guess.kind;
  if (guess.state === 'dismissed') { delete item.dismissed[kind]; return; }
  const done = item.done[kind];
  const row = tools.rows().find((one) => keyOf(one) === done.key);
  if (!row) throw new Changed();
  if (kind === 'new') {
    tools.remove(row);
    Object.assign(item, done.from);
  } else tools.restore(row, done.was);
  delete item.done[kind];
  delete item.dismissed.status;
}

// "choose" gives the guesses to work on. With "keepGoing", a guess that cannot be accepted is left open and told.
function decide(list, choose, action, fields, context, keepGoing = false) {
  const file = guessesFile(list);
  return withLock(file, WAIT, (lock) => {
    const present = readStore(file);
    const { store, results } = changeList(list, (tools) => {
      const store = structuredClone(present); // this may run again, when another program writes in the list
      const chosen = choose(guessesOf(store, tools.rows()).guesses);
      const results = chosen.map((guess) => {
        const item = store.items.find(({ number }) => number === guess.number);
        try {
          if ((guess.state === 'open') !== (action !== 'reopen')) throw new Changed();
          if (action === 'accept') return { guess, row: accept(item, guess, fields, tools) };
          if (action === 'dismiss') item.dismissed[guess.kind] = guess.kind === 'new' ? true : guess.status;
          else reopen(item, guess, tools);
          return { guess };
        } catch (error) {
          if (keepGoing && (error instanceof Problem || error.matches)) return { guess, error };
          throw error;
        }
      });
      return { store, results };
    }, context);
    if (results.some(({ error }) => !error)) save(file, store, lock);
    return results;
  });
}

// One guess, for the page. Gives { guess, row }, or null when there is no such guess.
function decideOne(list, id, { action, ...fields }, context) {
  if (!['accept', 'dismiss', 'reopen'].includes(action)) throw new Problem('The action must be accept, dismiss or reopen.', 'action');
  const [result] = decide(list, (guesses) => guesses.filter((guess) => guess.id === id), action, fields, context);
  if (!result) return null;
  const guess = readGuesses(list, context).guesses.find((one) => one.id === id) || { ...result.guess, state: { accept: 'accepted', dismiss: 'dismissed', reopen: 'open' }[action] };
  return { guess, row: result.row };
}

// An answer, or any other change of a line of the list, is never accepted in a group: a wrong one would hide a real answer.
const isAnswer = (guess) => guess.kind === 'status' || guess.status !== 'sent';
const acceptSure = (list, context) => decide(list, (guesses) => guesses.filter((guess) => guess.sure && guess.state === 'open' && !isAnswer(guess)), 'accept', {}, context, true);

module.exports = { guessesFile, readGuesses, scanMail, decide, decideOne, acceptSure, isAnswer };
