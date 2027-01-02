'use strict';
// One function for each command. It returns the text to print, or { text, json } for the commands that only read.
const fs = require('node:fs');
const path = require('node:path');
const apps = require('./applications.cjs');
const { parseDay, addDays, longDay } = require('./days.cjs');
const { words, companyKey, findCompany, closeNames } = require('./matching.cjs');
const { readBytes } = require('./store.cjs');
const { readList, choose } = require('./import.cjs');
const { MARK, makeCalendar } = require('./calendar.cjs');
const { readGuesses, scanMail, decide, acceptSure, isAnswer } = require('./guesses.cjs');
const { clean, count, title, dayAndAgo, numbered, table } = require('./terminal.cjs');

const { Problem, Duplicate, ChangedOutside, STATUSES, statusFrom } = apps;

// The oldest first, so the latest is just above the prompt. Without a day: at the top.
const byDay = (rows) => [...rows].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

function day(text, today) {
  const found = parseDay(text, today);
  if (!found) throw new Problem(`This day is not understood: "${clean(text)}". Write today, yesterday, 2026-12-23, 23/12/2026 (day first) or "23 December".`);
  return found;
}

function readRows({ place, today, followUpDays }) {
  const loaded = apps.load(place.file);
  if (!loaded.exists && place.chosen) throw new Problem(`This file does not exist: ${place.file}`);
  return { exists: loaded.exists, rows: apps.rowsOf(loaded, { today, followUpDays }) };
}

const NO_FILE = ({ file }) => ['', '  You have no list yet. Add your first application:', '', '    internship-tracker add "Company" "Role"', '', `  It will be saved in ${file}`, ''];

// Runs a command that only reads: "work" gives the lines and the JSON.
function reading(context, work) {
  const { exists, rows } = readRows(context);
  const { lines, json } = work(rows);
  return { text: (exists ? ['', ...lines, ''] : NO_FILE(context.place)).join('\n'), json };
}

function on(args, context) {
  if (!args.length) throw new Problem('Usage: internship-tracker on <day>, for example: on yesterday, on 2026-12-23, on 23/12/2026');
  const { today } = context;
  const wanted = day(args.join(' '), today);
  return reading(context, (rows) => {
    const sent = rows.filter((row) => row.sentCounted && row.date === wanted);
    const others = rows.filter((row) => !row.sentCounted && row.date === wanted);
    const withoutDay = rows.filter((row) => row.sentCounted && !row.date).length;
    const lines = [`  ${longDay(wanted)}: ${sent.length ? count(sent.length, 'application') : 'no application'} sent`, '', ...numbered(sent)];
    if (!sent.length) lines.push(...nearestDays(rows, wanted));
    if (others.length) lines.push('', '  Also in your list for that day, not counted as sent:', '', ...numbered(others));
    if (withoutDay) lines.push('', `  ${count(withoutDay, 'application was', 'applications were')} sent but ${withoutDay === 1 ? 'has' : 'have'} no day in your file, so ${withoutDay === 1 ? 'it' : 'they'} cannot appear here.`);
    return { lines, json: { day: wanted, sent, others, sentWithoutDay: withoutDay } };
  });
}

function countByDay(rows) {
  const days = new Map();
  for (const row of rows) if (row.sentCounted && row.date) days.set(row.date, (days.get(row.date) || 0) + 1);
  return [...days].map(([date, sent]) => ({ day: date, count: sent })).sort((a, b) => (a.day < b.day ? -1 : 1));
}

function nearestDays(rows, wanted) {
  const days = countByDay(rows);
  const line = (word, found) => (found ? [`  ${word} ${longDay(found.day)} (${found.count})`] : []);
  return [...line('Before:', days.filter((one) => one.day < wanted).at(-1)), ...line('After:', days.find((one) => one.day > wanted))];
}

