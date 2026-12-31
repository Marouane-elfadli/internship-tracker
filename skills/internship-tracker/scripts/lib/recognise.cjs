'use strict';
// Which emails are about an application, and what do they say? Simple rules, French and English.
// A wrong "sure" costs more than a "maybe": when words can mean two things, the answer is "maybe".
const { createHash } = require('node:crypto');
const { daysBetween } = require('./days.cjs');
const { words, companyKey, similarRole, roleWords } = require('./matching.cjs');

const PLATFORMS = /(?:^|\.)(?:linkedin|indeed|indeedemail|greenhouse|greenhouse-mail|lever|myworkday|myworkdayjobs|smartrecruiters|teamtailor|teamtailor-mail|ashbyhq|workable|workablemail|recruitee|jobvite|icims|taleo|successfactors|welcometothejungle|wttj|hellowork|apec|rekrute|stagiaires|emploi|jobteaser|glassdoor|monster|wellfound|angel|bamboohr|breezy|personio|join|flatchr|taleez|joinhandshake|cadremploi|francetravail)\.[a-z]{2,4}$/;
const FREE_MAIL = /(?:^|\.)(?:gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|mac|proton|protonmail|gmx|aol|laposte|free|sfr|wanadoo|menara|zoho|mail)\.[a-z.]{2,7}$|^orange\.fr$/;
const SCHOOL = /(?:^|\.)(?:univ|uni|ens|ecole|school|student|lycee)[^.]*\.|universit|\.edu(?:\.|$)|\.ac\.[a-z]{2}$/;
const NOT_NAMES = new Set('linkedin indeed gmail google mail greenhouse lever workday myworkday smartrecruiters teamtailor ashby workable recruitee taleez hellowork glassdoor jobteaser monster noreply nousvous team talent hr rh recruiting recruitment recrutement careers jobs stage internship intern data master'.split(' '));

