'use strict';
// Page smoke: mock wx/Page, load solution pages, exercise
// borrow/return/renew/reserve and loans persist lifecycle.
const assert = require('node:assert');
const path = require('node:path');
const store = {};
global.wx = {
  getStorageSync: k => store[k] || '',
  setStorageSync: (k, v) => { store[k] = v; },
};
let pageDef;
global.Page = def => { pageDef = def; };
function loadPage(rel) {
  delete require.cache[require.resolve(path.join(__dirname, '..', rel))];
  require(path.join(__dirname, '..', rel));
  const page = Object.create(pageDef);
  page.data = JSON.parse(JSON.stringify(pageDef.data));
  page.setData = function (d) { Object.assign(this.data, d); };
  return page;
}
const booklist = loadPage('solution/miniprogram/pages/booklist/booklist.js');
booklist.onLoad();
console.log('books', booklist.data.books.map(b => b.id + ':' + b.available).join(','),
  'loans', booklist.data.loans.length);
assert.ok(booklist.data.books.length >= 2);
booklist.onBorrow({ detail: { bookId: 'book-b' } });
console.log('after borrow loans', booklist.data.loans.length,
  'book-b available', booklist.data.books.find(b => b.id === 'book-b').available,
  'cache saved', !!store['lending-v2']);
const loan = booklist.data.loans.find(l => l.bookId === 'book-b' && l.status === 'active');
booklist.onRenew({ detail: { loanId: loan.id } });
console.log('after renew dueAt extended', booklist.system.getLoan(loan.id).renewals === 1);
booklist.onReserve({ detail: { bookId: 'book-b' } });
console.log('after reserve reservations', booklist.system.listReservations('book-b').length);
booklist.onReturn({ detail: { loanId: loan.id } });
console.log('after return status', booklist.system.getLoan(loan.id).status);
const loans = loadPage('solution/miniprogram/pages/loans/loans.js');
loans.onLoad(); loans.onShow();
console.log('loans page loans', loans.data.loans.length);
loans.onHide(); loans.onUnload();
console.log('loans persist cache saved', !!store['lending-v2']);
console.log('SMOKE PASS');