function when(args, context) {
  const name = args.join(' ').trim();
  if (!name) throw new Problem('Usage: internship-tracker when <company>');
  return reading(context, (rows) => {
    const { exact, partial } = findCompany(rows, name);
    const found = byDay(exact.length ? exact : partial);
    const more = exact.length ? [...new Set(partial.map(({ company }) => company))] : [];
    const close = found.length ? [] : closeNames(rows, name);
    const lines = [];
    if (!found.length) lines.push(`  No application to "${clean(name)}" in your list.`);
    if (close.length) lines.push(`  Did you mean: ${close.map(clean).join(', ')}?`);
    found.forEach((row, index) => {
      const known = row.date ? dayAndAgo(row.date, context.today) : row.dateText ? `the day cannot be read: "${clean(row.dateText)}"` : 'the day is not written in your file';
      lines.push(...(index ? [''] : []), `  ${row.sentCounted ? '' : 'Not sent: '}${known}`, ...numbered([row]).map((line) => line.replace(/^ {2}1\. /, '     ')));
    });
    if (more.length) lines.push('', `  Other names with these words: ${more.map(clean).join(', ')}`);
    return { lines, json: { company: name, rows: found, otherNames: more, closeNames: close } };
  });
}

function list(args, context, options) {
  if (args.length) throw new Problem(`Usage: internship-tracker list [--status sent] [--from day] [--to day] [--search words]. To search: list --search "${clean(args.join(' '))}"`);
  const { today } = context;
  const [from, to] = [options.from, options.to].map((text) => (text === undefined ? null : day(text, today)));
  if (from && to && from > to) throw new Problem(`--from (${from}) is after --to (${to}).`);
  const statuses = options.status === undefined ? null : options.status.split(',').map((text) => {
    const status = text.trim().toLowerCase() === 'other' ? 'other' : statusFrom(text);
    if (!status) throw new Problem(`Unknown status: "${clean(text)}". Choose among: ${STATUSES.join(', ')}, other.`);
    return status;
  });
  const wanted = words(options.search);
  return reading(context, (rows) => {
    const found = byDay(rows.filter((row) => (!statuses || statuses.includes(row.statusGroup))
      && (!from || row.date >= from) && (!to || (row.date && row.date <= to))
      && wanted.every((word) => words([row.company, row.role, row.location, row.link, row.status, row.cv_used, row.note].join(' ')).join(' ').includes(word))));
    const lines = found.length ? [...table(found), '', `  ${count(found.length, 'line')}`] : ['  No application for this search.'];
    return { lines, json: { rows: found } };
  });
}

function due(args, context) {
  if (args.length) throw new Problem('Usage: internship-tracker due [--days 8]');
  const { today, followUpDays } = context;
  return reading(context, (rows) => {
    const waiting = byDay(rows.filter((row) => row.statusGroup === 'sent'));
    const now = waiting.filter((row) => row.due);
    const next = waiting.filter((row) => row.followUpOn && !row.due);
    const withoutDay = waiting.filter((row) => !row.date).length;
    const lines = now.length
      ? [`  ${count(now.length, 'application')} to follow up: sent at least ${count(followUpDays, 'day')} ago, no answer yet`, '',
        ...now.flatMap((row, index) => { const [name, , ...rest] = numbered([row]); return [name.replace('1.', `${index + 1}.`), `     sent on ${dayAndAgo(row.date, today)}`, ...rest]; })]
      : ['  Nobody to follow up today.'];
    if (next.length) lines.push('', `  Next one: ${title(next[0])}, on ${longDay(next[0].followUpOn)}`);
    if (withoutDay) lines.push('', `  ${count(withoutDay, 'application')} sent with no day in your file: no reminder is possible.`);
    return { lines, json: { today, followUpDays, due: now, next, sentWithoutDay: withoutDay } };
  });
}

function stats(args, context) {
  if (args.length) throw new Problem('Usage: internship-tracker stats');
  const { today } = context;
  return reading(context, (rows) => {
    const of = (...groups) => rows.filter((row) => groups.includes(row.statusGroup)).length;
    const sent = rows.filter((row) => row.sentCounted);
    const json = {
      total: rows.length, sent: sent.length, waiting: of('sent'), answers: sent.length - of('sent'), interviews: of('interview'), refused: of('refused'), accepted: of('accepted'),
      notSentYet: of('found', 'prepared', 'approved'), skipped: of('skipped'), other: of('other'), due: rows.filter((row) => row.due).length,
      withoutDay: rows.filter((row) => !row.date).length,
      lastSevenDays: sent.filter((row) => row.date > addDays(today, -7) && row.date <= today).length,
      busiestDay: countByDay(rows).reduce((best, one) => (best && best.count >= one.count ? best : one), null),
    };
    const line = (name, value, more = '') => `  ${name.padEnd(22)}${String(value).padStart(5)}${more && `   ${more}`}`;
    const lines = [
      line('Applications sent', json.sent, `${json.lastSevenDays} in the last 7 days`),
      line('Waiting for an answer', json.waiting, `${json.due} to follow up`),
      line('Answers', json.answers, json.sent ? `${Math.round((json.answers / json.sent) * 100)}% of what you sent` : ''),
      line('  interviews', json.interviews), line('  refused', json.refused), line('  accepted', json.accepted),
      line('Not sent yet', json.notSentYet, 'found, prepared or approved'), line('Skipped', json.skipped),
      ...(json.other ? [line('Other status', json.other, 'words that are not in the list of statuses')] : []),
      '', ...(json.busiestDay ? [`  Busiest day: ${longDay(json.busiestDay.day)} (${json.busiestDay.count})`] : []),
      ...(json.withoutDay ? [`  ${count(json.withoutDay, 'line has', 'lines have')} no day in your file.`] : []),
    ];
    return { lines, json };
  });
}

