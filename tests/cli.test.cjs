'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { demoText } = require('./make-demo.cjs');
const { CLI, HEADER, tempDir, csvFile, withRows, read, run } = require('./helpers.cjs');

const LIST = [
  '2026-12-20,Blue Lantern,Data Engineer,Paris,https://jobs.example.com/1,82,sent,cv-en.pdf,',
  '2026-12-23,Orange Kite,Data Analyst,Rabat,,,sent,,"call ""Sam"", please"',
  '2026-12-23,Red Boat SARL,Web Developer,,,,refused,,',
  '2026-12-23,Green Hill,Tester,,,,found,,',
  '2026-12-23,Silver Fern,Tester,,,,not sent,,',
  '2026-12-30,Blue Lantern,Marketing Assistant,,,,interview,,',
  ',Old Mill,Analyst,,,,sent,,',
];
const list = () => withRows(...LIST);
const ok = (args, file) => {
  const { status, stdout, stderr } = run(args, { file });
  assert.equal(stderr, '');
  assert.equal(status, 0);
  return stdout;
};
const fails = (args, file) => {
  const { status, stdout, stderr } = run(args, { file });
  assert.equal(status, 1, args.join(' '));
  assert.equal(stdout, '');
  assert.doesNotMatch(stderr, /\bat .*:\d+:\d+/, 'no stack trace');
  return stderr;
};

test('on a day: which applications were sent, in every way to write the day', () => {
  const file = list();
  const before = read(file);
  for (const day of [['2026-12-23'], ['23/12/2026'], ['23', 'December'], ['23 décembre 2026'], ['23/12']]) {
    const text = ok(['on', ...day], file);
    assert.match(text, /Wednesday 23 December 2026: 2 applications sent/);
    assert.match(text, /Orange Kite: Data Analyst/);
    assert.match(text, /Red Boat SARL: Web Developer/);
    assert.doesNotMatch(text, /Blue Lantern|Old Mill/);
    const [sent, others] = text.split(/not counted as sent/i);
    assert.doesNotMatch(sent, /Green Hill|Silver Fern/);
    assert.match(others, /Green Hill: Tester[\s\S]*found[\s\S]*Silver Fern: Tester[\s\S]*not sent/);
  }
  assert.match(ok(['on', 'yesterday'], file), /Wednesday 30 December 2026: 1 application sent[\s\S]*Blue Lantern: Marketing Assistant/);
  assert.match(ok(['on', 'hier'], file), /Blue Lantern: Marketing Assistant/);
  assert.equal(read(file), before);
});

test('on a day with nothing: it says so, gives the nearest days, and tells what has no day', () => {
  const text = ok(['on', "aujourd'hui"], list());
  assert.match(text, /Thursday 31 December 2026: no application sent/);
  assert.match(text, /Wednesday 30 December 2026/);
  assert.match(text, /1 application was sent but has no day/);
  assert.match(ok(['on', '2026-12-25'], list()), /Before: Wednesday 23 December 2026 \(2\)[\s\S]*After: Wednesday 30 December 2026 \(1\)/);
});

test('when: which days, which role, which answer', () => {
  const text = ok(['when', 'blue', 'lantern', 'maroc'], list());
  assert.match(text, /Sunday 20 December 2026 \(11 days ago\)[\s\S]*Data Engineer[\s\S]*sent[\s\S]*Wednesday 30 December 2026 \(yesterday\)[\s\S]*Marketing Assistant[\s\S]*interview/);
  assert.match(ok(['when', 'kite'], list()), /Wednesday 23 December 2026 \(8 days ago\)[\s\S]*Orange Kite: Data Analyst/);
  assert.match(ok(['when', 'Old Mill'], list()), /the day is not written in your file/);
  assert.match(ok(['when', 'Green Hill'], list()), /not sent[\s\S]*found/i);
  assert.match(ok(['when', 'Ornage Kite'], list()), /No application to "Ornage Kite"[\s\S]*Orange Kite/);
  assert.match(ok(['when', 'Zebra'], list()), /No application to "Zebra"/);
});

test('a day that cannot be read is shown as it is written, never guessed', () => {
  const file = withRows('mid December,Blue Lantern,Tester,,,,sent,,');
  assert.match(ok(['when', 'Blue Lantern'], file), /the day cannot be read: "mid December"/);
  assert.match(ok(['list'], file), /mid December +sent +Blue Lantern/);
  assert.match(ok(['on', '2026-12-15'], file), /no application sent[\s\S]*1 application was sent but has no day/);
  assert.match(ok(['due'], file), /Nobody/);
});

