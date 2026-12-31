'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tempDir } = require('./helpers.cjs');
const { first, second, toEml, toMbox } = require('./mailbox.cjs');
const { decodeHeader, parseMessage, htmlToText, ownWords } = require('../skills/internship-tracker/scripts/lib/mime.cjs');
const { readMail } = require('../skills/internship-tracker/scripts/lib/mailbox.cjs');
const { Problem } = require('../skills/internship-tracker/scripts/lib/problem.cjs');

const parse = (text) => parseMessage(Buffer.isBuffer(text) ? text : Buffer.from(text.replace(/\n/g, '\r\n')));
const file = (name, content) => { const at = path.join(tempDir(), name); fs.writeFileSync(at, content); return at; };

test('headers: encoded words, folded lines, a letter cut between two words', () => {
  for (const [raw, text] of [
    ['=?UTF-8?Q?Candidature_=C3=A9tudiant?=', 'Candidature étudiant'], ['=?iso-8859-1?q?R=E9ponse?= RH', 'Réponse RH'], ['=?utf-8?B?w6l0w6k=?= =?utf-8?B?IDIwMjY=?=', 'été 2026'],
    ['=?UTF-8?Q?d=C3?=\r\n =?UTF-8?Q?=A9but?=', 'début'], ['=?windows-1252?Q?l=92offre?=', 'l’offre'], ['a =?broken', 'a =?broken'],
  ]) assert.equal(decodeHeader(raw), text);
  assert.equal(parse('Subject: one\n two\n\tthree\nFrom: a@b.example\n\nhello').subject, 'one two three');
});

test('bodies: quoted-printable, base64, HTML only, several parts, names of attachments', () => {
  assert.equal(parse('Content-Type: text/plain; charset=utf-8\nContent-Transfer-Encoding: quoted-printable\n\nre=C3=A7u votre can=\ndidature =3D ok').text, 'reçu votre candidature = ok');
  assert.equal(parse(Buffer.concat([Buffer.from('Subject: x\n\ncandidature re'), Buffer.from([0xE7]), Buffer.from('ue')])).text, 'candidature reçue');
  const { text } = parse('Content-Type: text/html\n\n<html><head><style>.a{color:red}</style></head><body><p>Votre candidature&nbsp;a &eacute;t&#233; envoy&#xE9;e &amp; lue</p><script>alert(1)</script><div>Blue<br>Lantern</div><div class="gmail_quote">old text</div></body></html>');
  assert.equal(text.replace(/\n+/g, '|'), 'Votre candidature a été envoyée & lue|Blue|Lantern');
  const mail = parse('Content-Type: multipart/mixed; boundary="a b"\n\n--a b\nContent-Type: multipart/alternative; boundary=in\n\n--in\nContent-Type: text/html\n\n<p>rich text</p>\n--in\nContent-Type: text/plain\n\nplain text of the message, long enough to be the real one\n--in--\n--a b\nContent-Type: application/pdf\nContent-Disposition: attachment; filename*=UTF-8\'\'CV%20%C3%A9t%C3%A9.pdf\nContent-Transfer-Encoding: base64\n\nAAAA\n--a b\nContent-Type: message/rfc822\n\nSubject: inside\n\nyour application was sent to Nobody\n--a b--\n');
  assert.match(mail.text, /^plain text of the message/);
  assert.deepEqual(mail.attachments, ['CV été.pdf']);
});

test('broken mails do not stop the reading, and strange ones do not slow it down', () => {
  for (const text of ['', '\n', 'no header at all', 'Content-Type: multipart/mixed\n\nno boundary', `Content-Type: multipart/mixed; boundary=x\n\n${'--x\nContent-Type: multipart/mixed; boundary=x\n\n'.repeat(500)}`, 'Date: never\nSubject: =?utf-8?B?!!!?=\n\n=ZZ']) assert.equal(typeof parse(text).text, 'string');
  const start = Date.now();
  for (const bad of ['<style>'.repeat(40000), '<'.repeat(200000), '&'.repeat(200000)]) htmlToText(bad);
  parse(`To: ${'a '.repeat(50000)}\nSubject: ${'=?'.repeat(50000)}\n\nx`);
  assert.ok(Date.now() - start < 2000, `${Date.now() - start} ms`);
});

