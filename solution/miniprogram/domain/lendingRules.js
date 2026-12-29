'use strict';
// Pure lending rules shared by every page (extracted from the legacy
// book-list page monolith during the refactor).
const DAY = 86400000;
const LOAN_DAYS = 21;
const RENEW_DAYS = 14;
const MAX_RENEWALS = 2;
const MAX_ACTIVE_LOANS = 5;
const FINE_PER_DAY_CENTS = 50;
const FINE_CAP_CENTS = 2000;
const READY_HOLD_DAYS = 3;

function fail(code) { const e = new Error(code); e.code = code; throw e; }
function dueAt(borrowedAt) { return borrowedAt + LOAN_DAYS * DAY; }
function fineCents(loan, now) {
  if (now <= loan.dueAt) return 0;
  const days = Math.ceil((now - loan.dueAt) / DAY);
  return Math.min(FINE_CAP_CENTS, days * FINE_PER_DAY_CENTS);
}
function isBlocked(loans, memberId, now) {
  return loans.some(l => l.memberId === memberId && l.status === 'active' && now > l.dueAt);
}
module.exports = { DAY, LOAN_DAYS, RENEW_DAYS, MAX_RENEWALS, MAX_ACTIVE_LOANS,
  FINE_PER_DAY_CENTS, FINE_CAP_CENTS, READY_HOLD_DAYS, fail, dueAt, fineCents, isBlocked };