// ---- Commands that write ----

function add(args, context, options) {
  if (!args.length || !args[0].trim()) throw new Problem('Usage: internship-tracker add "Company" "Role" [--date yesterday] [--status sent] [--location] [--link] [--cv] [--note]');
  if (args.length > 2) throw new Problem('Put the company and the role between quotes: internship-tracker add "Company" "Role"');
  const [company, role] = args;
  const input = { company, role, date: options.date, status: options.status, location: options.location, link: options.link, cv_used: options.cv, note: options.note };
  let result;
  try { result = apps.addApplication(context.place.file, input, { ...context, again: options.again }); } catch (error) {
    throw error instanceof Duplicate ? new Problem(explainDuplicate(error.matches)) : error;
  }
  const { row, created, sameCompany, similar } = result;
  const name = [row.company, row.role].filter(Boolean).map(clean).join(', ');
  const lines = [`  Saved: ${name}`, `  ${row.status} on ${longDay(row.date)}`];
  if (row.followUpOn) lines.push(`  No answer by ${longDay(row.followUpOn)}? Follow up.`);
  for (const other of sameCompany.slice(0, 5)) {
    lines.push(`  You also ${other.sentCounted ? 'applied to' : 'have'} ${title(other)}${other.date ? `, ${longDay(other.date)}` : ''}${other.sentCounted ? '' : `, as ${clean(other.status)}`}`);
  }
  for (const other of similar.slice(-3)) {
    lines.push(`  Similar name in your list: ${clean(other.company)}${other.date ? `, ${other.sentCounted ? 'applied' : clean(other.status) || 'noted'} on ${longDay(other.date)}` : ''}`);
  }
  if (created) lines.push('', `  Your new list: ${context.place.file}`);
  return { text: ['', ...lines, ''].join('\n') };
}

function explainDuplicate(matches) {
  const sent = matches.filter((row) => row.sentCounted);
  const lines = (sent.length ? sent : matches).slice(0, 5).map((row) => `  ${title(row)}, ${clean(row.status) || 'no status'}${row.date ? `, ${longDay(row.date)}` : ', no day in your file'}`);
  if (sent.length) return ['You already applied to this offer:', ...lines, 'Nothing was added. If you really applied again, add --again', 'If it is another offer, write its role more precisely, or add --again'].join('\n');
  return ['This offer is already in your list, but not as sent:', ...lines, `Nothing was added. If you have just sent it: internship-tracker status "${clean(matches[0].company)}" sent`, 'If it is another offer, add --again'].join('\n');
}

