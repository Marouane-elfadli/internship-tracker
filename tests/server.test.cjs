'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { CLI, TODAY, tempDir, csvFile, withRows, read } = require('./helpers.cjs');
const { startServer } = require('../skills/internship-tracker/scripts/lib/server.cjs');
const { scanMail } = require('../skills/internship-tracker/scripts/lib/guesses.cjs');

// The real page is tested in page.test.cjs. Here, a page of three small files.
const pageFolder = tempDir('page');
fs.writeFileSync(path.join(pageFolder, 'index.html'), '<!doctype html><meta name="tracker-token" content="{{TOKEN}}">');
fs.writeFileSync(path.join(pageFolder, 'page.css'), 'body{}');
fs.writeFileSync(path.join(pageFolder, 'page.js'), '"use strict";');
fs.writeFileSync(path.join(pageFolder, 'secret.txt'), 'private');

const opened = [];
test.after(() => { for (const { server } of opened) { server.closeAllConnections?.(); server.close(); } });

async function open(file, more) {
  const { server, port } = await startServer({ file, today: () => TODAY, followUpDays: 8, pageFolder, port: 0, ...more });
  opened.push({ server });
  // node:http and not fetch, to be able to send a wrong Host.
  const ask = (method, url, { body, headers = {} } = {}) => new Promise((done, fail) => {
    const request = http.request({ host: '127.0.0.1', port, method, path: url, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers } }, (response) => {
      let text = '';
      response.setEncoding('utf8').on('data', (part) => { text += part; }).on('end', () => {
        let json;
        try { json = JSON.parse(text); } catch { /* not JSON */ }
        done({ status: response.statusCode, headers: response.headers, text, json });
      });
    });
    request.on('error', fail);
    request.end(body === undefined || typeof body === 'string' ? body : JSON.stringify(body));
  });
  const token = /content="([^"]+)"/.exec((await ask('GET', '/')).text)[1];
  const write = (method, url, body, headers) => ask(method, url, { body, headers: { 'X-Tracker-Token': token, ...headers } });
  return { ask, write, token, port, server };
}
const one = () => withRows('2026-12-23,Blue Lantern,Data Engineer,Paris,https://jobs.example.com/1,82,sent,cv.pdf,hello');

test('GET /api/state follows the contract', async () => {
  const file = one();
  const before = read(file);
  const { ask } = await open(file);
  const { status, json, headers } = await ask('GET', '/api/state');
  assert.equal(status, 200);
  assert.match(headers['content-type'], /^application\/json/);
  assert.deepEqual(Object.keys(json), ['file', 'today', 'followUpDays', 'version', 'rows']);
  assert.deepEqual([json.file, json.today, json.followUpDays], [file, TODAY, 8]);
  assert.deepEqual(json.rows, [{
    id: '1', date: '2026-12-23', company: 'Blue Lantern', role: 'Data Engineer', location: 'Paris', link: 'https://jobs.example.com/1', score: '82', status: 'sent',
    cv_used: 'cv.pdf', note: 'hello', statusGroup: 'sent', followUpOn: '2026-12-31', due: true, sentCounted: true,
  }]);
  assert.equal(read(file), before);
});

test('POST /api/rows: 201, then 409 with the match, then 201 with again', async () => {
  const file = one();
  const { write } = await open(file);
  const body = { date: '2026-12-30', company: 'Orange Kite', role: 'Tester', location: '', link: '', status: 'sent', cv_used: '', note: '' };
  const added = await write('POST', '/api/rows', body);
  assert.equal(added.status, 201);
  assert.deepEqual([added.json.row.id, added.json.row.company, added.json.row.followUpOn], ['2', 'Orange Kite', '2027-01-07']);
  const again = await write('POST', '/api/rows', body);
  assert.equal(again.status, 409);
  assert.equal(again.json.error, 'duplicate');
  assert.deepEqual(again.json.matches.map(({ id, company }) => [id, company]), [['2', 'Orange Kite']]);
  assert.equal((await write('POST', '/api/rows', { ...body, again: true })).status, 201);
  assert.equal(read(file).split('Orange Kite').length, 3);
});

test('POST and PATCH with a wrong value: 400 with the field, and no change', async () => {
  const file = one();
  const before = read(file);
  const { ask, write } = await open(file);
  const { version } = (await ask('GET', '/api/state')).json;
  for (const [method, url, body, field] of [
    ['POST', '/api/rows', { company: '' }, 'company'], ['POST', '/api/rows', { company: 'A', date: 'x' }, 'date'], ['POST', '/api/rows', { company: 'A', link: 'javascript:x' }, 'link'],
    ['PATCH', '/api/rows/1', { status: 'maybe', version }, 'status'], ['PATCH', '/api/rows/1', { status: 'sent' }, 'version'],
  ]) {
    const { status, json } = await write(method, url, body);
    assert.deepEqual([status, json.field], [400, field], JSON.stringify(body));
    assert.ok(json.error);
  }
  assert.equal(read(file), before);
});

