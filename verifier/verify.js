'use strict';
// Black-box verifier: public API only (module path = argv[2]).
const assert = require('node:assert');
const path = require('node:path');
const mod = require(path.resolve(process.argv[2]));
const { createLendingSystem, migrateLegacyData, migrateDraft,
        serializeState, deserializeState, DAY } = mod;
const T0 = Date.parse('2026-02-02T06:00:00.000Z');
function fresh() {
  const sys = createLendingSystem();
  sys.addBook({ id: 'book-a', title: 'Alpha', author: 'Ann', tags: ['sf'], copiesTotal: 2 });
  sys.addBook({ id: 'book-b', title: 'Beta', author: 'Bo', tags: [], copiesTotal: 1 });
  for (const m of ['member-1', 'member-2', 'member-3']) sys.addMember({ id: m });
  return sys;
}
function expectCode(fn, code) {
  assert.throws(fn, e => e && e.code === code, 'expected ' + code);
}
const checks = [];
const check = (n, f) => checks.push([n, f]);

check('borrow sets 21-day due date, copies decrease, copies are copies', () => {
  const s = fresh();
  const loan = s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  assert.strictEqual(loan.dueAt, T0 + 21 * DAY);
  assert.strictEqual(s.availableCopies('book-a'), 1);
  loan.status = 'returned';
  assert.strictEqual(s.getLoan('l1').status, 'active');
});
check('no copies left rejects NO_COPIES', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  expectCode(() => s.borrow({ id: 'l2', bookId: 'book-b', memberId: 'member-2', now: T0 }), 'NO_COPIES');
});
check('unknown book/member and duplicate ids reject with codes', () => {
  const s = fresh();
  expectCode(() => s.borrow({ id: 'l1', bookId: 'x', memberId: 'member-1', now: T0 }), 'BOOK_NOT_FOUND');
  expectCode(() => s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'x', now: T0 }), 'MEMBER_NOT_FOUND');
  s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  expectCode(() => s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-2', now: T0 }), 'DUPLICATE_ID');
  expectCode(() => s.addBook({ id: 'book-a', copiesTotal: 1 }), 'DUPLICATE_ID');
});
check('member limit is 5 active loans; return frees a slot', () => {
  const s = fresh();
  for (let i = 0; i < 5; i++) {
    s.addBook({ id: 'extra-' + i, copiesTotal: 1 });
    s.borrow({ id: 'l' + i, bookId: 'extra-' + i, memberId: 'member-1', now: T0 });
  }
  expectCode(() => s.borrow({ id: 'l9', bookId: 'book-a', memberId: 'member-1', now: T0 }), 'LOAN_LIMIT');
  s.returnBook('l0', T0 + DAY);
  s.borrow({ id: 'l9', bookId: 'book-a', memberId: 'member-1', now: T0 + DAY });
});
check('overdue member is blocked until return', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  assert.strictEqual(s.isBlocked('member-1', T0 + 21 * DAY), false);
  assert.strictEqual(s.isBlocked('member-1', T0 + 21 * DAY + 1), true);
  expectCode(() => s.borrow({ id: 'l2', bookId: 'book-b', memberId: 'member-1', now: T0 + 22 * DAY }), 'MEMBER_BLOCKED');
  s.returnBook('l1', T0 + 22 * DAY);
  assert.strictEqual(s.isBlocked('member-1', T0 + 22 * DAY), false);
});
check('fine is 50c per started overdue day, capped at 2000c', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  assert.strictEqual(s.returnBook('l1', T0 + 21 * DAY).fineCents, 0);
  s.borrow({ id: 'l2', bookId: 'book-a', memberId: 'member-2', now: T0 });
  assert.strictEqual(s.returnBook('l2', T0 + 23 * DAY + 1).fineCents, 150);
  const s2 = fresh();
  s2.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  assert.strictEqual(s2.returnBook('l1', T0 + 200 * DAY).fineCents, 2000);
});
check('return rules: unknown and double return reject', () => {
  const s = fresh();
  expectCode(() => s.returnBook('nope', T0), 'LOAN_NOT_FOUND');
  s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  s.returnBook('l1', T0 + DAY);
  expectCode(() => s.returnBook('l1', T0 + DAY), 'BAD_STATUS');
});
check('renew adds 14 days, max 2, not when overdue', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  assert.strictEqual(s.renew('l1', T0 + DAY).dueAt, T0 + 35 * DAY);
  assert.strictEqual(s.renew('l1', T0 + DAY).dueAt, T0 + 49 * DAY);
  expectCode(() => s.renew('l1', T0 + DAY), 'RENEWAL_LIMIT');
  const s2 = fresh();
  s2.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  expectCode(() => s2.renew('l1', T0 + 22 * DAY), 'OVERDUE');
});
check('reservation requires no copies and blocks renewal', () => {
  const s = fresh();
  expectCode(() => s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-2', now: T0 }), 'COPIES_AVAILABLE');
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-2', now: T0 });
  expectCode(() => s.renew('l1', T0 + DAY), 'RESERVED');
  expectCode(() => s.reserve({ id: 'r2', bookId: 'book-b', memberId: 'member-2', now: T0 }), 'DUPLICATE_RESERVATION');
});
check('return promotes first reservation to ready hold for 3 days', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-2', now: T0 });
  s.reserve({ id: 'r2', bookId: 'book-b', memberId: 'member-3', now: T0 });
  s.returnBook('l1', T0 + DAY);
  const [r1, r2] = s.listReservations('book-b');
  assert.strictEqual(r1.status, 'ready');
  assert.strictEqual(r1.readyUntil, T0 + DAY + 3 * DAY);
  assert.strictEqual(r2.status, 'waiting');
  assert.strictEqual(s.availableCopies('book-b'), 0);
  expectCode(() => s.borrow({ id: 'l2', bookId: 'book-b', memberId: 'member-3', now: T0 + DAY }), 'NO_COPIES');
  s.borrow({ id: 'l2', bookId: 'book-b', memberId: 'member-2', now: T0 + DAY });
  assert.strictEqual(s.listReservations('book-b')[0].status, 'fulfilled');
});
check('expired ready hold promotes next in queue', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-2', now: T0 });
  s.reserve({ id: 'r2', bookId: 'book-b', memberId: 'member-3', now: T0 });
  s.returnBook('l1', T0 + DAY);
  const expired = s.expireReady(T0 + 4 * DAY + 1);
  assert.deepStrictEqual(expired, ['r1']);
  assert.strictEqual(s.listReservations('book-b')[1].status, 'ready');
});
check('cancelling a ready reservation promotes next', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-2', now: T0 });
  s.reserve({ id: 'r2', bookId: 'book-b', memberId: 'member-3', now: T0 });
  s.returnBook('l1', T0 + DAY);
  s.cancelReservation('r1', T0 + DAY);
  assert.strictEqual(s.listReservations('book-b')[1].status, 'ready');
  expectCode(() => s.cancelReservation('r1', T0 + DAY), 'BAD_STATUS');
  expectCode(() => s.cancelReservation('nope', T0), 'RESERVATION_NOT_FOUND');
});
check('draft v1 flat format upgrades to v2 structured', () => {
  const d = migrateDraft({ id: 'd1', memberId: 'member-1', bookIds: 'book-a, book-b',
    notes: 'gift|', tags: 'sf, classic', updated: '2026-02-01T00:00:00.000Z' });
  assert.strictEqual(d.schemaVersion, 2);
  assert.deepStrictEqual(d.items, [{ bookId: 'book-a', note: 'gift' }, { bookId: 'book-b', note: '' }]);
  assert.deepStrictEqual(d.tags, ['sf', 'classic']);
  assert.strictEqual(d.updatedAt, Date.parse('2026-02-01T00:00:00.000Z'));
});
check('saveDraft upgrades on save and overwrites by id', () => {
  const s = fresh();
  s.saveDraft({ id: 'd1', memberId: 'member-1', bookIds: 'book-a', notes: '', tags: '', updated: '2026-02-01T00:00:00.000Z' });
  assert.strictEqual(s.getDraft('d1').schemaVersion, 2);
  s.saveDraft({ id: 'd1', memberId: 'member-1', items: [], tags: ['x'], updatedAt: T0, schemaVersion: 2 });
  assert.deepStrictEqual(s.getDraft('d1').tags, ['x']);
  assert.strictEqual(s.getDraft('nope'), null);
});
check('migration converts v1 payload, recomputes fines, upgrades drafts', () => {
  const state = migrateLegacyData({ schemaVersion: 1,
    books: [{ id: 'book-a', title: 'Alpha', tags: 'sf,classic', copiesTotal: 2 }],
    members: [{ id: 'member-1' }],
    loans: [{ id: 'l1', bookId: 'book-a', memberId: 'member-1',
      borrowed: '2026-01-01T00:00:00.000Z', returned: '2026-01-25T00:00:00.000Z' }],
    drafts: [{ id: 'd1', memberId: 'member-1', bookIds: 'book-a,ghost', notes: 'n', tags: '', updated: '2026-01-02T00:00:00.000Z' }] });
  assert.strictEqual(state.schemaVersion, 2);
  assert.deepStrictEqual(state.books[0].tags, ['sf', 'classic']);
  assert.strictEqual(state.loans[0].fineCents, 150);
  assert.deepStrictEqual(state.drafts[0].items, [{ bookId: 'book-a', note: 'n' }]);
});
check('migration drops orphans, duplicates and bad rows; rejects v2', () => {
  const state = migrateLegacyData({ schemaVersion: 1,
    books: [{ id: 'book-a', copiesTotal: 1 }, { id: 'book-a', copiesTotal: 9 }, { id: 'bad', copiesTotal: 0 }],
    members: [{ id: 'member-1' }, { id: 'member-1' }],
    loans: [
      { id: 'l1', bookId: 'book-a', memberId: 'member-1', borrowed: '2026-01-01T00:00:00.000Z' },
      { id: 'l1', bookId: 'book-a', memberId: 'member-1', borrowed: '2026-01-01T00:00:00.000Z' },
      { id: 'l2', bookId: 'ghost', memberId: 'member-1', borrowed: '2026-01-01T00:00:00.000Z' },
      { id: 'l3', bookId: 'book-a', memberId: 'member-1', borrowed: 'not-a-date' }],
    drafts: [{ id: 'd1', memberId: 'ghost', bookIds: 'book-a' }] });
  assert.strictEqual(state.books.length, 1);
  assert.strictEqual(state.members.length, 1);
  assert.strictEqual(state.loans.length, 1);
  assert.strictEqual(state.drafts.length, 0);
  expectCode(() => migrateLegacyData({ schemaVersion: 2 }), 'BAD_VERSION');
});
check('state round-trips through serialise/deserialise', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  const restored = createLendingSystem(deserializeState(serializeState(s.exportState())));
  assert.strictEqual(restored.availableCopies('book-a'), 1);
  assert.strictEqual(restored.getLoan('l1').dueAt, T0 + 21 * DAY);
  expectCode(() => deserializeState('{"schemaVersion":1}'), 'BAD_VERSION');
  expectCode(() => deserializeState('not json'), 'BAD_VERSION');
});
check('listLoans filters and orders by borrowedAt then creation', () => {
  const s = fresh();
  s.borrow({ id: 'l2', bookId: 'book-a', memberId: 'member-1', now: T0 + DAY });
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.borrow({ id: 'l3', bookId: 'book-a', memberId: 'member-2', now: T0 });
  assert.deepStrictEqual(s.listLoans({ memberId: 'member-1' }).map(l => l.id), ['l1', 'l2']);
  assert.deepStrictEqual(s.listLoans({ status: 'active' }).map(l => l.id), ['l1', 'l3', 'l2']);
});
check('generated fine model matches per-day cap rule', () => {
  for (const overdueDays of [0, 1, 3, 10, 39, 40, 41, 90]) {
    const s = fresh();
    s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
    const fine = s.returnBook('l1', T0 + (21 + overdueDays) * DAY).fineCents;
    assert.strictEqual(fine, Math.min(2000, overdueDays * 50));
  }
});
check('migrated system keeps enforcing copies and blocked rules', () => {
  const state = migrateLegacyData({ schemaVersion: 1,
    books: [{ id: 'book-a', copiesTotal: 1 }], members: [{ id: 'member-1' }, { id: 'member-2' }],
    loans: [{ id: 'l1', bookId: 'book-a', memberId: 'member-1', borrowed: '2026-01-01T00:00:00.000Z' }],
    drafts: [] });
  const s = createLendingSystem(state);
  const now = Date.parse('2026-02-02T00:00:00.000Z');
  expectCode(() => s.borrow({ id: 'l2', bookId: 'book-a', memberId: 'member-2', now }), 'NO_COPIES');
  expectCode(() => s.borrow({ id: 'l3', bookId: 'book-a', memberId: 'member-1', now }), 'MEMBER_BLOCKED');
});

