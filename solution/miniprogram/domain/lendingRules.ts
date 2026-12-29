// Pure lending rules shared by every page (extracted from the legacy
// book-list page monolith during the refactor). TypeScript source of
// truth; lendingRules.js is compiled from this file (npm run build).
export const DAY = 86400000;
export const LOAN_DAYS = 21;
export const RENEW_DAYS = 14;
export const MAX_RENEWALS = 2;
export const MAX_ACTIVE_LOANS = 5;
export const FINE_PER_DAY_CENTS = 50;
export const FINE_CAP_CENTS = 2000;
export const READY_HOLD_DAYS = 3;

export interface Book { id: string; title: string; author: string; tags: string[]; copiesTotal: number }
export interface Member { id: string; level: string }
export interface Loan {
  id: string; bookId: string; memberId: string; borrowedAt: number;
  dueAt: number; returnedAt: number | null; renewals: number;
  status: string; fineCents: number; seq: number;
}
export interface Reservation {
  id: string; bookId: string; memberId: string; createdAt: number;
  status: string; readyUntil: number | null; seq: number;
}
export interface DraftItem { bookId: string; note: string }
export interface Draft {
  id: string; memberId: string; items: DraftItem[]; tags: string[];
  updatedAt: number; schemaVersion: number;
}
export interface LendingState {
  schemaVersion: number; books: Book[]; members: Member[]; loans: Loan[];
  reservations: Reservation[]; drafts: Draft[]; seq: number;
}
export class LendingError extends Error { code: string; constructor(code: string) { super(code); this.code = code; } }
export function fail(code: string): never { throw new LendingError(code); }
export function dueAt(borrowedAt: number): number { return borrowedAt + LOAN_DAYS * DAY; }
export function fineCents(loan: Loan, now: number): number {
  if (now <= loan.dueAt) return 0;
  const days = Math.ceil((now - loan.dueAt) / DAY);
  return Math.min(FINE_CAP_CENTS, days * FINE_PER_DAY_CENTS);
}
export function isBlocked(loans: Loan[], memberId: string, now: number): boolean {
  return loans.some(l => l.memberId === memberId && l.status === 'active' && now > l.dueAt);
}