test('PATCH: 200 with the row, then 409 "changed" for an old version', async () => {
  const file = one();
  const { ask, write } = await open(file);
  const { version } = (await ask('GET', '/api/state')).json;
  const { status, json } = await write('PATCH', '/api/rows/1', { status: 'interview', version });
  assert.deepEqual([status, json.row.status, json.row.date], [200, 'interview', '2026-12-23']);
  const late = await write('PATCH', '/api/rows/1', { status: 'refused', version });
  assert.deepEqual([late.status, late.json], [409, { error: 'changed' }]);
  assert.match(read(file), /interview/);
  const now = (await ask('GET', '/api/state')).json.version;
  for (const id of ['0', '9', '-1', 'x', '1.0', '__proto__']) assert.equal((await write('PATCH', `/api/rows/${id}`, { status: 'sent', version: now })).status, 404, id);
});

test('PATCH: sent with the day that was shown keeps this day, sent alone is today', async () => {
  const file = withRows('2026-12-20,Blue Lantern,Tester,,,,found,,', '2026-12-20,Orange Kite,Tester,,,,found,,', 'mid December,Red Boat,Tester,,,,found,,');
  const { ask, write } = await open(file);
  const change = async (id, body) => (await write('PATCH', `/api/rows/${id}`, { ...body, version: (await ask('GET', '/api/state')).json.version })).json.row.date;
  assert.deepEqual([await change(1, { status: 'sent', date: '2026-12-20' }), await change(2, { status: 'sent' }), await change(3, { status: 'sent', date: 'mid December' })], ['2026-12-20', TODAY, 'mid December']);
});

test('a day that cannot be read is given as it is written, and stays when something else changes', async () => {
  const file = withRows('mid December,Blue Lantern,Tester,,,,sent,,');
  const { ask, write } = await open(file);
  const { rows: [row], version } = (await ask('GET', '/api/state')).json;
  assert.deepEqual([row.date, row.followUpOn, row.due, row.dateText], ['mid December', null, false, undefined]);
  const { json } = await write('PATCH', '/api/rows/1', { status: 'answered', date: 'mid December', version });
  assert.equal(json.row.date, 'mid December');
  assert.match(read(file), /\nmid December,Blue Lantern,Tester,,,,answered,,\n/);
});

test('a file changed outside is seen at the next reading', async () => {
  const file = one();
  const { ask } = await open(file);
  const first = (await ask('GET', '/api/state')).json;
  fs.appendFileSync(file, '2026-12-24,Orange Kite,Tester,,,,sent,,\n');
  const second = (await ask('GET', '/api/state')).json;
  assert.equal(second.rows.length, 2);
  assert.notEqual(second.version, first.version);
});

test('no file yet: an empty list, and the first POST makes it. A broken file: a clear error', async () => {
  const file = path.join(tempDir(), 'applications.csv');
  const { ask, write } = await open(file);
  assert.deepEqual((await ask('GET', '/api/state')).json.rows, []);
  assert.equal((await write('POST', '/api/rows', { company: 'Blue Lantern', date: TODAY })).status, 201);
  assert.match(read(file), /Blue Lantern/);
  const broken = await open(csvFile('name,phone\na,b\n'));
  const { status, json } = await broken.ask('GET', '/api/state');
  assert.equal(status, 500);
  assert.match(json.error, /columns/);
});

test('a write needs the token, the right place and JSON', async () => {
  const file = one();
  const before = read(file);
  const { ask, write, token, port } = await open(file);
  const body = { company: 'Orange Kite', date: TODAY };
  assert.ok(token.length >= 32);
  for (const [expected, headers] of [
    [403, {}], [403, { 'X-Tracker-Token': 'x' }], [403, { 'X-Tracker-Token': `${token}x` }], [403, { 'X-Tracker-Token': token, Origin: 'https://evil.example' }],
    [403, { 'X-Tracker-Token': token, Origin: 'null' }], [403, { 'X-Tracker-Token': token, 'Sec-Fetch-Site': 'cross-site' }], [415, { 'X-Tracker-Token': token, 'Content-Type': 'text/plain' }],
  ]) {
    assert.equal((await ask('POST', '/api/rows', { body, headers })).status, expected, JSON.stringify(headers));
    assert.equal((await ask('PATCH', '/api/rows/1', { body, headers })).status, expected);
  }
  for (const text of ['', '{', '[]', '5', 'null', '"x"']) assert.equal((await write('POST', '/api/rows', text, { 'Content-Type': 'application/json' })).status, 400, text);
  assert.equal(read(file), before);
  assert.equal((await write('POST', '/api/rows', body, { Origin: `http://127.0.0.1:${port}` })).status, 201);
});

