// Refactored book-list page: rendering only, via components; all
// lending rules go through the shared lending service. On load it
// restores the v2 cache or migrates the bundled v1 seed, so the page
// shows real books/loans and borrow acts on populated state.
const { createLendingSystem, migrateLegacyData, serializeState, deserializeState } =
  require('../../services/lendingService');
const seed = require('../../data/legacy-v1.json');

Page({
  data: { books: [], loans: [] },
  onLoad() {
    const raw = wx.getStorageSync('lending-v2');
    this.system = createLendingSystem(raw ? deserializeState(raw) : migrateLegacyData(seed));
    this.refresh();
  },
  refresh() {
    const system = this.system;
    this.setData({
      books: system.listBooks().map((/** @type {any} */ b) => ({ ...b, available: system.availableCopies(b.id) })),
      loans: system.listLoans({ memberId: 'member-1' }),
    });
  },
  /** @param {{detail:{loanId:string}}} e */
  onReturn(e) {
    this.system.returnBook(e.detail.loanId, Date.now());
    wx.setStorageSync('lending-v2', serializeState(this.system.exportState()));
    this.refresh();
  },
  /** @param {{detail:{loanId:string}}} e */
  onRenew(e) {
    this.system.renew(e.detail.loanId, Date.now());
    wx.setStorageSync('lending-v2', serializeState(this.system.exportState()));
    this.refresh();
  },
  /** @param {{detail:{bookId:string}}} e */
  onReserve(e) {
    this.system.reserve({ id: 'res-' + Date.now(), bookId: e.detail.bookId,
      memberId: 'member-1', now: Date.now() });
    wx.setStorageSync('lending-v2', serializeState(this.system.exportState()));
    this.refresh();
  },
  /** @param {{detail:{bookId:string}}} e */
  onBorrow(e) {
    this.system.borrow({ id: 'loan-' + Date.now(), bookId: e.detail.bookId,
      memberId: 'member-1', now: Date.now() });
    wx.setStorageSync('lending-v2', serializeState(this.system.exportState()));
    this.refresh();
  },
});
