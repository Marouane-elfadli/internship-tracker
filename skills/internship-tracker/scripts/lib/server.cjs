'use strict';
// The page, for this computer only. Another site open in the browser must not be able to read the list or to write in it:
// the address and the name are checked on every request, and a write needs the token that only our page has.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { randomBytes, timingSafeEqual } = require('node:crypto');
const { Problem, Duplicate, Changed, load, rowsOf, addApplication, updateApplication } = require('./applications.cjs');
const { readGuesses, decideOne, acceptSure } = require('./guesses.cjs');

const PAGE_FOLDER = path.join(__dirname, '..', 'page');
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/page.css': ['page.css', 'text/css; charset=utf-8'],
  '/page.js': ['page.js', 'text/javascript; charset=utf-8'],
};
const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};
const MAX_BODY = 64 * 1024;
const LOCK_WAIT = 3000;

class Refused extends Error {
  constructor(status, message, headers) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

// The page shows the day as it is written when it cannot be read.
const forPage = ({ dateText, ...row }) => ({ ...row, date: row.date || dateText || '' });

const guessForPage = (guess) => (guess.row ? { ...guess, row: forPage(guess.row) } : guess);

function sameToken(given, token) {
  const [one, two] = [Buffer.from(String(given ?? '')), Buffer.from(token)];
  return one.length === two.length && timingSafeEqual(one, two);
}

function readBody(request) {
  return new Promise((done, fail) => {
    if (!/^application\/json\b/i.test(request.headers['content-type'] || '')) throw new Refused(415, 'The request must be JSON.');
    const parts = [];
    let size = 0;
    request.on('error', fail);
    request.on('data', (part) => {
      size += part.length;
      if (size > MAX_BODY) {
        request.removeAllListeners('data');
        fail(new Refused(413, 'This is too long.', { Connection: 'close' }));
      } else parts.push(part);
    });
    request.on('end', () => {
      let body;
      try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { /* refused below */ }
      if (body && typeof body === 'object' && !Array.isArray(body)) done(body);
      else fail(new Refused(400, 'The request is not a valid JSON object.'));
    });
  });
}

function makeServer({ file, today, followUpDays, pageFolder = PAGE_FOLDER }) {
  const token = randomBytes(24).toString('hex');
  const context = () => ({ today: today(), followUpDays, wait: LOCK_WAIT });

  // Only our own page may ask, under the two names of this computer.
  function checkOrigin(request, url) {
    const { port } = request.socket.address();
    const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (!hosts.includes((request.headers.host || '').toLowerCase())) throw new Refused(403, 'This address is not allowed.');
    if (!url.startsWith('/api/')) return;
    const { origin, 'sec-fetch-site': site } = request.headers;
    if ((origin !== undefined && !hosts.some((host) => origin === `http://${host}`)) || ![undefined, 'same-origin', 'none'].includes(site)) {
      throw new Refused(403, 'Another site cannot use this list.');
    }
  }

  async function writeBody(request) {
    if (!sameToken(request.headers['x-tracker-token'], token)) throw new Refused(403, 'This page is no longer connected. Reload it.');
    return readBody(request);
  }

  function state() {
    const loaded = load(file);
    const { followUpDays: days, today: day } = context();
    return { file, today: day, followUpDays: days, version: loaded.version, rows: rowsOf(loaded, context()).map(forPage) };
  }

  function patch(id, { version, ...changes }) {
    if (typeof version !== 'string' || !version) throw new Problem('The version of the file is missing.', 'version');
    return updateApplication(file, (rows, now) => {
      if (now !== version) throw new Changed();
      const row = rows.find((one) => one.id === id);
      if (!row) throw new Refused(404, 'This application is not in the file.');
      return row;
    }, changes, context()).row;
  }

  async function answer(request) {
    const url = request.url.split('?')[0];
    checkOrigin(request, url);
    const reading = request.method === 'GET' || request.method === 'HEAD';
    const only = (allowed, yes) => { if (!yes) throw new Refused(405, 'This is not possible here.', { Allow: allowed }); };

    if (Object.hasOwn(FILES, url)) {
      only('GET, HEAD', reading);
      const [name, type] = FILES[url];
      const content = fs.readFileSync(path.join(pageFolder, name), 'utf8');
      return { status: 200, type, content: name === 'index.html' ? content.replaceAll('{{TOKEN}}', token) : content };
    }
    if (url === '/favicon.ico') return { status: 204, content: '' };
    if (url === '/api/state') {
      only('GET, HEAD', reading);
      return { status: 200, json: state() };
    }
    if (url === '/api/rows') {
      only('POST', request.method === 'POST');
      const { again, ...input } = await writeBody(request);
      return { status: 201, json: { row: forPage(addApplication(file, input, { ...context(), again: again === true }).row) } };
    }
    const [, id] = /^\/api\/rows\/([^/]+)$/.exec(url) || [];
    if (id) {
      only('PATCH', request.method === 'PATCH');
      return { status: 200, json: { row: forPage(patch(id, await writeBody(request))) } };
    }
    if (url === '/api/mail') {
      only('GET, HEAD', reading);
      const { guesses, ...found } = readGuesses(file, context());
      return { status: 200, json: { ...found, guesses: guesses.map(guessForPage) } };
    }
    const [, name] = /^\/api\/mail\/([\w-]+)$/.exec(url) || [];
    if (name) {
      only('POST', request.method === 'POST');
      const body = await writeBody(request);
      if (name === 'accept-sure') {
        const results = acceptSure(file, context());
        const skipped = results.filter(({ error }) => error).length;
        return { status: 200, json: { accepted: results.length - skipped, skipped } };
      }
      const result = decideOne(file, name, body, context());
      if (!result) throw new Refused(404, 'This guess is not there any more.');
      return { status: 200, json: { guess: guessForPage(result.guess), ...(result.row ? { row: forPage(result.row) } : {}) } };
    }
    throw new Refused(404, 'There is nothing here.');
  }

  function explain(error) {
    if (error instanceof Refused) return { status: error.status, headers: error.headers, json: { error: error.message } };
    if (error instanceof Duplicate) return { status: 409, json: { error: 'duplicate', matches: error.matches.map(forPage) } };
    if (error instanceof Changed) return { status: 409, json: { error: 'changed' } };
    if (error instanceof Problem) return { status: error.field ? 400 : 500, json: { error: error.message, field: error.field } };
    process.stderr.write(`Unexpected problem: ${error?.message}\n`);
    return { status: 500, json: { error: 'Unexpected problem. Look at the window where internship-tracker runs.' } };
  }

  return http.createServer(async (request, response) => {
    const { status, type = 'application/json; charset=utf-8', json, content = JSON.stringify(json), headers } = await answer(request).catch(explain);
    if (headers?.Connection === 'close') response.on('finish', () => request.destroy());
    response.on('error', () => {});
    response.writeHead(status, { ...HEADERS, ...headers, ...(status === 204 ? {} : { 'Content-Type': type, 'Content-Length': Buffer.byteLength(content) }) });
    response.end(request.method === 'HEAD' ? undefined : content);
  });
}

const listen = (server, port) => new Promise((done, fail) => {
  server.once('error', fail);
  server.listen({ host: '127.0.0.1', port, exclusive: true }, () => { server.off('error', fail); done(server.address().port); });
});

// With orNext, a busy port is replaced by one of the next ones, then by any free port.
async function startServer({ port, orNext = false, ...options }) {
  const server = makeServer(options);
  const ports = orNext ? [...Array.from({ length: 10 }, (_, index) => port + index), 0] : [port];
  for (const next of ports) {
    try { return { server, port: await listen(server, next) }; } catch (error) {
      if (!['EADDRINUSE', 'EACCES'].includes(error.code)) throw error;
    }
  }
  throw new Problem(`The port ${port} is already used by another program. Choose another one with --port, or leave this option out.`);
}

module.exports = { startServer };
