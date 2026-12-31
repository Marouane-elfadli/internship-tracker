'use strict';
// How far is the clock of this computer from UTC? The time zones inside Node can be older than the ones of the system:
// after Morocco went back to GMT in 2026, Node was one hour ahead, and from 23:00 "today" was tomorrow. So the system is asked.
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { localToday } = require('./days.cjs');

const ZONE_KEY = 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\TimeZoneInformation';
const KEEP = 60000;

const nodeOffset = (date = new Date()) => 0 - date.getTimezoneOffset();

// In minutes, positive to the east of London. A TZ chosen by the student is left to Node.
function systemOffset({ platform = process.platform, env = process.env, run = execFileSync } = {}) {
  if (env.TZ) return nodeOffset();
  const options = { encoding: 'utf8', timeout: 2000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] };
  let minutes = NaN;
  try {
    if (platform === 'win32') {
      const program = path.win32.join(env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe');
      const [, bias] = /ActiveTimeBias\s+REG_DWORD\s+(0x[\da-f]{1,8})\b/i.exec(run(program, ['query', ZONE_KEY, '/v', 'ActiveTimeBias'], options)) || [];
      minutes = 0 - (Number(bias) | 0); // a signed number of 32 bits: UTC = local time + bias
      if (!bias) minutes = NaN;
    } else {
      const [, sign, hours, rest] = /^([+-])(\d\d)(\d\d)\s*$/.exec(run('/bin/date', ['+%z'], options)) || [];
      minutes = (Number(hours) * 60 + Number(rest)) * (sign === '-' ? -1 : 1);
    }
  } catch { /* Node decides */ }
  return Math.abs(minutes) <= 15 * 60 ? minutes + 0 : nodeOffset();
}

// Gives the day of today. The system is asked once, and again after a minute, for a page that stays open.
function makeClock({ now = Date.now, ask = systemOffset } = {}) {
  let offset = 0;
  let asked = null;
  return () => {
    const time = now();
    if (asked === null || Math.abs(time - asked) >= KEEP) { offset = ask(); asked = time; }
    return localToday(new Date(time), offset);
  };
}

// The offset on another day: Node knows summer and winter, but only when it agrees with the system today.
function offsetOn(system = systemOffset()) {
  const agree = system === nodeOffset();
  return (date) => (agree ? nodeOffset(date) : system);
}

module.exports = { systemOffset, makeClock, offsetOn };
