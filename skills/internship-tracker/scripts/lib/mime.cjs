'use strict';
const { decodeAs } = require('./western.cjs');
// One email, from its bytes to its words: headers, charsets, parts, HTML. Nothing in an email is ever run or opened.

const MAX_HEADER = 4000;
const MAX_BODY = 300000;
const MAX_TEXT = 6000;

const decodeWith = (charset, bytes) => { try { return decodeAs(charset, bytes); } catch { return decodeAs('windows-1252', bytes); } };
function decodeBytes(bytes, charset = '') {
  if (charset && !/^(?:us-ascii|utf-?8)$/i.test(charset)) return decodeWith(charset, bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return decodeWith('windows-1252', bytes); }
}

// The bytes of a mail are read as latin1 text: one character is one byte.
const bytesOf = (latin) => Buffer.from(latin, 'latin1');
const byHex = (all, hex) => String.fromCharCode(parseInt(hex, 16));
const fromQuoted = (text) => bytesOf(text.replace(/=[ \t]*\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, byHex));

// "=?UTF-8?Q?R=C3=A9ponse?=" is "Réponse". Neighbours in one charset are joined first: a letter may be cut between them.
function decodeHeader(raw) {
  const text = raw.replace(/\r?\n[ \t]+/g, ' ').replace(/(=\?[^?\s]{1,40}\?[bq]\?[^?\s]*\?=)\s+(?==\?)/gi, '$1');
  return text.replace(/(?:=\?[^?\s]{1,40}\?[bq]\?[^?\s]*\?=)+/gi, (run) => {
    let out = '';
    let charset = null;
    let bytes = [];
    for (const [, name, kind, data] of run.matchAll(/=\?([^?\s]{1,40})\?([bq])\?([^?\s]*)\?=/gi)) {
      if (charset !== null && name.toLowerCase() !== charset) { out += decodeBytes(Buffer.concat(bytes), charset); bytes = []; }
      charset = name.toLowerCase();
      bytes.push(kind.toLowerCase() === 'b' ? Buffer.from(data, 'base64') : fromQuoted(data.replace(/_/g, ' ')));
    }
    return out + decodeBytes(Buffer.concat(bytes), charset);
  });
}

function splitPart(text) {
  const gap = /^\r?\n|\r?\n\r?\n/.exec(text);
  const head = gap ? text.slice(0, gap.index) : text;
  const headers = new Map();
  if (gap?.index !== 0 && !/^[!-9;-~]+[ \t]*:/.test(head)) return { headers, body: text };
  for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const at = line.indexOf(':');
    const name = line.slice(0, at).trim().toLowerCase();
    if (at > 0 && !headers.has(name)) headers.set(name, line.slice(at + 1).trim().slice(0, MAX_HEADER));
  }
  return { headers, body: gap ? text.slice(gap.index + gap[0].length) : '' };
}

const readable = (latin) => decodeHeader(/[\x80-\xff]/.test(latin) ? decodeBytes(bytesOf(latin)) : latin);

