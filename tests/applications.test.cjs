'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { HEADER, TODAY, tempDir, csvFile, withRows, read } = require('./helpers.cjs');
const LIB = path.join(__dirname, '..', 'skills', 'internship-tracker', 'scripts', 'lib', 'applications.cjs');
const { Problem, Duplicate, Changed, locate, load, rowsOf, addApplication, updateApplication, undo, statusFrom } = require(LIB);

const context = { today: TODAY, followUpDays: 8 };
const rows = (file) => rowsOf(load(file), context);
const add = (file, input, more) => addApplication(file, input, { ...context, ...more });
const update = (file, company, changes, more) => updateApplication(file, (all) => all.find((row) => row.company === company), changes, { ...context, ...more });
const files = (file) => fs.readdirSync(path.dirname(file)).sort();
const KEPT = ['applications.csv', 'applications.csv.bak', 'applications.csv.sha256'];

// Everything that can go wrong in a real file: a BOM, two kinds of line endings, needless quotes, commas, quotes and
// line breaks in cells, two extra columns, unknown statuses, an empty date, a short line, a long line, an empty line, no last line ending.
const HARD = `\uFEFF${HEADER},salary,my column\r\n`
  + '2026-12-20,"Blue Lantern",Data Engineer,Paris,https://jobs.example.com/1,82,sent,cv-en.pdf,"called ""Sam"", twice",900,x\r\n'
  + '2026-12-21,"Kite, Orange & Co",Analyst,,,,incomplete,,"line one\nline two",,\n'
  + ',Éclair Énergie,Stagiaire données,Lyon,a word,,not sent,,,,\r\n'
  + '2026-12-22,Short Line,Tester\n'
  + '\n'
  + '2026-12-23,Long Line,Tester,,,,Sent,,,,,one,two\n'
  + "2026-12-23,Formula Works,Tester,,,,refused,,'=1+1,,";

test('reading changes nothing, not even one byte', () => {
  const file = csvFile(HARD);
  const before = fs.readFileSync(file);
  const { mtimeMs } = fs.statSync(file);
  const all = rows(file);
  assert.equal(all.length, 6);
  assert.ok(fs.readFileSync(file).equals(before));
  assert.equal(fs.statSync(file).mtimeMs, mtimeMs);
  assert.deepEqual(files(file), ['applications.csv']);
});

test('a row has the shape of the contract', () => {
  const [blue, kite, eclair, short, long, formula] = rows(csvFile(HARD));
  assert.deepEqual(blue, {
    id: '1', date: '2026-12-20', company: 'Blue Lantern', role: 'Data Engineer', location: 'Paris', link: 'https://jobs.example.com/1', score: '82',
    status: 'sent', statusGroup: 'sent', cv_used: 'cv-en.pdf', note: 'called "Sam", twice', followUpOn: '2026-12-28', due: true, sentCounted: true,
  });
  assert.equal(kite.company, 'Kite, Orange & Co');
  assert.equal(kite.note, 'line one\nline two');
  assert.deepEqual([kite.status, kite.statusGroup, kite.sentCounted, kite.followUpOn, kite.due], ['incomplete', 'other', false, null, false]);
  assert.deepEqual([eclair.date, eclair.status, eclair.statusGroup, eclair.due], ['', 'not sent', 'other', false]);
  assert.deepEqual([short.status, short.note], ['', '']);
  assert.deepEqual([long.status, long.statusGroup, long.followUpOn, long.due], ['Sent', 'sent', '2026-12-31', true]);
  assert.equal(formula.note, '=1+1');
});

test('after a change, only the changed cells of that row are different', () => {
  const file = csvFile(HARD);
  update(file, 'Blue Lantern', { status: 'interview' });
  assert.equal(read(file), HARD.replace('82,sent,', '82,interview,'));
  update(file, 'Long Line', { note: 'they said "yes", maybe' });
  assert.equal(read(file), HARD.replace('82,sent,', '82,interview,').replace('Sent,,,,,one', 'Sent,,"they said ""yes"", maybe",,,one'));
});

test('a short line gets the cells it needs, and nothing else moves', () => {
  const file = csvFile(HARD);
  update(file, 'Short Line', { status: 'sent', date: '2026-12-22' });
  assert.equal(read(file), HARD.replace('Short Line,Tester\n', 'Short Line,Tester,,,,sent\n'));
});

