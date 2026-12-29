'use strict';
// Legacy monolith: mutable arrays, ISO-string timestamps (schema v1),
// comma-joined draft fields. Pages read/write these directly.
module.exports = {
  books: [], members: [], loans: [], drafts: [],
};
