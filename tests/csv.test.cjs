'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, writeCsv, readValue, encodeValue } = require('../skills/internship-tracker/scripts/lib/csv.cjs');

const values = (text, delimiter) => parseCsv(text, delimiter).map(({ cells }) => cells.map(({ value }) => value));

test('commas, quotes and line breaks inside cells', () => {
  assert.deepEqual(values('a,"b,c","say ""hi""","two\nlines"\r\nx,,,\n'), [['a', 'b,c', 'say "hi"', 'two\nlines'], ['x', '', '', '']]);
  assert.deepEqual(values('a,b,'), [['a', 'b', '']]);
  assert.deepEqual(values(''), []);
  assert.deepEqual(values('a;"b;c"', ';'), [['a', 'b;c']]);
});

test('a quote in the middle of a cell is only a character', () => {
  assert.deepEqual(values('24" screen,x\n"a"b,c\n'), [['24" screen', 'x'], ['ab', 'c']]);
});

test('whatever is read is written back exactly the same', () => {
  for (const text of ['a,b\r\nc,d\ne,f', '"a" ,"b"\n\n\n', ',,,\r\n,\n', '"needless","quotes"\n', 'a\rb\r', ' spaced , cells \n', '"x\r\ny",z\r\n', 'é,ü,日本\n']) {
    assert.equal(writeCsv(parseCsv(text), ','), text);
  }
});

test('a quote that is never closed is an error with its line, not a file read wrong', () => {
  assert.throws(() => parseCsv('a,b\nc,d\ne,"f\ng,h\n'), /line 3/i);
});

test('cells that a spreadsheet would run are protected, and read back unchanged', () => {
  for (const [value, cell] of [['=1+1', "'=1+1"], ['+212', "'+212"], ['-5', "'-5"], ['@me', "'@me"], ["'=x", "''=x"], ['=a,b', '"\'=a,b"'], ['plain', 'plain'], ["'quoted'", "'quoted'"], ['a=b', 'a=b']]) {
    assert.equal(encodeValue(value, ','), cell);
    assert.equal(readValue(parseCsv(cell)[0].cells[0].value), value);
  }
});

test('a cell is quoted only when it must be', () => {
  for (const [value, cell] of [['a b', 'a b'], ['a,b', '"a,b"'], ['a"b', '"a""b"'], ['a\nb', '"a\nb"'], ['a;b', 'a;b']]) assert.equal(encodeValue(value, ','), cell);
  assert.equal(encodeValue('a;b', ';'), '"a;b"');
});