test('a new row goes at the end, with the line ending and the columns of the file', () => {
  const file = csvFile(HARD);
  add(file, { company: 'New, Works', role: 'Tester', date: '2026-12-30', note: '-5 degrees' });
  assert.equal(read(file), `${HARD}\n2026-12-30,"New, Works",Tester,,,,sent,,'-5 degrees,,\n`);
  assert.equal(rows(file).at(-1).note, '-5 degrees');
  const windows = csvFile(`${HEADER}\r\n2026-12-20,A B,x,,,,sent,,\r\n`);
  add(windows, { company: 'C D', role: 'y' });
  assert.equal(read(windows), `${HEADER}\r\n2026-12-20,A B,x,,,,sent,,\r\n2026-12-31,C D,y,,,,sent,,\r\n`);
});

test('a file saved by Excel in French works: semicolons and days written 23/12/2026', () => {
  const text = `\uFEFF${HEADER.replaceAll(',', ';')}\r\n23/12/2026;Blue Lantern;Data, Engineer;;;;sent;;\r\nsoon;Orange Kite;;;;;sent;;\r\n`;
  const file = csvFile(text);
  assert.deepEqual(rows(file).map(({ date, role, followUpOn }) => [date, role, followUpOn]), [['2026-12-23', 'Data, Engineer', '2026-12-31'], ['', '', null]]);
  update(file, 'Blue Lantern', { note: 'a;b' });
  assert.equal(read(file), text.replace('sent;;\r\nsoon', 'sent;;"a;b"\r\nsoon'));
});

test('a file saved by an American Excel works too: the list shows that the month is first', () => {
  const file = csvFile(`${HEADER}\n12/23/2026,Blue Lantern,,,,,sent,,\n12/5/2026,Orange Kite,,,,,sent,,\n`);
  assert.deepEqual(rows(file).map(({ date }) => date), ['2026-12-23', '2026-12-05']);
});

test('the first application makes the file, and its folder', () => {
  const file = path.join(tempDir(), 'new folder', 'applications.csv');
  assert.deepEqual(rows(file), []);
  assert.equal(fs.existsSync(path.dirname(file)), false, 'reading makes nothing');
  const { row, created } = add(file, { company: 'Blue Lantern', role: 'Data Engineer', link: 'https://jobs.example.com/1' });
  assert.equal(created, true);
  // With a BOM, Excel shows the accents of a new file correctly.
  assert.equal(read(file), `\uFEFF${HEADER}\n2026-12-31,Blue Lantern,Data Engineer,,https://jobs.example.com/1,,sent,,\n`);
  assert.deepEqual([row.id, row.date, row.followUpOn, row.due], ['1', '2026-12-31', '2027-01-08', false]);
});

test('an empty file is a file with no application yet', () => {
  for (const content of ['', '\uFEFF', '\n']) {
    const file = csvFile(content);
    assert.deepEqual(rows(file), []);
    add(file, { company: 'Blue Lantern' });
    assert.deepEqual(rows(file).map(({ company }) => company), ['Blue Lantern']);
  }
});

test('the day of the application is the day it was sent, not the day it was found', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,82,found,,', '2026-12-20,Orange Kite,Analyst,,,,approved,,', '2026-12-20,Red Boat,Analyst,,,,sent,,', '2026-12-20,Green Hill,Analyst,,,,prepared,,');
  assert.equal(update(file, 'Blue Lantern', { status: 'sent' }).row.date, '2026-12-31');
  assert.equal(update(file, 'Orange Kite', { status: 'sent', date: '2026-12-29' }).row.date, '2026-12-29');
  assert.equal(update(file, 'Red Boat', { status: 'answered' }).row.date, '2026-12-20');
  assert.equal(update(file, 'Green Hill', { status: 'approved' }).row.date, '2026-12-20');
  assert.equal(update(file, 'Red Boat', { status: 'sent' }).row.date, '2026-12-20', 'it was already sent that day');
});

