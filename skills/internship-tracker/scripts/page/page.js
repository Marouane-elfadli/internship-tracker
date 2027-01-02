'use strict';
// The page of Internship Tracker. No library, no outside address.
// Rows come from a file: every value is written with textContent, never as HTML.
(() => {

// ---------- Words ----------

const STATUSES = ['found', 'prepared', 'approved', 'sent', 'answered', 'interview', 'refused', 'accepted', 'skipped'];
const REPLIED = ['answered', 'interview', 'refused', 'accepted'];
const one = (n, single, many) => (n === 1 ? single : many);
const un = (n, single, many) => (n < 2 ? single : many);

const WORDS = {
  en: {
    locale: 'en-GB',
    skip: 'Go to the calendar', language: 'Language', searchLabel: 'Search your applications', searchHint: 'Which company?', loading: 'Reading your list',
    sent: n => (n ? `${num(n)} ${one(n, 'application', 'applications')} sent` : 'No application sent yet'),
    replies: (a, i) => (!a ? 'No answer yet.' : `${num(a)} ${one(a, 'answer', 'answers')}${i ? `, including ${num(i)} ${one(i, 'interview', 'interviews')}` : ''}.`),
    waiting: n => `${num(n)} still waiting.`, dueLink: n => `${num(n)} to follow up`,
    firstTitle: 'Write down your first application', firstText: 'The company, the role and the day. From then on, this page remembers which internship you applied to, and when.',
    addTitle: 'Add an application', iApplied: 'I applied to', forRole: 'for', onDay: 'on', iAppliedFull: 'I applied to: company', forRoleFull: 'for: role', onDayFull: 'on: day of the application',
    company: 'company', role: 'role', more: 'More details', less: 'Fewer details', add: 'Add', adding: 'Adding',
    f_company: 'Company', f_role: 'Role', f_date: 'Day', f_status: 'Status', f_location: 'Place', f_link: 'Link of the offer', f_cv_used: 'CV used', f_note: 'Note',
    notToday: d => `Will be written on ${d}, not today.`, useToday: 'Use today', known: (r, d) => `Already in your list: ${r}${d ? `, ${d}` : ', no date'}.`, see: 'See it',
    twice: 'You already applied there', twiceText: 'This application is already in your list:', addAnyway: 'Add anyway', leave: 'Leave it',
    prevMonth: 'Previous month', nextMonth: 'Next month', backToToday: 'Back to today', monthsNav: 'Months', years: 'Years', today: 'Today',
    dayLabel: (d, n, more) => `${d}, ${n ? `${num(n)} ${one(n, 'application', 'applications')}` : 'no application'}${more ? `, ${num(more)} not sent` : ''}`,
    monthLabel: (m, n) => `${m}, ${num(n)} ${one(n, 'application', 'applications')}`,
    stroke: 'One stroke is one application sent.', strokeFound: 'One stroke is one application that matches your search.', dot: 'A dot is an offer not sent yet.', full: 'On a full day, trust the number.', noDateLink: n => `${num(n)} without a date`,
    lists: 'Lists', tabDay: 'Day', tabDue: 'To follow up', tabAll: 'All',
    noDate: 'Without a date', noDateHelp: 'Open one with Edit to give it a day.',
    daySent: n => `${num(n)} sent`, dayNot: n => `${num(n)} not sent`,
    dayEmpty: 'Nothing was sent on this day.', todayEmpty: 'Nothing sent today, for now.', lastDay: 'The last ones went out on', dayFuture: 'This day is still to come.', addHere: 'Add an application for this day',
    dueTitle: 'To follow up', dueHelp: n => `Sent ${num(n)} days ago or more, and still no answer.`, dueEmpty: 'Nobody to write to again for now.', dueNext: (c, d) => `Next one: ${c}, on ${d}.`,
    sentOn: (d, n) => `Sent on ${d}, ${num(n)} ${one(n, 'day', 'days')} ago`,
    allTitle: 'All applications', found: (n, q) => `${num(n)} ${one(n, 'result', 'results')} for “${q}”`, nothing: q => `Nothing in your list matches “${q}”.`, nothingFilter: 'Nothing in your list has this status.',
    only: (a, b) => `${num(a)} of ${num(b)} shown, because of your search.`, clear: 'Show everything', showMore: (n, left) => `Show ${num(n)} more (${num(left)} left)`, filters: 'Status', everything: 'All',
    offer: 'Open the offer', write: 'Write an email', edit: 'Edit', save: 'Save', saving: 'Saving', cancel: 'Cancel', statusOf: c => `Status of ${c}`, editOf: c => `Edit ${c}`, cv: 'CV', score: 'Score', noCompany: 'No company name', noStatus: 'no status',
    added: (c, d) => `Written down: ${c}${d ? `, ${d}` : ''}.`, nowIs: (c, s) => `${c}: ${s}.`, nowSent: (c, d) => `${c}: sent today, ${d}.`, saved: c => `${c}: changes saved.`, undo: 'Undo', undone: 'Put back as before.',
    stopped: 'The tracker has stopped. Your list is safe in its file. Start it again in your terminal:', stoppedCommand: 'internship-tracker', retry: 'Try again', back: 'The tracker is running again.',
    changed: 'Another program changed the file. The list is now up to date: please make your change again.', badFile: 'The list could not be read.', reload: 'Reload the page', badToken: 'The tracker was restarted. Reload the page, then try again.',
    notSaved: 'Not saved: the tracker has stopped. What you typed stays here.', failed: 'This could not be saved.',
    stepHint: 'Enter saves, Escape goes back.', draft: c => `Not saved yet: ${c}`, saveFirst: 'Save these changes or cancel them first.', undoLate: 'This line was changed in the meantime: it stays as it is.',
    fileMoved: 'Another program changed the file. What you typed is still here: save it again.', lineMoved: 'Another program changed this line. What you typed is still here: check it, then save.', lineGone: 'This line is no longer in your file. What you typed is still here: copy what you need, then cancel.',
    e_company: 'Write the name of the company.', e_date: 'Give the day you applied. It cannot be in the future.', e_link: 'The link must start with https://, http:// or mailto:.',
    tabMail: 'Mail', mailLink: n => `In your mail: ${num(n)} to check`, mailLook: 'Look in your mail',
    mailFind: 'Find your applications in your mail', mailIntro: 'The emails you sent, and the confirmations you received, say where you applied and on which day. What is found is shown here as guesses, and nothing enters your list before you accept it.',
    withClaude: 'With Claude', withClaudeText: 'Say this in Claude Code. Claude then reads those emails to find your applications. It never sends, moves or deletes one.', withClaudeWords: 'check my Gmail',
    withFile: 'On this computer only', withFileText: ['Download your mail with ', ' (choose Mail only), then type this in your terminal, with the name of your file. The emails stay on this computer.'], withFileCommand: 'internship-tracker mail my-mail.mbox',
    quote: text => `“${text}”`,
    copy: 'Copy', copied: 'Copied', mailAgain: 'Look in your mail again',
    mailAbout: n => (n ? `About ${num(n)} ${one(n, 'application', 'applications')} in your mail` : 'No application found in your mail'), mailKnown: n => `${num(n)} already in your list.`, mailDates: (a, b) => `Emails from ${a} to ${b}.`,
    mailGuess: 'These are guesses. Nothing enters your list before you accept it.', mailDone: 'Nothing left to check.', mailBad: 'The guesses could not be read.',
    answersLeft: n => `${num(n)} ${one(n, 'answer to check.', 'answers to check, one by one.')}`, acceptSure: n => `Accept the ${num(n)} sure applications`, accepting: 'Accepting', sureDone: (n, left) => `${num(n)} accepted${left ? `, ${num(left)} left for you to check` : ''}.`,
    answersHead: n => `${num(n)} ${one(n, 'answer', 'answers')} to an application in your list`, missingHead: n => `${num(n)} not in your list yet`,
    sure: 'Sure', maybe: 'Maybe', noRole: 'role not stated', dayUnknown: 'day not stated', nowStatus: (a, b) => [`${a}, `, `now ${b}`], emailOf: d => `Email of ${d}`, appliedOn: d => `Sent on ${d}`,
    accept: 'Accept', acceptOf: c => `Accept: ${c}`, notOne: 'Not an application', notAnswer: 'Not an answer', dismissed: c => `Set aside: ${c}.`, mailTwice: r => `Already in your list: ${r}.`,
    checked: n => `Already checked: ${num(n)}`, wasAccepted: 'accepted', wasDismissed: 'set aside', putBack: 'Put back', putBackOf: c => `Put back: ${c}`,
    file: 'Everything stays on this computer, in', import: 'Do you already have a list in Excel? Save it as CSV, then type this in your terminal:', importCommand: 'internship-tracker import my-list.csv',
    s_found: 'Found', s_prepared: 'Prepared', s_approved: 'Approved', s_sent: 'Sent', s_answered: 'Answered', s_interview: 'Interview', s_refused: 'Refused', s_accepted: 'Accepted', s_skipped: 'Skipped', s_other: 'Other',
  },
  fr: {
    locale: 'fr-FR',
    skip: 'Aller au calendrier', language: 'Langue', searchLabel: 'Chercher dans vos candidatures', searchHint: 'Quelle entreprise ?', loading: 'Lecture de votre liste',
    sent: n => (n ? `${num(n)} ${un(n, 'candidature envoyée', 'candidatures envoyées')}` : 'Aucune candidature envoyée'),
    replies: (a, i) => (!a ? 'Pas encore de réponse.' : `${num(a)} ${un(a, 'réponse', 'réponses')}${i ? `, dont ${num(i)} ${un(i, 'entretien', 'entretiens')}` : ''}.`),
    waiting: n => `${num(n)} en attente.`, dueLink: n => `${num(n)} à relancer`,
    firstTitle: 'Notez votre première candidature', firstText: 'L’entreprise, le poste et le jour. Ensuite, cette page se souvient à quel stage vous avez postulé, et quand.',
    addTitle: 'Ajouter une candidature', iApplied: 'J’ai postulé chez', forRole: 'pour', onDay: 'le', iAppliedFull: 'J’ai postulé chez : entreprise', forRoleFull: 'pour : poste', onDayFull: 'le : jour de la candidature',
    company: 'entreprise', role: 'poste', more: 'Plus de détails', less: 'Moins de détails', add: 'Ajouter', adding: 'Ajout',
    f_company: 'Entreprise', f_role: 'Poste', f_date: 'Jour', f_status: 'Statut', f_location: 'Lieu', f_link: 'Lien de l’offre', f_cv_used: 'CV utilisé', f_note: 'Note',
    notToday: d => `Sera notée au ${d}, pas à aujourd’hui.`, useToday: 'Mettre aujourd’hui', known: (r, d) => `Déjà dans votre liste : ${r}${d ? `, ${d}` : ', sans date'}.`, see: 'La voir',
    twice: 'Vous avez déjà postulé', twiceText: 'Cette candidature est déjà dans votre liste :', addAnyway: 'Ajouter quand même', leave: 'Laisser',
    prevMonth: 'Mois précédent', nextMonth: 'Mois suivant', backToToday: 'Revenir à aujourd’hui', monthsNav: 'Mois', years: 'Années', today: 'Aujourd’hui',
    dayLabel: (d, n, more) => `${d}, ${n ? `${num(n)} ${un(n, 'candidature', 'candidatures')}` : 'aucune candidature'}${more ? `, ${num(more)} non ${un(more, 'envoyée', 'envoyées')}` : ''}`,
    monthLabel: (m, n) => `${m}, ${num(n)} ${un(n, 'candidature', 'candidatures')}`,
    stroke: 'Un trait, c’est une candidature envoyée.', strokeFound: 'Un trait, c’est une candidature qui correspond à votre recherche.', dot: 'Un point, c’est une offre pas encore envoyée.', full: 'Un jour chargé, fiez-vous au nombre.', noDateLink: n => `${num(n)} sans date`,
    lists: 'Listes', tabDay: 'Jour', tabDue: 'À relancer', tabAll: 'Toutes',
    noDate: 'Sans date', noDateHelp: 'Ouvrez-en une avec Modifier pour lui donner un jour.',
    daySent: n => `${num(n)} ${un(n, 'envoyée', 'envoyées')}`, dayNot: n => `${num(n)} non ${un(n, 'envoyée', 'envoyées')}`,
    dayEmpty: 'Rien n’a été envoyé ce jour-là.', todayEmpty: 'Rien d’envoyé aujourd’hui, pour l’instant.', lastDay: 'Les dernières sont parties le', dayFuture: 'Ce jour n’est pas encore arrivé.', addHere: 'Ajouter une candidature à ce jour',
    dueTitle: 'À relancer', dueHelp: n => `Envoyées il y a ${num(n)} jours ou plus, toujours sans réponse.`, dueEmpty: 'Personne à relancer pour l’instant.', dueNext: (c, d) => `La prochaine : ${c}, le ${d}.`,
    sentOn: (d, n) => `Envoyée le ${d}, il y a ${num(n)} ${un(n, 'jour', 'jours')}`,
    allTitle: 'Toutes les candidatures', found: (n, q) => `${num(n)} ${un(n, 'résultat', 'résultats')} pour « ${q} »`, nothing: q => `Rien dans votre liste ne correspond à « ${q} ».`, nothingFilter: 'Aucune candidature n’a ce statut.',
    only: (a, b) => `${num(a)} sur ${num(b)} ${un(a, 'affichée', 'affichées')}, à cause de votre recherche.`, clear: 'Tout afficher', showMore: (n, left) => `En afficher ${num(n)} de plus (reste ${num(left)})`, filters: 'Statut', everything: 'Toutes',
    offer: 'Ouvrir l’offre', write: 'Écrire un e-mail', edit: 'Modifier', save: 'Enregistrer', saving: 'Enregistrement', cancel: 'Annuler', statusOf: c => `Statut de ${c}`, editOf: c => `Modifier ${c}`, cv: 'CV', score: 'Score', noCompany: 'Entreprise sans nom', noStatus: 'sans statut',
    added: (c, d) => `C’est noté : ${c}${d ? `, ${d}` : ''}.`, nowIs: (c, s) => `${c} : ${s}.`, nowSent: (c, d) => `${c} : envoyée aujourd’hui, ${d}.`, saved: c => `${c} : modifications enregistrées.`, undo: 'Annuler', undone: 'Remis comme avant.',
    stopped: 'Le tracker s’est arrêté. Votre liste est à l’abri dans son fichier. Relancez-le dans votre terminal :', stoppedCommand: 'internship-tracker', retry: 'Réessayer', back: 'Le tracker fonctionne à nouveau.',
    changed: 'Un autre programme a modifié le fichier. La liste est maintenant à jour : refaites votre changement.', badFile: 'La liste n’a pas pu être lue.', reload: 'Recharger la page', badToken: 'Le tracker a été relancé. Rechargez la page, puis réessayez.',
    notSaved: 'Pas enregistré : le tracker s’est arrêté. Ce que vous avez tapé reste ici.', failed: 'L’enregistrement n’a pas marché.',
    stepHint: 'Entrée enregistre, Échap revient en arrière.', draft: c => `Pas encore enregistré : ${c}`, saveFirst: 'Enregistrez ou annulez d’abord ces changements.', undoLate: 'Cette ligne a été modifiée entre-temps : elle reste comme elle est.',
    fileMoved: 'Un autre programme a modifié le fichier. Ce que vous avez tapé est toujours là : enregistrez à nouveau.', lineMoved: 'Un autre programme a modifié cette ligne. Ce que vous avez tapé est toujours là : vérifiez, puis enregistrez.', lineGone: 'Cette ligne n’est plus dans votre fichier. Ce que vous avez tapé est toujours là : copiez ce qu’il vous faut, puis annulez.',
    e_company: 'Écrivez le nom de l’entreprise.', e_date: 'Donnez le jour de la candidature. Il ne peut pas être dans le futur.', e_link: 'Le lien doit commencer par https://, http:// ou mailto:.',
    tabMail: 'Mails', mailLink: n => `Dans vos mails : ${num(n)} à vérifier`, mailLook: 'Chercher dans vos mails',
    mailFind: 'Retrouvez vos candidatures dans vos mails', mailIntro: 'Les mails que vous avez envoyés, et les confirmations reçues, disent où vous avez postulé et quel jour. Ce qui est trouvé s’affiche ici comme des suppositions, et rien n’entre dans votre liste avant votre accord.',
    withClaude: 'Avec Claude', withClaudeText: 'Dites ceci dans Claude Code. Claude lit alors ces mails pour retrouver vos candidatures. Il n’en envoie, n’en déplace et n’en supprime aucun.', withClaudeWords: 'regarde mon Gmail',
    withFile: 'Sur cet ordinateur seulement', withFileText: ['Téléchargez vos mails avec ', ' (choisissez seulement Mail), puis tapez ceci dans votre terminal, avec le nom de votre fichier. Les mails restent sur cet ordinateur.'], withFileCommand: 'internship-tracker mail mes-mails.mbox',
    quote: text => `« ${text} »`,
    copy: 'Copier', copied: 'Copié', mailAgain: 'Chercher à nouveau dans vos mails',
    mailAbout: n => (n ? `Environ ${num(n)} ${un(n, 'candidature', 'candidatures')} dans vos mails` : 'Aucune candidature trouvée dans vos mails'), mailKnown: n => `${num(n)} déjà dans votre liste.`, mailDates: (a, b) => `Mails du ${a} au ${b}.`,
    mailGuess: 'Ce sont des suppositions. Rien n’entre dans votre liste avant votre accord.', mailDone: 'Plus rien à vérifier.', mailBad: 'Les suppositions n’ont pas pu être lues.',
    answersLeft: n => `${num(n)} ${un(n, 'réponse à vérifier.', 'réponses à vérifier, une par une.')}`, acceptSure: n => `Accepter les ${num(n)} candidatures sûres`, accepting: 'Enregistrement', sureDone: (n, left) => `${num(n)} ${un(n, 'acceptée', 'acceptées')}${left ? `, il en reste ${num(left)} à vérifier` : ''}.`,
    answersHead: n => `${num(n)} ${un(n, 'réponse', 'réponses')} à une candidature de votre liste`, missingHead: n => `${num(n)} pas encore dans votre liste`,
    sure: 'Sûr', maybe: 'Peut-être', noRole: 'poste non précisé', dayUnknown: 'jour non précisé', nowStatus: (a, b) => [`${a}, `, `maintenant ${b}`], emailOf: d => `Mail du ${d}`, appliedOn: d => `Envoyée le ${d}`,
    accept: 'Accepter', acceptOf: c => `Accepter : ${c}`, notOne: 'Pas une candidature', notAnswer: 'Pas une réponse', dismissed: c => `Mise de côté : ${c}.`, mailTwice: r => `Déjà dans votre liste : ${r}.`,
    checked: n => `Déjà ${un(n, 'vérifiée', 'vérifiées')} : ${num(n)}`, wasAccepted: 'acceptée', wasDismissed: 'mise de côté', putBack: 'Remettre', putBackOf: c => `Remettre : ${c}`,
    file: 'Tout reste sur cet ordinateur, dans', import: 'Vous avez déjà une liste dans Excel ? Enregistrez-la en CSV, puis tapez ceci dans votre terminal :', importCommand: 'internship-tracker import ma-liste.csv',
    s_found: 'Trouvée', s_prepared: 'Préparée', s_approved: 'Validée', s_sent: 'Envoyée', s_answered: 'Réponse reçue', s_interview: 'Entretien', s_refused: 'Refusée', s_accepted: 'Acceptée', s_skipped: 'Laissée de côté', s_other: 'Autre',
  },
};

// In French, a "?" or a "»" must not start a new line.
const tied = said => (typeof said === 'string' ? said.replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0') : Array.isArray(said) ? said.map(tied) : typeof said === 'function' ? (...values) => tied(said(...values)) : said);
for (const key of Object.keys(WORDS.fr)) WORDS.fr[key] = tied(WORDS.fr[key]);

// ---------- State ----------

const state = { ready: false, file: '', today: '', followUpDays: 8, version: null, rows: [], mail: null };
const view = { lang: firstLanguage(), month: '', day: '', focus: '', panel: 'day', query: '', status: '', shown: 60, edit: null, step: null, before: null, fresh: new Map(), drawToday: true, dayFrom: '', mailEdit: null, mailNote: null, mailHow: false, mailDone: false };
const PAGE = 60, STROKES = 40;
const LONGEST = { company: 200, role: 300, location: 200, link: 2000, cv_used: 300, note: 5000 };
let T = WORDS[view.lang];

const $ = id => document.getElementById(id);
const num = n => Number(n).toLocaleString(T.locale);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 39.99rem)');

function firstLanguage() {
  try { const kept = localStorage.getItem('tracker-language'); if (kept === 'fr' || kept === 'en') return kept; } catch { /* storage closed */ }
  return /^fr\b/i.test(navigator.language || '') ? 'fr' : 'en';
}

// ---------- Small tools ----------

// el('p', { class: 'x', onclick: f, 'aria-label': '...' }, 'text', node)
function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...kids.flat().filter(kid => kid !== null && kid !== undefined && kid !== false && kid !== ''));
  return node;
}
function draw(box, kind, ...paths) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', box); svg.setAttribute('class', kind); svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) { const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('pathLength', '1'); svg.append(path); }
  return svg;
}
const plain = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const sameCompany = name => plain(name).replace(/[.'’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/( (sarl|sa|sas|ltd|inc|group|groupe|maroc|morocco|france))+$/, '').replaceAll(' ', '');
const say = text => { $('say').textContent = ''; requestAnimationFrame(() => { $('say').textContent = text; }); };

// Days are plain YYYY-MM-DD text; arithmetic is done in UTC, so no time zone can move a day.
const stamp = iso => Date.parse(`${iso}T00:00:00Z`);
const isoOf = ms => new Date(ms).toISOString().slice(0, 10);
const move = (iso, days) => isoOf(stamp(iso) + days * 864e5);
const between = (from, to) => Math.round((stamp(to) - stamp(from)) / 864e5);
const isDay = text => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(stamp(text)) && isoOf(stamp(text)) === text;
const monthOf = iso => iso.slice(0, 7);
const lengthOf = month => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
const turn = (month, by) => { const d = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + by, 1)); return d.toISOString().slice(0, 7); };
const weekday = iso => (new Date(stamp(iso)).getUTCDay() + 6) % 7; // Monday is 0