check('renew allowed despite own reservation (self-reservation)', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  // own reservation cannot be created while holding copy via reserve dup? create via second book path:
  // member-1 reserves book-b is blocked by copies? available=0 so allowed, and renew must ignore own
  s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  assert.strictEqual(s.renew('l1', T0 + DAY).dueAt, T0 + 35 * DAY);
});
check('expireReady boundary: at readyUntil not expired, +1ms expired', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-2', now: T0 });
  s.returnBook('l1', T0 + DAY);
  assert.deepStrictEqual(s.expireReady(T0 + 4 * DAY), []);
  assert.deepStrictEqual(s.expireReady(T0 + 4 * DAY + 1), ['r1']);
  assert.strictEqual(s.availableCopies('book-b'), 1);
});
check('migration dedupe is first-wins for books and loans', () => {
  const state = migrateLegacyData({ schemaVersion: 1,
    books: [{ id: 'book-a', title: 'First', copiesTotal: 1 }, { id: 'book-a', title: 'Second', copiesTotal: 9 }],
    members: [{ id: 'member-1' }, { id: 'member-2' }],
    loans: [
      { id: 'l1', bookId: 'book-a', memberId: 'member-1', borrowed: '2026-01-01T00:00:00.000Z' },
      { id: 'l1', bookId: 'book-a', memberId: 'member-2', borrowed: '2026-01-02T00:00:00.000Z' }],
    drafts: [] });
  assert.strictEqual(state.books[0].title, 'First');
  assert.strictEqual(state.books[0].copiesTotal, 1);
  assert.strictEqual(state.loans[0].memberId, 'member-1');
});
check('migration preserves renewals count', () => {
  const state = migrateLegacyData({ schemaVersion: 1,
    books: [{ id: 'book-a', copiesTotal: 1 }], members: [{ id: 'member-1' }],
    loans: [{ id: 'l1', bookId: 'book-a', memberId: 'member-1', borrowed: '2026-01-01T00:00:00.000Z', renewals: 2 }],
    drafts: [] });
  assert.strictEqual(state.loans[0].renewals, 2);
  const s = createLendingSystem(state);
  expectCode(() => s.renew('l1', Date.parse('2026-01-10T00:00:00.000Z')), 'RENEWAL_LIMIT');
});
check('listLoans filters by bookId', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  s.borrow({ id: 'l2', bookId: 'book-b', memberId: 'member-2', now: T0 });
  assert.deepStrictEqual(s.listLoans({ bookId: 'book-a' }).map(l => l.id), ['l1']);
  assert.deepStrictEqual(s.listLoans({ bookId: 'nope' }), []);
});
check('listBooks returns copies of all books', () => {
  const s = fresh();
  const books = s.listBooks();
  assert.deepStrictEqual(books.map(b => b.id), ['book-a', 'book-b']);
  books[0].copiesTotal = 99;
  assert.strictEqual(s.listBooks()[0].copiesTotal, 2);
});
check('reserve duplicate when already ready rejects', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-2', now: T0 });
  s.returnBook('l1', T0 + DAY);
  assert.strictEqual(s.listReservations('book-b')[0].status, 'ready');
  expectCode(() => s.reserve({ id: 'r2', bookId: 'book-b', memberId: 'member-2', now: T0 + DAY }), 'DUPLICATE_RESERVATION');
});
check('cancelling waiting reservation does not promote, even with a copy available', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.reserve({ id: 'r1', bookId: 'book-b', memberId: 'member-2', now: T0 });
  s.reserve({ id: 'r2', bookId: 'book-b', memberId: 'member-3', now: T0 });
  s.cancelReservation('r1', T0);
  const rs = s.listReservations('book-b');
  assert.strictEqual(rs[0].status, 'cancelled');
  assert.strictEqual(rs[1].status, 'waiting');
  assert.strictEqual(s.availableCopies('book-b'), 0);
  // Constructed state with a copy AVAILABLE and a waiting queue: an
  // unconditional-promote mutant (cancel always calls promote) would
  // wrongly flip r2 to ready here, which the no-copies case above
  // cannot detect (promote is a no-op when availableCopies is 0).
  const s2 = createLendingSystem({ schemaVersion: 2,
    books: [{ id: 'book-b', title: 'Beta', author: 'Bo', tags: [], copiesTotal: 1 }],
    members: [{ id: 'member-2', level: 'regular' }, { id: 'member-3', level: 'regular' }],
    loans: [],
    reservations: [
      { id: 'r1', bookId: 'book-b', memberId: 'member-2', createdAt: T0, status: 'waiting', readyUntil: null, seq: 1 },
      { id: 'r2', bookId: 'book-b', memberId: 'member-3', createdAt: T0, status: 'waiting', readyUntil: null, seq: 2 }],
    drafts: [], seq: 2 });
  assert.strictEqual(s2.availableCopies('book-b'), 1);
  s2.cancelReservation('r1', T0);
  const rs2 = s2.listReservations('book-b');
  assert.strictEqual(rs2[0].status, 'cancelled');
  assert.strictEqual(rs2[1].status, 'waiting');
  assert.strictEqual(rs2[1].readyUntil, null);
  assert.strictEqual(s2.availableCopies('book-b'), 1);
});
check('serializeState rejects non-v2 state with BAD_VERSION', () => {
  expectCode(() => serializeState(null), 'BAD_VERSION');
  expectCode(() => serializeState({ schemaVersion: 1 }), 'BAD_VERSION');
  expectCode(() => serializeState('null'), 'BAD_VERSION');
  expectCode(() => serializeState({ schemaVersion: 2, books: [] }), 'BAD_VERSION');
});
check('exportState returns a deep copy isolated from internal state', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-a', memberId: 'member-1', now: T0 });
  s.saveDraft({ id: 'd1', memberId: 'member-1', items: [{ bookId: 'book-a', note: 'n' }],
    tags: ['x'], updatedAt: T0, schemaVersion: 2 });
  const exported = s.exportState();
  exported.books[0].copiesTotal = 99;
  exported.books[0].tags.push('hacked');
  exported.loans[0].status = 'returned';
  exported.drafts[0].items.length = 0;
  exported.drafts[0].tags.push('hacked');
  exported.members.length = 0;
  assert.strictEqual(s.listBooks()[0].copiesTotal, 2);
  assert.deepStrictEqual(s.listBooks()[0].tags, ['sf']);
  assert.strictEqual(s.getLoan('l1').status, 'active');
  assert.strictEqual(s.availableCopies('book-a'), 1);
  assert.deepStrictEqual(s.getDraft('d1').items, [{ bookId: 'book-a', note: 'n' }]);
  assert.deepStrictEqual(s.getDraft('d1').tags, ['x']);
  const again = s.exportState();
  assert.strictEqual(again.members.length, 3);
  assert.strictEqual(again.loans[0].status, 'active');
});
check('listReservations filters by bookId', () => {
  const s = fresh();
  s.borrow({ id: 'l1', bookId: 'book-b', memberId: 'member-1', now: T0 });
  s.reserve({ id: 'r-b', bookId: 'book-b', memberId: 'member-2', now: T0 });
  s.borrow({ id: 'l2', bookId: 'book-a', memberId: 'member-1', now: T0 });
  s.borrow({ id: 'l3', bookId: 'book-a', memberId: 'member-2', now: T0 });
  s.reserve({ id: 'r-a', bookId: 'book-a', memberId: 'member-3', now: T0 });
  assert.deepStrictEqual(s.listReservations('book-a').map(r => r.id), ['r-a']);
  assert.deepStrictEqual(s.listReservations('book-b').map(r => r.id), ['r-b']);
  assert.deepStrictEqual(s.listReservations().map(r => r.id), ['r-b', 'r-a']);
  assert.deepStrictEqual(s.listReservations('nope'), []);
});
check('migration dedupes drafts by id, first wins', () => {
  const state = migrateLegacyData({ schemaVersion: 1,
    books: [{ id: 'book-a', copiesTotal: 1 }, { id: 'book-b', copiesTotal: 1 }],
    members: [{ id: 'member-1' }, { id: 'member-2' }],
    loans: [],
    drafts: [
      { id: 'd1', memberId: 'member-1', bookIds: 'book-a', notes: 'first', tags: 'keep',
        updated: '2026-01-01T00:00:00.000Z' },
      { id: 'd1', memberId: 'member-2', bookIds: 'book-b', notes: 'second', tags: 'drop',
        updated: '2026-01-02T00:00:00.000Z' },
      { id: 'd2', memberId: 'member-2', bookIds: 'book-b', notes: '', tags: '',
        updated: '2026-01-03T00:00:00.000Z' }] });
  assert.deepStrictEqual(state.drafts.map(d => d.id), ['d1', 'd2']);
  assert.strictEqual(state.drafts[0].memberId, 'member-1');
  assert.deepStrictEqual(state.drafts[0].items, [{ bookId: 'book-a', note: 'first' }]);
  assert.deepStrictEqual(state.drafts[0].tags, ['keep']);
});
check('addBook isolates the input tags array', () => {
  const s = createLendingSystem();
  const tags = ['sf', 'classic'];
  const returned = s.addBook({ id: 'book-x', title: 'X', tags, copiesTotal: 1 });
  tags.push('hacked');
  tags[0] = 'mutated';
  returned.tags.push('also-hacked');
  assert.deepStrictEqual(s.listBooks()[0].tags, ['sf', 'classic']);
  assert.deepStrictEqual(s.exportState().books[0].tags, ['sf', 'classic']);
});

let passed = 0, failed = 0;
for (const [name, fn] of checks) {
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ': ' + (e.code || e.message)); }
}
console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
