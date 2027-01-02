'use strict';
// Reads a list the student already has: any usual column names, in French or English, from any spreadsheet.
const { CsvProblem, parseCsv, readValue } = require('./csv.cjs');
const { readDays } = require('./days.cjs');
const { words, companyKey, countryOf, surelySameOffer } = require('./matching.cjs');
const { COLUMNS, Problem, statusFrom, decode, cleanText, checkLink } = require('./applications.cjs');
const { decodeAs } = require('./western.cjs');

// The usual names of each column, without accents or punctuation.
const NAMES = {
  company: ['company', 'company name', 'entreprise', 'nom entreprise', 'nom de lentreprise', 'societe', 'employer', 'employeur', 'organisation', 'organization', 'organisme'],
  date: ['date', 'date applied', 'applied on', 'applied', 'application date', 'date of application', 'date sent', 'sent on', 'date de candidature', 'date candidature', 'date denvoi', 'date envoi', 'envoye le', 'postule le'],
  role: ['role', 'position', 'poste', 'title', 'job title', 'job', 'intitule', 'intitule du poste', 'offre', 'offer', 'sujet', 'mission', 'internship', 'stage'],
  location: ['location', 'city', 'place', 'lieu', 'ville', 'localisation'],
  link: ['link', 'url', 'job link', 'lien', 'lien offre', 'lien de loffre', 'website', 'site'],
  score: ['score'],
  status: ['status', 'statut', 'etat', 'state', 'result', 'resultat'],
  cv_used: ['cv used', 'cv', 'resume', 'cv utilise', 'version cv'],
  note: ['note', 'notes', 'comment', 'comments', 'commentaire', 'commentaires', 'remarque', 'remarques', 'observations', 'details'],
};

const PHRASES = new Map(Object.entries({
  sent: ['candidature envoyee', 'submitted', 'waiting', 'pending', 'en attente', 'no answer', 'no response', 'sans reponse', 'pas de reponse'],
  found: ['to apply', 'a postuler', 'wishlist', 'saved'],
  prepared: ['draft', 'brouillon', 'en preparation'],
  refused: ['negative', 'negatif', 'declined'],
  accepted: ['hired', 'embauche', 'offer received'],
}).flatMap(([status, phrases]) => phrases.map((phrase) => [phrase, status])));

const plain = (text) => words(text).join(' ');

// Older versions of Excel do not write UTF-8.
function toText(bytes, file) {
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes);
  try { return decode(bytes, file).replace(/^\uFEFF/, ''); } catch (error) {
    if (bytes.includes(0) || bytes.subarray(0, 2).toString('latin1') === 'PK') throw error;
    return decodeAs('windows-1252', bytes);
  }
}

function toCells(text, file) {
  const firstLine = text.trimStart().split(/[\r\n]/, 1)[0];
  const count = (mark) => firstLine.split(mark).length;
  const delimiter = [',', ';', '\t'].reduce((best, mark) => (count(mark) > count(best) ? mark : best));
  try {
    return parseCsv(text, delimiter).map(({ cells }) => cells.map(({ value }) => readValue(value).trim())).filter((cells) => cells.some(Boolean));
  } catch (error) {
    if (error instanceof CsvProblem) throw new Problem(`${error.message} in ${file}.`);
    throw error;
  }
}

// { entries, columns: which name was used for what, leftOut, noDay, noStatus }
function readList(bytes, file, { today, status }) {
  const [titles = [], ...lines] = toCells(toText(bytes, file), file);
  const places = new Map();
  for (const name of COLUMNS) {
    for (const known of NAMES[name]) {
      const index = titles.findIndex((title) => plain(title) === known);
      if (index !== -1) { places.set(name, index); break; }
    }
  }
  if (!places.has('company')) {
    throw new Problem(`No column for the company was found in ${file}. ${titles.length ? `Its columns are: ${titles.join(', ')}. ` : ''}Rename the right one to "company" and try again.`);
  }

  const cell = (line, name) => line[places.get(name) ?? -1] || '';
  const days = readDays(lines.map((line) => cell(line, 'date')), today).map((day) => (day > today ? '' : day));
  let [noDay, noStatus] = [0, 0];
  const entries = lines.flatMap((line, index) => {
    if (!cell(line, 'company')) return [];
    const entry = {};
    for (const name of COLUMNS) {
      try { entry[name] = cleanText(cell(line, name), name); } catch (error) { throw new Problem(`${cell(line, 'company').slice(0, 60)}: ${error.message}`); }
    }
    if (!days[index]) {
      noDay += 1;
      const old = entry.date && `day in the old list: ${entry.date}`;
      if (old) entry.note = entry.note ? `${entry.note} (${old})` : old;
    }
    entry.date = days[index];
    if (!entry.status) noStatus += 1;
    entry.status = entry.status ? statusFrom(entry.status) || PHRASES.get(plain(entry.status)) || entry.status : status;
    try { entry.link = checkLink(entry.link); } catch { /* a word such as "LinkedIn" stays a word */ }
    return [entry];
  });
  return {
    entries, noDay, noStatus,
    columns: Object.fromEntries([...places].map(([name, index]) => [name, titles[index]])),
    leftOut: titles.filter((title, index) => title && ![...places.values()].includes(index)),
  };
}

// What to add: not what is already in the file, and not the same line twice.
function choose(entries, rows) {
  const known = new Map();
  for (const row of rows) known.set(companyKey(row.company), [...(known.get(companyKey(row.company)) || []), row]);
  const seen = new Set();
  const [added, already] = [[], []];
  for (const entry of entries) {
    const line = JSON.stringify([companyKey(entry.company), countryOf(entry.company), entry.role, entry.date, entry.link]);
    const isKnown = seen.has(line) || (known.get(companyKey(entry.company)) || []).some((row) => surelySameOffer(row, entry));
    seen.add(line);
    (isKnown ? already : added).push(entry);
  }
  return { added, already };
}

module.exports = { readList, choose };
