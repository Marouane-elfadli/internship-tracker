'use strict';
// The file on the disk: one writer at a time, a complete file or no change at all, and one backup.
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomBytes } = require('node:crypto');
const { Problem } = require('./problem.cjs');

const STALE_AFTER = 30000; // a lock older than this was left by a program that stopped
const MAX_BYTES = 20 * 1024 * 1024;
const BUSY = new Set(['EBUSY', 'EPERM', 'EACCES']);

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const backupOf = (file) => `${file}.bak`;
const markOf = (file) => `${file}.sha256`; // what this tool wrote last, to see that someone else changed the file since
const sumOf = (bytes) => createHash('sha256').update(bytes).digest('hex');

// On Windows, a file that another program is touching can be refused for a short moment.
function patiently(action, wait = 1500) {
  const end = Date.now() + wait;
  for (;;) {
    try { return action(); } catch (error) {
      if (!BUSY.has(error.code) || Date.now() > end) throw error;
      pause(10 + Math.random() * 20);
    }
  }
}

// The bytes of the file, or null when there is no file.
function readBytes(file) {
  try {
    const stat = fs.statSync(file);
    if (stat.isDirectory()) throw new Problem(`This is a folder, not a file: ${file}`);
    if (stat.size > MAX_BYTES) throw new Problem(`This file is too big for a list of applications: ${file}`);
    return patiently(() => fs.readFileSync(file));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    if (error instanceof Problem) throw error;
    throw new Problem(`Cannot read ${file} (${error.code || 'error'}). Check that you have the right to open it.`);
  }
}

// Behind a symbolic link, the real file is the one to replace.
function realFile(file) {
  try { return fs.realpathSync(file); } catch { return path.resolve(file); }
}

function takeLock(file, wait) {
  const lock = `${file}.lock`;
  const mine = `${process.pid} ${randomBytes(8).toString('hex')}`;
  const content = () => { try { return fs.readFileSync(lock, 'utf8'); } catch { return null; } };
  const end = Date.now() + wait;
  for (;;) {
    try {
      fs.writeFileSync(lock, mine, { flag: 'wx', mode: 0o600 });
      return {
        isMine: () => content() === mine,
        release: () => { if (content() === mine) try { patiently(() => fs.unlinkSync(lock)); } catch { /* it becomes stale by itself */ } },
      };
    } catch (error) {
      if (error.code !== 'EEXIST' && !BUSY.has(error.code)) throw cannotWrite(file, error);
      if (error.code === 'EEXIST') removeStale(lock);
      if (Date.now() > end) {
        if (error.code !== 'EEXIST') throw cannotWrite(file, error);
        throw new Problem(`Another program is writing in ${file}. Nothing was changed. Try again in a moment.`);
      }
      pause(10 + Math.random() * 20);
    }
  }
}

// Renames the old lock before deleting it, so that two programs cannot both remove it.
function removeStale(lock) {
  try {
    if (Math.abs(Date.now() - fs.statSync(lock).mtimeMs) < STALE_AFTER) return;
    const aside = `${lock}.${randomBytes(4).toString('hex')}`;
    fs.renameSync(lock, aside);
    fs.unlinkSync(aside);
  } catch { /* another program was faster */ }
}

function cannotWrite(file, error) {
  if (error instanceof Problem) return error;
  if (error.code === 'ENOSPC') return new Problem('The disk is full. Nothing was changed.');
  return new Problem(`Cannot write ${file} (${error.code || 'error'}). Nothing was changed. If it is open in Excel or another program, close it there and try again.`);
}

function writeTemporary(file, bytes, mode) {
  const temporary = `${file}.${randomBytes(6).toString('hex')}.tmp`;
  const handle = fs.openSync(temporary, 'wx', mode);
  try {
    fs.writeFileSync(handle, bytes);
    if (process.platform !== 'win32') fs.fchmodSync(handle, mode);
    fs.fsyncSync(handle);
  } finally { fs.closeSync(handle); }
  return temporary;
}

// Is this still what the tool wrote last? null: not known, the last change was made by a version that did not note it.
function isOurs(file, bytes) {
  let mark;
  try { mark = readBytes(markOf(file))?.toString('latin1').match(/^[\da-f]{64}(?= )/)?.[0]; } catch { /* it cannot be read: not known */ }
  return mark ? mark === sumOf(bytes) : null;
}

// The change is already made: a mark that cannot be written must not say that it failed. An old mark only makes undo ask.
function writeMark(file, bytes, mode) {
  try { patiently(() => fs.writeFileSync(markOf(file), `${sumOf(bytes)}  ${path.basename(file)}\n`, { mode })); } catch { /* undo will ask */ }
}

// Puts "after" in the file and "before" in its backup. Returns false, and changes nothing, when the file
// is no longer the one that was read ("expected", null for no file).
function replace(file, { expected, before, after, lock }) {
  const backup = backupOf(file);
  const temporary = [];
  try {
    const mode = expected ? fs.statSync(file).mode & 0o777 : 0o600;
    temporary.push(writeTemporary(file, after, mode), writeTemporary(backup, before, mode));
    const now = readBytes(file);
    if (!lock.isMine() || (expected ? !now?.equals(expected) : now)) return false;

    const oldBackup = readBytes(backup);
    patiently(() => fs.renameSync(temporary[1], backup));
    try {
      if (expected) patiently(() => fs.renameSync(temporary[0], file));
      else fs.copyFileSync(temporary[0], file, fs.constants.COPYFILE_EXCL);
    } catch (error) {
      if (oldBackup) fs.writeFileSync(backup, oldBackup);
      else fs.rmSync(backup, { force: true });
      if (error.code === 'EEXIST') return false;
      throw error;
    }
    writeMark(file, after, mode);
    return true;
  } catch (error) {
    throw cannotWrite(file, error);
  } finally {
    for (const name of temporary) fs.rmSync(name, { force: true });
  }
}

// For the small file of guesses next to the list: complete or not at all, readable by its owner only, no backup.
function writeAlone(file, bytes, lock) {
  let temporary;
  try {
    temporary = writeTemporary(file, bytes, 0o600);
    if (!lock.isMine()) throw new Problem(`Another program is writing in ${file}. Try again in a moment.`);
    patiently(() => fs.renameSync(temporary, file));
  } catch (error) { throw cannotWrite(file, error); } finally { if (temporary) fs.rmSync(temporary, { force: true }); }
}

// Runs "work" while no other program that knows the lock can write.
function withLock(file, wait, work) {
  try { fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 }); } catch (error) { throw cannotWrite(file, error); }
  const lock = takeLock(file, wait);
  try { return work(lock); } finally { lock.release(); }
}

module.exports = { readBytes, realFile, backupOf, isOurs, replace, writeAlone, withLock };
