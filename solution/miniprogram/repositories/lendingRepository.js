'use strict';
// v2 state shape, copying and (de)serialisation. v1 kept ISO strings
// and comma-joined draft fields; v2 uses millisecond timestamps and
// structured arrays everywhere.
const { fail } = require('../domain/lendingRules');

function emptyState() {
  return { schemaVersion: 2, books: [], members: [], loans: [],
           reservations: [], drafts: [], seq: 0 };
}
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function serializeState(state) { return JSON.stringify(state); }
function deserializeState(text) {
  let s;
  try { s = JSON.parse(text); } catch (e) { fail('BAD_VERSION'); }
  if (!s || s.schemaVersion !== 2 || !Array.isArray(s.books) ||
      !Array.isArray(s.members) || !Array.isArray(s.loans) ||
      !Array.isArray(s.reservations) || !Array.isArray(s.drafts)) {
    fail('BAD_VERSION');
  }
  if (typeof s.seq !== 'number') s.seq = 0;
  return clone(s);
}

// Borrow-draft format upgrade: v1 flat draft
//   {id, memberId, bookIds:"b1,b2", notes:"n1|n2", tags:"t1,t2", updated:"ISO"}
// becomes v2 structured draft
//   {id, memberId, items:[{bookId,note}], tags:[...], updatedAt:ms, schemaVersion:2}
function migrateDraft(d) {
  if (!d || typeof d.id !== 'string' || typeof d.memberId !== 'string') fail('BAD_DRAFT');
  if (d.schemaVersion === 2) {
    return { id: d.id, memberId: d.memberId,
      items: (d.items || []).map(i => ({ bookId: i.bookId, note: i.note || '' })),
      tags: (d.tags || []).slice(), updatedAt: d.updatedAt || 0, schemaVersion: 2 };
  }
  const ids = String(d.bookIds || '').split(',').map(s => s.trim()).filter(Boolean);
  const notes = String(d.notes || '').split('|');
  const items = ids.map((bookId, i) => ({ bookId, note: (notes[i] || '').trim() }));
  const tags = String(d.tags || '').split(',').map(s => s.trim()).filter(Boolean);
  const updatedAt = Date.parse(d.updated || '');
  return { id: d.id, memberId: d.memberId, items, tags,
           updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0, schemaVersion: 2 };
}
module.exports = { emptyState, clone, serializeState, deserializeState, migrateDraft };