test('only the new words of a reply are read, not the message it answers', () => {
  for (const quote of ['\n> old', '\nLe lun. 7 déc. 2026 à 10:00, Sam Rivers <sam@x.example> a écrit :\nold', '\nOn Mon, Dec 7, 2026 at 10:00 AM Sam Rivers\n<sam@x.example> wrote:\nold', '\n-----Message d\'origine-----\nold', '\nDe : Sam\nEnvoyé : lundi\nold', '\n---------- Forwarded message ---------\nold']) assert.equal(ownWords(`new words${quote}`), 'new words', quote);
});

test('an export of Gmail gives the same messages as they were written, in every encoding, whatever the size of the pieces', () => {
  for (const [make, chunk] of [[first, undefined], [second, 77]]) {
    const { messages } = make();
    const { mails, me } = readMail(file('All mail.mbox', toMbox(messages)), { chunk, offsetAt: () => 0 });
    const got = [...mails];
    assert.equal(got.length, messages.length);
    assert.deepEqual(me(), ['sam.rivers@student.example']);
    const same = (text) => text.replace(/\s+/g, ' ').replace(/[–’«»]/g, '-').trim();
    got.forEach((mail, index) => {
      const want = messages[index];
      assert.equal(same(mail.subject), same(want.subject));
      assert.deepEqual([mail.attachments, mail.day, mail.thread, mail.ignored], [want.attachments, want.date.slice(0, 10), want.threadId, Boolean(want.labels)]);
      if (!want.html && !want.subject.startsWith('Fwd')) assert.ok(mail.text && same(want.text).startsWith(same(mail.text)), `${want.id}: ${mail.text}`);
    });
  }
});

test('mbox: a line that starts with From does not cut a message', () => {
  const at = file('a.mbox', 'From a@x Thu\nSubject: one\n\nhello\n>From here on\nFrom the beginning is text\n\nFrom b@x Thu\nSubject: two\n\nbye\n');
  for (const chunk of [1, 7, 100000]) assert.deepEqual([...readMail(at, { chunk }).mails].map(({ subject }) => subject), ['one', 'two']);
});

test('JSON from Claude and one .eml are read too, and what cannot be read is explained', () => {
  const [one, two] = first().messages;
  assert.deepEqual([...readMail(file('mail.json', JSON.stringify([one, { ...two, to: [two.to], text: undefined }]))).mails].map(({ subject, sent, text }) => [subject, sent, text.length > 0]), [[one.subject, true, true], [two.subject, true, false]]);
  assert.equal([...readMail(file('a.eml', toEml(one))).mails][0].subject, one.subject);
  for (const [name, content, words] of [['takeout.zip', 'PK\u0003\u0004', /unzip/i], ['a.json', '{', /JSON/], ['a.json', '{"a":1}', /list/], ['a.json', '[5]', /message 1/i], ['a.mbox', 'hello', /mbox/i], ['a.pdf', '%PDF', /\.mbox/]]) {
    assert.throws(() => [...readMail(file(name, content)).mails], (error) => error instanceof Problem && words.test(error.message), name);
  }
  assert.throws(() => readMail(path.join(tempDir(), 'none.mbox')), /does not exist/);
});

test('the day of a message: as it was written for a sent one, on the clock of the student for the others', () => {
  const days = (date) => { const [mail] = readMail(file('a.json', JSON.stringify([{ date, from: 'a@b.example', subject: 'x' }])), { offsetAt: () => -60 }).mails; return [mail.day, mail.writtenDay]; };
  assert.deepEqual(days('Fri, 01 Jan 2027 00:30:00 +0100'), ['2026-12-31', '2027-01-01']);
  assert.deepEqual(days('Thu, 31 Dec 2026 23:30:00 -0500 (EST)'), ['2027-01-01', '2026-12-31']);
  assert.deepEqual(days('2027-01-01T00:30:00+00:00'), ['2026-12-31', '2027-01-01']);
  assert.deepEqual(days('2027-01-01T00:30:00Z'), ['2026-12-31', '2026-12-31']);
  assert.deepEqual(days('2026-12-23'), ['2026-12-23', '2026-12-23']);
  assert.deepEqual(days('2026-12-23T23:59:00'), ['2026-12-23', '2026-12-23']);
  assert.deepEqual(days('one day'), ['', '']);
});