test('a known word typed in the file, in French or English, counts as its status, and its cell stays as it is', () => {
  const lines = [['envoyé', 'sent'], ['Postulé', 'sent'], ['applied', 'sent'], ['refusé', 'refused'], ['Entretien', 'interview'], ['trouvé', 'found'], ['not sent', 'other'], ['non envoyé', 'other'], ['pas envoyé', 'other'], ['incomplete', 'other'], ['', 'other']];
  const file = withRows(...lines.map(([word], index) => `2026-12-20,Company ${'ABCDEFGHIJK'[index]},Tester,,,,${word},,`));
  const before = read(file);
  assert.deepEqual(rows(file).map(({ status, statusGroup }) => [status, statusGroup]), lines);
  assert.deepEqual(rows(file).map(({ sentCounted }) => sentCounted), [true, true, true, true, true, false, false, false, false, false, false]);
  assert.deepEqual(rows(file).map(({ followUpOn }) => followUpOn), [...Array(3).fill('2026-12-28'), ...Array(8).fill(null)]);
  update(file, 'Company A', { status: 'sent' });
  assert.equal(read(file), before, 'it was already sent: neither its word nor its day changes');
  update(file, 'Company A', { status: 'sent', note: 'x' });
  assert.equal(read(file), before.replace('envoyé,,', 'envoyé,,x'));
  assert.deepEqual([update(file, 'Company B', { status: 'answered' }).row.date, update(file, 'Company B', { status: 'sent' }).row.date], ['2026-12-20', '2026-12-20']);
  assert.equal(update(file, 'Company H', { status: 'sent' }).row.date, '2026-12-31', 'it was not sent before: today is its day');
});

test('the same application twice is stopped, another role is not', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  const before = read(file);
  assert.throws(() => add(file, { company: 'BLUE LANTERN sarl', role: 'Data Engineering Intern' }), (error) => error instanceof Duplicate && error.matches.length === 1 && error.matches[0].date === '2026-12-20');
  assert.equal(read(file), before);
  assert.deepEqual(files(file), ['applications.csv']);
  assert.deepEqual(add(file, { company: 'Blue Lantern', role: 'Marketing' }).sameCompany.map(({ role }) => role), ['Data Engineer']);
  assert.equal(add(file, { company: 'Blue Lantern', role: 'Data Engineer' }, { again: true }).row.id, '3');
});

test('wrong input names the field, and the file is not touched', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  const before = read(file);
  for (const [input, field] of [
    [{}, 'company'], [{ company: '  \u0007 ' }, 'company'], [{ company: 5 }, 'company'], [{ company: 'x'.repeat(201) }, 'company'],
    [{ company: 'A', date: '2026-02-30' }, 'date'], [{ company: 'A', date: '2027-01-01' }, 'date'], [{ company: 'A', date: '' }, 'date'],
    [{ company: 'A', status: 'maybe' }, 'status'], [{ company: 'A', status: '' }, 'status'], [{ company: 'A', status: 'constructor' }, 'status'],
    [{ company: 'A', link: 'javascript:alert(1)' }, 'link'], [{ company: 'A', link: 'data:text/html,x' }, 'link'], [{ company: 'A', link: 'LinkedIn' }, 'link'], [{ company: 'A', link: 'file:///c:/x' }, 'link'],
    [{ company: 'A', note: ['x'] }, 'note'], [{ company: 'A', note: 'x'.repeat(5001) }, 'note'],
  ]) assert.throws(() => add(file, input), (error) => error instanceof Problem && error.field === field, JSON.stringify(input).slice(0, 80));
  assert.throws(() => update(file, 'Blue Lantern', { status: 'maybe' }), (error) => error.field === 'status');
  assert.throws(() => update(file, 'Blue Lantern', { date: '' }), (error) => error.field === 'date');
  assert.throws(() => update(file, 'Blue Lantern', { company: '' }), (error) => error.field === 'company');
  assert.equal(read(file), before);
});

test('cells are cleaned: no control characters, one line except in the note, a complete link', () => {
  const file = withRows();
  const { row } = add(file, { company: ' Blue\u001b[31m\nLantern\u0000 ', role: 'a\tb', link: 'www.example.com/jobs/1', note: 'one\r\ntwo\u0007' });
  assert.deepEqual([row.company, row.role, row.link, row.note], ['Blue[31m Lantern', 'a b', 'https://www.example.com/jobs/1', 'one\ntwo']);
  assert.equal(add(file, { company: 'Orange', link: 'jobs@example.com' }).row.link, 'mailto:jobs@example.com');
});

