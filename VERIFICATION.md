# Verification record

Environment: Node v24.22.1, Linux x86_64, date 2026-12-29.
The verifier has 20 checks. All outputs below are real, complete command output.
Supplemental scripts: verifier/alternative-impl.js (single class + Maps) and
verifier/incomplete-fix.js (borrow/return only, no fines/reservations/draft upgrade).

## 1. Initial workspace stub — must FAIL

```
$ node verifier/verify.js workspace/miniprogram/services/lendingService.js
FAIL borrow sets 21-day due date, copies decrease, copies are copies: NOT_IMPLEMENTED
FAIL no copies left rejects NO_COPIES: NOT_IMPLEMENTED
FAIL unknown book/member and duplicate ids reject with codes: NOT_IMPLEMENTED
FAIL member limit is 5 active loans; return frees a slot: NOT_IMPLEMENTED
FAIL overdue member is blocked until return: NOT_IMPLEMENTED
FAIL fine is 50c per started overdue day, capped at 2000c: NOT_IMPLEMENTED
FAIL return rules: unknown and double return reject: NOT_IMPLEMENTED
FAIL renew adds 14 days, max 2, not when overdue: NOT_IMPLEMENTED
FAIL reservation requires no copies and blocks renewal: NOT_IMPLEMENTED
FAIL return promotes first reservation to ready hold for 3 days: NOT_IMPLEMENTED
FAIL expired ready hold promotes next in queue: NOT_IMPLEMENTED
FAIL cancelling a ready reservation promotes next: NOT_IMPLEMENTED
FAIL draft v1 flat format upgrades to v2 structured: NOT_IMPLEMENTED
FAIL saveDraft upgrades on save and overwrites by id: NOT_IMPLEMENTED
FAIL migration converts v1 payload, recomputes fines, upgrades drafts: NOT_IMPLEMENTED
FAIL migration drops orphans, duplicates and bad rows; rejects v2: NOT_IMPLEMENTED
FAIL state round-trips through serialise/deserialise: NOT_IMPLEMENTED
FAIL listLoans filters and orders by borrowedAt then creation: NOT_IMPLEMENTED
FAIL generated fine model matches per-day cap rule: NOT_IMPLEMENTED
FAIL migrated system keeps enforcing copies and blocked rules: NOT_IMPLEMENTED

0 passed, 20 failed
exit=1
```

## 2. Reference solution — must PASS

```
$ node verifier/verify.js solution/miniprogram/services/lendingService.js
PASS borrow sets 21-day due date, copies decrease, copies are copies
PASS no copies left rejects NO_COPIES
PASS unknown book/member and duplicate ids reject with codes
PASS member limit is 5 active loans; return frees a slot
PASS overdue member is blocked until return
PASS fine is 50c per started overdue day, capped at 2000c
PASS return rules: unknown and double return reject
PASS renew adds 14 days, max 2, not when overdue
PASS reservation requires no copies and blocks renewal
PASS return promotes first reservation to ready hold for 3 days
PASS expired ready hold promotes next in queue
PASS cancelling a ready reservation promotes next
PASS draft v1 flat format upgrades to v2 structured
PASS saveDraft upgrades on save and overwrites by id
PASS migration converts v1 payload, recomputes fines, upgrades drafts
PASS migration drops orphans, duplicates and bad rows; rejects v2
PASS state round-trips through serialise/deserialise
PASS listLoans filters and orders by borrowedAt then creation
PASS generated fine model matches per-day cap rule
PASS migrated system keeps enforcing copies and blocked rules

20 passed, 0 failed
exit=0
```

## 3. Alternative correct implementation — must PASS