test('the answers exist as JSON', () => {
  const file = list();
  const json = (...args) => JSON.parse(ok([...args, '--json'], file));
  const on = json('on', '23/12/2026');
  assert.deepEqual([on.day, on.sent.map((r) => r.company), on.others.map((r) => r.company), on.sentWithoutDay], ['2026-12-23', ['Orange Kite', 'Red Boat SARL'], ['Green Hill', 'Silver Fern'], 1]);
  assert.deepEqual(json('when', 'Blue Lantern').rows.map((r) => r.date), ['2026-12-20', '2026-12-30']);
  assert.deepEqual(json('list', '--status', 'other').rows.map((r) => r.status), ['not sent']);
  assert.deepEqual(json('due').due.map((r) => r.company), ['Blue Lantern', 'Orange Kite']);
  assert.deepEqual(json('stats'), {
    total: 7, sent: 5, waiting: 3, answers: 2, interviews: 1, refused: 1, accepted: 0, notSentYet: 1, skipped: 0, other: 1, due: 2, withoutDay: 1,
    lastSevenDays: 1, busiestDay: { day: '2026-12-23', count: 2 },
  });
});

test('list: by status, by days, by words, oldest first', () => {
  const file = list();
  const names = (...args) => JSON.parse(ok(['list', ...args, '--json'], file)).rows.map((r) => r.company);
  assert.deepEqual(names(), ['Old Mill', 'Blue Lantern', 'Orange Kite', 'Red Boat SARL', 'Green Hill', 'Silver Fern', 'Blue Lantern']);
  assert.deepEqual(names('--status', 'interview,refused'), ['Red Boat SARL', 'Blue Lantern']);
  assert.deepEqual(names('--status=envoyé', '--from', '21/12/2026'), ['Orange Kite']);
  assert.deepEqual(names('--from', '2026-12-21', '--to', 'yesterday', '--search', 'TESTER'), ['Green Hill', 'Silver Fern']);
  assert.deepEqual(names('--search', 'sam'), ['Orange Kite']);
  assert.match(ok(['list'], file), /2026-12-23 +refused +Red Boat SARL +Web Developer/);
  assert.match(ok(['list', '--search', 'nothing at all'], file), /No application/);
  assert.match(fails(['list', '--from', 'today', '--to', 'yesterday'], file), /after/);
});

test('add: one line for today, and the day of the follow-up', () => {
  const file = list();
  const text = ok(['add', 'New Moon', 'Data Engineer', '--location', 'Paris', '--link', 'https://jobs.example.com/9', '--cv', 'cv-fr.pdf', '--note', 'by email, "fast"'], file);
  assert.match(text, /New Moon, Data Engineer/);
  assert.match(text, /Thursday 31 December 2026/);
  assert.match(text, /Friday 8 January 2027/);
  assert.equal(read(file), `${[HEADER, ...LIST].join('\n')}\n2026-12-31,New Moon,Data Engineer,Paris,https://jobs.example.com/9,,sent,cv-fr.pdf,"by email, ""fast"""\n`);
  ok(['add', 'Sea Glass', 'Tester', '--date', 'hier', '--status', 'found'], file);
  assert.match(read(file), /\n2026-12-30,Sea Glass,Tester,,,,found,,\n$/);
});

test('add: a duplicate is stopped, with the day of the first one', () => {
  const file = list();
  const before = read(file);
  assert.match(fails(['add', 'orange kite', 'Data Analyst Internship'], file), /already applied[\s\S]*Orange Kite[\s\S]*Data Analyst[\s\S]*Wednesday 23 December 2026[\s\S]*--again/);
  assert.match(fails(['add', 'Green Hill', 'Tester'], file), /found[\s\S]*status "Green Hill" sent/);
  assert.equal(read(file), before);
  ok(['add', 'orange kite', 'Data Analyst Internship', '--again'], file);
  assert.match(ok(['add', 'Red Boat', 'Accountant'], file), /also applied to Red Boat SARL[\s\S]*Web Developer/i);
});

