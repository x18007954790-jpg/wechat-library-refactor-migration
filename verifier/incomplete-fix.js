'use strict';
// Incomplete refactor: borrow/return only, no fines, reservations,
// blocking, limits or draft upgrade. The verifier must reject it.
const DAY = 86400000;
const fail = c => { const e = new Error(c); e.code = c; throw e; };
function createLendingSystem(state) {
  const s = state || { schemaVersion: 2, books: [], members: [], loans: [], reservations: [], drafts: [], seq: 0 };
  return {
    addBook(b) { s.books.push({ ...b, tags: b.tags || [] }); return b; },
    addMember(m) { s.members.push(m); return m; },
    availableCopies(id) { const b = s.books.find(x => x.id === id);
      return b.copiesTotal - s.loans.filter(l => l.bookId === id && l.status === 'active').length; },
    borrow({ id, bookId, memberId, now }) {
      const loan = { id, bookId, memberId, borrowedAt: now, dueAt: now + 21 * DAY,
        returnedAt: null, renewals: 0, status: 'active', fineCents: 0, seq: ++s.seq };
      s.loans.push(loan); return { ...loan }; },
    returnBook(id, now) { const l = s.loans.find(x => x.id === id);
      if (!l) fail('LOAN_NOT_FOUND'); l.status = 'returned'; l.returnedAt = now; return { ...l }; },
    renew(id) { const l = s.loans.find(x => x.id === id); l.dueAt += 14 * DAY; return { ...l }; },
    reserve() { fail('COPIES_AVAILABLE'); },
    cancelReservation() { fail('RESERVATION_NOT_FOUND'); },
    expireReady() { return []; },
    saveDraft(d) { s.drafts.push(d); return d; },
    getDraft(id) { return s.drafts.find(d => d.id === id) || null; },
    getLoan(id) { const l = s.loans.find(x => x.id === id); return l ? { ...l } : null; },
    listLoans() { return s.loans.map(l => ({ ...l })); },
    listReservations() { return []; },
    isBlocked() { return false; },
    exportState() { return JSON.parse(JSON.stringify(s)); },
  };
}
module.exports = { createLendingSystem, DAY,
  migrateLegacyData: () => fail('BAD_VERSION'),
  migrateDraft: d => d,
  serializeState: s => JSON.stringify(s),
  deserializeState: t => JSON.parse(t) };
