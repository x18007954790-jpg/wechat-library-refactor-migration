'use strict';
// TODO(refactor): extract the shared lending service from the legacy
// book-list page monolith. Public API is specified in README.md.
const DAY = 86400000;
function notImplemented() { const e = new Error('NOT_IMPLEMENTED'); e.code = 'NOT_IMPLEMENTED'; throw e; }
module.exports = { DAY,
  createLendingSystem: notImplemented, migrateLegacyData: notImplemented,
  migrateDraft: notImplemented, serializeState: notImplemented,
  deserializeState: notImplemented };