test('a status typed in French in the file counts everywhere', () => {
  const file = withRows('2026-12-20,Blue Lantern,Tester,,,,envoyé,,', '2026-12-20,Orange Kite,Tester,,,,postulé,,', '2026-12-20,Red Boat,Tester,,,,refusé,,', '2026-12-20,Old Mill,Tester,,,,non envoyé,,');
  const before = read(file);
  assert.match(ok(['on', '20/12/2026'], file), /3 applications sent[\s\S]*not counted as sent[\s\S]*Old Mill/);
  const names = (...args) => JSON.parse(ok([...args, '--json'], file));
  assert.deepEqual(names('list', '--status', 'sent').rows.map((r) => r.company), ['Blue Lantern', 'Orange Kite']);
  assert.deepEqual(names('due').due.map((r) => r.company), ['Blue Lantern', 'Orange Kite']);
  const { sent, waiting, refused, other } = names('stats');
  assert.deepEqual([sent, waiting, refused, other], [3, 2, 1, 1]);
  assert.match(ok(['status', 'Blue Lantern', 'envoyé'], file), /already[\s\S]*20 December 2026/);
  assert.match(fails(['add', 'Blue Lantern', 'Tester'], file), /already applied/);
  assert.equal(read(file), before);
});

test('add: a similar name in the list is only a hint', () => {
  const file = withRows('2026-12-20,Blue Lantern Morocco Cyber Center,Tester,,,,sent,,', '2026-12-21,Orange,Tester,,,,found,,', '2026-12-22,Blue Boat,Tester,,,,sent,,');
  const text = ok(['add', 'Blue Lantern', 'Data Engineer'], file);
  assert.match(text, /Similar name in your list: Blue Lantern Morocco Cyber Center, applied on Sunday 20 December 2026/);
  assert.doesNotMatch(text, /Blue Boat/);
  assert.match(ok(['add', 'Orange Kite', 'Tester'], file), /Similar name in your list: Orange, found on Monday 21 December 2026/);
  assert.doesNotMatch(ok(['add', 'Blue', 'Tester', '--note', 'x'], withRows('2026-12-20,Bluebird,Tester,,,,sent,,')), /Similar/);
});

test('the example of the READMEs is true: these commands, on the demo list, give this answer', () => {
  for (const name of ['README.md', 'README.fr.md']) {
    const [commands, answer] = [...read(path.join(__dirname, '..', name)).matchAll(/^```\n([\s\S]*?)^```$/gm)].map(([, block]) => block).filter((block) => /^internship-tracker add|^ +\w+day \d/.test(block));
    const file = csvFile(demoText('2026-12-31'));
    let last;
    for (const line of commands.trim().split('\n')) last = ok(line.match(/"[^"]*"|\S+/g).slice(1).map((word) => word.replace(/"/g, '')), file);
    assert.equal(last.trim(), answer.trim(), name);
  }
});

test('status: changes one line, and asks which one when several match', () => {
  const file = list();
  assert.match(ok(['status', 'Orange', 'Kite', 'interview', '--note', 'Monday at 10'], file), /Orange Kite[\s\S]*sent[\s\S]*interview/);
  assert.match(read(file), /interview,,"call ""Sam"", please; Monday at 10"\n/);
  const question = fails(['status', 'Blue Lantern', 'refused'], file);
  assert.match(question, /1\. .*Data Engineer[\s\S]*2\. .*Marketing Assistant[\s\S]*--pick/);
  ok(['status', 'Blue Lantern', 'refused', '--role', 'marketing'], file);
  assert.match(read(file), /2026-12-30,Blue Lantern,Marketing Assistant,,,,refused/);
  ok(['status', 'Blue Lantern', 'réponse', '--pick', '1'], file);
  assert.match(read(file), /2026-12-20,Blue Lantern,Data Engineer,.*,answered/);
  assert.match(ok(['status', 'Green Hill', 'sent'], file), /Thursday 31 December 2026/);
  assert.match(read(file), /2026-12-31,Green Hill,Tester,,,,sent/);
  assert.match(ok(['status', 'Green Hill', 'sent'], file), /already/i);
  assert.match(fails(['status', 'Blue Lantern', 'sent', '--pick', '3'], file), /1 to 2/);
  assert.match(fails(['status', 'Ornage Kite', 'sent'], file), /Orange Kite/);
  assert.match(fails(['status', 'Blue Lantern', 'happy'], file), /happy[\s\S]*interview/);
});

test('due: 8 days by default, or the number given', () => {
  const file = list();
  const text = ok(['due'], file);
  assert.match(text, /Blue Lantern[\s\S]*11 days ago[\s\S]*Orange Kite[\s\S]*8 days ago/);
  assert.doesNotMatch(text, /Red Boat|Green Hill|Marketing/);
  assert.match(text, /1 application .*no day/);
  assert.match(ok(['due', '--days', '9'], file), /1 application to follow up[\s\S]*Next one: Orange Kite: Data Analyst, on Friday 1 January 2027/);
  assert.match(ok(['due', '--days', '60'], file), /Nobody/);
  for (const days of ['0', '-1', 'x', '1000', '2.5']) assert.match(fails(['due', '--days', days], file), /--days/);
});

