'use strict';
// Legacy monolith (v1): loads seed data, mutable arrays, ISO-string
// timestamps, comma-joined draft fields, rules inline in pages.
const seed = require('../data/legacy-v1.json');
const books = seed.books.map(b => ({ ...b }));
const members = seed.members.map(m => ({ ...m }));
const loans = seed.loans.map(l => ({ ...l }));
const drafts = seed.drafts.map(d => ({ ...d }));
const RULES = { loanDays: 21, limit: 5, finePerDayCents: 50, fineCapCents: 2000 };
function availableCopies(bookId) {
  const book = books.find(b => b.id === bookId);
  if (!book) return 0;
  return book.copiesTotal - loans.filter(l => l.bookId === bookId && !l.returned).length;
}
module.exports = { books, members, loans, drafts, RULES, availableCopies, seed };