test('another name for this computer is refused, for every address (DNS rebinding)', async () => {
  const { ask, port } = await open(one());
  for (const url of ['/', '/page.js', '/api/state']) {
    for (const Host of ['evil.example', `evil.example:${port}`, '127.0.0.1', `127.0.0.1:${port}.evil.example`, `127.0.0.1:${port + 1}`]) assert.equal((await ask('GET', url, { headers: { Host } })).status, 403, Host);
    assert.equal((await ask('GET', url, { headers: { Host: `localhost:${port}` } })).status, 200);
  }
});

test('a body that is too big is refused', async () => {
  const file = one();
  const before = read(file);
  const { write } = await open(file);
  const result = await write('POST', '/api/rows', { company: 'A', note: 'x'.repeat(200000) }).catch((error) => error);
  assert.ok(result.status === 413 || result.code === 'ECONNRESET' || result.code === 'EPIPE', String(result.status || result.code));
  assert.equal(read(file), before);
  assert.equal((await write('POST', '/api/rows', { company: 'Orange', date: TODAY })).status, 201, 'the server is still there');
});

test('only the three files of the page are served, with strict headers and a new token each time', async () => {
  const { ask, token } = await open(one());
  const home = await ask('GET', '/');
  assert.match(home.headers['content-type'], /^text\/html/);
  assert.doesNotMatch(home.text, /\{\{TOKEN\}\}/);
  for (const [url, type] of [['/', 'text/html'], ['/page.css', 'text/css'], ['/page.js', 'text/javascript'], ['/api/state', 'application/json']]) {
    const { status, headers } = await ask('GET', url);
    assert.equal(status, 200);
    assert.ok(headers['content-type'].startsWith(type));
    assert.match(headers['content-security-policy'], /default-src 'none'/);
    assert.doesNotMatch(headers['content-security-policy'], /unsafe|\*|https?:/);
    assert.equal(headers['x-content-type-options'], 'nosniff');
    assert.equal(headers['cache-control'], 'no-store');
    assert.equal(headers['referrer-policy'], 'no-referrer');
    assert.equal(headers['access-control-allow-origin'], undefined);
  }
  for (const url of ['/secret.txt', '/../secret.txt', '/%2e%2e/secret.txt', '/..%5csecret.txt', '/page.js/..', '/api', '/api/rows/1', '//evil.example/', '/%zz']) assert.ok([404, 405].includes((await ask('GET', url)).status), url);
  assert.equal((await ask('DELETE', '/api/rows/1')).status, 405);
  assert.equal((await ask('OPTIONS', '/api/rows')).headers['access-control-allow-origin'], undefined);
  assert.notEqual((await open(one())).token, token);
});

test('a busy port: the next free one, except when the student chose it', async () => {
  const first = await open(one());
  const second = await open(one(), { port: first.port, orNext: true });
  assert.notEqual(second.port, first.port);
  await assert.rejects(open(one(), { port: first.port }), /already used/);
});

test('the command without argument prints the address, answers, and stops with Ctrl+C', async () => {
  const child = spawn(process.execPath, [CLI, '--no-open', '--port', '0', '--file', one()], { env: { ...process.env, INTERNSHIP_TODAY: TODAY } });
  try {
    let text = '';
    const address = await new Promise((found, fail) => {
      child.stdout.setEncoding('utf8').on('data', (part) => { text += part; const url = /http:\/\/127\.0\.0\.1:\d+/.exec(text); if (url) found(url[0]); });
      child.on('exit', () => fail(new Error(`stopped: ${text}`)));
    });
    const state = await (await fetch(`${address}/api/state`)).json();
    assert.equal(state.rows[0].company, 'Blue Lantern');
    assert.match(text, /Ctrl\+C/);
  } finally {
    const closed = new Promise((done) => { child.once('close', done); });
    child.kill('SIGINT');
    await closed;
  }
});