test('undo: says what went away and what came back', () => {
  const file = list();
  const before = read(file);
  ok(['add', 'New Moon', 'Tester'], file);
  assert.match(ok(['undo'], file), /New Moon/);
  assert.equal(read(file), before);
  assert.match(ok(['undo'], file), /New Moon/);
  assert.match(read(file), /New Moon/);
});

test('import: shows first, adds only with --yes, and never twice', () => {
  const file = list();
  const before = read(file);
  const other = csvFile("Entreprise;Poste;Date de candidature;Statut;Salaire\nLune Rousse;Développeur;23/12/2026;Envoyée;900\nOrange Kite;Data Analyst;23/12/2026;Refusé;\n=cmd;x;;;\n", 'old.csv');
  const original = read(other);
  const preview = ok(['import', other], file);
  assert.match(preview, /Lune Rousse[\s\S]*Développeur/);
  assert.match(preview, /1 .*already in your list/);
  assert.match(preview, /Salaire/);
  assert.match(preview, /--yes/);
  assert.equal(read(file), before);
  ok(['import', other, '--yes'], file);
  assert.equal(read(file), `${before}2026-12-23,Lune Rousse,Développeur,,,,sent,,\n,'=cmd,x,,,,sent,,\n`);
  assert.match(ok(['import', other, '--yes'], file), /Nothing new/);
  assert.equal(read(other), original);
  assert.match(fails(['import', path.join(tempDir(), 'missing.csv')], file), /does not exist/);
  assert.match(fails(['import'], file), /import <file\.csv>/);
});

test('import: the lines left out are named, and the other jobs of a company are added', () => {
  const file = withRows('2026-12-01,OCP,Stage PFE,,,,sent,,', '2026-12-01,Capgemini Maroc,Data Engineer,,,,sent,,');
  const before = read(file);
  const other = csvFile('company,role,date\nOCP,Cybersecurity analyst,2026-12-20\nOCP,Web developer,2026-12-20\nCapgemini France,Data Engineer,2026-12-20\nCapgemini Maroc,Data Engineer,2026-12-01\n', 'old.csv');
  assert.match(ok(['import', other], file), /3 applications to add/);
  assert.match(ok(['import', other, '--yes'], file), /1 line is already in your list[^\n]*left out:\n  2026-12-01 .*Capgemini Maroc .*Data Engineer\n/);
  assert.equal(read(file), `${before}2026-12-20,OCP,Cybersecurity analyst,,,,sent,,\n2026-12-20,OCP,Web developer,,,,sent,,\n2026-12-20,Capgemini France,Data Engineer,,,,sent,,\n`);
  const now = read(file);
  const again = ok(['import', file, '--yes'], file);
  assert.match(again, /Nothing new/);
  for (const words of [/OCP +Stage PFE/, /OCP +Cybersecurity analyst/, /OCP +Web developer/, /Capgemini France +Data Engineer/, /Capgemini Maroc +Data Engineer/]) assert.match(again, words);
  assert.equal(read(file), now);
  for (const role of ['Data Engineer', '']) assert.match(fails(['add', 'Capgemini', role], file), /already applied/, 'add still warns');
  assert.match(fails(['add', 'OCP', 'Stage'], file), /already applied/);
});

test('undo: a list that changed outside the tool is not touched without --force', () => {
  const file = list();
  ok(['add', 'New Moon', 'Tester'], file);
  fs.appendFileSync(file, '2026-12-30,Hand Typed,Tester,,,,sent,,\n');
  const edited = read(file);
  const said = fails(['undo'], file);
  assert.match(said, /changed[\s\S]*Hand Typed[\s\S]*undo --force/);
  assert.equal(read(file), edited);
  assert.match(ok(['undo', '--force'], file), /Gone:[\s\S]*Hand Typed/);
  assert.equal(read(file), `${[HEADER, ...LIST].join('\n')}\n`);
  ok(['undo'], file);
  assert.equal(read(file), edited, 'the forced undo can be undone');
});

