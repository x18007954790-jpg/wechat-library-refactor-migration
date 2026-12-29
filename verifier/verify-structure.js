'use strict';
// Structural checks: components wired into pages, TS + Node20 lock,
// legacy seed loading, wx-storage cache linkage in solution pages.
const fs = require('node:fs'); const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const checks = [];
const check = (n, f) => checks.push([n, f]);
const assert = require('node:assert');
check('booklist page declares usingComponents book-card+loan-status', () => {
  const j = JSON.parse(read('solution/miniprogram/pages/booklist/booklist.json'));
  assert.ok(j.usingComponents['book-card']); assert.ok(j.usingComponents['loan-status']);
  assert.ok(read('solution/miniprogram/pages/booklist/booklist.wxml').includes('<book-card'));
});
check('loans page exists with loan-status component', () => {
  const j = JSON.parse(read('solution/miniprogram/pages/loans/loans.json'));
  assert.ok(j.usingComponents['loan-status']);
  assert.ok(read('solution/miniprogram/pages/loans/loans.wxml').includes('<loan-status'));
});
check('TypeScript source + tsconfig + Node20 lock present', () => {
  assert.ok(read('solution/miniprogram/domain/lendingRules.ts').includes('interface Loan'));
  JSON.parse(read('tsconfig.json'));
  const pkg = JSON.parse(read('package.json'));
  assert.strictEqual(pkg.engines.node, '20.x');
  assert.ok(JSON.parse(read('package-lock.json')).packages['node_modules/typescript']);
});
check('legacy workspace loads seed with old rules and drafts', () => {
  const legacy = require(path.join(root, 'workspace/miniprogram/legacy/legacyLending.js'));
  assert.strictEqual(legacy.books.length, 2);
  assert.strictEqual(legacy.drafts[0].bookIds, 'book-a,book-b');
  assert.strictEqual(legacy.RULES.loanDays, 21);
  assert.strictEqual(legacy.availableCopies('book-a'), 2);
});
check('solution pages use wx storage cache with v2 serialisation', () => {
  const js = read('solution/miniprogram/pages/loans/loans.js');
  assert.ok(js.includes('wx.getStorageSync')); assert.ok(js.includes('wx.setStorageSync'));
  assert.ok(js.includes('deserializeState')); assert.ok(js.includes('serializeState'));
});
check('component WXML buttons fire reserve/return/renew triggerEvents', () => {
  const cardWxml = read('solution/miniprogram/components/book-card/book-card.wxml');
  const cardJs = read('solution/miniprogram/components/book-card/book-card.js');
  assert.ok(cardWxml.includes('<button bindtap="onBorrow"'));
  assert.ok(cardWxml.includes('<button bindtap="onReserve"'));
  assert.ok(cardJs.includes("triggerEvent('borrow'"));
  assert.ok(cardJs.includes("triggerEvent('reserve'"));
  const loanWxml = read('solution/miniprogram/components/loan-status/loan-status.wxml');
  const loanJs = read('solution/miniprogram/components/loan-status/loan-status.js');
  assert.ok(loanWxml.includes('<button bindtap="onReturn"'));
  assert.ok(loanWxml.includes('<button bindtap="onRenew"'));
  assert.ok(loanJs.includes("triggerEvent('return'"));
  assert.ok(loanJs.includes("triggerEvent('renew'"));
  // pages actually listen for all four component events
  const pageWxml = read('solution/miniprogram/pages/booklist/booklist.wxml');
  for (const ev of ['bind:borrow', 'bind:reserve', 'bind:return', 'bind:renew'])
    assert.ok(pageWxml.includes(ev), ev);
});
check('no residual .d.ts files under solution/', () => {
  const found = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.d.ts')) found.push(p);
    }
  })(path.join(root, 'solution'));
  assert.deepStrictEqual(found, []);
});
let pass = 0, fail = 0;
for (const [n, f] of checks) { try { f(); pass++; console.log('PASS ' + n); } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message); } }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
