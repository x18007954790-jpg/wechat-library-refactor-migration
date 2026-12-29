// Typed mirror of lendingRules.js (native TS source for the refactor).
export const DAY = 86400000;
export const LOAN_DAYS = 21;
export const LOAN_LIMIT = 5;
export const FINE_PER_DAY_CENTS = 50;
export const FINE_CAP_CENTS = 2000;
export const RENEW_DAYS = 14;
export const RENEW_LIMIT = 2;
export const READY_HOLD_DAYS = 3;
export interface Book { id: string; title?: string; author?: string; tags?: string[]; copiesTotal: number }
export interface Member { id: string }
export interface Loan { id: string; bookId: string; memberId: string; borrowedAt: number; dueAt: number; returnedAt?: number; status: string; renewals: number; fineCents?: number }
export function fineCents(dueAt: number, returnedAt: number): number {
  if (returnedAt <= dueAt) return 0;
  const days = Math.ceil((returnedAt - dueAt) / DAY);
  return Math.min(FINE_CAP_CENTS, days * FINE_PER_DAY_CENTS);
}
export function isOverdue(loan: Loan, now: number): boolean {
  return loan.status === 'active' && now > loan.dueAt;
}
