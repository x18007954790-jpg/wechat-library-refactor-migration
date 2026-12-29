// Shared lending service: the single entry point every page uses after
// the refactor (book-list page, loans page, draft page).
// TypeScript source of truth; lendingService.js is compiled from this
// file (npm run build) and is the entry the verifier requires.
import * as R from '../domain/lendingRules';
import * as repo from '../repositories/lendingRepository';
import { Book, Draft, LendingState, Loan, Member, Reservation } from '../domain/lendingRules';
const { DAY, fail } = R;

export function createLendingSystem(state?: LendingState) {
  const s = state ? repo.clone(state) : repo.emptyState();
  if (s.schemaVersion !== 2) fail('BAD_VERSION');
  const book = (id: string) => s.books.find(b => b.id === id);
  const member = (id: string) => s.members.find(m => m.id === id);
  const activeLoans = (bookId: string) =>
    s.loans.filter(l => l.bookId === bookId && l.status === 'active');
  const readyHolds = (bookId: string) =>
    s.reservations.filter(r => r.bookId === bookId && r.status === 'ready');
  function availableCopies(bookId: string): number {
    const b = book(bookId); if (!b) return fail('BOOK_NOT_FOUND');
    return b.copiesTotal - activeLoans(bookId).length - readyHolds(bookId).length;
  }
  function promote(bookId: string, now: number): void {
    while (availableCopies(bookId) > 0) {
      const next = s.reservations
        .filter(r => r.bookId === bookId && r.status === 'waiting')
        .sort((a, b) => a.seq - b.seq)[0];
      if (!next) return;
      next.status = 'ready';
      next.readyUntil = now + R.READY_HOLD_DAYS * DAY;
    }
  }
  function parties(bookId: string, memberId: string): void {
    if (!book(bookId)) fail('BOOK_NOT_FOUND');
    if (!member(memberId)) fail('MEMBER_NOT_FOUND');
  }
  return {
    addBook(b: Partial<Book> & { id: string; copiesTotal: number }): Book {
      if (book(b.id)) fail('DUPLICATE_ID');
      const rec = { id: b.id, title: b.title || '', author: b.author || '',
        tags: (b.tags || []).slice(), copiesTotal: b.copiesTotal };
      s.books.push(rec); return repo.clone(rec);
    },
    addMember(m: Partial<Member> & { id: string }): Member {
      if (member(m.id)) fail('DUPLICATE_ID');
      const rec = { id: m.id, level: m.level || 'regular' };
      s.members.push(rec); return repo.clone(rec);
    },
    availableCopies,
    borrow({ id, bookId, memberId, now }: { id: string; bookId: string; memberId: string; now: number }): Loan {
      parties(bookId, memberId);
      if (s.loans.some(l => l.id === id)) fail('DUPLICATE_ID');
      if (R.isBlocked(s.loans, memberId, now)) fail('MEMBER_BLOCKED');
      const mine = s.loans.filter(l => l.memberId === memberId && l.status === 'active');
      if (mine.length >= R.MAX_ACTIVE_LOANS) fail('LOAN_LIMIT');
      const hold = s.reservations.find(r => r.bookId === bookId &&
        r.memberId === memberId && r.status === 'ready');
      if (!hold && availableCopies(bookId) <= 0) fail('NO_COPIES');
      if (hold) hold.status = 'fulfilled';
      const loan: Loan = { id, bookId, memberId, borrowedAt: now, dueAt: R.dueAt(now),
        returnedAt: null, renewals: 0, status: 'active', fineCents: 0, seq: ++s.seq };
      s.loans.push(loan); return repo.clone(loan);
    },
    returnBook(loanId: string, now: number): Loan {
      const loan = s.loans.find(l => l.id === loanId);
      if (!loan) return fail('LOAN_NOT_FOUND');
      if (loan.status !== 'active') fail('BAD_STATUS');
      loan.status = 'returned'; loan.returnedAt = now;
      loan.fineCents = R.fineCents(loan, now);
      promote(loan.bookId, now);
      return repo.clone(loan);
    },
    renew(loanId: string, now: number): Loan {
      const loan = s.loans.find(l => l.id === loanId);
      if (!loan) return fail('LOAN_NOT_FOUND');
      if (loan.status !== 'active') fail('BAD_STATUS');
      if (now > loan.dueAt) fail('OVERDUE');
      if (loan.renewals >= R.MAX_RENEWALS) fail('RENEWAL_LIMIT');
      const queued = s.reservations.some(r => r.bookId === loan.bookId &&
        r.memberId !== loan.memberId && (r.status === 'waiting' || r.status === 'ready'));
      if (queued) fail('RESERVED');
      loan.renewals += 1; loan.dueAt += R.RENEW_DAYS * DAY;
      return repo.clone(loan);
    },
    reserve({ id, bookId, memberId, now }: { id: string; bookId: string; memberId: string; now: number }): Reservation {
      parties(bookId, memberId);
      if (s.reservations.some(r => r.id === id)) fail('DUPLICATE_ID');
      const dup = s.reservations.some(r => r.bookId === bookId &&
        r.memberId === memberId && (r.status === 'waiting' || r.status === 'ready'));
      if (dup) fail('DUPLICATE_RESERVATION');
      if (availableCopies(bookId) > 0) fail('COPIES_AVAILABLE');
      const rec: Reservation = { id, bookId, memberId, createdAt: now, status: 'waiting',
        readyUntil: null, seq: ++s.seq };
      s.reservations.push(rec); return repo.clone(rec);
    },
    cancelReservation(id: string, now: number): Reservation {
      const r = s.reservations.find(x => x.id === id);
      if (!r) return fail('RESERVATION_NOT_FOUND');
      if (r.status !== 'waiting' && r.status !== 'ready') fail('BAD_STATUS');
      const wasReady = r.status === 'ready';
      r.status = 'cancelled';
      if (wasReady) promote(r.bookId, now);
      return repo.clone(r);
    },
    expireReady(now: number): string[] {
      const expired: string[] = [];
      for (const r of s.reservations) {
        if (r.status === 'ready' && now > (r.readyUntil ?? 0)) {
          r.status = 'cancelled'; expired.push(r.id);
        }
      }
      for (const bookId of [...new Set(s.books.map(b => b.id))]) promote(bookId, now);
      return expired;
    },
    saveDraft(draft: unknown): Draft {
      const d = repo.migrateDraft(draft);
      const i = s.drafts.findIndex(x => x.id === d.id);
      if (i >= 0) s.drafts[i] = d; else s.drafts.push(d);
      return repo.clone(d);
    },
    getDraft(id: string): Draft | null {
      const d = s.drafts.find(x => x.id === id);
      return d ? repo.clone(d) : null;
    },
    getLoan(id: string): Loan | null {
      const l = s.loans.find(x => x.id === id);
      return l ? repo.clone(l) : null;
    },
    listLoans(filter?: { memberId?: string; bookId?: string; status?: string }): Loan[] {
      const f = filter || {};
      return s.loans
        .filter(l => (!f.memberId || l.memberId === f.memberId) &&
                     (!f.bookId || l.bookId === f.bookId) &&
                     (!f.status || l.status === f.status))
        .sort((a, b) => a.borrowedAt - b.borrowedAt || a.seq - b.seq)
        .map(l => repo.clone(l));
    },
    listReservations(bookId?: string): Reservation[] {
      return s.reservations.filter(r => !bookId || r.bookId === bookId)
        .sort((a, b) => a.seq - b.seq).map(r => repo.clone(r));
    },
    isBlocked(memberId: string, now: number): boolean {
      if (!member(memberId)) fail('MEMBER_NOT_FOUND');
      return R.isBlocked(s.loans, memberId, now);
    },
    exportState(): LendingState { return repo.clone(s); },
    listBooks(): Book[] { return s.books.map(b => repo.clone(b)); },
  };
}

