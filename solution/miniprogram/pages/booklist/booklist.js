// Refactored book-list page: rendering only, via components; all
// lending rules go through the shared lending service.
const { createLendingSystem } = require('../../services/lendingService');
const system = createLendingSystem();
Page({ data: { books: [] },
  onBorrow(e) { system.borrow({ id: 'loan-' + Date.now(),
    bookId: e.detail.bookId, memberId: 'member-1', now: Date.now() }); } });
