// Legacy book-list page: rendering, lending rules and draft handling
// all live here (the monolith to be split into components + service).
const legacy = require('../../legacy/legacyLending');
Page({ data: { books: [] },
  onLoad() { this.setData({ books: legacy.books }); } });