test('export: only the follow-ups to come, and never over a file made by someone else', () => {
  const file = withRows(...LIST, '2026-12-29,New Moon,Tester,,,,sent,,');
  const out = path.join(tempDir(), 'follow.ics');
  assert.match(ok(['export', '--ics', out], file), /2 follow-ups[\s\S]*1 .*already due/);
  const text = read(out);
  assert.match(text, /DTSTART;VALUE=DATE:20270106/);
  assert.equal(text.match(/BEGIN:VEVENT/g).length, 2, 'Orange Kite is due today, New Moon on 6 January');
  ok(['export', '--ics', out], file);
  fs.writeFileSync(out, 'my own notes');
  assert.match(fails(['export', '--ics', out], file), /already exists/);
  assert.equal(read(out), 'my own notes');
  assert.match(fails(['export'], file), /--ics/);
});

test('text from the file cannot play with the terminal', () => {
  const file = csvFile(`${HEADER}\n2026-12-23,"Evil\u001b]0;title\u0007\nCorp\u202E",\u001b[2Jrole\u009b31m,,,,sent,,\n`);
  for (const args of [['on', '2026-12-23'], ['when', 'evil'], ['list'], ['due'], ['stats']]) assert.doesNotMatch(ok(args, file), /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202e]/);
});

test('mistakes are explained, with exit code 1', () => {
  const file = list();
  for (const [args, words] of [
    [['lst'], /lst/], [['on'], /on <day>/], [['on', 'someday'], /someday/], [['on', '12/23/2026'], /day first/], [['when'], /when <company>/],
    [['add'], /add "Company" "Role"/], [['add', 'Blue', 'Lantern', 'Tester'], /quotes/], [['add', 'X', 'Y', '--date', 'tomorrow'], /tomorrow/], [['add', 'X', 'Y', '--date', '2027-01-05'], /future/],
    [['add', 'X', 'Y', '--status', 'maybe'], /maybe/], [['add', 'X', 'Y', '--link', 'javascript:alert(1)'], /https/], [['add', 'X', 'Y', '--port', '1'], /--port/], [['add', 'X', 'Y', '--note'], /--note/],
    [['status', 'Blue Lantern'], /status <company> <new status>/], [['list', '--colour'], /--colour/], [['list', 'x'], /list/], [['undo', '--json'], /--json/], [['add', '--constructor', 'x'], /--constructor/],
  ]) assert.match(fails(args, file), words, args.join(' '));
  assert.equal(read(file), `${[HEADER, ...LIST].join('\n')}\n`);
});

test('no file yet: the default place is only announced, a chosen file that is missing is an error', () => {
  const home = tempDir();
  const env = { HOME: home, USERPROFILE: home };
  const cwd = tempDir();
  const { status, stdout } = run(['list'], { env, cwd });
  assert.equal(status, 0);
  assert.match(stdout, /internship-tracker add "Company" "Role"/);
  assert.deepEqual(fs.readdirSync(home), []);
  const missing = path.join(cwd, 'typo.csv');
  assert.match(fails(['on', 'today'], missing), /does not exist/);
  assert.match(run(['list'], { env: { ...env, INTERNSHIP_FILE: missing }, cwd }).stderr, /does not exist/);
  assert.equal(run(['add', 'Blue Lantern', 'Tester'], { env, cwd }).status, 0);
  assert.match(read(path.join(home, 'internships', 'applications.csv')), /2026-12-31,Blue Lantern,Tester/);
});

test('--help, --version, and the same sentence everywhere', () => {
  const root = path.join(__dirname, '..');
  const json = (name) => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
  const { version, description } = json('package.json');
  assert.equal(run(['--version']).stdout.trim(), version);
  assert.equal(json('.claude-plugin/plugin.json').version, version);
  assert.ok(read(path.join(root, 'README.md')).includes(`### ${description.split('?')[0]}?`));
  for (const text of [run(['--help']).stdout, json('.claude-plugin/plugin.json').description, json('.claude-plugin/marketplace.json').plugins[0].description]) assert.ok(text.includes(description));
});

test('several commands at the same time all keep their line', async () => {
  const file = list();
  const names = Array.from({ length: 6 }, (_, i) => `Company ${'ABCDEF'[i]}`);
  const codes = await Promise.all(names.map((name) => new Promise((done) => {
    spawn(process.execPath, [CLI, 'add', name, 'Tester', '--file', file], { stdio: 'ignore' }).on('close', done);
  })));
  assert.deepEqual(codes, [0, 0, 0, 0, 0, 0]);
  for (const name of names) assert.equal(read(file).split(`,${name},`).length, 2, name);
  assert.equal(read(file).trimEnd().split('\n').length, 1 + LIST.length + 6);
});
