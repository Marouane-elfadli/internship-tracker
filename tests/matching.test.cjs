'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { companyKey, sameOffer, findCompany, closeNames } = require('../skills/internship-tracker/scripts/lib/matching.cjs');

test('one company written in several ways is one company', () => {
  for (const [a, b] of [
    ['Blue Lantern', 'BLUE  LANTERN'], ['Blue Lantern', 'Blue-Lantern SARL'], ['Blue Lantern', 'Blue Lantern S.A.R.L.'], ['Blue Lantern', 'Blue Lantern Maroc'],
    ['Blue Lantern', 'Blue Lantern Group France'], ['Éclair Énergie', 'eclair energie'], ["L'Atelier", 'L’Atelier'], ['Blue Lantern', 'BlueLantern, Inc.'], ['Cœur Data', 'coeur data'],
  ]) assert.equal(companyKey(a), companyKey(b), `${a} / ${b}`);
});

test('two companies stay two companies', () => {
  for (const [a, b] of [['Blue Lantern', 'Blue Lagoon'], ['Maroc Telecom', 'France Telecom'], ['Group', 'Groupe'], ['!!!', '???'], ['شركة ألف', 'شركة باء']]) {
    assert.notEqual(companyKey(a), companyKey(b), `${a} / ${b}`);
  }
  assert.notEqual(companyKey('SA'), '');
});

const offer = (company, role, link = '') => ({ company, role, link });

test('the same offer is recognised by its role', () => {
  for (const [a, b] of [
    ['Data Engineer', 'Data Engineer Intern'], ['Data Engineer', 'Stage PFE - Data Engineering 2027'], ['Développeur Web', 'developpeur web (H/F)'],
    ['Data Scientist', 'Data Science Internship'], ['', 'Data Engineer'], ['Data Engineer', ''], ['Stage', 'Internship'],
  ]) assert.equal(sameOffer(offer('Blue Lantern', a), offer('Blue Lantern SARL', b)), true, `${a} / ${b}`);
});

test('another role in the same company is another offer', () => {
  for (const [a, b] of [['Data Engineer Intern', 'Data Analyst Intern'], ['Data Engineer', 'Marketing Assistant'], ['Frontend Developer', 'Backend Developer']]) {
    assert.equal(sameOffer(offer('Blue Lantern', a), offer('Blue Lantern', b)), false, `${a} / ${b}`);
  }
  assert.equal(sameOffer(offer('Blue Lantern', 'Data Engineer'), offer('Red Lantern', 'Data Engineer')), false);
});

test('the same offer is recognised by its link', () => {
  const same = (a, b) => sameOffer(offer('Blue Lantern', 'Data Engineer', a), offer('Blue Lantern', 'Marketing', b));
  assert.equal(same('https://jobs.example.com/offer/12', 'http://www.jobs.example.com/offer/12/?utm_source=x#apply'), true);
  assert.equal(same('https://jobs.example.com/?id=12', 'https://jobs.example.com/?id=13'), false);
  assert.equal(same('https://example.com', 'https://example.com/'), false, 'a home page is not an offer');
  assert.equal(same('mailto:jobs@example.com', 'mailto:jobs@example.com'), false, 'one address can receive several offers');
  assert.equal(same('LinkedIn', 'LinkedIn'), false);
});

test('a company is found by its exact name first, then by a part of it', () => {
  const rows = ['Blue Lantern', 'Blue Lantern Labs', 'Orange Kite', 'blue lantern sarl'].map((company) => ({ company }));
  const names = (query) => { const { exact, partial } = findCompany(rows, query); return [exact.map((r) => r.company), partial.map((r) => r.company)]; };
  assert.deepEqual(names('Blue Lantern'), [['Blue Lantern', 'blue lantern sarl'], ['Blue Lantern Labs']]);
  assert.deepEqual(names('kite'), [[], ['Orange Kite']]);
  assert.deepEqual(names('nothing'), [[], []]);
  assert.deepEqual(names('???'), [[], []]);
});

test('a small typing mistake gives the close names', () => {
  const rows = ['Blue Lantern', 'Orange Kite', 'Orange Kite'].map((company) => ({ company }));
  assert.deepEqual(closeNames(rows, 'Ornage Kite'), ['Orange Kite']);
  assert.deepEqual(closeNames(rows, 'Zebra'), []);
});
