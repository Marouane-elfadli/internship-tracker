'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { TODAY } = require('./helpers.cjs');
const { readList, choose } = require('../skills/internship-tracker/scripts/lib/import.cjs');
const { demoText } = require('./make-demo.cjs');
const { Problem } = require('../skills/internship-tracker/scripts/lib/applications.cjs');

const list = (text, status = 'sent') => readList(Buffer.isBuffer(text) ? text : Buffer.from(text), 'old.csv', { today: TODAY, status });

test('a French list: semicolons, accents, other names, days with the day first', () => {
  const { entries, columns, leftOut } = list("Entreprise;Intitulé du poste;Date de candidature;Ville;Lien de l'offre;Statut;Commentaires;Salaire\n"
    + 'Lanterne Bleue;Data Engineer;23/12/2026;Lyon;https://jobs.example.com/1;Envoyée;"dit ; oui";900\nCerf-Volant;Analyste;05/12/2026;;;En attente;;\n');
  assert.deepEqual(entries[0], { date: '2026-12-23', company: 'Lanterne Bleue', role: 'Data Engineer', location: 'Lyon', link: 'https://jobs.example.com/1', score: '', status: 'sent', cv_used: '', note: 'dit ; oui' });
  assert.deepEqual([entries[1].date, entries[1].status], ['2026-12-05', 'sent']);
  assert.deepEqual(columns, { company: 'Entreprise', role: 'Intitulé du poste', date: 'Date de candidature', location: 'Ville', link: "Lien de l'offre", status: 'Statut', note: 'Commentaires' });
  assert.deepEqual(leftOut, ['Salaire']);
});

test('an English list', () => {
  const { entries } = list('Company Name,Position,Date Applied,Status,Notes,Follow-up date\nBlue Lantern,Tester,"Dec 23, 2026",Rejected,,2027-01-10\nOrange Kite,Dev,2026-12-01T09:00:00Z,To apply,,\n');
  assert.deepEqual(entries.map(({ company, role, date, status }) => [company, role, date, status]), [['Blue Lantern', 'Tester', '2026-12-23', 'refused'], ['Orange Kite', 'Dev', '2026-12-01', 'found']]);
});

test('a list from an old Excel, not in UTF-8, keeps its accents', () => {
  assert.equal(list(Buffer.from('Soci\xE9t\xE9;Poste\n\xC9clair;D\xE9veloppeur\n', 'latin1')).entries[0].company, 'Éclair');
  assert.equal(list(Buffer.from('\uFEFFCompany\tRole\nÉclair\tDev\n', 'utf16le')).entries[0].company, 'Éclair');
});

test('what is not understood is kept and counted, never guessed', () => {
  const { entries, noDay, noStatus } = list('company,date,status,note,link\nBlue Lantern,mid December,ghosted,hello,ask Sam\nOrange Kite,2027-05-01,,,\n');
  assert.deepEqual(entries.map(({ date, status, note, link }) => [date, status, note, link]), [['', 'ghosted', 'hello (day in the old list: mid December)', 'ask Sam'], ['', 'sent', 'day in the old list: 2027-05-01', '']]);
  assert.deepEqual([noDay, noStatus], [2, 1]);
  assert.equal(list('company\nBlue Lantern\n', 'found').entries[0].status, 'found');
});

test('a list without a company column is refused, with the names that were found', () => {
  assert.throws(() => list('name,phone\na,b\n'), (error) => error instanceof Problem && /name, phone/.test(error.message));
  assert.throws(() => list(''), Problem);
  assert.throws(() => list(Buffer.from('PK\u0003\u0004aaaa')), /Excel/);
});

test('a cell that is too long is refused with the name of its company', () => {
  assert.throws(() => list(`company,note\nBlue Lantern,ok\nOrange Kite,${'x'.repeat(5001)}\n`), (error) => error instanceof Problem && /Orange Kite.*note/.test(error.message));
});

test('a long list does not take a long time', () => {
  const lines = Array.from({ length: 20000 }, (_, i) => `23/12/2026,Company ${i},Role ${i % 50}`);
  const start = Date.now();
  const { entries } = list(`date,company,role\n${lines.join('\n')}\n`);
  assert.equal(choose(entries, entries).already.length, 20000);
  assert.ok(Date.now() - start < 5000, `${Date.now() - start} ms`);
});

test('only what is new is chosen: importing twice adds nothing', () => {
  const { entries } = list('company,role,date\nBlue Lantern,Tester,2026-12-01\nBlue Lantern,Tester,2026-12-01\nBlue Lantern,Tester,2026-12-20\nOrange Kite,Dev,2026-12-02\n');
  const first = choose(entries, []);
  assert.deepEqual([first.added.length, first.already.length], [3, 1], 'the same line twice is one application; another day is another one');
  const second = choose(entries, first.added);
  assert.deepEqual([second.added.length, second.already.length], [0, 4]);
});

test('another job in a company of the list is new, even when one of the two roles says nothing', () => {
  const rows = list('company,role,date\nOCP,Stage PFE,2026-12-01\nCapgemini Maroc,Data Engineer,2026-12-01\nBlue Lantern,Tester,2026-12-01\nRed Boat,,2026-12-01\n').entries;
  const names = (text) => { const { added, already } = choose(list(`company,role,date,link\n${text}\n`).entries, rows); return [added, already].map((some) => some.map(({ company, role }) => `${company}: ${role}`)); };
  const others = ['OCP,Cybersecurity analyst,2026-12-01,', 'OCP,Web developer,2026-12-01,', 'Capgemini France,Data Engineer,2026-12-01,', 'OCP,,2026-12-01,', 'Red Boat,Analyst,2026-12-01,'];
  assert.deepEqual(names(others.join('\n')), [['OCP: Cybersecurity analyst', 'OCP: Web developer', 'Capgemini France: Data Engineer', 'OCP: ', 'Red Boat: Analyst'], []]);
  assert.deepEqual(names('ocp,stage pfe,,\nCapgemini Morocco SA,Data Engineering intern,,\nBlue Lantern SARL,Tester (H/F),,\nRed Boat,,,'), [[], ['ocp: stage pfe', 'Capgemini Morocco SA: Data Engineering intern', 'Blue Lantern SARL: Tester (H/F)', 'Red Boat: ']]);
  const both = choose(list('company,role,date\nCapgemini Maroc,Data Engineer,2026-12-01\nCapgemini France,Data Engineer,2026-12-01\n').entries, []);
  assert.equal(both.added.length, 2, 'two countries in the same file are two lines');
  assert.equal(choose(rows, rows).added.length, 0, 'a list imported into itself adds nothing');
});

test('the demo list of the README is a valid list, with invented links only', () => {
  const { entries, noDay, noStatus, leftOut } = list(demoText(TODAY));
  assert.ok(entries.length > 40);
  assert.deepEqual([noDay, noStatus, leftOut], [0, 0, []]);
  assert.ok(entries.every(({ date, link }) => date <= TODAY && link.startsWith('https://example.com/')));
});