test('old values that are not valid stay when something else changes, even if they are sent back', () => {
  const file = csvFile(HARD);
  update(file, 'Éclair Énergie', { note: 'call them', status: 'not sent', date: '', link: 'a word' });
  assert.equal(read(file), HARD.replace('a word,,not sent,,,,', 'a word,,not sent,,call them,,'));
});

test('a change that changes nothing does not write', () => {
  const file = csvFile(HARD);
  update(file, 'Blue Lantern', { status: 'sent', company: 'Blue Lantern' });
  assert.equal(read(file), HARD);
  assert.deepEqual(files(file), ['applications.csv']);
});

test('statuses are understood in French too', () => {
  for (const [text, status] of [['sent', 'sent'], [' Interview ', 'interview'], ['envoyé', 'sent'], ['Envoyée', 'sent'], ['refusé', 'refused'], ['entretien', 'interview'], ['accepté', 'accepted'], ['réponse', 'answered'], ['maybe', null], ['', null], ['toString', null]]) {
    assert.equal(statusFrom(text), status, text);
  }
});

test('one backup is kept, undo brings it back, and undo again cancels the undo', () => {
  const file = csvFile(HARD);
  update(file, 'Blue Lantern', { status: 'answered' });
  const second = read(file);
  assert.equal(read(`${file}.bak`), HARD);
  update(file, 'Blue Lantern', { status: 'interview' });
  assert.equal(read(`${file}.bak`), second);
  const { removed, restored } = undo(file, context);
  assert.deepEqual([removed.map((r) => r.status), restored.map((r) => r.status)], [['interview'], ['answered']]);
  assert.equal(read(file), second);
  undo(file, context);
  assert.match(read(file), /82,interview,/);
  assert.deepEqual(files(file), KEPT);
});

test('undo refuses when the file changed after the last change of the tool, and changes nothing', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  update(file, 'Blue Lantern', { status: 'answered' });
  const written = read(file);
  fs.appendFileSync(file, '2026-12-30,Hand Typed,Tester,,,,sent,,\n');
  const before = files(file).map((name) => read(path.join(path.dirname(file), name)));
  assert.throws(() => undo(file, context), (error) => error instanceof Problem && /changed/.test(error.message) && error.removed.some(({ company }) => company === 'Hand Typed'));
  assert.deepEqual(files(file).map((name) => read(path.join(path.dirname(file), name))), before);
  fs.writeFileSync(file, written);
  undo(file, context);
  assert.equal(rows(file)[0].status, 'sent', 'the same bytes again: nothing is lost by an undo');
  fs.appendFileSync(file, '2026-12-30,Hand Typed,Tester,,,,sent,,\n');
  assert.throws(() => undo(file, context), /changed/, 'also after an undo');
  update(file, 'Hand Typed', { status: 'refused' });
  undo(file, context);
  assert.deepEqual(rows(file).map(({ company, status }) => [company, status]), [['Blue Lantern', 'sent'], ['Hand Typed', 'sent']], 'the change after the hand-typed line is undone, the line stays');
  fs.writeFileSync(file, 'not a list at all');
  assert.throws(() => undo(file, context), /changed/);
  undo(file, { ...context, force: true });
  assert.equal(rows(file).length, 2, 'a broken file can still be repaired');
});

test('a backup of an older version says nothing about later changes: undo asks first', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,', '2026-12-30,Hand Typed,Tester,,,,sent,,');
  fs.writeFileSync(`${file}.bak`, `${HEADER}\n`);
  const before = read(file);
  assert.throws(() => undo(file, context), (error) => error instanceof Problem && /older version/.test(error.message) && error.removed.some(({ company }) => company === 'Hand Typed'));
  assert.deepEqual([read(file), read(`${file}.bak`), files(file)], [before, `${HEADER}\n`, ['applications.csv', 'applications.csv.bak']]);
  undo(file, { ...context, force: true });
  assert.deepEqual([read(file), read(`${file}.bak`)], [`${HEADER}\n`, before]);
  undo(file, context);
  assert.equal(read(file), before, 'from now on, the tool knows its last change');
});

