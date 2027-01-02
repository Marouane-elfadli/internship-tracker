'use strict';
// Is it the same company? Is it the same offer?

const COUNTRIES = new Map([['maroc', 'maroc'], ['morocco', 'maroc'], ['france', 'france']]);
const ENDINGS = new Set(['sarl', 'sa', 'sas', 'ltd', 'inc', 'group', 'groupe', ...COUNTRIES.keys()]);
const LETTERS = { œ: 'oe', æ: 'ae', ß: 'ss', ø: 'o', ł: 'l' };

// Lower case, no accents, no punctuation. "S.A.R.L." becomes "sarl".
function words(text) {
  return String(text ?? '').toLowerCase().replace(/[œæßøł]/g, (letter) => LETTERS[letter])
    .normalize('NFKD').replace(/[\p{M}.'’]/gu, '')
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

function companyKey(name) {
  const parts = words(name);
  while (parts.length > 1 && ENDINGS.has(parts[parts.length - 1])) parts.pop();
  return parts.join('') || String(name ?? '').trim().toLowerCase();
}

// "Capgemini Maroc" and "Capgemini France" have one key, but not one country.
function countryOf(name) {
  const parts = words(name);
  const found = [];
  while (parts.length > 1 && ENDINGS.has(parts[parts.length - 1])) found.push(COUNTRIES.get(parts.pop()));
  return found.find(Boolean) || '';
}

// Words that do not say what the job is.
const EMPTY_WORDS = new Set(('intern interns internship internships stage stagiaire stages pfe pfa trainee alternance alternant apprentice summer winter spring autumn fall '
  + 'ete hiver remote hybrid teletravail distance fin etudes h f m w d x e en de des du la le les l et a au the of in for and or with un une an').split(' '));
const roleWords = (role) => new Set(words(role).filter((word) => !EMPTY_WORDS.has(word) && !/^\d+$/.test(word)).map((word) => word.slice(0, 5)));

// "Data Engineer" and "Data Engineering internship" are one role. A role that says nothing can be any role.
function similarRole(a, b) {
  const [one, two] = [roleWords(a), roleWords(b)];
  if (!one.size || !two.size) return true;
  const common = [...one].filter((word) => two.has(word)).length;
  return common / (one.size + two.size - common) >= 0.6;
}

const TRACKING = /^(utm_\w+|ref|refid|src|source|gh_src|trk|trackingid|fbclid|gclid|lever-source)$/i;

// The part of a link that names the offer, or '' when the link does not name one (a home page, an email, a word).
function offerLink(link) {
  let url;
  try { url = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`); } catch { return ''; }
  if (/^[a-z][a-z\d+-]*:(?!\/\/|\d)/i.test(link) || !url.hostname.includes('.')) return '';
  for (const name of [...url.searchParams.keys()]) if (TRACKING.test(name)) url.searchParams.delete(name);
  const place = url.pathname.replace(/\/+$/, '') + url.search;
  return place ? url.host.replace(/^www\./, '') + place : '';
}

function sameLink(a, b) {
  const link = offerLink(a.link || '');
  return link !== '' && link === offerLink(b.link || '');
}

// Perhaps the same offer: enough to warn someone who adds one application.
const sameOffer = (a, b) => companyKey(a.company) === companyKey(b.company) && (sameLink(a, b) || similarRole(a.role, b.role));

// Certainly the same offer: enough to leave a line out. "Stage PFE" is then not any role, and another country is another company.
function surelySameOffer(a, b) {
  if (companyKey(a.company) !== companyKey(b.company)) return false;
  if (sameLink(a, b)) return true;
  if (countryOf(a.company) !== countryOf(b.company)) return false;
  return words(a.role).join(' ') === words(b.role).join(' ') || (roleWords(a.role).size > 0 && roleWords(b.role).size > 0 && similarRole(a.role, b.role));
}

function findCompany(rows, query) {
  const wanted = companyKey(query);
  const exact = rows.filter(({ company }) => companyKey(company) === wanted);
  const part = words(query).join('');
  const partial = part ? rows.filter((row) => !exact.includes(row) && words(row.company).join('').includes(part)) : [];
  return { exact, partial };
}

// "Blue Lantern" and "Blue Lantern Morocco Cyber Center": perhaps one company, perhaps not.
function similarName(a, b) {
  if (companyKey(a) === companyKey(b)) return false;
  const [short, long] = [words(a), words(b)].sort((one, two) => one.length - two.length);
  return short.length > 0 && short.join('').length > 2 && short.every((word, index) => word === long[index]);
}

// How many letters to add, remove, change or swap to go from one word to the other.
function distance(a, b) {
  const table = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) table[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      table[i][j] = Math.min(table[i - 1][j] + 1, table[i][j - 1] + 1, table[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) table[i][j] = Math.min(table[i][j], table[i - 2][j - 2] + 1);
    }
  }
  return table[a.length][b.length];
}

function closeNames(rows, query) {
  const wanted = companyKey(query).slice(0, 60);
  const allowed = wanted.length < 4 ? 0 : wanted.length < 8 ? 1 : 2;
  const names = new Map(rows.map(({ company }) => [companyKey(company).slice(0, 60), company]));
  return [...names].filter(([key]) => distance(key, wanted) <= allowed).map(([, name]) => name).slice(0, 5);
}

module.exports = { words, companyKey, countryOf, roleWords, similarRole, sameOffer, surelySameOffer, similarName, findCompany, closeNames };