const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘`]/g, "'").toLowerCase().replace(/[ \t]+/g, ' ');
const oneOf = (...parts) => new RegExp(parts.join('|'));
const sentencesOf = (mail) => [mail.subject, ...mail.text.split(/(?<=[.!?])\s+|\n\s*\n/)].map((part) => fold(part.replace(/\n/g, ' ')).trim()).filter(Boolean);

// "If you do not hear from us, your application was not selected" is not a refusal: the condition comes before the words.
const CONDITION = /\b(?:if|unless|in case|should you|only (?:shortlisted|selected|successful)|until|si|s'il|sans (?:reponse|retour|nouvelles?)|en l'absence|dans le cas|au cas|le cas echeant|passe ce delai|lorsque)\b/;
function says(sentences, pattern) {
  return sentences.some((sentence) => {
    const found = pattern.exec(sentence);
    const condition = found && CONDITION.exec(sentence);
    return found && (!condition || condition.index > found.index);
  });
}

const JOB = /\b(?:stages?|stagiaires?|interns?|internships?|pfe|alternance|postes?|positions?|roles?|jobs?|recrut\w*|recruit\w*|hiring|talents?|careers?|candidat(?:e|es|s)?|rh|hr|emploi)\b/;
const OTHER_KIND = /\b(?:visa|master|licence|bachelor|doctorat|admissions?|bourses?|scholarships?|student room|rooms?|logement|apartment|rental|housing|residence|loan|credit|cards?|carte|assurance|insurance|passport|store|version|mise a jour|telecharg\w*|inscription|paper|order|commande)\b/;

// ---------- What companies and job sites write ----------

const UNFINISHED = /(?:finish|complete|continue|terminez|finalisez|terminer|finaliser)\b[^.]{0,30}(?:application|candidature)|commence une candidature|not been submitted|(?:pas encore|ne sera) (?:ete )?envoyee/;
const ADVERT = /new jobs?\b|jobs? alert|job alert|nouvelles offres|alerte emploi|offres? correspond|jobs? for you|is hiring|are hiring|easy apply|apply now|postulez maintenant|conseils|questions|workshop|newsletter/;
const BULK = /unsubscribe|desabonn|desinscri/;
const CONFIRMED = oneOf(
  "your application\\b[^.]{0,90}\\b(?:was|has been) (?:successfully )?(?:sent|submitted|received)", "^application (?:submitted|received|sent)", "(?:received|got) your application",
  "(?:thank you|thanks)[^.]{0,12} for (?:applying|submitting your application|your application|taking the time to apply)", 'you (?:have )?(?:successfully )?applied (?:to|for|at)', 'items were sent to', '^indeed application',
  "recu votre (?:candidature|dossier)", "votre candidature\\b[^.]{0,130}\\b(?:a|est) (?:bien )?(?:ete )?(?:envoyee|transmise|recue|enregistree|soumise|prise en compte|parvenue)", "(?:merci|remercions|remercie)[^.]{0,30} votre candidature",
  "merci d'avoir postule", "reception de votre candidature", 'vous avez postule', "^candidature (?:envoyee|transmise|recue|indeed)", 'ont ete envoyes a',
);
const REFUSED = oneOf(
  'regret to inform', "(?:not|won't) (?:be )?(?:moving|move|progress\\w*|proceed\\w*|continu\\w*|pursu\\w*)[^.]{0,20}\\b(?:forward|with|further|your|application)", 'not to (?:proceed|move|continue|progress)', '(?:other|another|different) (?:candidates?|applicants?)',
  '(?:not|unfortunately not) (?:been )?(?:selected|successful|retained|shortlisted)', 'unable to offer', '(?:position|role|internship) (?:has been|is|was) (?:already )?filled',
  "pas (?:ete )?(?:retenue?|selectionnee?)", "(?:ne|n'|pas|regret)[^.]{0,90}(?:suite favorable|donner suite|pu retenir|vous retenir)", "(?:au|le) regret de", 'regrettons de', "(?:un autre|d'autres) (?:candidat|profil)", 'poste (?:a ete |est )?(?:deja )?pourvu', 'reponse negative',
);
const SOFT_REFUSAL = /unfortunately|malheureusement|regret/;
const INTERVIEW = oneOf(
  "(?:invit\\w*|convi\\w*|propos\\w*|planifi\\w*|schedul\\w*|fixer|organiser|book|arrange)\\b[^.]{0,70}\\b(?:entretien|interview|call|echange|appel|slot|creneau|visio)", "(?:free|available|disponibles?|disponibilites?)\\b[^.]{0,50}\\b(?:call|chat|entretien|interview|echange|appel|visio)",
  "(?:your|votre) (?:interview|entretien)\\b[^.]{0,90}\\b(?:scheduled|confirmed?|prevu|planifie|aura lieu)", 'interview (?:invitation|confirmation)', "(?:invitation|convocation) a (?:un |l')?entretien", 'like to (?:interview|meet|speak|talk)',
);
const OFFERED = oneOf('(?:pleased|delighted|happy|thrilled) to offer you', 'offer you (?:the|an?) ', "plaisir de vous (?:confirmer|proposer|offrir) (?:le|votre|un) (?:stage|poste)", 'votre candidature (?:a ete|est) (?:retenue|acceptee)', 'your application (?:has been|was|is) (?:accepted|successful)');
const TEST = oneOf('(?:online|technical|coding) (?:assessment|test|challenge)', 'test (?:technique|en ligne)', 'hackerrank', 'codility');
const ON_HOLD = oneOf('on hold', 'mis en (?:attente|pause)', '(?:keeping|keep) your (?:application|cv|resume)', '(?:conserv\\w*|gard\\w*) votre (?:candidature|cv)');
const YOUR_APPLICATION = oneOf('votre (?:candidature|dossier)', 'your application', '(?:for|to) appl(?:ying|y)\\b', 'you applied', '(?:avez|avoir) postule');

const FORWARD = /^\s*(?:fwd?|tr|wg)\s*:/i;
const REPLY = /^\s*(?:re|rép|aw|sv)\s*:/i;
const AWAY = /^\s*(?:automatic reply|auto(?:matic)?[- ]?reply|out of office|réponse automatique|absence\b|absent)/i;
const BOUNCED = /^(?:mailer-daemon|postmaster)@/;
const NOT_DELIVERED = /^\s*(?:undeliver|delivery (?:status|failure)|mail delivery|returned mail|échec|non remis|message non distribué)/i;

const domainOf = ({ address }) => address.slice(address.lastIndexOf('@') + 1);
const isPlatform = (one) => PLATFORMS.test(domainOf(one));

function readReceived(mail) {
  if (FORWARD.test(mail.subject) || mail.auto || AWAY.test(mail.subject)) return null;
  const sentences = sentencesOf(mail);
  const all = sentences.join(' . ');
  const platform = isPlatform(mail.from);
  const confirmed = says(sentences, CONFIRMED);
  if (UNFINISHED.test(all) || (OTHER_KIND.test(all) && !JOB.test(all))) return null;
  const refused = says(sentences, REFUSED);
  const interview = says(sentences, INTERVIEW);
  if (ADVERT.test(all) && !confirmed && !refused && !interview) return null;
  const about = YOUR_APPLICATION.test(all);
  const bulk = BULK.test(all) && !platform;
  const answer = (status, sure, why) => ({ kind: 'answer', status, sure: sure && !bulk && !ADVERT.test(all), why, about: about && !bulk });
  if (refused) return interview ? answer('refused', false, 'unclear') : answer('refused', true, 'refused');
  if (says(sentences, OFFERED)) return interview ? answer('interview', false, 'unclear') : answer('accepted', false, 'accepted');
  if (interview) return answer('interview', true, 'interview');
  if (says(sentences, TEST)) return answer('answered', false, 'test');
  if (confirmed) return { kind: 'application', sure: (platform || JOB.test(all)) && !bulk && !FREE_MAIL.test(domainOf(mail.from)), why: 'confirmed' };
  if (about && (says(sentences, ON_HOLD) || SOFT_REFUSAL.test(all))) return answer('answered', false, 'unclear');
  if (SOFT_REFUSAL.test(all) && /candidature|application/.test(all)) return answer('answered', false, 'unclear');
  return REPLY.test(mail.subject) ? { kind: 'reply' } : null;
}

// ---------- What the student writes ----------

const APPLYING = oneOf(
  "(?:adress\\w*|soumet\\w*|propos\\w*|transm\\w*|present\\w*|envoie|envoyer)\\b[^.]{0,70}\\b(?:ma candidature|mon cv|curriculum)", "ci-joint\\w*[^.]{0,40}\\bma candidature", 'je postule', "(?:souhait\\w*|voudrais|aimerais) (?:postuler|effectuer un stage|rejoindre|integrer)",
  "recherche (?:d'|actuellement )?(?:un |mon )?stage", "i(?:'m| am) (?:applying|writing to apply)", "(?:like|love|want|wish) to (?:apply|join)", '(?:consider|submit\\w*) my application', "looking for (?:an?|my) [^.]{0,50}(?:internship|placement)", '^applying for',
);
const FOLLOWING_UP = oneOf(
  '\\brelanc', "(?:revenir|reviens) vers vous", "sans (?:nouvelles|reponse|retour)", "pas (?:eu|recu) de (?:retour|reponse)", '^suite a ma candidature', "candidature (?:envoyee|deposee|transmise) (?:le|il y a|du)", 'follow(?:ing)?[- ]up', 'any (?:news|update)', "j'ai postule", 'i (?:have )?applied', 'ou en est',
);
const NOT_APPLYING = /\b(?:relire|ton avis|tu peux|peux-tu|t'envoie|salut|coucou|bisous|recommand\w*|recommendation|attestation|convention|rapport de stage|soutenance|apartment|rental|room|logement|crash\w*)\b/;
const CV_FILE = /(?:^|[^a-z])(?:cv|resume|curriculum|vitae)(?:[^a-z]|$)/;

function readSent(mail, me) {
  const others = mail.to.filter(({ address }) => !me.includes(address) && address !== mail.from.address);
  if (!others.length || FORWARD.test(mail.subject)) return null;
  const sentences = sentencesOf(mail);
  const all = sentences.join(' . ');
  if (NOT_APPLYING.test(all) || (OTHER_KIND.test(all) && !JOB.test(all))) return null;
  if (sentences.some((sentence) => FOLLOWING_UP.test(sentence))) return { kind: 'follow-up', others };
  const applying = sentences.some((sentence) => APPLYING.test(sentence));
  const cv = mail.attachments.some((name) => CV_FILE.test(fold(name.replace(/([a-z])([A-Z])/g, '$1 $2')))) || (mail.attachments.length > 0 && /\b(?:cv|resume|curriculum|ma candidature)\b/.test(all));
  const about = /candidature|internship|\bstage\b|\bpfe\b|application|alternance/.test(all);
  if (!about || !(applying || (cv && /candidature|application|stage|intern|pfe/.test(sentences[0])))) return null;
  const places = new Set(others.map(domainOf));
  const direct = places.size === 1 && !SCHOOL.test(domainOf(others[0])) && !FREE_MAIL.test(domainOf(others[0]));
  const reply = REPLY.test(mail.subject);
  return { kind: reply ? 'late' : 'application', sure: applying && cv && direct && !reply, why: applying && cv ? 'sentCv' : applying ? 'noCv' : 'onlyCv', others };
}

// ---------- The company and the role, only from words that are written ----------

const WORD = "[\\p{Lu}\\d][\\p{L}\\d&'’+]*(?:[-.][\\p{L}\\d]+)*";
const NAME = `(${WORD}(?: (?:(?:(?:of|de|du|des|la|le|les|and|et|the|&) ){1,2}|[dl]['’])?${WORD}){0,7})`;
const COMPANY = [
  `(?:sent|submitted|envoyée?s?|transmise?|soumise?) (?:to|à|chez) ${NAME}`,
  `(?:[Aa]pplying|[Aa]pplied|[Aa]pplication|[Cc]andidature|postulé) (?:to|at|with|chez|à|auprès de) ${NAME}`,
  `(?:société|entreprise|company) ${NAME}`,
  `(?:applying|applied|apply|application|candidature|role|position|poste|job|internship|stage)\\b[^.\\n]{0,110}? (?:at|chez|au sein de) (?:l['’])?${NAME}`,
  `(?:interest in|intérêt pour|joining|join|rejoindre|update from|recrute pour) ${NAME}`,
].map((pattern) => new RegExp(pattern, 'u'));

const isName = (text) => { const key = words(text).join(''); return key.length > 1 && !NOT_NAMES.has(key) && !/^\d+$/.test(key); };

function writtenCompany(text) {
  for (const pattern of COMPANY) {
    const name = pattern.exec(text)?.[1].replace(/['’.-]+$/, '');
    if (name && isName(name)) return name;
  }
  return '';
}

const GENERIC = /^(?:the|l['’]?équipe|équipe|equipe|service|recrutement|rh|hr|talents?|acquisition|recruiting|recruitment|recruiters?|careers?|jobs?|hiring|team|human resources|ressources humaines|candidatures?|no-?reply|notifications?|from|via|de|du|people|stages?)$/i;
function senderCompany({ name, address }) {
  let text = name.replace(/\s*\(?via [^)]*\)?$/i, '').replace(/["']/g, '');
  text = /^.{2,40}? (?:from|de chez|@|at) (.+)$/.exec(text)?.[1] || /\(([^)]+)\)$/.exec(text)?.[1] || text;
  const parts = text.split(/[\s|,]+/).filter(Boolean);
  let removed = 0;
  while (parts.length && GENERIC.test(parts[0])) { parts.shift(); removed += 1; }
  while (parts.length && GENERIC.test(parts.at(-1))) { parts.pop(); removed += 1; }
  const found = parts.join(' ');
  // "Maya Lind" alone is a person. A name that starts like its domain is the company: "Winter Fox Outdoor", winterfox.example.
  const own = companyKey(domainCompany(address, ''));
  return isName(found) && !found.includes('@') && (removed || text !== name || isPlatform({ address }) || (own && companyKey(found).startsWith(own))) ? found : '';
}

// "rh@blue-lantern.example": "Blue Lantern", as it is written in the mail if it is there.
function domainCompany(address, text) {
  const domain = domainOf({ address });
  if (!domain || PLATFORMS.test(domain) || FREE_MAIL.test(domain)) return '';
  const parts = domain.split('.').slice(0, -1);
  if (parts.length > 1 && /^(?:co|com|ac|gov|org|net)$/.test(parts.at(-1))) parts.pop();
  const label = parts.at(-1) || '';
  const key = label.replace(/-/g, '');
  const tokens = [...text.matchAll(/[\p{L}\p{N}]+/gu)];
  for (let i = 0; i < tokens.length; i++) {
    let joined = '';
    for (let j = i; j < tokens.length && joined.length < key.length; j++) {
      joined += words(tokens[j][0]).join('');
      if (joined === key && /\p{Lu}/u.test(tokens[i][0])) return text.slice(tokens[i].index, tokens[j].index + tokens[j][0].length).replace(/\s+/g, ' ');
    }
  }
  return label.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

const TITLE = "([^.,;:!?\\n\"«»“”()]{2,100}?)";
const END = "(?= +(?:chez|au sein|at|with|a (?:bien|été|retenu)|was|has|de la société|publié|and|et|position|role|job|internship|opening)\\b|\\s*[.,;:!?\\n\"»”()]| [-–|] |$)";
const ROLE = [
  '(?:stage|poste|offre|position|role|internship)[^"«“\\n]{0,20}["«“] ?([^"»”\\n]{3,100}?) ?["»”]',
  `(?:poste|position) (?:de |d['’]|of )${TITLE}${END}`,
  `(?:[Cc]andidature|postuler|[Oo]ffre) (?:au |de |pour (?:le |un ))?(?:stage|offre) (?:de |d['’]|en )?${TITLE}${END}`,
  `à l['’]offre (?:de stage )?${TITLE}${END}`,
  `(?:[Aa]pplication|[Aa]pplying|[Aa]pplied|[Aa]pply|interview|application data) for (?:the |an? |your |our )?${TITLE}${END}`,
  `(?:to|for|you) the ${TITLE} (?:position|role|internship|job)\\b`,
].map((pattern) => new RegExp(pattern, 'u'));

const EMPTY_TITLE = new Set('candi appli spont deman poste posit offre mois month six deux trois quatr votre your suite mise febru janvi fevri mars avril reche confi merci updat inter'.split(' '));
const isTitle = (text, names) => {
  if (/^(?:chez|at|au sein) /i.test(text)) return false;
  const left = [...roleWords(text)].filter((word) => !EMPTY_TITLE.has(word));
  return left.length > 0 && !names.some((name) => name && companyKey(name) === companyKey(text));
};
const cleanTitle = (text) => text.replace(/\s+/g, ' ').replace(/^(?:the|an?|un|une|le|la) /i, '').replace(/ (?:chez|au sein de|de la société|de l['’]entreprise) .*$/i, '').trim().slice(0, 120);

function writtenRole(mail, company, person) {
  const subject = mail.subject.replace(REPLY, '').trim();
  const lines = mail.text.split('\n').map((line) => line.trim()).filter(Boolean);
  if (isPlatform(mail.from)) {
    const indeed = /^(?:Indeed Application|Candidature Indeed)\s*:\s*(.+)$/i.exec(subject)?.[1];
    if (indeed) return cleanTitle(indeed);
    const at = lines.findIndex((line, index) => index > 1 && companyKey(line) === companyKey(company));
    if (at > 1 && lines[at - 1].length < 120) return cleanTitle(lines[at - 1]);
  }
  const pieces = subject.split(/\s+[-–—|]\s+|\s*:\s+/).filter((piece) => isTitle(piece, [company, person]));
  if (/\s[-–—|]\s|:\s/.test(subject) && pieces.length === 1 && !writtenCompany(pieces[0])) return cleanTitle(pieces[0]);
  for (const text of [subject, mail.text]) {
    for (const pattern of ROLE) {
      const found = pattern.exec(text)?.[1];
      if (found && isTitle(found, [company, person])) return cleanTitle(found);
    }
  }
  return '';
}

// ---------- All the messages together ----------

const DAYS_TOGETHER = 21; // a confirmation without a role belongs to the application of these days
const RANK = { sent: 0, answered: 1, interview: 2, refused: 3, accepted: 3 };
const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);

// 2: one name. 1: "Horizon Bleu" and "Groupe Horizon Bleu", close but not certain.
function nearCompany(a, b) {
  const [one, two] = [companyKey(a), companyKey(b)].sort((x, y) => x.length - y.length);
  if (one === two) return one ? 2 : 0;
  return one.length >= 5 && (two.startsWith(one) || two.endsWith(one)) ? 1 : 0;
}

const INTERESTING = /candidat|applica|apply|applied|\bstage|intern|entretien|interview|recrut|recruit|\bcv\b|resume|postul|\bposte\b|position|undeliver|delivery/;
const worthReading = (mail) => !mail.ignored && (mail.bounce || BOUNCED.test(mail.from.address) || INTERESTING.test(fold(`${mail.subject} ${mail.attachments.join(' ')} ${mail.text}`)));

// mails: what readMail gives. isKnown(company): is this company already in the list, or in the guesses of an earlier search?
function recognise(mails, me, isKnown = () => false) {
  const items = [];
  const threads = new Map();
  const seen = new Set();
  const open = () => items.filter((item) => !item.returned);

  function sameApplication({ company, role, day }) {
    return open().find((item) => item.company && nearCompany(item.company, company)
      && (item.role && role ? similarRole(item.role, role) : !item.day || !day || Math.abs(daysBetween(item.day, day)) <= DAYS_TOGETHER));
  }

  function addApplication(mail, found) {
    const known = sameApplication(found) || (found.company ? null : threads.get(mail.thread));
    if (!known) {
      const item = { ...found, evidence: [hash(mail.id)], answer: null };
      items.push(item);
      threads.set(mail.thread, item);
      return;
    }
    known.evidence.push(hash(mail.id));
    known.role ||= found.role;
    if (found.company.includes(' ') && !known.company.includes(' ') && nearCompany(known.company, found.company) === 2) known.company = found.company;
    if (found.day && (!known.day || found.day < known.day)) { known.day = found.day; if (!known.sure) Object.assign(known, { why: found.why, subject: found.subject }); }
    if (found.sure && !known.sure && known.day) Object.assign(known, { sure: true, why: found.why });
    if (!threads.has(mail.thread)) threads.set(mail.thread, known);
  }

  function addAnswer(mail, { status, sure, why, about }, { company, role }) {
    let target = threads.get(mail.thread);
    let certain = Boolean(target);
    if (!target && company) {
      const near = open().filter((item) => nearCompany(item.company, company) && (!item.day || item.day <= mail.day));
      const byRole = role ? near.filter((item) => item.role && similarRole(item.role, role)) : [];
      const possible = byRole.length ? byRole : near.filter((item) => !role || !item.role);
      target = possible.at(-1);
      certain = possible.length === 1 && (byRole.length === 1 || nearCompany(target.company, company) === 2);
    }
    if (!target) {
      if (!company || !(about || isKnown(company))) return;
      target = { company, role, day: '', sure: false, why: 'onlyAnswer', subject: mail.subject, evidence: [], answer: null };
      items.push(target);
      threads.set(mail.thread, target);
      certain = true;
    }
    target.evidence.push(hash(mail.id));
    target.role ||= role;
    const old = target.answer;
    const answer = { status, sure: sure && certain, why: sure && !certain ? 'several' : why, day: mail.day, subject: mail.subject };
    if (!old || RANK[status] > RANK[old.status] || (RANK[status] === RANK[old.status] && (answer.sure || !old.sure))) target.answer = answer;
  }

  for (const read of [...mails].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) {
    if (read.ignored || seen.has(read.id)) continue;
    seen.add(read.id);
    if (read.bounce || BOUNCED.test(read.from.address) || NOT_DELIVERED.test(read.subject)) {
      const lost = threads.get(read.thread) || items.find((item) => item.sentTo?.some((address) => read.text.includes(address)));
      if (lost?.sentTo && lost.evidence.length === 1) { lost.returned = true; threads.delete(read.thread); }
      continue;
    }
    const mine = read.sent ?? me.includes(read.from.address);
    const mail = mine ? { ...read, day: read.writtenDay } : read;
    const found = mine ? readSent(mail, me) : readReceived(mail);
    if (!found) continue;

    if (mine) {
      if (threads.has(mail.thread)) continue; // a follow-up or a reply is not a second application
      const written = writtenCompany(mail.subject) || writtenCompany(mail.text);
      const places = [...new Map(found.others.map((one) => [domainOf(one), one])).values()].slice(0, 30);
      for (const { address } of places) {
        const fromDomain = domainCompany(address, `${mail.subject}\n${mail.text}`);
        const elsewhere = Boolean(writtenCompany(mail.subject)) && places.length === 1 && !nearCompany(writtenCompany(mail.subject), fromDomain);
        const company = elsewhere ? writtenCompany(mail.subject) : fromDomain || (places.length === 1 ? written : '');
        const role = writtenRole(mail, company, mail.from.name);
        if (found.kind === 'application' || found.kind === 'late') {
          const sure = found.sure && !elsewhere && Boolean(company);
          addApplication(mail, { company, role, day: mail.day, sure, why: !company ? 'noCompany' : elsewhere ? 'otherCompany' : !found.sure && found.why === 'sentCv' ? 'unusual' : found.why, subject: mail.subject, sentTo: [address] });
        } else if (company && !open().some((item) => nearCompany(item.company, company)) && !isKnown(company)) {
          addApplication(mail, { company, role: '', day: '', sure: false, why: 'followUp', subject: mail.subject });
        }
      }
      continue;
    }

    const platform = isPlatform(mail.from);
    const strong = writtenCompany(mail.subject) || writtenCompany(mail.text);
    const sender = senderCompany(mail.from) || domainCompany(mail.from.address, `${mail.from.name}\n${mail.subject}\n${mail.text}`);
    const company = strong || sender;
    const role = writtenRole(mail, company, '');
    if (found.kind === 'application') {
      const agrees = platform || !strong || nearCompany(strong, sender) > 0;
      addApplication(mail, { company, role, day: mail.day, sure: found.sure && Boolean(company) && agrees, why: !company ? 'noCompany' : agrees && found.sure ? 'confirmed' : 'unusual', subject: mail.subject });
    } else if (found.kind === 'answer') addAnswer(mail, found, { company, role });
    else if (threads.has(mail.thread)) addAnswer(mail, { status: 'answered', sure: true, why: 'answered' }, { company, role: '' });
  }
  return { items: open().map(({ sentTo, ...item }) => ({ id: item.evidence[0], ...item })), returned: items.filter((item) => item.returned).map((item) => item.evidence[0]) };
}

module.exports = { recognise, worthReading, nearCompany, RANK, DAYS_TOGETHER };