```
$ node verifier/verify.js verifier/alternative-impl.js
PASS borrow sets 21-day due date, copies decrease, copies are copies
PASS no copies left rejects NO_COPIES
PASS unknown book/member and duplicate ids reject with codes
PASS member limit is 5 active loans; return frees a slot
PASS overdue member is blocked until return
PASS fine is 50c per started overdue day, capped at 2000c
PASS return rules: unknown and double return reject
PASS renew adds 14 days, max 2, not when overdue
PASS reservation requires no copies and blocks renewal
PASS return promotes first reservation to ready hold for 3 days
PASS expired ready hold promotes next in queue
PASS cancelling a ready reservation promotes next
PASS draft v1 flat format upgrades to v2 structured
PASS saveDraft upgrades on save and overwrites by id
PASS migration converts v1 payload, recomputes fines, upgrades drafts
PASS migration drops orphans, duplicates and bad rows; rejects v2
PASS state round-trips through serialise/deserialise
PASS listLoans filters and orders by borrowedAt then creation
PASS generated fine model matches per-day cap rule
PASS migrated system keeps enforcing copies and blocked rules

20 passed, 0 failed
exit=0
```

## 4. Incomplete refactor — must FAIL

```
$ node verifier/verify.js verifier/incomplete-fix.js
PASS borrow sets 21-day due date, copies decrease, copies are copies
FAIL no copies left rejects NO_COPIES: ERR_ASSERTION
FAIL unknown book/member and duplicate ids reject with codes: ERR_ASSERTION
FAIL member limit is 5 active loans; return frees a slot: ERR_ASSERTION
FAIL overdue member is blocked until return: ERR_ASSERTION
FAIL fine is 50c per started overdue day, capped at 2000c: ERR_ASSERTION
FAIL return rules: unknown and double return reject: ERR_ASSERTION
FAIL renew adds 14 days, max 2, not when overdue: ERR_ASSERTION
FAIL reservation requires no copies and blocks renewal: COPIES_AVAILABLE
FAIL return promotes first reservation to ready hold for 3 days: COPIES_AVAILABLE
FAIL expired ready hold promotes next in queue: COPIES_AVAILABLE
FAIL cancelling a ready reservation promotes next: COPIES_AVAILABLE
FAIL draft v1 flat format upgrades to v2 structured: ERR_ASSERTION
FAIL saveDraft upgrades on save and overwrites by id: ERR_ASSERTION
FAIL migration converts v1 payload, recomputes fines, upgrades drafts: BAD_VERSION
FAIL migration drops orphans, duplicates and bad rows; rejects v2: BAD_VERSION
FAIL state round-trips through serialise/deserialise: ERR_ASSERTION
FAIL listLoans filters and orders by borrowedAt then creation: ERR_ASSERTION
FAIL generated fine model matches per-day cap rule: ERR_ASSERTION
FAIL migrated system keeps enforcing copies and blocked rules: BAD_VERSION

1 passed, 19 failed
exit=1
```


## 5. Structural verifier (components/TS/cache/legacy seed)

```
$ node verifier/verify-structure.js
PASS booklist page declares usingComponents book-card+loan-status
PASS loans page exists with loan-status component
PASS TypeScript source + tsconfig + Node20 lock present
PASS legacy workspace loads seed with old rules and drafts
PASS solution pages use wx storage cache with v2 serialisation

5 passed, 0 failed
exit=0
```

## 6. Mutants (must FAIL)

```
M-A fine cap removed: 18 passed, 2 failed
M-B loan limit 5->6: 19 passed, 1 failed
M-C ready hold 3d->30d: 18 passed, 2 failed
```

## Review-fix round (TypeScript substantive + usable pages)

TypeScript is now the source of truth for domain/repository/service
(`lendingRules.ts`, `lendingRepository.ts`, `lendingService.ts`, imported
by each other); the `.js` files beside them are compiled output
(`npm run build`, tsconfig.build.json) and remain the verifier entry.
`tsc --noEmit` (allowJs+checkJs) covers all solution `.ts` and `.js`,
including pages and components. Pages load the bundled v1 seed
(migrated) or the v2 wx-storage cache on `onLoad`, `setData` real
books/loans, and borrow against the populated system.