const formats = new Map();
function date(iso, options) {
  const key = view.lang + JSON.stringify(options);
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(T.locale, { ...options, timeZone: 'UTC' }));
  const text = formats.get(key).format(new Date(stamp(iso)));
  return view.lang === 'fr' && options.day ? text.replace(/(^|\s)1(?=\s)/, before => `${before}er`) : text;
}
const year = iso => (iso.slice(0, 4) === state.today.slice(0, 4) ? {} : { year: 'numeric' });
const longDay = iso => date(iso, { weekday: 'long', day: 'numeric', month: 'long', ...year(iso) });
const shortDay = iso => date(iso, { day: 'numeric', month: 'long', ...year(iso) });
const capital = text => text.charAt(0).toLocaleUpperCase(T.locale) + text.slice(1);

const statusName = row => (row.group === 'other' ? row.status || T.noStatus : T[`s_${row.group}`]);
const nameOf = row => row.company.trim() || T.noCompany;

function safeLink(text) {
  const value = text.trim();
  if (!/^(https?:|mailto:)/i.test(value)) return null;
  try { const url = new URL(value); return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null; } catch { return null; }
}

// ---------- The server ----------

let token = document.querySelector('meta[name="tracker-token"]').content;

class Problem extends Error { constructor(kind, data, status) { super(kind); this.kind = kind; this.data = data || {}; this.status = status; } }

