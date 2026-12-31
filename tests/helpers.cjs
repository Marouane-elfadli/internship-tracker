'use strict';
// Shared by the tests: throwaway folders and small applications files. Every company here is invented.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CLI = path.join(__dirname, '..', 'skills', 'internship-tracker', 'scripts', 'internship-tracker.cjs');
const HEADER = 'date,company,role,location,link,score,status,cv_used,note';
const TODAY = '2026-12-31';

const made = [];
function tempDir(name = 'tracker') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));
  made.push(dir);
  return dir;
}
process.on('exit', () => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
});

// A new applications.csv with this exact content (text or bytes).
function csvFile(content, name = 'applications.csv') {
  const file = path.join(tempDir(), name);
  fs.writeFileSync(file, content);
  return file;
}
const withRows = (...lines) => csvFile(`${[HEADER, ...lines].join('\n')}\n`);
const read = (file) => fs.readFileSync(file, 'utf8');

// The command as a student runs it. The day is fixed, so the tests give the same result every day.
function run(args, { file, env, ...options } = {}) {
  const clean = { ...process.env, INTERNSHIP_TODAY: TODAY, NO_COLOR: '1' };
  delete clean.INTERNSHIP_FILE;
  return spawnSync(process.execPath, [CLI, ...args, ...(file ? ['--file', file] : [])],
    { encoding: 'utf8', cwd: os.tmpdir(), timeout: 60000, ...options, env: { ...clean, ...env } });
}

module.exports = { CLI, HEADER, TODAY, tempDir, csvFile, withRows, read, run };
