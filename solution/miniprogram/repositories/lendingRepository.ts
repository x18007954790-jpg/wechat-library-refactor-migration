// v2 state shape, copying and (de)serialisation. TypeScript source of
// truth; lendingRepository.js is compiled from this file.
import { Draft, LendingState, fail } from '../domain/lendingRules';

export function emptyState(): LendingState {
  return { schemaVersion: 2, books: [], members: [], loans: [],
           reservations: [], drafts: [], seq: 0 };
}
export function clone<T>(x: T): T { return JSON.parse(JSON.stringify(x)) as T; }
export function serializeState(state: LendingState): string {
  if (!state || state.schemaVersion !== 2 || !Array.isArray(state.books) ||
      !Array.isArray(state.members) || !Array.isArray(state.loans) ||
      !Array.isArray(state.reservations) || !Array.isArray(state.drafts)) {
    fail('BAD_VERSION');
  }
  return JSON.stringify(state);
}
export function deserializeState(text: string): LendingState {
  let s: LendingState;
  try { s = JSON.parse(text) as LendingState; } catch (e) { fail('BAD_VERSION'); }
  if (!s! || s!.schemaVersion !== 2 || !Array.isArray(s!.books) ||
      !Array.isArray(s!.members) || !Array.isArray(s!.loans) ||
      !Array.isArray(s!.reservations) || !Array.isArray(s!.drafts)) {
    fail('BAD_VERSION');
  }
  if (typeof s!.seq !== 'number') s!.seq = 0;
  return clone(s!);
}

// Borrow-draft format upgrade: v1 flat draft -> v2 structured draft.
export function migrateDraft(d: any): Draft {
  if (!d || typeof d.id !== 'string' || typeof d.memberId !== 'string') fail('BAD_DRAFT');
  if (d.schemaVersion === 2) {
    return { id: d.id, memberId: d.memberId,
      items: (d.items || []).map((i: any) => ({ bookId: i.bookId, note: i.note || '' })),
      tags: (d.tags || []).slice(), updatedAt: d.updatedAt || 0, schemaVersion: 2 };
  }
  const ids = String(d.bookIds || '').split(',').map((s: string) => s.trim()).filter(Boolean);
  const notes = String(d.notes || '').split('|');
  const items = ids.map((bookId: string, i: number) => ({ bookId, note: (notes[i] || '').trim() }));
  const tags = String(d.tags || '').split(',').map((s: string) => s.trim()).filter(Boolean);
  const updatedAt = Date.parse(d.updated || '');
  return { id: d.id, memberId: d.memberId, items, tags,
           updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0, schemaVersion: 2 };
}
