'use strict';
// A problem the student can understand and fix. "field" names the wrong value, if there is one.
class Problem extends Error {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

module.exports = { Problem };