// boundary="x", filename="cv.pdf", filename*=UTF-8''cv%20.pdf, filename*0="cv"; filename*1=".pdf"
function parameter(value, name) {
  const found = [...`;${value}`.matchAll(new RegExp(`;\\s*${name}(\\*\\d*\\*?)?\\s*=\\s*(?:"((?:[^"\\\\]|\\\\.)*)"|([^;\\s]*))`, 'gi'))];
  if (!found.length) return '';
  const joined = found.map(([, , inQuotes, bare]) => (inQuotes === undefined ? bare : inQuotes.replace(/\\(.)/g, '$1'))).join('');
  if (!(found[0][1] || '').endsWith('*')) return readable(joined);
  const [, charset, data] = /^([^']*)'[^']*'([\s\S]*)$/.exec(joined) || [null, 'utf-8', joined];
  return decodeBytes(bytesOf(data.replace(/%([0-9A-F]{2})/gi, byHex)), charset);
}

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', icirc: 'î', iuml: 'ï',
  ugrave: 'ù', ucirc: 'û', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·', Eacute: 'É', Agrave: 'À', oelig: 'œ',
};
function entity(all, name) {
  if (name[0] !== '#') return Object.hasOwn(ENTITIES, name) ? ENTITIES[name] : all;
  const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
  return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
}

// Without invisible letters, with one space at most, and no more than one empty line.
const tidy = (text) => text.replace(/\r\n?/g, '\n').replace(/[\u00AD\u034F\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
  .replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

function htmlToText(source) {
  const html = source.slice(0, MAX_BODY);
  const lower = html.toLowerCase();
  let out = '';
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    if (open === -1) { out += html.slice(at); break; }
    out += html.slice(at, open);
    if (!/[a-z!/?]/i.test(html[open + 1] || '')) { out += '<'; at = open + 1; continue; }
    const comment = html.startsWith('<!--', open);
    const close = html.indexOf(comment ? '-->' : '>', open);
    if (close === -1) break;
    at = close + (comment ? 3 : 1);
    if (comment) continue;
    const tag = lower.slice(open + 1, Math.min(close, open + 400));
    const name = /^\/?[a-z0-9]*/.exec(tag)[0];
    if (tag.includes('gmail_quote') || (name === 'blockquote' && tag.includes('cite'))) break; // the message it answers
    if (['style', 'script', 'head', 'title'].includes(name)) {
      const end = lower.indexOf(`</${name}`, at);
      if (end === -1) break;
      at = end;
    } else if (/^\/?(?:br|p|div|tr|li|h[1-6]|table|ul|ol|hr)$/.test(name)) out += '\n';
    else if (/^\/?t[dh]$/.test(name)) out += ' ';
  }
  return tidy(out.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, entity));
}

// The words that the sender wrote now, without the message they answer or forward.
const OLDER = [
  /^>/m, /^(?:Le|On)\b[^\n]{5,200}(?:\n[^\n]{0,200})?(?:a écrit|wrote)\s*:/m, /^[-_ ]{3,}\s*(?:Original Message|Message d['’]origine|Forwarded message|Message transféré)/im,
  /^(?:From|De)\s*:[^\n]*\n(?:[^\n]*\n){0,2}?(?:Sent|Date|Envoyé|To|À)\s*:/m,
];
const ownWords = (text) => text.slice(0, Math.min(...OLDER.map((mark) => mark.exec(text)?.index ?? text.length))).trim();

function walk(headers, body, found, depth) {
  if (depth > 8 || found.parts++ > 200) return;
  const type = headers.get('content-type') || 'text/plain';
  const disposition = headers.get('content-disposition') || '';
  if (/^multipart\//i.test(type)) {
    const boundary = parameter(type, 'boundary');
    if (!boundary) return;
    for (const part of body.split(`--${boundary}`).slice(1, 101)) {
      if (part.startsWith('--')) break;
      const inside = splitPart(part.replace(/^[ \t]*\r?\n/, ''));
      walk(inside.headers, inside.body, found, depth + 1);
    }
    return;
  }
  const name = parameter(disposition, 'filename') || parameter(type, 'name');
  if (name) found.attachments.push(tidy(name).slice(0, 200));
  const kind = /^text\/html/i.test(type) ? 'html' : /^text(?:\/plain|$)/i.test(type) ? 'plain' : '';
  if (name || /^attachment/i.test(disposition) || !kind || found[kind]) return;
  const encoding = (headers.get('content-transfer-encoding') || '').trim().toLowerCase();
  const bytes = encoding === 'base64' ? Buffer.from(body, 'base64') : encoding === 'quoted-printable' ? fromQuoted(body) : bytesOf(body);
  found[kind] = decodeBytes(bytes, parameter(type, 'charset')).slice(0, MAX_BODY);
}

// { raw(name), header(name), subject, text, attachments: names only }
function parseMessage(bytes) {
  const { headers, body } = splitPart(bytes.toString('latin1').replace(/^[\r\n]+(?=[!-9;-~]+[ \t]*:)/, ''));
  const found = { plain: '', html: '', attachments: [], parts: 0 };
  walk(headers, body, found, 0);
  const plain = tidy(found.plain);
  const rich = found.html && plain.length < 40 ? htmlToText(found.html) : '';
  const raw = (name) => headers.get(name) || '';
  const header = (name) => readable(raw(name));
  return { isMail: headers.size > 0, raw, header, subject: tidy(header('subject')).replace(/\n/g, ' '), text: rich.length > plain.length ? rich : plain, attachments: found.attachments };
}

module.exports = { MAX_TEXT, decodeHeader, parseMessage, htmlToText, ownWords, tidy };