function status(args, context, options) {
  const usage = 'Usage: internship-tracker status <company> <new status>, for example: status "Blue Lantern" interview';
  if (args.length < 2) throw new Problem(usage);
  const company = args.slice(0, -1).join(' ');
  const wanted = statusFrom(args.at(-1));
  if (!wanted) throw new Problem(`Unknown status: "${clean(args.at(-1))}". Choose one of: ${STATUSES.join(', ')}.\n${usage}`);

  const pick = (rows) => {
    const { exact, partial } = findCompany(rows, company);
    const role = words(options.role);
    const found = byDay(exact.length ? exact : partial).filter((row) => role.every((word) => words(row.role).join(' ').includes(word)));
    if (!found.length) {
      const close = closeNames(rows, company);
      throw new Problem(`No application to "${clean(company)}"${options.role ? ` with the role "${clean(options.role)}"` : ''} in your list.${close.length ? ` Did you mean: ${close.map(clean).join(', ')}?` : ''}`);
    }
    if (options.pick !== undefined) {
      const chosen = /^\d+$/.test(options.pick) ? found[Number(options.pick) - 1] : undefined;
      if (!chosen) throw new Problem(`--pick needs a number from 1 to ${found.length}.`);
      return chosen;
    }
    if (found.length === 1) return found[0];
    throw new Problem([`${found.length} applications match "${clean(company)}". Which one?`, '',
      ...found.map((row, index) => `  ${index + 1}. ${row.date || 'no day'}  ${clean(row.status) || 'no status'}  ${title(row)}`), '',
      'Nothing was changed. Run the command again with --pick and the number, or --role and a word of the role.'].join('\n'));
  };
  const changes = (before) => ({
    status: wanted, date: options.date,
    note: options.note === undefined ? undefined : [before.note, options.note].filter(Boolean).join('; '),
  });
  const { changed, before, row } = apps.updateApplication(context.place.file, pick, changes, context);
  if (!changed) return { text: `\n  ${title(row)} is already ${row.status}${row.date ? `, ${longDay(row.date)}` : ''}. Nothing was changed.\n` };

  const lines = [`  ${title(row)}`, before.status === row.status ? `  ${clean(row.status)}` : `  ${clean(before.status) || 'no status'} -> ${row.status}`];
  if (before.date !== row.date) lines.push(`  Day of the application: ${longDay(row.date)}${before.date ? ` (it was ${before.date})` : ''}`);
  else if (row.sentCounted && !before.sentCounted) lines.push(`  Day in your list: ${row.date ? longDay(row.date) : 'none'}. If you applied on another day, add --date`);
  if (row.followUpOn) lines.push(`  No answer by ${longDay(row.followUpOn)}? Follow up.`);
  return { text: ['', ...lines, ''].join('\n') };
}

function importList(args, context, options) {
  if (args.length !== 1) throw new Problem('Usage: internship-tracker import <file.csv> [--yes] [--status sent]');
  const { today, followUpDays, place } = context;
  const source = path.resolve(args[0]);
  const bytes = readBytes(source);
  if (!bytes) throw new Problem(`This file does not exist: ${source}`);
  const usual = options.status === undefined ? 'sent' : statusFrom(options.status);
  if (!usual) throw new Problem(`Unknown status: "${clean(options.status)}". Choose one of: ${STATUSES.join(', ')}.`);
  const found = readList(bytes, source, { today, status: usual });

  let picked;
  const select = (rows) => { picked = choose(found.entries, rows); return picked.added; };
  if (options.yes) apps.addMany(place.file, select, context);
  else select(apps.rowsOf(apps.load(place.file), { today, followUpDays }));

  const { added, already } = picked;
  const lines = [`  Columns used: ${Object.entries(found.columns).map(([name, column]) => (name === column ? name : `${clean(column)} = ${name}`)).join(', ')}`];
  if (found.leftOut.length) lines.push(`  Columns left out: ${found.leftOut.map(clean).join(', ')}`);
  if (added.length) {
    lines.push('', ...table(added.slice(0, 20)));
    if (added.length > 20) lines.push(`  and ${added.length - 20} more`);
  }
  lines.push('');
  if (already.length) lines.push(`  ${count(already.length, 'line is', 'lines are')} already in your list, or twice in this file, and left out:`, ...table(already), '  If one of them is another application: internship-tracker add "Company" "Role" --again', '');
  if (found.noDay) lines.push(`  ${count(found.noDay, 'line has', 'lines have')} no day that can be read`);
  if (found.noStatus) lines.push(`  ${count(found.noStatus, 'line has', 'lines have')} no status: "${usual}" is used (choose with --status)`);
  if (!added.length) lines.push('  Nothing new to add.');
  else if (options.yes) lines.push(`  ${count(added.length, 'application')} added to ${place.file}`, '  To cancel: internship-tracker undo');
  else lines.push(`  ${count(added.length, 'application')} to add to ${place.file}`, '  Nothing is written yet. If this is right, run the same command with --yes');
  return { text: ['', ...lines, ''].join('\n') };
}

