"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LendingError = exports.READY_HOLD_DAYS = exports.FINE_CAP_CENTS = exports.FINE_PER_DAY_CENTS = exports.MAX_ACTIVE_LOANS = exports.MAX_RENEWALS = exports.RENEW_DAYS = exports.LOAN_DAYS = exports.DAY = void 0;
exports.fail = fail;
exports.dueAt = dueAt;
exports.fineCents = fineCents;
exports.isBlocked = isBlocked;
// Pure lending rules shared by every page (extracted from the legacy
// book-list page monolith during the refactor). TypeScript source of
// truth; lendingRules.js is compiled from this file (npm run build).
exports.DAY = 86400000;
exports.LOAN_DAYS = 21;
exports.RENEW_DAYS = 14;
exports.MAX_RENEWALS = 2;
exports.MAX_ACTIVE_LOANS = 5;
exports.FINE_PER_DAY_CENTS = 50;
exports.FINE_CAP_CENTS = 2000;
exports.READY_HOLD_DAYS = 3;
class LendingError extends Error {
    constructor(code) { super(code); this.code = code; }
}
exports.LendingError = LendingError;
function fail(code) { throw new LendingError(code); }
function dueAt(borrowedAt) { return borrowedAt + exports.LOAN_DAYS * exports.DAY; }
function fineCents(loan, now) {
    if (now <= loan.dueAt)
        return 0;
    const days = Math.ceil((now - loan.dueAt) / exports.DAY);
    return Math.min(exports.FINE_CAP_CENTS, days * exports.FINE_PER_DAY_CENTS);
}
function isBlocked(loans, memberId, now) {
    return loans.some(l => l.memberId === memberId && l.status === 'active' && now > l.dueAt);
}