test('the guesses from the mail: read, accept, undo, dismiss, accept the sure ones', async () => {
  const file = withRows('2026-12-01,Orange Kite,Tester,,,,envoyé,,');
  const before = read(file);
  const { ask, write } = await open(file);
  const empty = await ask('GET', '/api/mail');
  assert.deepEqual([empty.status, empty.json], [200, { scannedAt: null, from: '', to: '', counted: { applications: 0, known: 0, missing: 0, answers: 0 }, guesses: [] }]);

  const mail = (id, company, more) => ({ id, date: '2026-12-10T10:00:00Z', from: 'sam@student.example', to: `rh@${company}.example`, subject: 'Candidature - Data Engineer', text: 'Je vous propose ma candidature pour un stage.', attachments: ['CV.pdf'], sent: true, ...more });
  const json = path.join(tempDir(), 'mail.json');
  fs.writeFileSync(json, JSON.stringify([mail('1', 'blue-lantern'), mail('2', 'red-boat'), { ...mail('3', 'x'), from: 'Orange Kite <rh@orange-kite.example>', to: 'sam@student.example', sent: false, subject: 'Votre candidature', text: 'Nous ne donnerons pas suite à votre candidature. Au regret de vous le dire.' }]));
  scanMail(file, json, {}, { today: TODAY, followUpDays: 8 });

  const { json: found } = await ask('GET', '/api/mail');
  assert.deepEqual(found.counted, { applications: 3, known: 1, missing: 2, answers: 1 });
  const [blue, red, answer] = found.guesses;
  assert.deepEqual(blue, { id: blue.id, number: 1, kind: 'new', sure: true, date: '2026-12-10', company: 'Blue Lantern', role: 'Data Engineer', status: 'sent', reason: { en: 'You sent this email with your CV.', fr: 'Vous avez envoyé ce mail avec votre CV.' }, subject: 'Candidature - Data Engineer', state: 'open' });
  assert.deepEqual([answer.kind, answer.status, answer.rowId, answer.row.status, answer.row.statusGroup], ['status', 'refused', '1', 'envoyé', 'sent']);

  assert.equal((await ask('POST', `/api/mail/${blue.id}`, { body: { action: 'accept' } })).status, 403, 'the token is needed');
  assert.equal((await ask('POST', '/api/mail/accept-sure', { body: {} })).status, 403);
  assert.equal((await ask('GET', '/api/mail', { headers: { Origin: 'http://evil.example' } })).status, 403);
  assert.equal((await ask('GET', `/api/mail/${blue.id}`)).status, 405);
  assert.equal((await write('POST', '/api/mail/nothing', { action: 'accept' })).status, 404);
  assert.equal((await write('POST', `/api/mail/${blue.id}`, { action: 'x' })).status, 400);
  const future = await write('POST', `/api/mail/${blue.id}`, { action: 'accept', date: '2027-02-01' });
  assert.deepEqual([future.status, future.json.field], [400, 'date']);
  const twice = await write('POST', `/api/mail/${blue.id}`, { action: 'accept', company: 'Orange Kite', role: 'Tester' });
  assert.deepEqual([twice.status, twice.json.error, twice.json.matches[0].company], [409, 'duplicate', 'Orange Kite']);
  assert.equal(read(file), before);

  const done = await write('POST', `/api/mail/${blue.id}`, { action: 'accept', role: 'Data Analyst' });
  assert.deepEqual([done.status, done.json.guess.state, done.json.row.role, done.json.row.id], [200, 'accepted', 'Data Analyst', '2']);
  const changed = await write('POST', `/api/mail/${answer.id}`, { action: 'accept', status: 'answered' });
  assert.deepEqual([changed.json.row.status, changed.json.row.date], ['answered', '2026-12-01']);
  const { json: { version } } = await ask('GET', '/api/state');
  await write('PATCH', '/api/rows/2', { version, note: 'mine' });
  const refused = await write('POST', `/api/mail/${blue.id}`, { action: 'reopen' });
  assert.deepEqual([refused.status, refused.json.error], [409, 'changed'], 'the student wrote in this line since');
  const back = await write('POST', `/api/mail/${answer.id}`, { action: 'reopen' });
  assert.deepEqual([back.status, back.json.guess.state], [200, 'open']);
  assert.match(read(file), /2026-12-01,Orange Kite,Tester,,,,envoyé,,/);

  assert.equal((await write('POST', `/api/mail/${red.id}`, { action: 'dismiss' })).json.guess.state, 'dismissed');
  assert.equal((await write('POST', `/api/mail/${red.id}`, { action: 'reopen' })).json.guess.state, 'open');
  assert.deepEqual((await write('POST', '/api/mail/accept-sure', {})).json, { accepted: 1, skipped: 0 }, 'the new one, not the refusal');
  assert.match(read(file), /2026-12-01,Orange Kite,Tester,,,,envoyé,,/);
  assert.match(read(file), /2026-12-10,Red Boat,Data Engineer,,,,sent,,/);
});
