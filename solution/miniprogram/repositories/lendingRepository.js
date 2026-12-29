"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emptyState = emptyState;
exports.clone = clone;
exports.serializeState = serializeState;
exports.deserializeState = deserializeState;
exports.migrateDraft = migrateDraft;
// v2 state shape, copying and (de)serialisation. TypeScript source of
// truth; lendingRepository.js is compiled from this file.
const lendingRules_1 = require("../domain/lendingRules");
function emptyState() {
    return { schemaVersion: 2, books: [], members: [], loans: [],
        reservations: [], drafts: [], seq: 0 };
}
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function serializeState(state) {
    if (!state || state.schemaVersion !== 2 || !Array.isArray(state.books) ||
        !Array.isArray(state.members) || !Array.isArray(state.loans) ||
        !Array.isArray(state.reservations) || !Array.isArray(state.drafts)) {
        (0, lendingRules_1.fail)('BAD_VERSION');
    }
    return JSON.stringify(state);
}
function deserializeState(text) {
    let s;
    try {
        s = JSON.parse(text);
    }
    catch (e) {
        (0, lendingRules_1.fail)('BAD_VERSION');
    }
    if (!s || s.schemaVersion !== 2 || !Array.isArray(s.books) ||
        !Array.isArray(s.members) || !Array.isArray(s.loans) ||
        !Array.isArray(s.reservations) || !Array.isArray(s.drafts)) {
        (0, lendingRules_1.fail)('BAD_VERSION');
    }
    if (typeof s.seq !== 'number')
        s.seq = 0;
    return clone(s);
}
// Borrow-draft format upgrade: v1 flat draft -> v2 structured draft.
function migrateDraft(d) {
    if (!d || typeof d.id !== 'string' || typeof d.memberId !== 'string')
        (0, lendingRules_1.fail)('BAD_DRAFT');
    if (d.schemaVersion === 2) {
        return { id: d.id, memberId: d.memberId,
            items: (d.items || []).map((i) => ({ bookId: i.bookId, note: i.note || '' })),
            tags: (d.tags || []).slice(), updatedAt: d.updatedAt || 0, schemaVersion: 2 };
    }
    const ids = String(d.bookIds || '').split(',').map((s) => s.trim()).filter(Boolean);
    const notes = String(d.notes || '').split('|');
    const items = ids.map((bookId, i) => ({ bookId, note: (notes[i] || '').trim() }));
    const tags = String(d.tags || '').split(',').map((s) => s.trim()).filter(Boolean);
    const updatedAt = Date.parse(d.updated || '');
    return { id: d.id, memberId: d.memberId, items, tags,
        updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0, schemaVersion: 2 };
}
