'use strict';
// The real page must work under the strict rules of the server.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const folder = path.join(__dirname, '..', 'skills', 'internship-tracker', 'scripts', 'page');
const read = (name) => fs.readFileSync(path.join(folder, name), 'utf8');

test('the page has the place of the token, and nothing that the server blocks', () => {
  const html = read('index.html');
  assert.match(html, /<meta name="tracker-token" content="\{\{TOKEN\}\}"\s*\/?>/);
  assert.match(html, /<script[^>]+src="\/?page\.js"/);
  assert.match(html, /<link[^>]+href="\/?page\.css"/);
  assert.doesNotMatch(html, /<style|\sstyle=|\son\w+=|javascript:/i);
  for (const tag of html.match(/<script[^>]*>/g)) assert.match(tag, /\ssrc=/);
  for (const text of [html, read('page.css')]) assert.doesNotMatch(text, /(?:src|href)=["']?(?:https?:)?\/\/|url\(\s*["']?(?:https?:)?\/\/|@import/i);
});

test('the page never writes text from the file as HTML', () => {
  assert.doesNotMatch(read('page.js'), /\beval\(|new Function|document\.write|insertAdjacentHTML|\.outerHTML\s*=/);
});