Real output (Node v24.22.1):

```
$ node verifier/verify.js workspace/miniprogram/services/lendingService.js

0 passed, 20 failed
exit=1
$ node verifier/verify.js solution/miniprogram/services/lendingService.js

20 passed, 0 failed
exit=0
$ node verifier/verify.js verifier/alternative-impl.js

20 passed, 0 failed
exit=0
$ node verifier/verify.js verifier/incomplete-fix.js

1 passed, 19 failed
exit=1
$ node verifier/verify-structure.js
PASS booklist page declares usingComponents book-card+loan-status
PASS loans page exists with loan-status component
PASS TypeScript source + tsconfig + Node20 lock present
PASS legacy workspace loads seed with old rules and drafts
PASS solution pages use wx storage cache with v2 serialisation

5 passed, 0 failed
exit=0
$ npx tsc --noEmit
exit=0
$ page smoke (mock wx/Page)
books book-a:2,book-b:1 loans 1
after borrow loans 2 book-b available 0 cache saved true
loans page loans 2
```

## Review-fix round 2 (blind spots + contract + pages)

Verifier now 29 checks (added 8 blind spots: renew with own
reservation, expireReady boundary, migration first-wins dedupe,
renewals preserved, listLoans bookId filter, listBooks copies,
reserve duplicate while ready, cancel waiting does not promote;
plus serializeState BAD_VERSION validation). README gained Public
API contract table. Smoke script landed at scripts/smoke.js.
Extra mutants M-D/M-E script + log. BLIND-RUN timestamped.
Pages gained return/renew/reserve entries, loans persist lifecycle
(onShow/onHide/onUnload), solution app.js/app.json/app.wxss/
project.config.json; extra .d.ts removed (wx.ts ambient module).

Real output:
```
$ node verifier/verify.js workspace/miniprogram/services/lendingService.js
0 passed, 29 failed
$ node verifier/verify.js solution/miniprogram/services/lendingService.js
29 passed, 0 failed
$ node verifier/verify.js verifier/alternative-impl.js
29 passed, 0 failed
$ node verifier/verify.js verifier/incomplete-fix.js
1 passed, 28 failed
$ node verifier/verify-structure.js
5 passed, 0 failed
$ node scripts/smoke.js
SMOKE PASS
$ node scripts/run-mutants-extra.js
EXTRA MUTANTS PASS (2/2 killed)
$ npx tsc --noEmit
exit=0
```

## Review-fix round 3 (component buttons + true mutants + cancel-waiting state)

Three blockers fixed:

1. Component WXML buttons: `book-card.wxml` gained a Reserve button
   (`bindtap="onReserve"`, disabled while copies are available) next
   to Borrow; `loan-status.wxml` gained Return/Renew buttons
   (`bindtap="onReturn"` / `bindtap="onRenew"`, disabled unless the
   loan is active). Handlers fire the existing
   `reserve`/`return`/`renew` triggerEvents; booklist page already
   listens via `bind:reserve`/`bind:return`/`bind:renew`.
   `verify-structure.js` now asserts this wiring (and that no
   residual `.d.ts` remains under `solution/`): 7 checks.
2. M-D/M-E are true source mutants: `scripts/run-mutants-extra.js`
   copies `solution/miniprogram/`, mutates the copied source
   (M-D: draft `items` cleared in lendingRepository.js; M-E:
   duplicate-loan guard removed in lendingService.js borrow), runs
   the real verifier on the mutated copy and requires exit=1.
   Baseline unmutated copy passes first. Log regenerated at
   `verification/mutants-extra.log`.
3. Cancel-waiting assertion now also constructs a state with a copy
   available (copiesTotal 1, no loans, two waiting reservations):
   cancelling the first waiting reservation must leave the second
   `waiting` with `readyUntil: null` and availableCopies 1. An
   unconditional-promote mutant copy was run manually against the
   verifier and is killed by exactly this check (28/29, exit=1).