test('a note of the last change that cannot be read counts as not known, and a forced undo still works', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  update(file, 'Blue Lantern', { status: 'answered' });
  fs.rmSync(`${file}.sha256`);
  fs.mkdirSync(`${file}.sha256`);
  assert.throws(() => undo(file, context), /no record|not known|older version/i);
  undo(file, { ...context, force: true });
  assert.equal(rows(file)[0].status, 'sent');
});

test('without a list, a change or an undo is refused and makes no folder', () => {
  const file = path.join(tempDir(), 'typo', 'applications.csv');
  assert.throws(() => update(file, 'Blue Lantern', { status: 'sent' }), /does not exist/);
  assert.throws(() => undo(file, context), /nothing to undo/i);
  assert.equal(fs.existsSync(path.dirname(file)), false);
});

test('undo without a backup says so, and undo of the first application gives an empty list', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  assert.throws(() => undo(file, context), /nothing to undo/i);
  const fresh = path.join(tempDir(), 'applications.csv');
  add(fresh, { company: 'Blue Lantern' });
  undo(fresh, context);
  assert.deepEqual(rows(fresh), []);
});

test('when the file is gone but its backup is there, nothing is written over the backup', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  update(file, 'Blue Lantern', { status: 'answered' });
  fs.rmSync(file);
  assert.throws(() => add(file, { company: 'Orange' }), /undo/);
  undo(file, context);
  assert.deepEqual(rows(file).map(({ status }) => status), ['sent']);
});

test('a file that is not an applications file is refused with a clear reason', () => {
  const latin1 = Buffer.concat([Buffer.from(`${HEADER}\n2026-12-20,`), Buffer.from([0xC9]), Buffer.from('clair,x,,,,sent,,\n')]);
  for (const [content, words] of [
    [latin1, /UTF-8/], [Buffer.from('PK\u0003\u0004aaaa'), /Excel/], [Buffer.from('\uFEFFa,b', 'utf16le'), /UTF-8/], ['name,phone\na,b\n', /import/], [`${HEADER}\n2026-12-20,"Blue,x\n`, /line 2/i],
  ]) {
    const file = csvFile(content);
    const before = fs.readFileSync(file);
    assert.throws(() => rows(file), (error) => error instanceof Problem && words.test(error.message), String(words));
    assert.throws(() => add(file, { company: 'A' }), Problem);
    assert.ok(fs.readFileSync(file).equals(before));
  }
  assert.throws(() => load(tempDir()), /folder/);
});

test('a value for a column that the file does not have is refused, not lost', () => {
  const file = csvFile('date,company,status\n2026-12-20,Blue Lantern,sent\n');
  assert.throws(() => add(file, { company: 'Orange', note: 'hello' }), (error) => error.field === 'note' && /note/.test(error.message));
  add(file, { company: 'Orange' });
  assert.equal(read(file), 'date,company,status\n2026-12-20,Blue Lantern,sent\n2026-12-31,Orange,sent\n');
});

test('where the file is: the option, then INTERNSHIP_FILE, then this folder, then the home folder', () => {
  const [cwd, home] = [tempDir(), tempDir()];
  const find = (option, env = {}) => locate({ option, env, cwd, home });
  assert.deepEqual(find(), { file: path.join(home, 'internships', 'applications.csv'), chosen: false });
  fs.writeFileSync(path.join(cwd, 'applications.csv'), '');
  assert.deepEqual(find(), { file: path.join(cwd, 'applications.csv'), chosen: false });
  assert.deepEqual(find(undefined, { INTERNSHIP_FILE: 'other.csv' }), { file: path.join(cwd, 'other.csv'), chosen: true });
  assert.deepEqual(find(undefined, { INTERNSHIP_FILE: '~/x.csv' }), { file: path.join(home, 'x.csv'), chosen: true });
  assert.deepEqual(find('mine.csv', { INTERNSHIP_FILE: 'other.csv' }), { file: path.join(cwd, 'mine.csv'), chosen: true });
});

test('a change made by another program in the middle is not lost', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  let times = 0;
  updateApplication(file, (all) => {
    // A program that does not know our lock writes between our reading and our writing.
    if (times++ === 0) fs.appendFileSync(file, '2026-12-21,Orange Kite,Analyst,,,,sent,,\n');
    return all[0];
  }, { status: 'answered' }, context);
  assert.equal(read(file), `${HEADER}\n2026-12-20,Blue Lantern,Data Engineer,,,,answered,,\n2026-12-21,Orange Kite,Analyst,,,,sent,,\n`);
  assert.equal(times, 2);
});

