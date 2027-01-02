'use strict';
// The page as a student uses it: nothing typed or chosen is lost, and what is saved is what was shown.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { TODAY, tempDir, withRows, read } = require('./helpers.cjs');
const { openPage } = require('./small-browser.cjs');
const { scanMail } = require('../skills/internship-tracker/scripts/lib/guesses.cjs');
const { load, rowsOf } = require('../skills/internship-tracker/scripts/lib/applications.cjs');

const LIST = ['2026-12-20,Alpha,Tester,,,,sent,,', '2026-12-21,Bravo,Tester,,,,sent,,', '2026-12-22,Charlie,Tester,,,,found,,', 'mid December,Delta,Tester,,,,found,,'];
const row = (file, company) => rowsOf(load(file), { today: TODAY, followUpDays: 8 }).find((one) => one.company === company);
const brief = (file, company) => { const { status, date, dateText } = row(file, company); return [status, date || dateText || '']; };

// Opens the page on the list of all the applications.
const use = (name, work, { language = 'en', lines = LIST } = {}) => test(name, async () => {
  const file = withRows(...lines);
  const page = await openPage(file, { today: TODAY, language });
  try {
    await page.click(page.find('#tab-all'));
    await work(page, file);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});
const edit = async (page, company) => { await page.click(page.labelled(`Edit ${company}`)); return page.until(() => page.find('#e-note')); };
const save = (page) => page.click(page.button('Save'));
const statusOf = (page, company) => page.labelled(`Status of ${company}`);
const outside = async (page, file, change) => { fs.writeFileSync(file, change(read(file))); page.comeBack(); await page.rest(); };

// ---- The day ----

use('edit: an offer that becomes "sent" keeps the day shown in the form', async (page, file) => {
  await edit(page, 'Charlie');
  page.choose(page.find('#e-status'), 'sent');
  assert.equal(page.find('#e-date').value, '2026-12-22');
  await save(page);
  await page.until(() => !page.find('#e-note'), 'saved');
  assert.deepEqual(brief(file, 'Charlie'), ['sent', '2026-12-22']);
});

use('edit: another day is saved as it was chosen, and an empty day is not filled in', async (page, file) => {
  await edit(page, 'Charlie');
  page.choose(page.find('#e-status'), 'sent');
  page.type(page.find('#e-date'), '2026-12-24');
  await save(page);
  await page.until(() => !page.find('#e-note'), 'saved');
  assert.deepEqual(brief(file, 'Charlie'), ['sent', '2026-12-24']);
  await edit(page, 'Delta');
  assert.equal(page.find('#e-date').value, '');
  page.choose(page.find('#e-status'), 'sent');
  await save(page);
  await page.until(() => !page.find('#e-note'), 'saved');
  assert.deepEqual(brief(file, 'Delta'), ['sent', 'mid December']);
});

// ---- The status, with the keyboard ----

use('arrow keys save nothing on the way, and Enter saves the last choice once', async (page, file) => {
  const before = read(file);
  statusOf(page, 'Charlie').focus();
  page.press('ArrowDown', 'ArrowDown', 'ArrowDown');
  await page.rest();
  assert.equal(statusOf(page, 'Charlie').value, 'sent');
  assert.equal(read(file), before);
  page.press('ArrowDown', 'ArrowDown');
  page.press('Enter');
  await page.until(() => /Charlie: interview/.test(page.toast));
  assert.deepEqual(brief(file, 'Charlie'), ['interview', '2026-12-22'], 'passing through "sent" does not touch the day');
  assert.equal(read(`${file}.bak`), before, 'one change');
  assert.equal(page.focused, 'status-2');
});

use('Escape brings the old status back', async (page, file) => {
  const before = read(file);
  statusOf(page, 'Charlie').focus();
  page.press('ArrowDown', 'ArrowDown', 'Escape');
  assert.equal(statusOf(page, 'Charlie').value, 'found');
  assert.equal(page.focused, 'status-2');
  page.labelled('Edit Alpha').focus();
  await page.rest();
  assert.equal(read(file), before);
});

use('leaving the field saves the choice, and the keyboard stays where it went', async (page, file) => {
  statusOf(page, 'Alpha').focus();
  page.press('ArrowDown');
  statusOf(page, 'Bravo').focus();
  page.press('ArrowDown', 'ArrowDown');
  await page.until(() => /Alpha: answered/.test(page.toast));
  assert.deepEqual([page.focused, statusOf(page, 'Bravo').value], ['status-1', 'interview'], 'the next choice is still there');
  assert.equal(brief(file, 'Bravo')[0], 'sent');
  page.find('#search').focus();
  await page.until(() => /Bravo: interview/.test(page.toast));
  assert.deepEqual([brief(file, 'Alpha')[0], brief(file, 'Bravo')[0], page.focused], ['answered', 'interview', 'search']);
  statusOf(page, 'Bravo').focus();
  page.press('ArrowUp');
  page.find('.to-day').focus();
  const place = page.document.activeElement.textContent;
  await page.until(() => /Bravo: answered/.test(page.toast));
  assert.equal(page.document.activeElement.textContent, place);
});

use('a click after the arrows does both: the choice is saved, and the click works', async (page, file) => {
  statusOf(page, 'Alpha').focus();
  page.press('ArrowDown');
  await page.click(page.labelled('Edit Bravo'), 80);
  await page.until(() => /Alpha: answered/.test(page.toast));
  assert.equal(page.find('#e-company').value, 'Bravo');
  assert.equal(brief(file, 'Alpha')[0], 'answered');
});

use('a choice with the mouse is saved at once, and "sent" is then sent today', async (page, file) => {
  page.choose(statusOf(page, 'Charlie'), 'sent');
  page.choose(statusOf(page, 'Alpha'), 'refused');
  await page.until(() => /Alpha: refused/.test(page.toast));
  assert.deepEqual([brief(file, 'Charlie'), brief(file, 'Alpha')], [['sent', TODAY], ['refused', '2026-12-20']]);
});

use('a choice that is not saved yet stays when the list changes outside', async (page, file) => {
  statusOf(page, 'Bravo').focus();
  page.press('ArrowDown', 'ArrowDown');
  await outside(page, file, (text) => text.replace('2026-12-20,Alpha', '2026-12-19,New Moon,Tester,,,,sent,,\n2026-12-20,Alpha'));
  assert.match(page.panel, /New Moon/);
  assert.deepEqual([statusOf(page, 'Bravo').value, page.focused, brief(file, 'Bravo')[0]], ['interview', 'status-2', 'sent']);
  fs.appendFileSync(file, '2026-12-19,Old Mill,Tester,,,,sent,,\n'); // the page has not seen this one
  page.press('Enter');
  await page.until(() => /Bravo: interview/.test(page.toast));
  assert.equal(brief(file, 'Bravo')[0], 'interview');
  assert.ok(row(file, 'Old Mill') && row(file, 'New Moon'));
});

use('a choice on a line that someone else changed is not written over it, and the page says so', async (page, file) => {
  statusOf(page, 'Bravo').focus();
  page.press('ArrowDown', 'ArrowDown');
  await outside(page, file, (text) => text.replace('Bravo,Tester,,,,sent', 'Bravo,Tester,,,,refused'));
  assert.match(page.toast, /Another program changed the file/);
  page.find('#search').focus();
  await page.rest();
  assert.deepEqual([brief(file, 'Bravo')[0], statusOf(page, 'Bravo').value], ['refused', 'refused']);
});

// ---- The text of the edit form ----

const ways = {
  'a day': (page) => page.click(page.find('[data-day="2026-12-05"]')),
  'a tab': (page) => page.click(page.find('#tab-day')),
  'a search': async (page) => { page.type(page.find('#search'), 'alpha'); await page.rest(); await page.rest(); },
  'a filter': (page) => page.click(page.document.querySelectorAll('button').find((node) => node.dataset.keep === 'filter-found')),
  'a new application': async (page) => { page.type(page.find('#a-company'), 'New Moon'); page.find('#add').fire('submit', { bubbles: true }); await page.until(() => /Written down: New Moon/.test(page.toast)); },
  'another language': (page) => page.click(page.find('[data-lang="fr"]')),
};
for (const [name, go] of Object.entries(ways)) {
  use(`text that is not saved stays in view after ${name}`, async (page, file) => {
    page.type(await edit(page, 'Bravo'), 'twenty minutes of notes');
    await go(page);
    await page.rest();
    assert.equal(page.find('#e-note')?.value, 'twenty minutes of notes');
    assert.match(page.panel, name === 'another language' ? /Bravo|Enregistrer/ : /Not saved yet: Bravo/);
    await page.click(page.find('#panel').querySelector('[type="submit"]'));
    await page.until(() => !page.find('#e-note'), 'saved');
    assert.equal(row(file, 'Bravo').note, 'twenty minutes of notes');
  });
}

use('a form without any change closes by itself, as before', async (page) => {
  await edit(page, 'Bravo');
  await page.click(page.find('#tab-due'));
  assert.equal(page.find('#e-note'), null);
});

use('Edit on another line first asks to save or cancel', async (page) => {
  page.type(await edit(page, 'Bravo'), 'notes');
  await page.click(page.labelled('Edit Alpha'));
  assert.deepEqual([page.find('#e-company').value, page.find('#e-note').value], ['Bravo', 'notes']);
  assert.match(page.find('#e-error').textContent, /Save these changes or cancel them first/);
  await page.click(page.button('Cancel'));
  await edit(page, 'Alpha');
  assert.equal(page.find('#e-company').value, 'Alpha');
});

use('the list changes outside: the text stays, and the other changes of the line are kept', async (page, file) => {
  page.type(await edit(page, 'Bravo'), 'notes');
  await outside(page, file, (text) => text.replace('Bravo,Tester,,,,sent', 'Bravo,Tester,Lyon,,,answered'));
  assert.deepEqual([page.find('#e-note').value, page.find('#e-status').value, page.find('#e-location').value], ['notes', 'answered', 'Lyon']);
  assert.match(page.find('#e-error').textContent, /changed this line.*still here/);
  await save(page);
  await page.until(() => !page.find('#e-note'), 'saved');
  const { note, status, location } = row(file, 'Bravo');
  assert.deepEqual([note, status, location], ['notes', 'answered', 'Lyon']);
});

use('the line is gone: the text stays, and nothing is written in another line', async (page, file) => {
  page.type(await edit(page, 'Bravo'), 'notes');
  await outside(page, file, (text) => text.replace(/^.*Bravo.*\n/m, ''));
  assert.equal(page.find('#e-note').value, 'notes');
  assert.match(page.find('#e-error').textContent, /no longer in your file/);
  const before = read(file);
  await save(page);
  await page.rest();
  assert.equal(page.find('#e-note').value, 'notes');
  assert.equal(read(file), before);
});

use('saving when the file has just changed: the text stays, and the second try works', async (page, file) => {
  page.type(await edit(page, 'Bravo'), 'notes');
  fs.appendFileSync(file, '2026-12-19,Old Mill,Tester,,,,sent,,\n');
  await save(page);
  await page.until(() => /still here/.test(page.find('#e-error').textContent));
  assert.equal(page.find('#e-note').value, 'notes');
  await save(page);
  await page.until(() => !page.find('#e-note'), 'saved');
  assert.equal(row(file, 'Bravo').note, 'notes');
});

use('the same messages exist in French', async (page, file) => {
  await page.click(page.labelled('Modifier Bravo'));
  page.type(page.find('#e-note'), 'mes notes');
  await page.click(page.labelled('Modifier Alpha'));
  assert.match(page.find('#e-error').textContent, /Enregistrez ou annulez/);
  await page.click(page.find('#tab-day'));
  assert.match(page.panel, /Pas encore enregistré/);
  await outside(page, file, (text) => text.replace(/^.*Bravo.*\n/m, ''));
  assert.match(page.find('#e-error').textContent, /n’est plus dans votre fichier/);
  assert.equal(page.find('#e-note').value, 'mes notes');
}, { language: 'fr' });

test('a correction of a guess from the mail is not lost either', async () => {
  const file = withRows(...LIST);
  const mail = path.join(tempDir(), 'mail.json');
  fs.writeFileSync(mail, JSON.stringify(['red-boat', 'old-mill', 'paper-moon'].map((name, i) => ({
    id: name, threadId: name, date: `2026-12-1${i}T10:00:00Z`, from: 'Sam <sam@student.example>', to: `rh@${name}.example`, subject: 'Candidature - Analyst', text: 'Je vous propose ma candidature pour un stage.', attachments: ['CV.pdf'], sent: true,
  }))));
  scanMail(file, mail, {}, { today: TODAY, followUpDays: 8 });
  const page = await openPage(file, { today: TODAY });
  try {
    await page.click(page.find('#tab-mail'));
    await page.click(page.labelled('Edit Old Mill'));
    page.type(page.find('#m-role'), 'Analyst in Lyon');
    const kept = () => assert.deepEqual([page.find('#m-company')?.value, page.find('#m-role')?.value], ['Old Mill', 'Analyst in Lyon']);
    await page.click(page.labelled('Edit Red Boat'));
    kept();
    await page.click(page.document.querySelectorAll('button').find((node) => node.dataset.keep === 'mail-sure'));
    kept();
    assert.match(page.find('#m-error').textContent, /Save these changes or cancel them first/);
    await page.click(page.labelled('Accept: Red Boat'));
    await page.until(() => row(file, 'Red Boat'));
    await page.rest();
    kept();
    await page.click(page.find('#tab-all'));
    await page.click(page.find('#tab-mail'));
    kept();
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

// ---- Undo on the page ----

use('Undo does not write over what was changed by hand in the meantime', async (page, file) => {
  page.choose(statusOf(page, 'Alpha'), 'answered');
  await page.until(() => /Alpha: answered/.test(page.toast));
  const undo = page.button('Undo');
  await outside(page, file, (text) => text.replace('Alpha,Tester,,,,answered', 'Alpha,Tester,,,,accepted'));
  await page.click(undo);
  await page.rest();
  assert.equal(brief(file, 'Alpha')[0], 'accepted');
  assert.match(page.toast, /changed in the meantime/);
});

use('Undo finds its line when lines were added above', async (page, file) => {
  page.choose(statusOf(page, 'Charlie'), 'sent');
  await page.until(() => /Charlie: sent today/.test(page.toast));
  const undo = page.button('Undo');
  await outside(page, file, (text) => text.replace('2026-12-20,Alpha', '2026-12-19,New Moon,Tester,,,,sent,,\n2026-12-20,Alpha'));
  await page.click(undo);
  await page.until(() => /Put back/.test(page.toast));
  assert.deepEqual(brief(file, 'Charlie'), ['found', '2026-12-22']);
});

use('Undo is for the right line, also when the page had not yet seen a line added above', async (page, file) => {
  fs.writeFileSync(file, read(file).replace('2026-12-20,Alpha', '2026-12-19,Old Mill,Tester,,,,sent,,\n2026-12-20,Alpha'));
  const before = read(file);
  page.choose(statusOf(page, 'Bravo'), 'refused');
  await page.until(() => /Bravo: refused/.test(page.toast));
  assert.equal(page.document.activeElement.getAttribute('aria-label'), 'Status of Bravo');
  await page.click(page.button('Undo'));
  await page.until(() => /Put back/.test(page.toast));
  assert.equal(read(file), before);
});

// ---- Two programs at the same time: the number of a line is only good for the version of the file it was read in ----

const TWINS = ['2026-12-20,Alpha,Tester,,,,sent,,', '2026-12-21,Bravo,Stage,,,,sent,,', '2026-12-22,Bravo,Stage,,,,answered,,', '2026-12-23,Charlie,Tester,,,,sent,,'];
const days = (file) => Object.fromEntries(rowsOf(load(file), { today: TODAY, followUpDays: 8 }).map(({ date, status }) => [date, status]));
const choiceAt = (page, index) => page.find(`[data-keep="status-${index}"]`);

use('a status is never written in another line when the lines moved', async (page, file) => {
  fs.writeFileSync(file, read(file).replace(/^.*Alpha.*\n/m, '').replace('Bravo,Tester,,,,sent,,', 'Bravo,Tester,,,,sent,,a note'));
  page.choose(statusOf(page, 'Charlie'), 'refused');
  page.choose(statusOf(page, 'Bravo'), 'answered');
  await page.until(() => /Another program changed the file/.test(page.toast), 'the page says it');
  await page.rest();
  assert.deepEqual([brief(file, 'Charlie')[0], brief(file, 'Bravo')[0]], ['refused', 'sent']);
});

use('nor in the other application with the same company and role', async (page, file) => {
  fs.writeFileSync(file, read(file).replace(/^.*Alpha.*\n/m, '').replace('2026-12-21,Bravo,Stage,,,,sent,,', '2026-12-21,Bravo,Stage,,,,sent,,a note'));
  page.choose(choiceAt(page, 3), 'refused');
  page.choose(choiceAt(page, 1), 'accepted');
  await page.rest();
  await page.rest();
  assert.deepEqual(days(file), { '2026-12-21': 'sent', '2026-12-22': 'answered', '2026-12-23': 'refused' });
}, { lines: TWINS });

use('Undo goes to the line that was changed, also when the lines moved just after', async (page, file) => {
  page.answered = (method) => { if (method !== 'PATCH') return; page.answered = null; fs.writeFileSync(file, read(file).replace(/^.*Alpha.*\n/m, '')); };
  page.choose(choiceAt(page, 1), 'refused');
  await page.until(() => /Bravo: refused/.test(page.toast));
  await page.click(page.button('Undo'));
  await page.until(() => /Put back as before/.test(page.toast));
  assert.deepEqual(days(file), { '2026-12-21': 'sent', '2026-12-22': 'answered', '2026-12-23': 'sent' });
}, { lines: TWINS });

use('the form of a line that is gone does not take the other line with the same company and role', async (page, file) => {
  await page.click(page.find('[data-keep="edit-1"]'));
  page.type(page.find('#e-note'), 'notes for the first one');
  await outside(page, file, (text) => text.replace(/^2026-12-21.*\n/m, '').replace('Bravo,Stage,,,,answered', 'Bravo,Stage,,,,interview'));
  const before = read(file);
  assert.equal(page.find('#e-note').value, 'notes for the first one');
  await save(page);
  await page.rest();
  assert.equal(read(file), before);
  await page.click(page.button('Cancel'));
  assert.equal(page.focused, 'panel-title', 'not the Edit button of another line');
}, { lines: TWINS });

use('the keyboard stays on its line when a line is added above', async (page, file) => {
  statusOf(page, 'Bravo').focus();
  await outside(page, file, (text) => text.replace('2026-12-20,Alpha', '2026-12-19,New Moon,Tester,,,,sent,,\n2026-12-20,Alpha'));
  assert.equal(page.document.activeElement.getAttribute('aria-label'), 'Status of Bravo');
  page.press('ArrowDown', 'Enter');
  await page.until(() => /Bravo: answered/.test(page.toast));
  assert.deepEqual([brief(file, 'Alpha')[0], brief(file, 'Bravo')[0]], ['sent', 'answered']);
  statusOf(page, 'Alpha').focus();
  page.press('ArrowDown');
  page.labelled('Edit Alpha').focus();
  await page.until(() => /Alpha: answered/.test(page.toast));
  assert.equal(page.document.activeElement.getAttribute('aria-label'), 'Edit Alpha', 'also when this line itself was just saved');
});

// ---- The mail ----

for (const [language, button, left, after] of [['en', 'Accept the 2 sure applications', '2 answers to check, one by one.', /^2 accepted, 3 left for you to check/], ['fr', 'Accepter les 2 candidatures sûres', '2 réponses à vérifier, une par une.', /^2 acceptées, il en reste 3 à vérifier/]]) {
  test(`the button for the sure ones counts and adds applications only, the answers stay to check (${language})`, async () => {
    const file = withRows('2026-12-01,Orange Kite,Tester,,,,sent,,');
    const mail = path.join(tempDir(), 'mail.json');
    const sent = (id, more) => ({ id, threadId: id, date: '2026-12-10T10:00:00Z', from: 'Sam <sam@student.example>', to: `rh@${id}.example`, subject: 'Candidature - Analyst', text: 'Je vous propose ma candidature pour un stage.', attachments: ['CV.pdf'], sent: true, ...more });
    const no = (id, company, threadId) => ({ id, threadId, date: '2026-12-15T10:00:00Z', from: `${company} <rh@${threadId}.example>`, to: 'sam@student.example', subject: 'Votre candidature', text: 'Nous ne donnerons pas suite à votre candidature.', attachments: [], sent: false });
    fs.writeFileSync(mail, JSON.stringify([sent('red-boat'), sent('old-mill'), sent('paper-moon'), sent('green-door', { attachments: [] }), no('x', 'Paper Moon', 'paper-moon'), no('y', 'Orange Kite', 'orange-kite')]));
    scanMail(file, mail, {}, { today: TODAY, followUpDays: 8 });
    const page = await openPage(file, { today: TODAY, language });
    try {
      await page.click(page.find('#tab-mail'));
      assert.ok(page.button(button), page.panel.slice(0, 300));
      assert.ok(page.panel.includes(left), page.panel.slice(0, 300));
      await page.click(page.button(button));
      await page.until(() => after.test(page.toast), 'the toast');
      assert.deepEqual(['Orange Kite', 'Red Boat', 'Old Mill', 'Paper Moon', 'Green Door'].map((company) => row(file, company)?.status), ['sent', 'sent', 'sent', undefined, undefined]);
      assert.ok(page.panel.includes(left), 'still said afterwards');
      await page.click(page.document.querySelectorAll('button').find((node) => /^Accept.*: Orange Kite$/.test(node.getAttribute('aria-label') || '')));
      await page.until(() => row(file, 'Orange Kite').status === 'refused', 'one answer, accepted alone');
      await page.rest();
      assert.deepEqual(page.errors, []);
    } finally { page.close(); }
  });
}