function exportCalendar(args, context, options) {
  if (args.length || !options.ics) throw new Problem('Usage: internship-tracker export --ics [follow-ups.ics]');
  const { rows } = readRows(context);
  const coming = byDay(rows.filter((row) => row.followUpOn && row.followUpOn >= context.today));
  const late = rows.filter((row) => row.due && row.followUpOn < context.today).length;
  const file = path.resolve(options.ics === true ? 'follow-ups.ics' : options.ics);
  const old = readBytes(file);
  if (old && !old.includes(MARK)) throw new Problem(`${file} already exists and was not made by Internship Tracker. Choose another name.`);
  try { fs.writeFileSync(file, makeCalendar(coming), { mode: 0o600 }); } catch (error) {
    throw new Problem(`Cannot write ${file} (${error.code || 'error'}). Check that the folder exists.`);
  }
  const lines = [`  ${count(coming.length, 'follow-up')} saved in ${file}`, '  Open this file to add the reminders to your calendar.'];
  if (late) lines.push(`  ${count(late, 'other is', 'others are')} already due and not in the calendar: internship-tracker due`);
  return { text: ['', ...lines, ''].join('\n') };
}

function undo(args, context, options) {
  if (args.length) throw new Problem('Usage: internship-tracker undo [--force]');
  const show = (word, rows) => (rows.length ? [`  ${word}`, ...table(rows.slice(0, 10)), ...(rows.length > 10 ? [`  and ${rows.length - 10} more`] : [])] : []);
  let result;
  try { result = apps.undo(context.place.file, { ...context, force: options.force }); } catch (error) {
    if (!(error instanceof ChangedOutside)) throw error;
    throw new Problem([error.message, ...show('An undo would take away:', error.removed), ...show('and bring back:', error.restored), 'To undo anyway: internship-tracker undo --force'].join('\n'));
  }
  const { removed, restored } = result;
  const lines = ['  The last change is undone.', ...show('Gone:', removed), ...show('Back:', restored), '', '  To cancel this undo, run it again.'];
  return { text: ['', ...lines, ''].join('\n') };
}

// ---- The mail ----

const MAIL_HELP = `Find your applications in your mail. Two ways:

  1. With Claude: say "check my Gmail". Claude reads the emails about your applications, and only reads them.
  2. On this computer only: download your mail with https://takeout.google.com (choose Mail only), unzip it, then
     internship-tracker mail "All mail Including Spam and Trash.mbox"

  What is found is a list of guesses. Nothing enters your list before you accept it.`;

function numbersIn(text, option) {
  const numbers = new Set();
  for (const part of text.split(',').map((one) => one.trim()).filter(Boolean)) {
    const [, from, to = from] = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(part) || [];
    if (!from || Number(to) < Number(from)) throw new Problem(`--${option} needs numbers of the list of guesses, for example 1,3-5.`);
    for (let number = Number(from); number <= Number(to); number++) numbers.add(number);
  }
  if (!numbers.size) throw new Problem(`--${option} needs a number.`);
  return numbers;
}

function guessLines(guess, today) {
  const { row } = guess;
  const name = title(guess.role || !row ? guess : { company: guess.company, role: row.role });
  const fact = guess.kind === 'new' ? `${guess.date ? dayAndAgo(guess.date, today) : 'day not known'}, ${guess.status}`
    : `in your list: ${clean(row.status) || 'no status'}${row.date ? `, ${longDay(row.date)}` : ''} -> ${guess.status} (email of ${longDay(guess.date)})`;
  return [`  ${String(guess.number).padStart(3)}. ${name}`, `       ${fact}`, `       ${guess.reason.en} "${clean(guess.subject).slice(0, 100)}"`];
}

function describeGuesses({ from, to, counted, guesses }, today) {
  const { applications, known, missing, answers } = counted;
  const open = byDay(guesses.filter((guess) => guess.state === 'open')).reverse();
  const lines = [
    `  In your mail: about ${count(applications, 'application')}${from ? `, from ${longDay(from)} to ${longDay(to)}` : ''}`,
    `  ${known} already in your list, ${missing} missing, ${count(answers, 'change')} of status to check`,
  ];
  for (const [name, sure] of [['Sure', true], ['Maybe: read these before you accept them', false]]) {
    const some = open.filter((guess) => guess.sure === sure);
    if (some.length) lines.push('', `  ${name}`, ...some.flatMap((guess) => guessLines(guess, today)));
  }
  if (open.length) {
    lines.push('', '  These are guesses. Nothing in your list was changed.', '  To accept:     internship-tracker mail --accept 1,3-5   (or --accept sure: all the sure ones, except the answers)',
      '  To correct:    internship-tracker mail --accept 2 --company "Name" --role "Role" --date 23/12/2026', '  Not one:       internship-tracker mail --dismiss 2', '  On the page:   internship-tracker');
  } else lines.push('', '  Nothing left to check.');
  return lines;
}

