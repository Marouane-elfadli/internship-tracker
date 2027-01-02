#!/usr/bin/env node
'use strict';
// Internship Tracker: options, output and exit code. The work is done in ./lib.
const path = require('node:path');
const { spawn } = require('node:child_process');
const { FOLLOW_UP_DAYS, Problem, locate, load } = require('./lib/applications.cjs');
const { makeClock } = require('./lib/clock.cjs');
const { clean } = require('./lib/terminal.cjs');
const commands = require('./lib/commands.cjs');
const { startServer } = require('./lib/server.cjs');

const VERSION = '1.0.1';
const PORT = 4620;
const HELP = `Internship Tracker ${VERSION}
Which internship did I apply to, and on which day? A list, a calendar and the follow-ups, in one file that stays on your computer.

  internship-tracker                       open the page, with the calendar
  internship-tracker add "Company" "Role"  I applied today
      --date yesterday  --status sent  --location  --link  --cv  --note  --again
  internship-tracker on <day>              what did I apply to on that day?
  internship-tracker when <company>        on which day did I apply there?
  internship-tracker status <company> <new status>
      --date  --note  --role "word"  --pick 1
  internship-tracker due                   who should I follow up with?
  internship-tracker list                  --status sent  --from day  --to day  --search words
  internship-tracker stats
  internship-tracker import <file.csv>     add a list you already have (shows it first, --yes to add)
  internship-tracker export --ics [file]   the follow-ups for your calendar
  internship-tracker undo                  cancel the last change
      --force                              even if the list was changed by hand since
  internship-tracker mail <mail.mbox>      find your applications in your mail, as guesses to check
      --since day  --me address            reads .mbox (Google Takeout), .eml, .json, or - for JSON from a pipe
  internship-tracker mail --list
  internship-tracker mail --accept 1,3-5   put these guesses in the list
  internship-tracker mail --accept sure    add all the sure applications; answers are accepted by number
      --company  --role  --date  --status  to correct one guess while you accept it
  internship-tracker mail --dismiss 2      not an application (--reopen 2 brings it back)

  Days:      today, yesterday, 2026-12-23, 23/12/2026 (day first), "23 December"
             aujourd'hui, hier, "23 décembre"
  Statuses:  found, prepared, approved, sent, answered, interview, refused, accepted, skipped

  --file <file>   the list to use. Otherwise INTERNSHIP_FILE, then applications.csv in this folder,
                  then internships/applications.csv in your home folder
  --days N        days before a follow-up (${FOLLOW_UP_DAYS} by default), for the page, due and export
  --json          for on, when, list, due, stats and mail
  --port N, --no-open                      for the page
  --help, --version

Nothing is sent anywhere. The tool never applies or writes to a company for you.
It never asks for the password of your mail, and it keeps no text of your emails.
`;

// What each command accepts, on top of --file, --help and --version.
const READS = ['json'];
const ALLOWED = {
  page: ['port', 'no-open', 'days'],
  add: ['date', 'status', 'location', 'link', 'cv', 'note', 'again'],
  on: READS, when: READS, stats: READS,
  list: [...READS, 'status', 'from', 'to', 'search'],
  due: [...READS, 'days'],
  status: ['date', 'note', 'role', 'pick'],
  import: ['yes', 'status'],
  export: ['ics', 'days'],
  undo: ['force'],
  mail: [...READS, 'since', 'me', 'list', 'accept', 'dismiss', 'reopen', 'company', 'role', 'date', 'status', 'again'],
};
const SWITCHES = new Set(['again', 'force', 'json', 'yes', 'no-open', 'help', 'version', 'list']);