// Migrate the whole v1 payload (ISO strings, flat drafts) to v2,
// dropping orphan/duplicate/bad rows, preserving ids and order.
export function migrateLegacyData(v1: any): LendingState {
  if (!v1 || v1.schemaVersion !== 1) fail('BAD_VERSION');
  const s = repo.emptyState();
  const seen = new Set<string>();
  for (const b of v1.books || []) {
    if (!b || typeof b.id !== 'string' || seen.has('b' + b.id) ||
        !(b.copiesTotal > 0)) continue;
    seen.add('b' + b.id);
    s.books.push({ id: b.id, title: b.title || '', author: b.author || '',
      tags: String(b.tags || '').split(',').map(x => x.trim()).filter(Boolean),
      copiesTotal: b.copiesTotal });
  }
  for (const m of v1.members || []) {
    if (!m || typeof m.id !== 'string' || seen.has('m' + m.id)) continue;
    seen.add('m' + m.id);
    s.members.push({ id: m.id, level: m.level || 'regular' });
  }
  const bookIds = new Set(s.books.map(b => b.id));
  const memberIds = new Set(s.members.map(m => m.id));
  for (const l of v1.loans || []) {
    if (!l || typeof l.id !== 'string' || seen.has('l' + l.id) ||
        !bookIds.has(l.bookId) || !memberIds.has(l.memberId)) continue;
    const borrowedAt = Date.parse(l.borrowed || '');
    if (!Number.isFinite(borrowedAt)) continue;
    seen.add('l' + l.id);
    const returnedAt = l.returned ? Date.parse(l.returned) : null;
    const loan: Loan = { id: l.id, bookId: l.bookId, memberId: l.memberId, borrowedAt,
      dueAt: R.dueAt(borrowedAt),
      returnedAt: Number.isFinite(returnedAt) ? returnedAt : null,
      renewals: l.renewals || 0,
      status: Number.isFinite(returnedAt) ? 'returned' : 'active',
      fineCents: 0, seq: ++s.seq };
    if (loan.status === 'returned') loan.fineCents = R.fineCents(loan, loan.returnedAt as number);
    s.loans.push(loan);
  }
  s.loans.sort((a, b) => a.borrowedAt - b.borrowedAt || a.seq - b.seq);
  for (const d of v1.drafts || []) {
    try {
      const draft = repo.migrateDraft(d);
      if (!memberIds.has(draft.memberId) || seen.has('d' + draft.id)) continue;
      seen.add('d' + draft.id);
      draft.items = draft.items.filter(i => bookIds.has(i.bookId));
      s.drafts.push(draft);
    } catch (e) { /* drop bad draft rows */ }
  }
  return s;
}

export const migrateDraft = repo.migrateDraft;
export const serializeState = repo.serializeState;
export const deserializeState = repo.deserializeState;
export { DAY };