test('a version that is no longer the current one can be refused by the caller', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  const { version } = load(file);
  assert.equal(load(file).version, version);
  update(file, 'Blue Lantern', { status: 'answered' });
  assert.notEqual(load(file).version, version);
  assert.throws(() => updateApplication(file, (all, now) => { if (now !== version) throw new Changed(); return all[0]; }, { status: 'sent' }, context), Changed);
});

test('a lock left by a crash is ignored after 30 seconds, a fresh one is respected', () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  const lock = `${file}.lock`;
  fs.writeFileSync(lock, 'someone');
  assert.throws(() => add(file, { company: 'Orange' }, { wait: 150 }), /another program/i);
  assert.equal(fs.readFileSync(lock, 'utf8'), 'someone', 'the lock of another program is not removed');
  const old = new Date(Date.now() - 31000);
  fs.utimesSync(lock, old, old);
  add(file, { company: 'Orange' }, { wait: 150 });
  assert.deepEqual(files(file), KEPT);
});

test('several programs writing at the same time lose nothing', async () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  const code = `
    const { addApplication, updateApplication } = require(${JSON.stringify(LIB)});
    const [file, name] = process.argv.slice(1);
    for (let i = 0; i < 12; i++) {
      addApplication(file, { company: name + ' ' + i, role: 'Tester' }, { today: '${TODAY}', followUpDays: 8, wait: 20000 });
      updateApplication(file, (all) => all.find((row) => row.company === name + ' ' + i), { note: 'by ' + name }, { today: '${TODAY}', followUpDays: 8, wait: 20000 });
    }`;
  const results = await Promise.all(['Alpha', 'Beta', 'Gamma'].map((name) => new Promise((done) => {
    const child = spawn(process.execPath, ['-e', code, file, name], { stdio: ['ignore', 'ignore', 'pipe'] });
    let errors = '';
    child.stderr.on('data', (data) => { errors += data; });
    child.on('close', (status) => done([status, errors]));
  })));
  assert.deepEqual(results, [[0, ''], [0, ''], [0, '']]);
  const all = rows(file);
  assert.equal(all.length, 37);
  for (const name of ['Alpha', 'Beta', 'Gamma']) {
    assert.deepEqual(all.filter(({ note }) => note === `by ${name}`).map(({ company }) => company), Array.from({ length: 12 }, (_, i) => `${name} ${i}`));
  }
  assert.deepEqual(files(file), KEPT, 'no lock and no temporary file is left');
});

test('a file that cannot be replaced is left as it was, with its backup', { skip: process.platform === 'win32' ? false : 'only Windows refuses to replace an open file' }, async () => {
  const file = withRows('2026-12-20,Blue Lantern,Data Engineer,,,,sent,,');
  update(file, 'Blue Lantern', { status: 'answered' });
  const [now, backup] = [read(file), read(`${file}.bak`)];
  // Excel keeps the file open like this.
  const holder = spawn('powershell', ['-NoProfile', '-Command', `$f=[IO.File]::Open('${file.replace(/'/g, "''")}','Open','Read','Read'); 'open'; Start-Sleep 30`], { stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    await new Promise((open) => { holder.stdout.once('data', open); });
    assert.throws(() => update(file, 'Blue Lantern', { status: 'refused' }), /Excel/);
    assert.deepEqual([read(file), read(`${file}.bak`)], [now, backup]);
    assert.deepEqual(files(file), KEPT);
  } finally {
    const closed = new Promise((done) => { holder.once('close', done); });
    holder.kill();
    await closed;
  }
});

test('on a shared computer, a new file belongs to its owner only', { skip: process.platform === 'win32' ? 'Windows has no such mode' : false }, () => {
  const file = path.join(tempDir(), 'applications.csv');
  add(file, { company: 'Blue Lantern' });
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  fs.chmodSync(file, 0o640);
  add(file, { company: 'Orange' });
  assert.equal(fs.statSync(file).mode & 0o777, 0o640, 'the rights the student chose are kept');
});