async function call(method, path, body, again) {
  let answer;
  try {
    answer = await fetch(path, { method, cache: 'no-store', headers: { 'X-Tracker-Token': token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { stopped(true); throw new Problem('stopped'); }
  // A tracker that was started again has a new token: take it from its page, so nothing typed here is lost.
  if (answer.status === 403 && !again && await newToken()) return call(method, path, body, true);
  const data = await answer.json().catch(() => null);
  if (answer.ok && data) { stopped(false); return data; }
  if (answer.status === 409) throw new Problem(data?.error === 'duplicate' ? 'duplicate' : 'changed', data);
  if (answer.status === 403) throw new Problem('token', data);
  throw new Problem(answer.status === 400 ? 'field' : 'server', data, answer.status);
}

async function newToken() {
  try {
    const text = await (await fetch('/', { cache: 'no-store' })).text();
    const found = new DOMParser().parseFromString(text, 'text/html').querySelector('meta[name="tracker-token"]')?.content;
    if (!found || found === token) return false;
    token = found; return true;
  } catch { return false; }
}

async function load() {
  const [data, mail] = await Promise.all([call('GET', '/api/state'), readMail()]);
  const same = state.ready && data.version === state.version && data.today === state.today && data.file === state.file, sameMail = JSON.stringify(mail) === JSON.stringify(state.mail);
  if (!sameMail) { state.mail = mail; if (!mail && view.panel === 'mail') view.panel = 'day'; if (view.mailEdit && !openGuesses().some(guess => guess.id === view.mailEdit.id)) { if (unsaved(view.mailEdit)) toast(T.changed); view.mailEdit = null; } }
  if (same) return !sameMail;
  const wasToday = state.today, old = state.rows;
  Object.assign(state, { ready: true, file: String(data.file || ''), today: isDay(data.today) ? data.today : isoOf(Date.now()), followUpDays: data.followUpDays || 8, version: data.version });
  state.rows = (data.rows || []).map((row, index) => {
    const clean = { id: row.id, index };
    for (const key of ['date', 'company', 'role', 'location', 'link', 'score', 'status', 'cv_used', 'note']) clean[key] = String(row[key] ?? '');
    clean.day = isDay(clean.date) ? clean.date : '';
    clean.group = STATUSES.includes(row.statusGroup) ? row.statusGroup : 'other';
    clean.counted = Boolean(row.sentCounted); clean.due = Boolean(row.due); clean.followUpOn = isDay(row.followUpOn) ? row.followUpOn : '';
    clean.text = plain([clean.company, clean.role, clean.location, clean.cv_used, clean.note, clean.status, clean.date].join(' \n '));
    return clean;
  });
  if (!view.month) { view.day = view.focus = state.today; view.month = monthOf(state.today); }
  else if (wasToday !== state.today) { // midnight has passed: what showed "today" follows
    if (view.day === wasToday) view.day = state.today;
    if (view.focus === wasToday) view.focus = state.today;
    if (view.month === monthOf(wasToday) && view.day === state.today) view.month = monthOf(state.today);
    showFormDay();
  }
  if (view.edit) followEdit(old);
  if (view.step) { view.step.row = sameRow(view.step.row); if (!view.step.row) { view.step = null; toast(T.changed); } }
  return true;
}
// The row being edited may have a new id, be changed by another program, or be gone. What was typed stays.
function followEdit(old) {
  const edit = view.edit, like = rows => rows.filter(row => row.company === edit.was.company && row.role === edit.was.role), was = like(old), now = like(state.rows);
  // A changed line is only this one when no other line has, or had, the same company and role.
  const same = sameRow(edit.was), row = same || (!edit.gone && was.length === 1 && now.length === 1 ? now[0] : null), typed = unsaved(edit);
  if (!row) { if (!typed) view.edit = null; else if (!edit.gone) Object.assign(edit, { gone: true, message: T.lineGone }); return; }
  if (!same) { // the fields that the student did not touch follow the file
    const before = valuesOf(edit.was), after = valuesOf(row);
    for (const key of Object.keys(after)) if (edit.values[key].trim() === before[key].trim()) edit.values[key] = after[key];
    edit.node = null; if (typed) edit.message = T.lineMoved;
  }
  if (edit.gone) { edit.node = null; edit.gone = false; }
  edit.was = row;
}
// What was guessed from the emails. null: this tracker cannot do it. A broken file of guesses must not hide the list.
async function readMail() {
  let data;
  try { data = await call('GET', '/api/mail'); }
  catch (problem) { if (problem.kind !== 'server') throw problem; return problem.status === 404 ? null : { error: String(problem.data.error || ''), guesses: [] }; }
  const text = value => String(value ?? '').trim(), counted = data.counted || {};
  return {
    scannedAt: data.scannedAt || null, from: text(data.from).slice(0, 10), to: text(data.to).slice(0, 10), applications: Number(counted.applications) || 0, known: Number(counted.known) || 0,
    guesses: (data.guesses || []).map(guess => ({
      id: text(guess.id), kind: guess.kind === 'status' ? 'status' : 'new', sure: guess.sure === true, state: ['accepted', 'dismissed'].includes(guess.state) ? guess.state : 'open',
      date: isDay(text(guess.date)) ? text(guess.date) : '', company: text(guess.company), role: text(guess.role), status: STATUSES.includes(guess.status) ? guess.status : 'sent', reason: { en: text(guess.reason?.en), fr: text(guess.reason?.fr) }, subject: text(guess.subject),
      row: guess.row ? { company: text(guess.row.company), role: text(guess.row.role), date: isDay(text(guess.row.date)) ? text(guess.row.date) : '', status: text(guess.row.status), group: STATUSES.includes(guess.row.statusGroup) ? guess.row.statusGroup : 'other' } : null,
    })),
  };
}
const signature = row => JSON.stringify([row.date, row.company, row.role, row.location, row.link, row.status, row.cv_used, row.note]);
// The same line in the list as it is now: at its place, or moved.
const sameRow = row => [state.rows[row.index], ...state.rows].find(one => one && signature(one) === signature(row));

let isDown = false;
function stopped(now) {
  if (now === isDown) return;
  isDown = now;
  if (now) notice(T.stopped, T.stoppedCommand, T.retry, retry);
  else { notice(); if (state.ready) toast(T.back); }
}
function notice(text, command, action, run) {
  const box = $('notice'); box.hidden = !text; box.replaceChildren();
  if (text) box.append(el('p', {}, text, command && ' ', command && el('code', {}, command)), el('button', { type: 'button', class: 'btn', onclick: run }, action));
}
async function retry() { await refresh(true); }

// Read the file again. Quiet when nothing changed.
let reading = false;
async function refresh(force) {
  if (reading) return; reading = true;
  try { const changed = await load(); notice(); if (changed || force) render(); }
  catch (problem) { if (problem.kind !== 'stopped') { notice(`${T.badFile} ${problem.data.error || ''}`.trim(), null, T.retry, retry); } }
  finally { reading = false; $('loading').hidden = true; }
}

// ---------- What to show ----------

const words = () => plain(view.query).split(/\s+/).filter(Boolean);
const searching = () => Boolean(view.query.trim() || view.status);
const inQuery = row => words().every(word => row.text.includes(word) || plain(statusName(row)).includes(word));
const inStatus = row => !view.status || row.group === view.status;
const matching = rows => (searching() ? rows.filter(row => inQuery(row) && inStatus(row)) : rows);

// Days of the calendar: the applications sent, or, during a search, the rows that match it.
function countDays() {
  const days = new Map();
  for (const row of matching(state.rows)) {
    if (!row.day) continue;
    const it = days.get(row.day) || { strokes: 0, others: 0 };
    if (searching() || row.counted) it.strokes++; else it.others++;
    days.set(row.day, it);
  }
  return days;
}

// ---------- Drawing: words of the page, headline ----------

function renderWords() {
  T = WORDS[view.lang]; document.documentElement.lang = view.lang;
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = T[node.dataset.t];
  for (const node of document.querySelectorAll('[data-t-label]')) node.setAttribute('aria-label', T[node.dataset.tLabel]);
  for (const node of document.querySelectorAll('[data-t-placeholder]')) node.placeholder = T[node.dataset.tPlaceholder];
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', String(button.dataset.lang === view.lang));
  $('add-more').textContent = $('add-details').hidden ? T.more : T.less;
  if (isDown) notice(T.stopped, T.stoppedCommand, T.retry, retry);
}

function renderHead() {
  const rows = state.rows, sent = rows.filter(row => row.counted).length, replies = rows.filter(row => REPLIED.includes(row.group)).length;
  const interviews = rows.filter(row => row.group === 'interview').length, waiting = rows.filter(row => row.group === 'sent').length, due = rows.filter(row => row.due).length;
  const first = !rows.length;
  document.body.classList.toggle('first', first);
  document.title = 'Internship Tracker';
  if (first) $('headline').replaceChildren(T.firstTitle);
  else { // the number is what the student did: pen colour
    const text = T.sent(sent), digits = num(sent), at = sent ? text.indexOf(digits) : -1;
    $('headline').replaceChildren(...(at < 0 ? [text] : [text.slice(0, at), el('span', { class: 'pen' }, digits), text.slice(at + digits.length)]));
  }
  $('counts').replaceChildren(...[...(first ? [el('span', {}, T.firstText)] : [
    sent ? el('span', {}, T.replies(replies, interviews)) : '', waiting ? el('span', {}, T.waiting(waiting)) : '',
    due ? el('button', { type: 'button', class: 'link', onclick: () => { clearSearch(); openPanel('due'); reveal(); } }, T.dueLink(due)) : '']), mailEntry()].flat().filter(Boolean));
  $('file').replaceChildren(T.file, ' ', el('span', { class: 'path' }, state.file));
}

// ---------- Drawing: the calendar ----------

const STROKE = ['M2.2 1.6 1.8 12.6', 'M5.7 1.9 5.5 12.3', 'M9 1.4l.1 11.3', 'M12.4 1.8l-.3 10.6', 'M.6 10.2 14.6 3.9'];
const RING = 'M28.6 3.6C16.8-.2 4.2 5.4 3 15.6 1.9 25.4 11 31.4 21.2 31c10.6-.4 17-7.2 16.4-15.8C37 7 27.8 2.4 16.6 4.8';

function tallies(count, fresh) {
  const box = el('span', { class: 'tallies' }, el('span', { class: 'count' }, num(count))), shown = Math.min(count, STROKES); // the number is exact, the strokes stop at 40
  for (let from = 0; from < shown; from += 5) { const n = Math.min(5, shown - from); box.append(draw(`0 0 ${[0, 4, 7.4, 10.8, 14.1, 15.4][n]} 14`, 'tally', ...STROKE.slice(0, n))); }
  if (fresh) [...box.querySelectorAll('path')].slice(-fresh).forEach((path, i) => { if (count > STROKES) return; path.classList.add('fresh'); path.style.animationDelay = `${260 + i * 60}ms`; });
  return box;
}

function renderCalendar(from) {
  const days = countDays(), today = state.today, month = view.month, first = `${month}-01`, total = lengthOf(month), lead = weekday(first);
  if (monthOf(view.focus || '') !== month) view.focus = monthOf(view.day || '') === month ? view.day : monthOf(today) === month ? today : first;

  $('month').textContent = capital(date(first, { month: 'long', year: 'numeric' }));
  $('go-today').classList.toggle('off', month === monthOf(today)); $('go-today').disabled = month === monthOf(today);
  $('grid').tHead.replaceChildren(el('tr', {}, Array.from({ length: 7 }, (_, i) => { // 2024-01-01 is a Monday
    const day = move('2024-01-01', i); return el('th', { scope: 'col', abbr: date(day, { weekday: 'long' }) }, date(day, { weekday: 'short' }).replace('.', ''));
  })));

  const weeks = [];
  let dots = false, full = false;
  for (let start = -lead; start < total; start += 7) {
    weeks.push(el('tr', {}, Array.from({ length: 7 }, (_, i) => {
      const n = start + i + 1; if (n < 1 || n > total) return el('td', { class: 'blank-day' });
      const iso = `${month}-${String(n).padStart(2, '0')}`, it = days.get(iso) || { strokes: 0, others: 0 }, isToday = iso === today, chosen = iso === view.day && view.panel === 'day';
      if (it.others && !it.strokes) dots = true; if (it.strokes > 20) full = true;
      return el('td', { role: 'gridcell', 'aria-selected': String(chosen) }, el('button', {
        type: 'button', class: ['day', isToday && 'today', chosen && 'chosen', i > 4 && 'weekend', it.strokes && 'has', iso > today && 'later'].filter(Boolean).join(' '),
        'data-day': iso, tabindex: iso === view.focus ? '0' : '-1', 'aria-current': isToday ? 'date' : null, 'aria-label': (isToday ? `${T.today}, ` : '') + T.dayLabel(longDay(iso), it.strokes, it.others),
      }, el('span', { class: 'n' }, String(n), isToday && draw('0 0 40.5 33', view.drawToday ? 'ring drawn' : 'ring', RING)),
      it.strokes ? tallies(it.strokes, view.fresh.get(iso)) : it.others ? el('span', { class: 'dot' }) : isToday ? el('span', { class: 'word' }, T.today) : ''));
    })));
  }
  const body = $('grid').tBodies[0]; body.replaceChildren(...weeks);
  view.fresh = new Map(); view.drawToday = false;
  if (from && !calm.matches) body.animate([{ opacity: 0, transform: `translateX(${from * 14}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });

  $('legend').textContent = (searching() ? T.strokeFound : T.stroke) + (full ? ` ${T.full}` : '') + (dots ? ` ${T.dot}` : '');
  const undated = matching(state.rows).filter(row => !row.day).length;
  $('nodate').replaceChildren(...(undated ? [el('button', { type: 'button', class: 'link', 'aria-pressed': String(view.panel === 'day' && view.day === ''), onclick: () => { chooseDay(''); reveal(); } }, T.noDateLink(undated))] : []));
  renderYear(days);
}

function renderYear(days) {
  const shownYear = view.month.slice(0, 4), months = new Map(), years = new Set([shownYear, state.today.slice(0, 4)]);
  for (const [iso, it] of days) { months.set(monthOf(iso), (months.get(monthOf(iso)) || 0) + it.strokes); if (it.strokes) years.add(iso.slice(0, 4)); }
  const list = [...years].sort().slice(-6);
  $('year').replaceChildren(
    list.length < 2 ? '' : el('div', { class: 'years', role: 'group', 'aria-label': T.years }, list.map(y => el('button', { type: 'button', 'data-keep': `year-${y}`, 'aria-pressed': String(y === shownYear), onclick: () => goMonth(newest(months, y) || `${y}-${view.month.slice(5)}`) }, y))),
    el('ol', { class: 'months' }, Array.from({ length: 12 }, (_, i) => {
      const month = `${shownYear}-${String(i + 1).padStart(2, '0')}`, n = months.get(month) || 0;
      return el('li', {}, el('button', { type: 'button', 'data-keep': `month-${i}`, 'aria-current': month === view.month ? 'true' : null, 'aria-label': T.monthLabel(date(`${month}-01`, { month: 'long', year: 'numeric' }), n), onclick: () => goMonth(month) },
        el('span', { class: 'short' }, date(`${month}-01`, { month: 'short' }).replace('.', '')), el('span', { class: 'letter' }, date(`${month}-01`, { month: 'narrow' })), el('span', { class: 'pen' }, n ? num(n) : '')));
    })));
}
const newest = (months, y) => [...months].filter(([month, n]) => n && month.startsWith(y)).map(([month]) => month).sort().pop();

// ---------- Drawing: the lists ----------

function renderPanel(moved) {
  const due = state.rows.filter(row => row.due).length, tabs = { day: [T.tabDay], due: [T.tabDue, due], all: [T.tabAll, state.rows.length], mail: [T.tabMail, openGuesses().length || undefined] };
  $('tab-mail').hidden = !state.mail;
  for (const [name, [label, n]] of Object.entries(tabs)) {
    const tab = $(`tab-${name}`), on = view.panel === name;
    tab.replaceChildren(label, ...(n === undefined ? [] : [' ', el('span', { class: 'pen' }, num(n))]));
    tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1;
  }
  const panel = $('panel'); panel.setAttribute('aria-labelledby', `tab-${view.panel}`);
  const nodes = ({ day: dayList, due: dueList, all: allList, mail: mailList })[view.panel]().filter(Boolean);
  if (view.edit && !(view.edit.node && nodes.some(node => node.contains(view.edit.node)))) { // its line is not in this list: what is not saved is shown first, never hidden
    if (unsaved(view.edit)) nodes.unshift(el('section', { class: 'group' }, el('h3', {}, T.draft(nameOf(view.edit.was))), el('ul', { class: 'rows' }, editRow()))); else view.edit = null;
  }
  drawing = true; panel.replaceChildren(...nodes); drawing = false;
  if (moved) panel.animate([{ opacity: 0, transform: calm.matches ? 'none' : 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' });
}

const title = (text, sub) => el('div', { class: 'title' }, el('h2', { tabindex: '-1', id: 'panel-title' }, text), sub && el('p', { class: 'soft' }, sub));
const onlyNote = (few, all) => few < all && el('p', { class: 'only' }, T.only(few, all), ' ', el('button', { type: 'button', class: 'link', onclick: () => { clearSearch(); render(); $('panel-title')?.focus({ preventScroll: true }); } }, T.clear));

function dayList() {
  const iso = view.day, all = state.rows.filter(row => row.day === iso), rows = matching(all), sent = all.filter(row => row.counted).length, rest = all.length - sent;
  if (!iso) return [title(T.noDate, T.noDateHelp), onlyNote(rows.length, all.length), rowList(rows)];
  const name = iso === state.today ? `${T.today}, ${longDay(iso)}` : capital(longDay(iso));
  const head = title(name, all.length ? [sent && T.daySent(sent), rest && T.dayNot(rest)].filter(Boolean).join(', ') : iso > state.today ? T.dayFuture : iso === state.today ? T.todayEmpty : T.dayEmpty);
  const first = !state.rows.length, last = !all.length && iso === state.today && state.rows.filter(row => row.counted && row.day && row.day < iso).reduce((max, row) => (row.day > max ? row.day : max), '');
  return [head, onlyNote(rows.length, all.length), rows.length && rowList(rows), first && importHelp(),
    last && el('p', { class: 'here soft' }, T.lastDay, ' ', el('button', { type: 'button', class: 'link', onclick: () => { chooseDay(last); $('panel-title').focus({ preventScroll: true }); } }, longDay(last))),
    !first && iso <= state.today && el('p', { class: 'here' }, el('button', { type: 'button', class: 'link', 'data-keep': 'add-here', onclick: () => openAdd(iso) }, T.addHere))];
}
const importHelp = () => el('div', { class: 'help' }, el('p', {}, T.import), el('code', {}, T.importCommand));

function dueList() {
  const all = state.rows.filter(row => row.due).sort((a, b) => a.followUpOn.localeCompare(b.followUpOn)), rows = matching(all);
  const next = state.rows.filter(row => !row.due && row.followUpOn > state.today).sort((a, b) => a.followUpOn.localeCompare(b.followUpOn))[0];
  return [title(T.dueTitle, all.length ? T.dueHelp(state.followUpDays) : T.dueEmpty), onlyNote(rows.length, all.length), rows.length && rowList(rows.slice(0, view.shown), row => row.day && T.sentOn(shortDay(row.day), between(row.day, state.today))),
    moreButton(rows.length), next && el('p', { class: 'here soft' }, T.dueNext(nameOf(next), shortDay(next.followUpOn)))];
}

function allList() {
  const found = view.query.trim() ? state.rows.filter(inQuery) : state.rows, rows = found.filter(inStatus), query = view.query.trim();
  const sorted = [...rows].sort((a, b) => (a.day === b.day ? 0 : !a.day ? 1 : !b.day ? -1 : a.day < b.day ? 1 : -1)), shown = sorted.slice(0, view.shown), groups = [];
  for (const row of shown) { if (!groups.length || groups[groups.length - 1].day !== row.day) groups.push({ day: row.day, rows: [] }); groups[groups.length - 1].rows.push(row); }
  const counts = new Map(); for (const row of found) counts.set(row.group, (counts.get(row.group) || 0) + 1);
  const filter = (key, label, n) => el('button', { type: 'button', 'data-keep': `filter-${key}`, 'aria-pressed': String(view.status === key), onclick: () => setStatusFilter(key) }, label, ' ', el('span', { class: 'pen' }, num(n)));
  return [title(query ? T.found(rows.length, query) : T.allTitle),
    state.rows.length > 0 && el('div', { class: 'filters', role: 'group', 'aria-label': T.filters }, filter('', T.everything, found.length), [...STATUSES, 'other'].filter(key => counts.get(key) || view.status === key).map(key => filter(key, T[`s_${key}`], counts.get(key) || 0))),
    !rows.length && (state.rows.length ? el('div', { class: 'none' }, el('p', {}, query ? T.nothing(query) : T.nothingFilter), el('button', { type: 'button', class: 'link', onclick: () => { clearSearch(); render(); $('search').focus(); } }, T.clear)) : importHelp()),
    ...groups.map(group => el('section', { class: 'group' }, el('h3', {}, group.day ? el('button', { type: 'button', class: 'to-day', 'data-keep': `date-${group.day}`, onclick: () => { goMonth(monthOf(group.day)); chooseDay(group.day); $('panel-title').focus({ preventScroll: true }); reveal(); } }, capital(longDay(group.day))) : T.noDate), rowList(group.rows))),
    moreButton(rows.length)];
}

const moreButton = total => total > view.shown && el('button', { type: 'button', class: 'btn wide', 'data-keep': 'more', onclick: () => {
  const first = view.shown; view.shown += PAGE; renderPanel(); $('panel').querySelectorAll('.row')[first]?.focus({ preventScroll: true });
} }, T.showMore(Math.min(PAGE, total - view.shown), total - view.shown));

const rowList = (rows, extra) => el('ul', { class: 'rows' }, rows.map(row => (view.edit && !view.edit.gone && view.edit.was.index === row.index ? editRow() : oneRow(row, extra))));

// The searched words are marked inside the text.
function marked(text) {
  const list = words(); if (!list.length) return [text];
  const flat = Array.from(text), low = flat.map(ch => plain(ch)), line = low.join(''), at = []; // position in "line" of each letter
  low.reduce((sum, ch, i) => { at[i] = sum; return sum + ch.length; }, 0);
  const hit = new Set();
  for (const word of list) for (let i = line.indexOf(word); i >= 0; i = line.indexOf(word, i + word.length)) for (let k = i; k < i + word.length; k++) hit.add(k);
  if (!hit.size) return [text];
  const out = []; let run = '', on = false;
  flat.forEach((ch, i) => { const now = low[i] ? hit.has(at[i]) : on; if (now !== on) { if (run) out.push(on ? el('mark', {}, run) : run); run = ''; on = now; } run += ch; });
  if (run) out.push(on ? el('mark', {}, run) : run);
  return out;
}

function oneRow(row, extra) {
  const link = safeLink(row.link), badDate = row.date && !row.day;
  const facts = [extra && extra(row), row.location && marked(row.location), badDate && row.date, row.cv_used && [`${T.cv} `, marked(row.cv_used)], row.score && `${T.score} ${row.score}`].filter(Boolean);
  return el('li', { class: `row is-${row.group}`, tabindex: '-1' },
    el('div', { class: 'what' },
      el('p', { class: 'company', dir: 'auto' }, row.company.trim() ? marked(row.company) : T.noCompany), row.role && el('p', { class: 'role', dir: 'auto' }, marked(row.role)),
      row.note && el('p', { class: 'note', dir: 'auto' }, marked(row.note)),
      el('p', { class: 'facts' }, facts.map(fact => el('span', {}, fact)), link && el('a', { class: 'link', 'data-keep': `offer-${row.index}`, href: link, target: '_blank', rel: 'noopener noreferrer' }, link.startsWith('mailto:') ? T.write : T.offer),
        el('button', { type: 'button', class: 'link quiet', 'data-keep': `edit-${row.index}`, 'aria-label': T.editOf(nameOf(row)), onclick: () => startEdit(row) }, T.edit))),
    ...quickStatus(row));
}

// With the mouse, a choice is saved at once. The arrow keys go through every status on the way: then the choice waits in
// view.step, until Enter or until the keyboard leaves the field. Escape brings the old one back.
const chosen = row => (row.group === 'other' ? row.status : row.group);
let drawing = false, pressed = false, stepping = false;
function quickStatus(row) {
  const byKey = () => { stepping = true; setTimeout(() => { stepping = false; }); }; // the key changes a closed list in the same moment; a choice in an open list comes later
  const hint = el('p', { class: 'hint', hidden: !(view.step && view.step.row.index === row.index) }, T.stepHint);
  const box = statusSelect(chosen(row), {
    'aria-label': T.statusOf(nameOf(row)), 'data-keep': `status-${row.index}`, onkeypress: byKey, onblur: leaveStep,
    onkeydown: event => {
      if (!view.step || !['Enter', 'Escape'].includes(event.key)) return byKey();
      event.preventDefault(); if (event.key === 'Enter') return saveStep(true);
      view.step = null; withFocus(() => renderPanel());
    },
    onchange: event => {
      const { value } = event.target; if (!stepping) { if (view.step && view.step.row.index === row.index) view.step = null; return changeStatus(row, value, true); }
      const first = !view.step; view.step = value === chosen(row) ? null : { row, value, field: event.target }; hint.hidden = !view.step; if (first && view.step) say(T.stepHint);
    },
  });
  if (!hint.hidden) { const select = box.querySelector('select'); select.value = view.step.value; paint(select); view.step.field = select; }
  return [el('div', { class: 'where' }, box), hint];
}
function saveStep(stay) { const { row, value } = view.step; view.step = null; return changeStatus(row, value, stay); }
// A press on a button also leaves the field: saving waits until the click is done, so that the button is still there.
function leaveStep() { if (view.step && !drawing && !pressed) saveStep(); }
function settle() { pressed = false; setTimeout(() => { if (view.step && !pressed && document.activeElement !== view.step.field) saveStep(); }); }
const paint = select => { const box = select.closest('.status'); if (box) box.className = `status is-${STATUSES.includes(select.value) ? select.value : 'other'}`; };

function statusSelect(value, props) {
  const known = STATUSES.includes(value), select = el('select', props, !known && el('option', { value }, value || T.noStatus), STATUSES.map(key => el('option', { value: key }, T[`s_${key}`])));
  select.value = value;
  return el('span', { class: `status is-${known ? value : 'other'}` }, select, draw('0 0 20 20', 'icon', 'M6 8.2 10 12.2 14 8.2'));
}

// ---------- The mail: guesses to check ----------

const openGuesses = () => (state.mail ? state.mail.guesses : []).filter(guess => guess.state === 'open')
  .sort((a, b) => (a.kind === b.kind ? b.sure - a.sure || b.date.localeCompare(a.date) : a.kind === 'status' ? -1 : 1));
const isAnswer = guess => guess.kind === 'status' || guess.status !== 'sent', addable = guess => guess.sure && !isAnswer(guess); // an answer is never accepted in a group
const guessName = guess => guess.company || (guess.row && guess.row.company) || T.noCompany;

function mailEntry() {
  if (!state.mail || state.mail.error) return null;
  const n = openGuesses().length, open = () => { clearSearch(); openPanel('mail'); reveal(); $('panel-title')?.focus({ preventScroll: true }); };
  if (n) return el('button', { type: 'button', class: 'link', 'data-keep': 'mail', onclick: open }, T.mailLink(n));
  return !state.mail.scannedAt && el('button', { type: 'button', class: 'link quiet', 'data-keep': 'mail', onclick: open }, T.mailLook);
}

function mailList() {
  const mail = state.mail;
  if (mail.error !== undefined) return [title(T.tabMail), el('p', { class: 'only' }, `${T.mailBad} ${mail.error}`), mailHow()];
  if (!mail.scannedAt) return [title(T.mailFind, T.mailIntro), mailHow()];
  const open = openGuesses(), sure = open.filter(addable).length, answers = open.filter(isAnswer).length, shown = open.slice(0, view.shown), done = mail.guesses.filter(guess => guess.state !== 'open');
  const group = (kind, head) => { const all = open.filter(guess => guess.kind === kind), some = shown.filter(guess => guess.kind === kind); return some.length > 0 && el('section', { class: 'group' }, el('h3', {}, head(all.length)), el('ul', { class: 'rows' }, some.map(oneGuess))); };
  const about = [mail.applications > 0 && mail.known > 0 && T.mailKnown(mail.known), isDay(mail.from) && isDay(mail.to) && T.mailDates(shortDay(mail.from), shortDay(mail.to))].filter(Boolean).join(' ');
  return [title(T.mailAbout(mail.applications), about), el('p', { class: 'only' }, open.length ? T.mailGuess : T.mailDone, answers > 0 && ` ${T.answersLeft(answers)}`),
    sure > 1 && el('p', { class: 'here' }, el('button', { type: 'button', class: 'btn', 'data-keep': 'mail-sure', onclick: event => acceptSure(event.currentTarget) }, T.acceptSure(sure))),
    group('status', T.answersHead), group('new', T.missingHead), moreButton(open.length),
    done.length > 0 && el('div', { class: 'checked' }, el('button', { type: 'button', class: 'link quiet', 'data-keep': 'mail-done', 'aria-expanded': String(view.mailDone), onclick: () => { view.mailDone = !view.mailDone; withFocus(() => renderPanel()); } }, T.checked(done.length)), view.mailDone && el('ul', { class: 'rows' }, done.map(oneChecked))),
    el('div', { class: 'checked' }, el('button', { type: 'button', class: 'link quiet', 'data-keep': 'mail-how', 'aria-expanded': String(view.mailHow), onclick: () => { view.mailHow = !view.mailHow; withFocus(() => renderPanel()); } }, T.mailAgain), view.mailHow && mailHow())];
}

function mailHow() {
  return el('div', { class: 'how' }, el('h3', {}, T.withClaude), el('p', {}, T.withClaudeText), copyable(T.withClaudeWords),
    el('h3', {}, T.withFile), el('p', {}, T.withFileText[0], el('a', { class: 'link', href: 'https://takeout.google.com', target: '_blank', rel: 'noopener noreferrer' }, 'Google Takeout'), T.withFileText[1]), copyable(T.withFileCommand));
}
function copyable(text) {
  const code = el('code', {}, text), button = el('button', { type: 'button', class: 'link', 'aria-label': `${T.copy}: ${text}`, onclick: async () => {
    try { await navigator.clipboard.writeText(text); button.textContent = T.copied; say(T.copied); setTimeout(() => { button.textContent = T.copy; }, 2000); }
    catch { getSelection().selectAllChildren(code); } // the browser refused: the words are selected, ready for Ctrl+C
  } }, T.copy);
  return el('p', { class: 'copy' }, code, button);
}

function oneGuess(guess) {
  if (view.mailEdit && view.mailEdit.id === guess.id) return guessForm(guess);
  const change = guess.kind === 'status', name = guessName(guess), role = guess.role || (guess.row && guess.row.role), before = guess.row && (guess.row.group === 'other' ? guess.row.status || T.noStatus : T[`s_${guess.row.group}`]);
  const [old, now] = change && before ? T.nowStatus(before, T[`s_${guess.status}`].toLocaleLowerCase(T.locale)) : ['', T[`s_${guess.status}`]];
  const facts = change ? [guess.date && T.emailOf(shortDay(guess.date)), guess.row && guess.row.date && T.appliedOn(shortDay(guess.row.date))] : [guess.date ? T.appliedOn(shortDay(guess.date)) : T.dayUnknown, guess.status !== 'sent' && T[`s_${guess.status}`]];
  const note = view.mailNote && view.mailNote.id === guess.id && view.mailNote.text;
  return el('li', { class: 'row guess', 'data-guess': guess.id },
    el('div', { class: 'what' }, el('p', { class: 'company', dir: 'auto' }, name), role ? el('p', { class: 'role', dir: 'auto' }, role) : !change && el('p', { class: 'role unstated' }, T.noRole),
      change && el('p', { class: 'change' }, old && el('span', { class: 'soft' }, old), el('strong', {}, now)),
      el('p', { class: 'facts' }, facts.filter(Boolean).map(fact => el('span', {}, fact))),
      (guess.reason[view.lang] || guess.subject) && el('p', { class: 'why', dir: 'auto' }, guess.reason[view.lang], ' ', guess.subject && el('span', { class: 'subject' }, T.quote(guess.subject))),
      note && el('p', { class: 'error', role: 'alert' }, note)),
    el('p', { class: guess.sure ? 'where sure' : 'where' }, guess.sure ? T.sure : T.maybe),
    el('p', { class: 'acts' }, el('button', { type: 'button', class: 'btn small', 'data-keep': `accept-${guess.id}`, 'aria-label': T.acceptOf(name), onclick: event => acceptGuess(guess, {}, event) }, T.accept),
        el('button', { type: 'button', class: 'link', 'data-keep': `change-${guess.id}`, 'aria-label': T.editOf(name), onclick: () => editGuess(guess) }, T.edit),
        el('button', { type: 'button', class: 'link quiet', 'data-keep': `drop-${guess.id}`, 'aria-label': `${change ? T.notAnswer : T.notOne}: ${name}`, onclick: event => dismissGuess(guess, event) }, change ? T.notAnswer : T.notOne)));
}
const oneChecked = guess => el('li', { class: 'row' }, el('div', { class: 'what' }, el('p', { class: 'company', dir: 'auto' }, guessName(guess)), el('p', { class: 'facts' }, el('span', {}, guess.state === 'accepted' ? T.wasAccepted : T.wasDismissed), guess.date && el('span', {}, shortDay(guess.date)))),
  el('p', { class: 'where' }, el('button', { type: 'button', class: 'link', 'data-keep': `back-${guess.id}`, 'aria-label': T.putBackOf(guessName(guess)), onclick: event => { event.currentTarget.disabled = true; reopen([guess.id]); } }, T.putBack)));

function editGuess(guess, message) {
  if (unsaved(view.mailEdit) && view.mailEdit.id !== guess.id) return holdOn(view.mailEdit);
  view.mailNote = null; view.mailEdit = { id: guess.id, message, was: guess, values: valuesOf(guess) };
  renderPanel(); ($('m-company') || $('m-status')).focus({ preventScroll: true });
}
function guessForm(guess) {
  const edit = view.mailEdit, error = el('p', { class: 'error', id: 'm-error', role: 'alert', hidden: true }), close = () => { view.mailEdit = null; renderPanel(); keepTo(`change-${guess.id}`); };
  const form = el('form', { class: 'fields', novalidate: true, autocomplete: 'off', oninput: () => { edit.values = { ...edit.values, ...read(form) }; }, onkeydown: event => { if (event.key === 'Escape') { event.preventDefault(); close(); } },
    onsubmit: event => { event.preventDefault(); if (form.elements.date?.validity.badInput) return wrong(form, error, new Problem('field', { field: 'date' })); fine(form, error); busy(form, true, T.accepting); acceptGuess(guess, read(form), event, form, error); } },
  (guess.kind === 'status' ? ['status'] : ['company', 'role', 'date', 'status']).map(name => field(name, edit.values[name], `m-${name}`)),
  guess.subject && el('p', { class: 'why' }, el('span', { class: 'subject' }, T.quote(guess.subject))), error, el('p', { class: 'acts' }, el('button', { type: 'submit', class: 'btn solid' }, T.accept), el('button', { type: 'button', class: 'link', onclick: close }, T.cancel)));
  if (edit.message) { error.textContent = edit.message; error.hidden = false; edit.message = ''; }
  edit.node = el('li', { class: 'row editing', 'data-guess': guess.id, 'aria-label': T.editOf(guessName(guess)) }, form);
  return edit.node;
}

// The guess goes to the left, where the calendar is. Nothing moves for the keyboard, or when the student asked for calm.
const leave = (guess, event) => { const node = [...document.querySelectorAll('[data-guess]')].find(item => item.dataset.guess === guess.id); return !node || calm.matches || !event.detail ? null : node.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-1rem)' }], { duration: 150, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' }).finished.catch(() => {}); };
function nextGuess(at) { // the next one is ready under the same key
  const next = openGuesses()[Math.min(at, openGuesses().length - 1)];
  (next && keepTo(`accept-${next.id}`)) || $('panel-title').focus({ preventScroll: true });
}
const placeOf = guess => openGuesses().findIndex(other => other.id === guess.id);
const post = (guess, body) => call('POST', `/api/mail/${encodeURIComponent(guess.id)}`, body);

async function acceptGuess(guess, fields, event, form, error) {
  const at = placeOf(guess), button = event.currentTarget; if (!form) button.disabled = true;
  try {
    const { row } = await post(guess, { action: 'accept', ...fields });
    if (form) view.mailEdit = null; view.mailNote = null;
    if (guess.kind === 'new' && row && isDay(row.date)) { if (row.sentCounted) view.fresh.set(row.date, 1); view.month = monthOf(row.date); }
    await Promise.all([leave(guess, event), load().catch(() => {})]); render(); nextGuess(at);
    const name = (row && row.company) || fields.company || guessName(guess), group = row && STATUSES.includes(row.statusGroup) ? row.statusGroup : fields.status || guess.status;
    toast(guess.kind === 'new' ? T.added(name, row && isDay(row.date) && shortDay(row.date)) : T.nowIs(name, T[`s_${group}`].toLocaleLowerCase(T.locale)), T.undo, () => reopen([guess.id]));
  } catch (problem) { await mailProblem(problem, guess, form, error); }
}
async function dismissGuess(guess, event) {
  const at = placeOf(guess); event.currentTarget.disabled = true;
  try {
    await post(guess, { action: 'dismiss' }); await Promise.all([leave(guess, event), load().catch(() => {})]); render(); nextGuess(at);
    toast(T.dismissed(guessName(guess)), T.undo, () => reopen([guess.id]));
  } catch (problem) { await mailProblem(problem, guess); }
}
async function acceptSure(button) {
  if (unsaved(view.mailEdit)) return holdOn(view.mailEdit);
  const sure = openGuesses().filter(addable); button.disabled = true; button.textContent = T.accepting;
  try {
    await call('POST', '/api/mail/accept-sure', {}); await load().catch(() => {});
    const done = sure.filter(guess => state.mail.guesses.some(other => other.id === guess.id && other.state === 'accepted')), days = done.filter(guess => guess.kind === 'new' && guess.date).map(guess => guess.date).sort();
    for (const day of days) view.fresh.set(day, (view.fresh.get(day) || 0) + 1);
    if (days.length && !days.some(day => monthOf(day) === view.month)) view.month = monthOf(days[days.length - 1]);
    render(); nextGuess(0); toast(T.sureDone(done.length, openGuesses().length), done.length && T.undo, () => reopen(done.map(guess => guess.id)));
  } catch (problem) { await mailProblem(problem); }
}
async function reopen(ids) {
  try { for (const id of ids) await post({ id }, { action: 'reopen' }); toast(T.undone); }
  catch (problem) { if (!problem.kind) throw problem; if (problem.kind !== 'stopped') toast(problem.kind === 'changed' ? T.changed : problem.data.error || T.failed); }
  await load().catch(() => {}); render(); if (document.activeElement === document.body) keepTo(`accept-${ids[0]}`) || $('panel-title').focus({ preventScroll: true });
}
async function mailProblem(problem, guess, form, error) {
  if (!problem.kind) throw problem;
  if (problem.kind === 'duplicate') { // say which one, in the place of the guess
    const other = (problem.data.matches || [])[0] || {}, text = T.mailTwice([other.company || (guess && guess.company), other.role, isDay(other.date) && shortDay(other.date)].filter(Boolean).join(', '));
    if (form) { busy(form, false, T.accept); error.textContent = text; error.hidden = false; } else { view.mailNote = { id: guess.id, text }; render(); keepTo(`change-${guess.id}`); }
  } else if (problem.kind === 'changed') { await load().catch(() => {}); render(); toast(T.changed); }
  else if (form) { busy(form, false, T.accept); wrong(form, error, problem); }
  else if (problem.kind === 'field' && guess) editGuess(guess, mistake(problem.data.field, { value: guess[problem.data.field] || '' }) || problem.data.error || T.failed);
  else { render(); if (problem.kind !== 'stopped') toast(problem.kind === 'token' ? T.badToken : problem.data.error || T.failed); }
}

// ---------- Forms ----------

function field(name, value, id) {
  const input = name === 'status' ? null : el(name === 'note' ? 'textarea' : 'input', { id, name, value, 'data-keep': id, maxlength: LONGEST[name], max: name === 'date' ? state.today : null, type: name === 'date' ? 'date' : name === 'note' ? null : 'text', rows: name === 'note' ? 2 : null, inputmode: name === 'link' ? 'url' : null, spellcheck: name === 'link' ? 'false' : null });
  const control = input || statusSelect(value, { id, name, 'data-keep': id });
  return el('div', { class: `field f-${name}` }, el('label', { for: id }, T[`f_${name}`]), control);
}
const read = form => Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value).trim()]));
// The page says the usual mistakes in the student's language. For anything else, the words of the server.
function mistake(name, input) {
  const value = input ? input.value.trim() : '';
  if (name === 'company' && !value) return T.e_company;
  if (name === 'date' && (!isDay(value) || value > state.today)) return T.e_date;
  if (name === 'link' && !/^(https?:\/\/|mailto:)\S+$/i.test(value)) return T.e_link;
  return '';
}

function wrong(form, box, problem) { // say it next to the form, and go to the field
  const name = problem.data?.field, input = name && form.elements[name];
  for (const old of form.querySelectorAll('[aria-invalid]')) { old.removeAttribute('aria-invalid'); old.removeAttribute('aria-describedby'); }
  box.textContent = { stopped: T.notSaved, changed: T.changed, token: T.badToken }[problem.kind] || mistake(name, input) || problem.data?.error || T.failed; box.hidden = false;
  if (input) { if (input.closest('[hidden]')) details(true); input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', box.id); input.focus(); }
}
function fine(form, box) { box.hidden = true; box.textContent = ''; for (const old of form.querySelectorAll('[aria-invalid]')) { old.removeAttribute('aria-invalid'); old.removeAttribute('aria-describedby'); } }
function busy(form, on, label) { const button = form.querySelector('[type="submit"]'); button.disabled = on; button.textContent = label; form.setAttribute('aria-busy', String(on)); }

function renderAdd() {
  const box = $('add-details'); $('a-date').max = state.today;
  if (box.dataset.lang !== view.lang) { // only when the words change, so a background refresh never touches what is being typed
    const kept = read($('add')); box.dataset.lang = view.lang;
    box.replaceChildren(...['status', 'location', 'link', 'cv_used', 'note'].map(name => field(name, kept[name] ?? (name === 'status' ? 'sent' : ''), `a-${name}`)));
    $('add-twice').hidden = true; fine($('add'), $('add-error'));
  }
  showFormDay(); showKnown();
}
// The day of the form is today, unless the student chose another one: 'hand' in the field, or 'link' with "Add an application for this day".
// A day that is not today is always said in words. After an add, the form is back to today.
function setFormDay(iso, from) { view.dayFrom = from; $('a-date').value = iso; showFormDay(); }
function showFormDay() {
  const input = $('a-date'); if (!view.dayFrom) input.value = state.today;
  const day = input.value, other = isDay(day) && day < state.today, text = other ? T.notToday(longDay(day)) : '';
  if ($('add-day').dataset.said === text) return;
  $('add-day').dataset.said = text;
  $('add-day').replaceChildren(...(other ? [el('span', {}, text), ' ', el('button', { type: 'button', class: 'link', onclick: () => { setFormDay(state.today, ''); $('a-company').focus({ preventScroll: true }); } }, T.useToday)] : []));
}
function details(open) { $('add-details').hidden = !open; $('add-more').setAttribute('aria-expanded', String(open)); $('add-more').textContent = open ? T.less : T.more; }
function openSheet(open) { document.body.classList.toggle('writing', open); $('add-open').setAttribute('aria-expanded', String(open)); }
function openAdd(iso) {
  openSheet(true); if (iso) setFormDay(iso, iso === state.today ? '' : 'link');
  $('a-company').focus({ preventScroll: true }); $('add').scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
}

// While a known company is typed, the page already answers "yes, on that day".
function showKnown() {
  const typed = sameCompany($('a-company').value), box = $('add-known');
  const rows = typed.length > 1 ? state.rows.filter(row => sameCompany(row.company) === typed).sort((a, b) => b.day.localeCompare(a.day)) : [];
  box.hidden = !rows.length || !$('add-twice').hidden; box.replaceChildren();
  if (rows.length) box.append(el('span', {}, T.known([rows[0].role, statusName(rows[0]).toLocaleLowerCase(T.locale)].filter(Boolean).join(', '), rows[0].day && shortDay(rows[0].day))), ' ', el('button', { type: 'button', class: 'link', onclick: () => search($('a-company').value.trim(), true) }, T.see));
}

async function submitAdd(again) {
  const form = $('add'); fine(form, $('add-error')); $('add-twice').hidden = true;
  if (!read(form).company) return wrong(form, $('add-error'), new Problem('field', { field: 'company' }));
  // The page may have been open since yesterday: ask which day it is before writing one.
  busy(form, true, T.adding);
  try { if (await load()) render(); } catch (problem) { busy(form, false, T.add); if (!problem.kind) throw problem; if (problem.kind === 'stopped') return wrong(form, $('add-error'), problem); }
  busy(form, false, T.add);
  const body = { date: '', role: '', location: '', link: '', cv_used: '', note: '', ...read(form) };
  if (!body.status) body.status = 'sent';
  if ($('a-date').validity.badInput) return wrong(form, $('add-error'), new Problem('field', { field: 'date' }));
  busy(form, true, T.adding);
  try {
    const { row } = await call('POST', '/api/rows', again ? { ...body, again: true } : body), iso = isDay(row?.date) ? row.date : '';
    for (const name of ['company', 'role', 'location', 'link', 'cv_used', 'note']) form.elements[name].value = '';
    form.elements.status.value = 'sent'; form.elements.status.dispatchEvent(new Event('change', { bubbles: true })); $('add-known').hidden = true;
    setFormDay(state.today, '');
    if (row?.sentCounted) view.fresh.set(iso, 1);
    clearSearch(); view.panel = 'day'; view.day = iso; if (iso) { view.month = monthOf(iso); view.focus = iso; }
    toast(T.added(body.company, iso && shortDay(iso))); openSheet(false);
    await load().catch(() => {}); render(0, true);
    if (phone.matches) $('calendar').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); else $('a-company').focus({ preventScroll: true });
  } catch (problem) {
    if (problem.kind === 'duplicate') twice(problem.data.matches || []);
    else if (problem.kind) wrong(form, $('add-error'), problem); else throw problem;
  } finally { busy(form, false, T.add); }
}
function twice(matches) {
  const box = $('add-twice'); $('add-known').hidden = true;
  box.replaceChildren(el('h2', {}, T.twice), el('p', {}, T.twiceText),
    el('ul', {}, matches.slice(0, 5).map(row => el('li', {}, el('strong', {}, String(row.company || T.noCompany)), [row.role, isDay(row.date) ? shortDay(row.date) : T.noDate.toLocaleLowerCase(T.locale), T[`s_${row.statusGroup}`] && row.statusGroup !== 'other' ? T[`s_${row.statusGroup}`].toLocaleLowerCase(T.locale) : row.status].filter(Boolean).map(text => `, ${text}`).join('')))),
    el('p', { class: 'acts' }, el('button', { type: 'button', class: 'btn', onclick: () => submitAdd(true) }, T.addAnyway), el('button', { type: 'button', class: 'link', onclick: () => { box.hidden = true; $('a-company').focus(); showKnown(); } }, T.leave)));
  box.hidden = false; box.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
}

// What a form shows for a row of the list, or for a guess.
const valuesOf = row => ('day' in row ? { company: row.company, role: row.role, date: row.day, status: chosen(row), location: row.location, link: row.link, cv_used: row.cv_used, note: row.note } : { company: row.company, role: row.role, date: row.date, status: row.status });
// Is there something in this form that closing it would lose?
function unsaved(edit) {
  if (!edit) return false;
  const before = valuesOf(edit.was); return Boolean(edit.half) || Object.keys(edit.values).some(key => edit.values[key].trim() !== before[key].trim());
}
const closeEdit = () => { if (!unsaved(view.edit)) view.edit = null; };
function holdOn(edit) { // one form at a time: go back to the one that is not saved
  const error = edit.node?.querySelector('.error'); if (!edit.node?.isConnected) return toast(T.saveFirst);
  error.textContent = T.saveFirst; error.hidden = false; edit.node.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  (edit.node.querySelector('input') || edit.node.querySelector('select')).focus({ preventScroll: true });
}

function startEdit(row) {
  if (unsaved(view.edit)) return holdOn(view.edit);
  view.edit = { was: row, values: valuesOf(row) };
  renderPanel(); $('e-company').focus({ preventScroll: true });
}
function stopEdit() { const edit = view.edit; view.edit = null; renderPanel(); (edit && !edit.gone && keepTo(`edit-${edit.was.index}`)) || $('panel-title').focus({ preventScroll: true }); }
function editRow() {
  const edit = view.edit; if (edit.node && edit.lang === view.lang && !edit.message) return edit.node; // the same form, with the place of the cursor
  const error = el('p', { class: 'error', id: 'e-error', role: 'alert', hidden: true });
  const form = el('form', { class: 'fields', novalidate: true, autocomplete: 'off',
    oninput: () => { edit.values = { ...edit.values, ...read(form) }; edit.half = form.elements.date.validity.badInput; }, onkeydown: event => { if (event.key === 'Escape') { event.preventDefault(); stopEdit(); } },
    onsubmit: event => { event.preventDefault(); saveEdit(form, error); } },
  ['company', 'role', 'date', 'status', 'location', 'link', 'cv_used', 'note'].map(name => field(name, edit.values[name], `e-${name}`)),
  error, el('p', { class: 'acts' }, el('button', { type: 'submit', class: 'btn solid' }, T.save), el('button', { type: 'button', class: 'link', onclick: stopEdit }, T.cancel)));
  if (edit.message) { error.textContent = edit.message; error.hidden = false; edit.message = ''; }
  edit.lang = view.lang; edit.node = el('li', { class: 'row editing', 'aria-label': T.editOf(nameOf(edit.was)) }, form);
  return edit.node;
}
async function saveEdit(form, error) {
  const edit = view.edit, now = read(form), was = edit.was, before = valuesOf(was), change = {};
  if (edit.gone) { error.textContent = T.lineGone; error.hidden = false; return; }
  for (const key of Object.keys(before)) if (now[key] !== undefined && now[key] !== before[key].trim()) change[key] = now[key];
  fine(form, error);
  if (form.elements.date.validity.badInput) return wrong(form, error, new Problem('field', { field: 'date' }));
  if (!Object.keys(change).length) return stopEdit();
  if (change.company === '') return wrong(form, error, new Problem('field', { field: 'company' }));
  busy(form, true, T.saving);
  try {
    // The server writes today for an offer that becomes "sent" without a day. This form shows a day: that one is meant.
    await call('PATCH', `/api/rows/${encodeURIComponent(was.id)}`, { ...(change.status === undefined ? {} : { date: was.date }), ...change, version: state.version });
    view.edit = null; if (isDay(change.date || '')) { view.month = monthOf(change.date); if (view.panel === 'day') view.day = change.date; view.focus = change.date; }
    toast(T.saved(now.company || nameOf(was))); await load().catch(() => {}); render(); keepTo(`edit-${was.index}`) || $('panel-title').focus({ preventScroll: true });
  } catch (problem) {
    if (!problem.kind) throw problem;
    if (problem.kind === 'changed') { edit.message = T.fileMoved; await load().catch(() => {}); render(); $('e-company')?.focus({ preventScroll: true }); }
    else { busy(form, false, T.save); wrong(form, error, problem); }
  }
}

// ---------- Changing a status ----------

// One after the other: a second choice waits until the list is up to date after the first one.
let lastWrite = Promise.resolve();
const inTurn = work => (lastWrite = lastWrite.then(work, work));

// "stay": the keyboard goes back to this field. Otherwise it stays where the student went.
function changeStatus(given, status, stay) {
  if (view.step) saveStep();
  const select = document.querySelector(`[data-keep="status-${given.index}"]`); if (select) select.disabled = true;
  return inTurn(() => writeStatus(given, status, stay));
}
async function writeStatus(given, status, stay) {
  // Only this same line: its number, or the same company and role, can be another application now.
  const row = sameRow(given), after = row && await patch(row, { status }); if (!row) toast(T.changed);
  if (after) {
    // An offer found last week and sent today was applied to today: the server moves its day, and undo puts both back.
    const moved = after.date !== row.date, sentToday = status === 'sent' && !row.counted && after.date === state.today;
    if (sentToday) view.fresh.set(state.today, 1);
    const back = { status: row.status, ...(moved ? { date: row.day } : {}) }, canUndo = row.group !== 'other' && (!moved || row.day); // the word of the file, such as "envoyé"
    const left = sameRow({ ...after, index: row.index }); // its place may be another one now
    render(); if (stay) (left && keepTo(`status-${left.index}`)) || $('panel-title').focus({ preventScroll: true });
    toast(sentToday ? T.nowSent(nameOf(row), shortDay(state.today)) : T.nowIs(nameOf(row), T[`s_${status}`].toLocaleLowerCase(T.locale)), canUndo && left && T.undo, () => inTurn(async () => {
      const now = sameRow(left); if (!now) return toast(T.undoLate); // changed by hand since: an undo would lose it
      if (await patch(now, back)) toast(T.undone); render();
    }));
  } else { render(); const now = sameRow(given); if (stay) (now && keepTo(`status-${now.index}`)) || $('panel-title').focus({ preventScroll: true }); }
}
async function patch(row, change, again) {
  try { const { row: after } = await call('PATCH', `/api/rows/${encodeURIComponent(row.id)}`, { ...change, version: state.version }); await load().catch(() => {}); return after; }
  catch (problem) {
    if (!problem.kind) throw problem;
    if (problem.kind === 'changed') { // somewhere else in the file: this line is still the same, so the change is still right
      await load().catch(() => {}); const same = !again && sameRow(row); if (same) return patch(same, change, true);
      toast(T.changed);
    } else if (problem.kind !== 'stopped') toast(problem.kind === 'token' ? T.badToken : problem.data.error || T.failed);
    return null;
  }
}

let toastTimer;
function toast(text, action, run) {
  const box = $('toast'); clearTimeout(toastTimer);
  box.replaceChildren(el('p', {}, text), ...(action ? [el('button', { type: 'button', class: 'link', onclick: () => { hide(); run(); } }, action)] : []));
  box.classList.add('on');
  const hide = () => { box.classList.remove('on'); clearTimeout(toastTimer); }, wait = () => { clearTimeout(toastTimer); toastTimer = setTimeout(() => (box.matches(':hover, :focus-within') ? wait() : hide()), action ? 8000 : 5000); };
  wait();
}

// ---------- Moving around ----------

function goMonth(month, options = {}) {
  if (month === view.month || !/^\d{4}-\d{2}$/.test(month)) return;
  const way = month > view.month ? 1 : -1; view.month = month; view.before = null;
  withFocus(() => renderCalendar(options.still ? 0 : way));
}
function chooseDay(iso) {
  // Leaving the day of "Add an application for this day" with nothing typed: the form is back to today.
  if (view.dayFrom === 'link' && iso !== $('a-date').value && !$('a-company').value.trim() && !$('a-role').value.trim()) setFormDay(state.today, '');
  view.day = iso; view.panel = 'day'; closeEdit(); view.before = null;
  if (iso) { view.month = monthOf(iso); view.focus = iso; }
  withFocus(() => { renderCalendar(); renderPanel(true); });
  const n = state.rows.filter(row => row.day === iso).length; say(`${$('panel-title').textContent}, ${n}`);
}
function openPanel(name) { if (view.panel === name) return; view.panel = name; view.shown = PAGE; closeEdit(); if (!unsaved(view.mailEdit)) view.mailEdit = null; view.mailNote = null; withFocus(() => { renderCalendar(); renderPanel(true); }); }
// On a phone the list is under the calendar: bring its title into view, only when it is out of sight.
function reveal() { const top = document.querySelector('.book').getBoundingClientRect().top; if (top > innerHeight * .7 || top < 0) document.querySelector('.book').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); }

let typing;
function search(text, now) {
  const was = searching(); view.query = text; if ($('search').value !== text) $('search').value = text;
  clearTimeout(typing); typing = setTimeout(() => applySearch(was), now ? 0 : 140);
}
function setStatusFilter(key) { const was = searching(); view.status = key; applySearch(was); }
function applySearch(was) {
  view.shown = PAGE; closeEdit();
  if (searching()) {
    if (!was) view.before = { month: view.month, panel: view.panel };
    view.panel = 'all';
    const last = matching(state.rows).reduce((max, row) => (row.day > max ? row.day : max), ''), month = last && monthOf(last); // show the newest match
    if (month && !matching(state.rows).some(row => monthOf(row.day) === view.month)) view.month = month;
  } else if (view.before) { view.month = view.before.month; if (was && !view.status) view.panel = view.before.panel === 'all' ? 'all' : view.before.panel; view.before = null; }
  render();
  if (view.query.trim()) say($('panel-title').textContent);
}
function clearSearch() { clearTimeout(typing); view.query = ''; view.status = ''; view.before = null; view.shown = PAGE; $('search').value = ''; }

// Drawing again must not lose the keyboard position. The fields of a line follow this line, when other lines were added or removed.
let drawn = [];
function placeNow(keep) {
  const [, name, index] = /^(edit|status|offer)-(\d+)$/.exec(keep) || [], was = drawn[index], at = state.rows[index]; if (!was) return keep;
  const now = sameRow(was) || (drawn.length === state.rows.length && at.company === was.company && at.role === was.role ? at : null); return now ? `${name}-${now.index}` : '';
}
function withFocus(work) {
  const at = document.activeElement, { day } = at?.dataset || {}, keep = view.step && view.step.field === at ? `status-${view.step.row.index}` : placeNow(at?.dataset?.keep), place = keep ? `[data-keep="${CSS.escape(keep)}"]` : day ? `[data-day="${day}"]` : at?.id ? `#${at.id}` : '';
  work(); drawn = state.rows;
  if (place && document.activeElement !== at) document.querySelector(place)?.focus({ preventScroll: true });
  if (view.step && !document.querySelector(`[data-keep="status-${view.step.row.index}"]`)) saveStep(); // its line is no longer shown
}
function keepTo(key) { const node = document.querySelector(`[data-keep="${CSS.escape(key)}"]`); node?.focus({ preventScroll: true }); return node; }
function render(way, moved) {
  if (!state.ready) return;
  $('main').hidden = false; $('foot').hidden = false;
  withFocus(() => { renderHead(); renderAdd(); renderCalendar(way); renderPanel(moved); });
}

// ---------- Events ----------

$('search').addEventListener('input', event => search(event.target.value));
$('search').addEventListener('keydown', event => { if (event.key === 'Escape' && event.target.value) { event.preventDefault(); search('', true); } if (event.key === 'Enter') { search(event.target.value, true); if (phone.matches) { event.target.blur(); setTimeout(reveal, 60); } } });
for (const button of document.querySelectorAll('[data-lang]')) button.addEventListener('click', () => {
  view.lang = button.dataset.lang; try { localStorage.setItem('tracker-language', view.lang); } catch { /* storage closed */ }
  renderWords(); render();
});
$('prev').addEventListener('click', () => goMonth(turn(view.month, -1)));
$('next').addEventListener('click', () => goMonth(turn(view.month, 1)));
$('go-today').addEventListener('click', () => { view.focus = state.today; goMonth(monthOf(state.today)); chooseDay(state.today); $('grid').querySelector('.today').focus({ preventScroll: true }); });

$('grid').addEventListener('click', event => {
  const day = event.target.closest('.day'); if (!day) return;
  const iso = day.dataset.day; chooseDay(iso); $('grid').querySelector(`[data-day="${iso}"]`).focus({ preventScroll: true }); if (event.detail) reveal(); // a mouse or a finger, not the keyboard
});
$('grid').addEventListener('keydown', event => {
  const day = event.target.closest('.day'); if (!day || event.ctrlKey || event.metaKey || event.altKey) return;
  const iso = day.dataset.day, far = by => { const month = turn(monthOf(iso), by); return `${month}-${String(Math.min(+iso.slice(8), lengthOf(month))).padStart(2, '0')}`; };
  const to = { ArrowLeft: () => move(iso, -1), ArrowRight: () => move(iso, 1), ArrowUp: () => move(iso, -7), ArrowDown: () => move(iso, 7), Home: () => move(iso, -weekday(iso)), End: () => move(iso, 6 - weekday(iso)), PageUp: () => far(-1), PageDown: () => far(1) }[event.key];
  if (!to) return;
  event.preventDefault(); const next = to(); view.focus = next;
  if (monthOf(next) !== view.month) { view.month = monthOf(next); view.before = null; renderCalendar(); }
  for (const other of $('grid').querySelectorAll('.day')) other.tabIndex = other.dataset.day === next ? 0 : -1;
  $('grid').querySelector(`[data-day="${next}"]`).focus({ preventScroll: false });
});

for (const tab of document.querySelectorAll('[role="tab"]')) {
  tab.addEventListener('click', () => openPanel(tab.dataset.panel));
  tab.addEventListener('keydown', event => {
    const list = ['day', 'due', 'all', ...(state.mail ? ['mail'] : [])], many = list.length, at = list.indexOf(tab.dataset.panel), to = { ArrowRight: list[(at + 1) % many], ArrowLeft: list[(at + many - 1) % many], Home: 'day', End: list[many - 1] }[event.key];
    if (to) { event.preventDefault(); openPanel(to); $(`tab-${to}`).focus(); }
  });
}

$('add').addEventListener('submit', event => { event.preventDefault(); if ($('add').getAttribute('aria-busy') !== 'true') submitAdd(false); });
$('add').addEventListener('input', event => { if (event.target.id === 'a-company') showKnown(); if (event.target.id === 'a-date') { view.dayFrom = 'hand'; showFormDay(); } if (event.target.getAttribute('aria-invalid')) fine($('add'), $('add-error')); });
$('add').addEventListener('keydown', event => { if (event.key === 'Escape' && document.body.classList.contains('writing')) { openSheet(false); $('add-open').focus(); } });
$('add-open').addEventListener('click', () => { const open = !document.body.classList.contains('writing'); openSheet(open); if (open) $('a-company').focus(); });
$('add-more').addEventListener('click', () => { const open = $('add-details').hidden; details(open); if (open) $('a-status').focus(); });
document.addEventListener('change', event => paint(event.target));
document.addEventListener('pointerdown', () => { pressed = true; }, true); document.addEventListener('keydown', () => { pressed = false; }, true);
for (const end of ['pointerup', 'pointercancel']) document.addEventListener(end, settle, true);

// The command line or Internship Hunter may have changed the file: look again when the student comes back.
let looked = 0;
const lookAgain = () => { if (document.visibilityState === 'visible' && state.ready && Date.now() - looked > 1500) { looked = Date.now(); refresh(); } };
addEventListener('focus', lookAgain); document.addEventListener('visibilitychange', lookAgain);
// Once a minute while the page is in view: midnight passes, or another program writes in the file. The tracker says which
// day it is, not the browser: the two can disagree by an hour about the time zone.
setInterval(lookAgain, 60000);

renderWords();
refresh(true);
})();
