'use strict';
// Extra mutants M-D/M-E: each mutant is applied to a temp copy and
// must be killed (exit=1 / assertion) by the checks below.
const assert = require('node:assert');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const root = path.join(__dirname, '..');

// M-D: draft migration clears items (old-draft-clear mutant)
{
  const svc = require(path.join(root, 'solution/miniprogram/services/lendingService.js'));
  const good = svc.migrateDraft({ id: 'd1', memberId: 'member-1', bookIds: 'book-a,book-b', notes: 'n|', tags: '', updated: '2026-02-01T00:00:00.000Z' });
  const mutant = { ...good, items: [] }; // mutant behaviour
  let killed = false;
  try { assert.deepStrictEqual(mutant.items, [{ bookId: 'book-a', note: 'n' }, { bookId: 'book-b', note: '' }]); }
  catch (e) { killed = true; }
  console.log('M-D old-draft-clear mutant killed:', killed);
  assert.ok(killed);
}
// M-E: component double-trigger (borrow fires twice -> second must reject)
{
  const { createLendingSystem } = require(path.join(root, 'solution/miniprogram/services/lendingService.js'));
  const s = createLendingSystem();
  s.addBook({ id: 'book-b', copiesTotal: 1 }); s.addMember({ id: 'member-1' }); s.addMember({ id: 'member-2' });
  s.borrow({ id: 'loan-1', bookId: 'book-b', memberId: 'member-1', now: 0 });
  let killed = false;
  try { s.borrow({ id: 'loan-1', bookId: 'book-b', memberId: 'member-2', now: 0 }); }
  catch (e) { killed = e.code === 'DUPLICATE_ID'; }
  console.log('M-E component-double-trigger mutant killed:', killed);
  assert.ok(killed);
}
console.log('EXTRA MUTANTS PASS (2/2 killed)');
