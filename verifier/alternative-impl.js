'use strict';
// Alternative correct implementation: single class + Maps, no layers.
// Exists to prove the verifier checks behaviour, not structure.
const DAY = 86400000;
const fail = c => { const e = new Error(c); e.code = c; throw e; };
const clone = x => JSON.parse(JSON.stringify(x));
const fine = (loan, now) => now <= loan.dueAt ? 0 :
  Math.min(2000, Math.ceil((now - loan.dueAt) / DAY) * 50);

function migrateDraft(d) {
  if (!d || typeof d.id !== 'string' || typeof d.memberId !== 'string') fail('BAD_DRAFT');
  if (d.schemaVersion === 2) return { id: d.id, memberId: d.memberId,
    items: (d.items || []).map(i => ({ bookId: i.bookId, note: i.note || '' })),
    tags: (d.tags || []).slice(), updatedAt: d.updatedAt || 0, schemaVersion: 2 };
  const ids = String(d.bookIds || '').split(',').map(s => s.trim()).filter(Boolean);
  const notes = String(d.notes || '').split('|');
  const t = Date.parse(d.updated || '');
  return { id: d.id, memberId: d.memberId,
    items: ids.map((bookId, i) => ({ bookId, note: (notes[i] || '').trim() })),
    tags: String(d.tags || '').split(',').map(s => s.trim()).filter(Boolean),
    updatedAt: Number.isFinite(t) ? t : 0, schemaVersion: 2 };
}
function serializeState(s) {
  if (!s || s.schemaVersion !== 2 || !Array.isArray(s.books) || !Array.isArray(s.members) ||
      !Array.isArray(s.loans) || !Array.isArray(s.reservations) || !Array.isArray(s.drafts)) fail('BAD_VERSION');
  return JSON.stringify(s);
}
function deserializeState(text) {
  let s; try { s = JSON.parse(text); } catch (e) { fail('BAD_VERSION'); }
  if (!s || s.schemaVersion !== 2 || !Array.isArray(s.books) || !Array.isArray(s.members) ||
      !Array.isArray(s.loans) || !Array.isArray(s.reservations) || !Array.isArray(s.drafts)) fail('BAD_VERSION');
  if (typeof s.seq !== 'number') s.seq = 0;
  return clone(s);
}
class Sys {
  constructor(state) {
    this.s = state ? clone(state) : { schemaVersion: 2, books: [], members: [], loans: [], reservations: [], drafts: [], seq: 0 };
    if (this.s.schemaVersion !== 2) fail('BAD_VERSION');
  }
  book(id) { return this.s.books.find(b => b.id === id); }
  member(id) { return this.s.members.find(m => m.id === id); }
  addBook(b) { if (this.book(b.id)) fail('DUPLICATE_ID');
    const r = { id: b.id, title: b.title || '', author: b.author || '', tags: (b.tags || []).slice(), copiesTotal: b.copiesTotal };
    this.s.books.push(r); return clone(r); }
  addMember(m) { if (this.member(m.id)) fail('DUPLICATE_ID');
    const r = { id: m.id, level: m.level || 'regular' }; this.s.members.push(r); return clone(r); }
  availableCopies(bookId) { const b = this.book(bookId); if (!b) fail('BOOK_NOT_FOUND');
    return b.copiesTotal
      - this.s.loans.filter(l => l.bookId === bookId && l.status === 'active').length
      - this.s.reservations.filter(r => r.bookId === bookId && r.status === 'ready').length; }
  promote(bookId, now) {
    while (this.availableCopies(bookId) > 0) {
      const n = this.s.reservations.filter(r => r.bookId === bookId && r.status === 'waiting')
        .sort((a, b) => a.seq - b.seq)[0];
      if (!n) return;
      n.status = 'ready'; n.readyUntil = now + 3 * DAY;
    } }
  parties(bookId, memberId) { if (!this.book(bookId)) fail('BOOK_NOT_FOUND');
    if (!this.member(memberId)) fail('MEMBER_NOT_FOUND'); }
  isBlocked(memberId, now) { if (!this.member(memberId)) fail('MEMBER_NOT_FOUND');
    return this.s.loans.some(l => l.memberId === memberId && l.status === 'active' && now > l.dueAt); }
  borrow({ id, bookId, memberId, now }) {
    this.parties(bookId, memberId);
    if (this.s.loans.some(l => l.id === id)) fail('DUPLICATE_ID');
    if (this.isBlocked(memberId, now)) fail('MEMBER_BLOCKED');
    if (this.s.loans.filter(l => l.memberId === memberId && l.status === 'active').length >= 5) fail('LOAN_LIMIT');
    const hold = this.s.reservations.find(r => r.bookId === bookId && r.memberId === memberId && r.status === 'ready');
    if (!hold && this.availableCopies(bookId) <= 0) fail('NO_COPIES');
    if (hold) hold.status = 'fulfilled';
    const loan = { id, bookId, memberId, borrowedAt: now, dueAt: now + 21 * DAY, returnedAt: null,
      renewals: 0, status: 'active', fineCents: 0, seq: ++this.s.seq };
    this.s.loans.push(loan); return clone(loan); }
  returnBook(loanId, now) { const l = this.s.loans.find(x => x.id === loanId);
    if (!l) fail('LOAN_NOT_FOUND'); if (l.status !== 'active') fail('BAD_STATUS');
    l.status = 'returned'; l.returnedAt = now; l.fineCents = fine(l, now);
    this.promote(l.bookId, now); return clone(l); }
  renew(loanId, now) { const l = this.s.loans.find(x => x.id === loanId);
    if (!l) fail('LOAN_NOT_FOUND'); if (l.status !== 'active') fail('BAD_STATUS');
    if (now > l.dueAt) fail('OVERDUE');
    if (l.renewals >= 2) fail('RENEWAL_LIMIT');
    if (this.s.reservations.some(r => r.bookId === l.bookId && r.memberId !== l.memberId &&
        (r.status === 'waiting' || r.status === 'ready'))) fail('RESERVED');
    l.renewals++; l.dueAt += 14 * DAY; return clone(l); }
  reserve({ id, bookId, memberId, now }) { this.parties(bookId, memberId);
    if (this.s.reservations.some(r => r.id === id)) fail('DUPLICATE_ID');
    if (this.s.reservations.some(r => r.bookId === bookId && r.memberId === memberId &&
        (r.status === 'waiting' || r.status === 'ready'))) fail('DUPLICATE_RESERVATION');
    if (this.availableCopies(bookId) > 0) fail('COPIES_AVAILABLE');
    const r = { id, bookId, memberId, createdAt: now, status: 'waiting', readyUntil: null, seq: ++this.s.seq };
    this.s.reservations.push(r); return clone(r); }
  cancelReservation(id, now) { const r = this.s.reservations.find(x => x.id === id);
    if (!r) fail('RESERVATION_NOT_FOUND');
    if (r.status !== 'waiting' && r.status !== 'ready') fail('BAD_STATUS');
    const was = r.status === 'ready'; r.status = 'cancelled';
    if (was) this.promote(r.bookId, now); return clone(r); }
  expireReady(now) { const out = [];
    for (const r of this.s.reservations) if (r.status === 'ready' && now > r.readyUntil) { r.status = 'cancelled'; out.push(r.id); }
    for (const b of this.s.books) this.promote(b.id, now); return out; }
  saveDraft(d) { const v = migrateDraft(d);
    const i = this.s.drafts.findIndex(x => x.id === v.id);
    if (i >= 0) this.s.drafts[i] = v; else this.s.drafts.push(v); return clone(v); }
  getDraft(id) { const d = this.s.drafts.find(x => x.id === id); return d ? clone(d) : null; }
  getLoan(id) { const l = this.s.loans.find(x => x.id === id); return l ? clone(l) : null; }
  listLoans(f) { f = f || {}; return this.s.loans
    .filter(l => (!f.memberId || l.memberId === f.memberId) && (!f.bookId || l.bookId === f.bookId) && (!f.status || l.status === f.status))
    .sort((a, b) => a.borrowedAt - b.borrowedAt || a.seq - b.seq).map(clone); }
  listReservations(bookId) { return this.s.reservations.filter(r => !bookId || r.bookId === bookId)
    .sort((a, b) => a.seq - b.seq).map(clone); }
  exportState() { return clone(this.s); }
  listBooks() { return this.s.books.map(clone); }
}
function migrateLegacyData(v1) {
  if (!v1 || v1.schemaVersion !== 1) fail('BAD_VERSION');
  const s = { schemaVersion: 2, books: [], members: [], loans: [], reservations: [], drafts: [], seq: 0 };
  const seen = new Set();
  for (const b of v1.books || []) { if (!b || typeof b.id !== 'string' || seen.has('b' + b.id) || !(b.copiesTotal > 0)) continue;
    seen.add('b' + b.id); s.books.push({ id: b.id, title: b.title || '', author: b.author || '',
      tags: String(b.tags || '').split(',').map(x => x.trim()).filter(Boolean), copiesTotal: b.copiesTotal }); }
  for (const m of v1.members || []) { if (!m || typeof m.id !== 'string' || seen.has('m' + m.id)) continue;
    seen.add('m' + m.id); s.members.push({ id: m.id, level: m.level || 'regular' }); }
  const bookIds = new Set(s.books.map(b => b.id)), memberIds = new Set(s.members.map(m => m.id));
  for (const l of v1.loans || []) {
    if (!l || typeof l.id !== 'string' || seen.has('l' + l.id) || !bookIds.has(l.bookId) || !memberIds.has(l.memberId)) continue;
    const borrowedAt = Date.parse(l.borrowed || ''); if (!Number.isFinite(borrowedAt)) continue;
    seen.add('l' + l.id);
    const returnedAt = l.returned ? Date.parse(l.returned) : null;
    const loan = { id: l.id, bookId: l.bookId, memberId: l.memberId, borrowedAt, dueAt: borrowedAt + 21 * DAY,
      returnedAt: Number.isFinite(returnedAt) ? returnedAt : null, renewals: l.renewals || 0,
      status: Number.isFinite(returnedAt) ? 'returned' : 'active', fineCents: 0, seq: ++s.seq };
    if (loan.status === 'returned') loan.fineCents = fine(loan, loan.returnedAt);
    s.loans.push(loan); }
  s.loans.sort((a, b) => a.borrowedAt - b.borrowedAt || a.seq - b.seq);
  for (const d of v1.drafts || []) { try { const dr = migrateDraft(d);
    if (!memberIds.has(dr.memberId) || seen.has('d' + dr.id)) continue;
    seen.add('d' + dr.id); dr.items = dr.items.filter(i => bookIds.has(i.bookId)); s.drafts.push(dr);
  } catch (e) {} }
  return s;
}
module.exports = { createLendingSystem: s => new Sys(s), migrateLegacyData, migrateDraft,
  serializeState, deserializeState, DAY };
