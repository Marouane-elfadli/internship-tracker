'use strict';
// Reads and writes CSV (RFC 4180). Every cell keeps its exact text ("raw") and every line its exact ending,
// so what is not changed goes back into the file byte for byte.

class CsvProblem extends Error {}

function parseCsv(text, delimiter = ',') {
  const stop = new RegExp(`[${delimiter === '\t' ? '\\t' : delimiter}\\r\\n]`, 'g');
  const endOfCell = (from) => {
    stop.lastIndex = from;
    return stop.exec(text)?.index ?? text.length;
  };
  const lineOf = (at) => text.slice(0, at).split(/\r\n|\r|\n/).length;

  const records = [];
  let at = 0;
  while (at < text.length) {
    const cells = [];
    for (;;) {
      const start = at;
      let value = '';
      if (text[at] === '"') {
        let from = at + 1;
        for (;;) {
          const quote = text.indexOf('"', from);
          if (quote === -1) throw new CsvProblem(`Line ${lineOf(start)}: a quote (") is opened and never closed`);
          value += text.slice(from, quote);
          from = quote + 1;
          if (text[from] !== '"') { at = from; break; }
          value += '"';
          from += 1;
        }
      }
      const end = endOfCell(at);
      value += text.slice(at, end);
      at = end;
      cells.push({ raw: text.slice(start, end), value });
      if (text[at] !== delimiter) break;
      at += 1;
    }
    const ending = text.startsWith('\r\n', at) ? '\r\n' : text[at] || '';
    at += ending.length;
    records.push({ cells, ending });
  }
  return records;
}

const writeCsv = (records, delimiter) => records.map(({ cells, ending }) => cells.map(({ raw }) => raw).join(delimiter) + ending).join('');

// A spreadsheet runs a cell that starts with = + - or @. An apostrophe in front stops it, and is removed on reading.
const FORMULA = /^'*[=+\-@\t\r]/;
const readValue = (value) => (value[0] === "'" && FORMULA.test(value) ? value.slice(1) : value);

function encodeValue(value, delimiter) {
  const safe = FORMULA.test(value) ? `'${value}` : value;
  return safe.includes(delimiter) || /["\r\n]|^\s|\s$/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

module.exports = { CsvProblem, parseCsv, writeCsv, readValue, encodeValue };
