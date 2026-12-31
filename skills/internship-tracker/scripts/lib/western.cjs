'use strict';
// Text of an old Western charset. Some versions of Node 20 read windows-1252 as latin1: the curly quotes, the long dash
// and the euro sign become invisible characters. They are put back here; a correct version of Node has none to put back.
const FROM_80 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

function decodeAs(charset, bytes) {
  const decoder = new TextDecoder(charset);
  const text = decoder.decode(bytes);
  return decoder.encoding === 'windows-1252' ? text.replace(/[\u0080-\u009f]/g, (sign) => FROM_80[sign.charCodeAt(0) - 128]) : text;
}

module.exports = { decodeAs };