README Verification section completed (structure/smoke/mutants/tsc
commands with expected results); BLIND-RUN.md gained record 2.

Real output (Node v24.22.1, 2026-12-29T05:23:21Z):
```
$ node verifier/verify.js workspace/miniprogram/services/lendingService.js
0 passed, 29 failed
exit=1
$ node verifier/verify.js solution/miniprogram/services/lendingService.js
29 passed, 0 failed
exit=0
$ node verifier/verify.js verifier/alternative-impl.js
29 passed, 0 failed
exit=0
$ node verifier/verify.js verifier/incomplete-fix.js
1 passed, 28 failed
exit=1
$ node verifier/verify-structure.js
PASS booklist page declares usingComponents book-card+loan-status
PASS loans page exists with loan-status component
PASS TypeScript source + tsconfig + Node20 lock present
PASS legacy workspace loads seed with old rules and drafts
PASS solution pages use wx storage cache with v2 serialisation
PASS component WXML buttons fire reserve/return/renew triggerEvents
PASS no residual .d.ts files under solution/

7 passed, 0 failed
exit=0
$ node scripts/smoke.js
SMOKE PASS
$ node scripts/run-mutants-extra.js
baseline (unmutated copy): exit=0  29 passed, 0 failed
M-D old-draft-clear: exit=1 (expected 1), 27 passed, 2 failed, killed: true
M-E component double-trigger: exit=1 (expected 1), 28 passed, 1 failed, killed: true
EXTRA MUTANTS PASS (2/2 true source mutants killed by verifier, exit=1 each)
$ npm ci && ./node_modules/.bin/tsc --noEmit
exit=0
$ find . -name '*.d.ts' -not -path './node_modules/*' | wc -l
0
```

## Review-fix round 4 (remaining contract assertions + milestones)

Verifier now 33 checks: added the four remaining README-contract
assertions — `exportState()` deep-copy isolation (mutating exported
books/tags/loans/drafts/members does not affect internal state),
`listReservations(bookId)` filtering (per-book, unfiltered, unknown
book), migration draft dedupe by id (first wins, distinct ids kept),
and `addBook` input `tags` array isolation (mutating the caller's
array or the returned copy does not affect stored tags). Each new
check was proven against a true source mutant copy of
`solution/miniprogram/` (exportState returning internal state,
listReservations filter removed, draft dedupe removed, addBook
storing the caller's tags array by reference): every mutant fails
exactly its new check, 32 passed / 1 failed, exit=1.
`MILESTONES.md` now carries dates (2026-12-29) and relative output
links for M1-M6 (21 links, all resolve to files in this package).

Real output (Node v24.22.1, 2026-12-29T05:26:53Z):
```
$ node verifier/verify.js workspace/miniprogram/services/lendingService.js
0 passed, 33 failed
exit=1
$ node verifier/verify.js solution/miniprogram/services/lendingService.js
33 passed, 0 failed
exit=0
$ node verifier/verify.js verifier/alternative-impl.js
33 passed, 0 failed
exit=0
$ node verifier/verify.js verifier/incomplete-fix.js
1 passed, 32 failed
exit=1
$ node verifier/verify-structure.js
7 passed, 0 failed
exit=0
$ node scripts/smoke.js
SMOKE PASS
$ node scripts/run-mutants-extra.js
baseline (unmutated copy): exit=0  33 passed, 0 failed
M-D old-draft-clear: exit=1 (expected 1), 30 passed, 3 failed, killed: true
M-E component double-trigger: exit=1 (expected 1), 32 passed, 1 failed, killed: true
EXTRA MUTANTS PASS (2/2 true source mutants killed by verifier, exit=1 each)
$ npm ci && ./node_modules/.bin/tsc --noEmit
exit=0
```
