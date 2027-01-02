'use strict';
// A very small browser for the real page.js, so that the page is tested on every computer without any dependency.
// It knows only what the page uses. Like Chrome, a focused element that is removed gets "blur", and a click needs the same button
// to be there from the press to the release.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { startServer } = require('../skills/internship-tracker/scripts/lib/server.cjs');

const FOLDER = path.join(__dirname, '..', 'skills', 'internship-tracker', 'scripts', 'page');
const VOID = new Set(['meta', 'link', 'input', 'br', 'img', 'path']);
const camel = (name) => name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());

class Event {
  constructor(type, more = {}) { Object.assign(this, { type, bubbles: false, prevented: false, detail: 0 }, more); }
  preventDefault() { this.prevented = true; }
}

class Target {
  constructor() { this.listeners = []; }
  addEventListener(type, run, capture) { this.listeners.push({ type, run, capture: capture === true }); }
  hear(event, capture) { event.currentTarget = this; for (const one of [...this.listeners]) if (one.type === event.type && one.capture === capture) one.run(event); }
}

class Element extends Target {
  constructor(document, tag) { super(); Object.assign(this, { document, tag, attributes: new Map(), childNodes: [], parent: null, style: {}, own: {} }); }
  // ---- attributes ----
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); if (name === 'value') this.own.value = String(value); }
  removeAttribute(name) { this.attributes.delete(name); }
  get dataset() {
    const key = (name) => `data-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
    return new Proxy({}, { get: (_, name) => this.attributes.get(key(name)), set: (_, name, value) => { this.attributes.set(key(name), String(value)); return true; } });
  }
  get classList() {
    const names = () => new Set(this.className.split(/\s+/).filter(Boolean));
    const change = (name, on) => { const all = names(); if (on) all.add(name); else all.delete(name); this.className = [...all].join(' '); };
    return { add: (name) => change(name, true), remove: (name) => change(name, false), contains: (name) => names().has(name), toggle: (name, on = !names().has(name)) => change(name, on) };
  }
  // ---- the tree ----
  get children() { return this.childNodes.filter((kid) => kid instanceof Element); }
  get all() { return this.children.flatMap((kid) => [kid, ...kid.all]); }
  get isConnected() { for (let node = this; node; node = node.parent) if (node === this.document.documentElement) return true; return false; }
  contains(other) { for (let node = other; node; node = node.parent) if (node === this) return true; return false; }
  remove() {
    if (!this.parent) return;
    const { activeElement } = this.document;
    const focused = this.isConnected && this.contains(activeElement);
    this.parent.childNodes = this.parent.childNodes.filter((kid) => kid !== this);
    this.parent = null;
    if (focused) { this.document.activeElement = this.document.body; activeElement.fire('blur'); }
  }
  append(...kids) { for (const kid of kids) { if (kid instanceof Element) { kid.remove(); kid.parent = this; this.childNodes.push(kid); } else this.childNodes.push(String(kid)); } }
  replaceChildren(...kids) { for (const kid of this.children) kid.remove(); this.childNodes = []; this.append(...kids); }
  get textContent() { return this.childNodes.map((kid) => (kid instanceof Element ? kid.textContent : kid)).join(''); }
  set textContent(text) { this.replaceChildren(String(text)); }
  matches(selector) {
    return selector.split(',').some((one) => {
      const parts = one.trim().match(/^[a-z][\w-]*|[#.][\w-]+|\[[\w-]+(?:="(?:\\.|[^"])*")?\]|:[\w-]+/gi) || [];
      if (parts.join('') !== one.trim()) throw new Error(`The small browser does not know this selector: ${selector}`);
      return parts.every((part) => {
        if (part[0] === ':') return false;
        if (part[0] === '#') return this.id === part.slice(1);
        if (part[0] === '.') return this.classList.contains(part.slice(1));
        if (part[0] !== '[') return this.tag === part.toLowerCase();
        const [, name, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(part);
        return this.attributes.has(name) && (value === undefined || this.getAttribute(name) === value.replace(/\\(.)/g, '$1'));
      });
    });
  }
  closest(selector) { for (let node = this; node; node = node.parent) if (node.matches(selector)) return node; return null; }
  querySelectorAll(selector) { return this.all.filter((node) => node.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  get tHead() { return this.querySelector('thead'); }
  get tBodies() { return this.querySelectorAll('tbody'); }
  // ---- forms ----
  get options() { return this.querySelectorAll('option'); }
  get value() {
    if (this.tag === 'select') return this.options[this.own.selected ?? 0]?.value ?? '';
    return this.own.value ?? '';
  }
  set value(value) {
    if (this.tag === 'select') this.own.selected = this.options.findIndex((option) => option.value === value);
    else this.own.value = this.getAttribute('type') === 'date' && !/^\d{4}-\d\d-\d\d$/.test(value) ? '' : String(value);
  }
  get validity() { return { badInput: this.own.badInput === true }; }
  get elements() {
    const named = this.all.filter((node) => node.getAttribute('name'));
    return Object.assign([...named], Object.fromEntries(named.map((node) => [node.getAttribute('name'), node])));
  }
  // ---- events and focus ----
  fire(type, more) {
    const event = new Event(type, { target: this, ...more });
    const way = [];
    for (let node = this; node; node = node.parent) way.push(node);
    way.push(this.document, this.document.window);
    for (const node of [...way].reverse()) node.hear(event, true);
    for (const node of event.bubbles ? way : [this]) node.hear(event, false);
    return !event.prevented;
  }
  dispatchEvent(event) { return this.fire(event.type, { bubbles: event.bubbles }); }
  focus() {
    const { document } = this;
    const before = document.activeElement;
    if (this === before || this.disabled || !this.isConnected) return;
    document.activeElement = document.body;
    if (before !== document.body) before.fire('blur');
    document.activeElement = this;
    this.fire('focus');
  }
  animate() { return { finished: Promise.resolve() }; }
  scrollIntoView() {}
  getBoundingClientRect() { return { top: 0 }; }
}
for (const [name, attribute] of Object.entries({ id: 'id', className: 'class', placeholder: 'placeholder', max: 'max', tabIndex: 'tabindex', lang: 'lang', content: 'content' })) {
  Object.defineProperty(Element.prototype, name, { get() { return this.getAttribute(attribute) ?? ''; }, set(value) { this.setAttribute(attribute, value); } });
}
for (const name of ['hidden', 'disabled']) Object.defineProperty(Element.prototype, name, { get() { return this.attributes.has(name); }, set(on) { if (on) this.setAttribute(name, ''); else this.removeAttribute(name); } });

function parse(html, document) {
  const root = new Element(document, 'root');
  let at = root;
  for (const [, comment, close, tag, attributes, text] of html.matchAll(/(<!(?:--[\s\S]*?--|[^>]*)>)|<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/gi)) {
    if (comment) continue;
    if (text !== undefined) { if (text.trim()) at.append(text); continue; }
    if (close) { if (!VOID.has(tag)) at = at.parent; continue; }
    const node = new Element(document, tag.toLowerCase());
    for (const [, name, one, two] of attributes.matchAll(/([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'))?/g)) node.setAttribute(name, one ?? two ?? '');
    at.append(node);
    if (!VOID.has(node.tag) && !/\/\s*$/.test(attributes)) at = node;
  }
  return root;
}

const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

// Opens the page on this list, with the real server behind it.
async function openPage(file, { today, language = 'en' }) {
  const { server, port } = await startServer({ file, today: () => today, followUpDays: 8, port: 0 });
  const address = `http://127.0.0.1:${port}`;
  const window = new Target();
  const document = Object.assign(new Target(), { window, visibilityState: 'visible', activeElement: null });
  document.documentElement = parse(await (await fetch(address)).text(), document).querySelector('html');
  document.body = document.documentElement.querySelector('body');
  document.activeElement = document.body;
  document.createElement = (tag) => new Element(document, tag);
  document.createElementNS = (_, tag) => new Element(document, tag);
  document.getElementById = (id) => document.documentElement.all.find((node) => node.id === id) || null;
  for (const name of ['querySelector', 'querySelectorAll']) document[name] = (selector) => document.documentElement[name](selector);

  const errors = [];
  const later = (run, ms = 0) => { const timer = setTimeout(run, ms); if (ms > 500) timer.unref(); return timer; };
  const keep = (reason) => errors.push(reason);
  process.on('unhandledRejection', keep);
  vm.runInNewContext(fs.readFileSync(path.join(FOLDER, 'page.js'), 'utf8'), {
    document, Event, console, Intl, URL, innerHeight: 900, navigator: { language }, CSS: { escape: (text) => text.replace(/["\\]/g, '\\$&') },
    FormData: class { constructor(form) { this.pairs = [...form.elements].map((node) => [node.getAttribute('name'), node.value]); } [Symbol.iterator]() { return this.pairs[Symbol.iterator](); } },
    addEventListener: (...given) => window.addEventListener(...given), matchMedia: () => ({ matches: false }), requestAnimationFrame: (run) => later(run),
    setTimeout: later, clearTimeout, setInterval: () => 0, fetch: async (place, options = {}) => { const answer = await fetch(address + place, options); page.answered?.(options.method || 'GET'); return answer; },
  }, { filename: 'page.js' });

  const find = (selector) => document.querySelector(selector);
  const page = {
    document, errors, find,
    answered: null, // for a test that does something right after an answer of the server
    until: async (ready, what = ready) => { for (let i = 0; i < 300; i++) { const found = ready(); if (found) return found; await pause(10); } throw new Error(`Waited for nothing: ${what}`); },
    rest: () => pause(120), // longer than an answer of the server
    labelled: (label) => document.documentElement.all.find((node) => node.getAttribute('aria-label') === label),
    button: (text) => document.querySelectorAll('button').find((node) => node.textContent === text && !node.closest('[hidden]')),
    get panel() { return find('#panel').textContent; },
    get toast() { return find('#toast').textContent; },
    get focused() { return document.activeElement.getAttribute('data-keep') || document.activeElement.id; },
    // Press, wait as a hand does, release.
    async click(node, held = 40) {
      if (!node) throw new Error('There is nothing to click');
      node.fire('pointerdown', { bubbles: true });
      (node.closest('button, input, select, textarea, a') || document.body).focus();
      if (document.activeElement !== node.closest('button, input, select, textarea, a') && document.activeElement !== document.body) { const before = document.activeElement; document.activeElement = document.body; before.fire('blur'); }
      await pause(held);
      (node.isConnected ? node : document.body).fire('pointerup', { bubbles: true });
      if (!node.isConnected || node.disabled) return;
      if (node.fire('click', { bubbles: true, detail: 1 }) && node.getAttribute('type') === 'submit') node.closest('form').fire('submit', { bubbles: true });
    },
    type(node, text) { node.focus(); node.value = text; node.fire('input', { bubbles: true }); },
    choose(select, value) { select.value = value; for (const type of ['input', 'change']) select.fire(type, { bubbles: true }); },
    // An arrow on a closed list changes it at once, in the same moment as the key.
    press(...keys) {
      for (const key of keys) {
        const node = document.activeElement;
        const by = { ArrowDown: 1, ArrowUp: -1 }[key];
        if (!node.fire('keydown', { bubbles: true, key }) || !by || node.tag !== 'select' || node.disabled) continue;
        const next = node.options[node.options.findIndex((option) => option.value === node.value) + by];
        if (next) page.choose(node, next.value);
      }
    },
    comeBack: () => window.hear(new Event('focus'), false),
    close() { process.off('unhandledRejection', keep); server.closeAllConnections?.(); server.close(); },
  };
  await page.until(() => !find('#main').hidden, 'the page');
  return page;
}

module.exports = { openPage };