function mail(args, context, options) {
  const { place: { file }, today } = context;
  const actions = ['accept', 'dismiss', 'reopen'].filter((name) => options[name] !== undefined);
  if (args.length > 1 || actions.length > 1 || (args.length && (actions.length || options.list))) throw new Problem('Usage: internship-tracker mail <file.mbox> [--since day] [--me address], or: mail --list, --accept 1,3-5, --dismiss 2');
  const fields = Object.fromEntries(['company', 'role', 'date', 'status', 'again'].filter((name) => options[name] !== undefined).map((name) => [name, options[name]]));
  if (Object.keys(fields).length && actions[0] !== 'accept') throw new Problem('--company, --role, --date, --status and --again go with --accept and one number.');

  if (args.length) {
    const since = options.since === undefined ? '' : parseDay(options.since, today);
    if (since === null) throw new Problem(`This day is not understood: "${clean(options.since)}". Write 2026-12-23 or 23/12/2026 (day first).`);
    const me = options.me === undefined ? [] : options.me.split(',').map((one) => one.trim()).filter(Boolean);
    const { read, me: mine, returned, ...json } = scanMail(file, args[0] === '-' ? '-' : path.resolve(args[0]), { since, me }, context);
    const lines = [...describeGuesses(json, today), '', `  ${count(read, 'email')} read${mine.length ? `, as the mail of ${mine.map(clean).join(', ')} (another address? --me)` : ''}. Their text is not kept.`];
    if (returned) lines.push(`  ${count(returned, 'application')} came back, because the address does not work: not counted.`);
    return { text: ['', ...lines, ''].join('\n'), json: { ...json, read, returned } };
  }

  if (!actions.length) {
    const json = readGuesses(file, context);
    return { text: `\n${json.scannedAt ? describeGuesses(json, today).join('\n') : MAIL_HELP}\n`, json };
  }

  const [action] = actions;
  const sure = action === 'accept' && options.accept.trim().toLowerCase() === 'sure';
  const numbers = sure ? null : numbersIn(options[action], action);
  if (Object.keys(fields).length && numbers?.size !== 1) throw new Problem('To correct a guess, accept one number at a time.');
  const wanted = (guess) => (guess.state === 'open') === (action !== 'reopen') && numbers.has(guess.number);
  const results = sure ? acceptSure(file, context) : decide(file, (guesses) => {
    const chosen = guesses.filter(wanted);
    const missing = [...numbers].filter((number) => !chosen.some((guess) => guess.number === number));
    if (missing.length) throw new Problem(`No ${action === 'reopen' ? 'accepted or dismissed' : 'open'} guess has the number ${missing.slice(0, 10).join(', ')}. Nothing was changed. To see them: internship-tracker mail --list`);
    return chosen;
  }, action, fields, context, action === 'accept');

  const done = results.filter(({ error }) => !error);
  const lines = done.map(({ guess, row }) => {
    if (action === 'dismiss') return `  Set aside: ${title(guess)}`;
    if (action === 'reopen') return `  Back in the guesses: ${title(guess)}`;
    return `  ${guess.kind === 'new' ? 'Added' : 'Changed'}: ${title(row)}, ${clean(row.status)}${row.date ? `, ${longDay(row.date)}` : ''}`;
  });
  for (const { guess, error } of results.filter((result) => result.error)) {
    const other = error.matches?.[0];
    lines.push(`  Not done, ${guess.number}. ${title(guess)}: ${other ? `already in your list as ${title(other)}${other.date ? `, ${longDay(other.date)}` : ''}. If it is another application, accept it alone with --role or --again.` : error.message}`);
  }
  if (!results.length) lines.push('  No sure application is waiting.');
  else if (action === 'accept' && done.length) lines.push(`  To cancel ${done.length === 1 ? 'it' : 'them all'}: internship-tracker undo`);
  const answers = sure ? readGuesses(file, context).guesses.filter((guess) => guess.state === 'open' && isAnswer(guess)).length : 0;
  if (answers) lines.push(`  ${count(answers, 'answer')} ${answers === 1 ? 'is' : 'are'} left to check, one by one: internship-tracker mail --list`);
  return { text: ['', ...lines, ''].join('\n'), json: { done: done.length, failed: results.length - done.length, ...(sure ? { answers } : {}) } };
}

module.exports = { on, when, list, due, stats, add, status, import: importList, export: exportCalendar, undo, mail };