function readOptions(argv) {
  const words = [];
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const [, short, given] = /^--([a-z][\w-]*)(?:=([\s\S]*))?$/.exec(argv[i]) || [];
    const name = { '-h': 'help', '-v': 'version' }[argv[i]] || short;
    if (argv[i] === '--') { words.push(...argv.slice(i + 1)); break; }
    if (!name) words.push(argv[i]); // also "-", the standard input
    else if (SWITCHES.has(name)) options[name] = true;
    else if (name === 'ics') options.ics = given ?? (argv[i + 1]?.toLowerCase().endsWith('.ics') ? argv[++i] : true);
    else if (name === 'file' || Object.values(ALLOWED).some((names) => names.includes(name))) {
      const value = given ?? argv[++i];
      if (value === undefined || (given === undefined && value.startsWith('--'))) throw new Problem(`--${name} needs a value after it.`);
      options[name] = value;
    } else throw new Problem(`Unknown option: --${clean(name)}. Use --help to see the options.`);
  }
  const [command = 'page', ...args] = words;
  return { command, args, options };
}

function wholeNumber(options, name, lowest, highest, usual) {
  if (options[name] === undefined) return usual;
  const number = /^\d{1,5}$/.test(options[name]) ? Number(options[name]) : -1;
  if (number < lowest || number > highest) throw new Problem(`--${name} needs a number from ${lowest} to ${highest}.`);
  return number;
}

function openBrowser(address) {
  const [program, folder] = process.platform === 'win32'
    ? [path.join(process.env.SystemRoot || 'C:\\Windows', 'explorer.exe'), process.env.SystemRoot || 'C:\\Windows']
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', '/'];
  const child = spawn(program, [address], { detached: true, stdio: 'ignore', cwd: folder });
  child.on('error', () => process.stdout.write('  Open this address in your browser.\n'));
  child.unref();
}

async function openPage(context, options) {
  const { place, followUpDays, getToday } = context;
  const { exists } = load(place.file); // a file that cannot be read is explained here, not in an empty page
  const chosen = wholeNumber(options, 'port', 0, 65535, null);
  const { server, port } = await startServer({ file: place.file, followUpDays, today: getToday, port: chosen ?? PORT, orNext: chosen === null });
  const address = `http://127.0.0.1:${port}`;
  process.stdout.write(`\n  Your list: ${place.file}${exists ? '' : ' (it will be made with your first application)'}\n  Your page: ${address}\n\n  Keep this window open. Press Ctrl+C to stop.\n`);
  if (!options['no-open']) openBrowser(address);
  const stop = () => { server.close(); server.closeAllConnections?.(); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

async function main(argv) {
  const { command, args, options } = readOptions(argv);
  if (options.help || command === 'help') { process.stdout.write(HELP); return; }
  if (options.version) { process.stdout.write(`${VERSION}\n`); return; }
  if (!Object.hasOwn(ALLOWED, command)) throw new Problem(`Unknown command: ${clean(command)}. Use --help to see the commands.`);
  for (const name of Object.keys(options)) {
    if (name !== 'file' && !ALLOWED[command].includes(name)) throw new Problem(`--${name} does not work with ${command === 'page' ? 'the page' : `"${command}"`}. Use --help to see the options.`);
  }

  // INTERNSHIP_TODAY fixes the day: for the tests, and for a picture made from the demo list.
  const fixed = /^\d{4}-\d\d-\d\d$/.test(process.env.INTERNSHIP_TODAY || '') ? process.env.INTERNSHIP_TODAY : null;
  const clock = makeClock();
  const getToday = () => fixed || clock();
  const context = { place: locate({ option: options.file }), today: getToday(), getToday, followUpDays: wholeNumber(options, 'days', 1, 365, FOLLOW_UP_DAYS) };
  if (command === 'page') { await openPage(context, options); return; }
  const { text, json } = commands[command](args, context, options);
  process.stdout.write(`${options.json ? JSON.stringify(json, null, 2) : text}\n`);
}

if (require.main === module) {
  process.stdout.on('error', () => {}); // the reader closed the pipe, for example "| head"
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`${error instanceof Problem ? error.message : `Internship Tracker stopped on an unexpected problem: ${clean(error?.message || error)}`}\n`);
    process.exitCode = 1;
  });
}

module.exports = { readOptions };
