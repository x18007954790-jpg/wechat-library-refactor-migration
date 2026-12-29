# WeChat Mini Program Refactor & Migration: Book Lending

## Task description

You maintain a fictional book-lending WeChat mini program
(`workspace/miniprogram/`). The book-list page is a monolith:
rendering, lending rules and borrow-draft handling all live in the
page, backed by `legacy/legacyLending.js` mutable arrays with
ISO-string timestamps and comma-joined draft fields (schema **v1**).

**Refactor and migrate** it, without losing existing business data,
along the three committed axes:

1. **Book-list page split into components** — `book-card`
   (title / availability / borrow action) and `loan-status`
   components; the page keeps rendering only.
2. **Shared lending-rules service** — pure rules in
   `miniprogram/domain/lendingRules.js`, state shape/copying in
   `miniprogram/repositories/lendingRepository.js`, and one shared
   entry point `miniprogram/services/lendingService.js` used by
   every page instead of the legacy monolith.
3. **Borrow-draft format upgrade** — v1 flat drafts
   (`bookIds:"b1,b2"`, `notes:"n1|n2"`, `tags:"t1,t2"`,
   `updated:"ISO"`) migrate to v2 structured drafts
   (`items:[{bookId,note}]`, `tags:[...]`, `updatedAt` in ms,
   `schemaVersion:2`).

This is a refactor/migration task (behaviour preserved, structure
and data format upgraded), not a lending-rule change.

The graded surface is the service module's public API (pure JS,
caller-passed millisecond timestamps, headless-testable):

```js
const { createLendingSystem, migrateLegacyData, migrateDraft,
        serializeState, deserializeState, DAY } =
  require('./miniprogram/services/lendingService');
```

`createLendingSystem(state?)` returns `addBook`, `addMember`,
`availableCopies`, `borrow`, `returnBook`, `renew`, `reserve`,
`cancelReservation`, `expireReady`, `saveDraft`, `getDraft`,
`getLoan`, `listLoans`, `listReservations`, `isBlocked`,
`exportState`, `listBooks`. Objects handed out are copies. Errors are `Error`
objects with a `.code`.

## Public API contract

All timestamps are caller-passed milliseconds since epoch. Returned
objects are deep copies; mutating them never affects internal state.
Errors are `Error` instances with a string `.code`.

| Function | Input | Returns | Error codes |
|---|---|---|---|
| `createLendingSystem(state?)` | optional v2 state | system object | `BAD_VERSION` |
| `addBook({id,title?,author?,tags?,copiesTotal})` | book | Book copy | `DUPLICATE_ID` |
| `addMember({id,level?})` | member | Member copy | `DUPLICATE_ID` |
| `listBooks()` | — | Book[] copies, insertion order | — |
| `availableCopies(bookId)` | string | number | `BOOK_NOT_FOUND` |
| `borrow({id,bookId,memberId,now})` | loan request | Loan copy (dueAt=now+21d) | `BOOK_NOT_FOUND`,`MEMBER_NOT_FOUND`,`DUPLICATE_ID`,`MEMBER_BLOCKED`,`LOAN_LIMIT`,`NO_COPIES` |
| `returnBook(loanId,now)` | string, ms | Loan copy with fineCents | `LOAN_NOT_FOUND`,`BAD_STATUS` |
| `renew(loanId,now)` | string, ms | Loan copy (dueAt+14d) | `LOAN_NOT_FOUND`,`BAD_STATUS`,`OVERDUE`,`RENEWAL_LIMIT`,`RESERVED` (own reservation ignored) |
| `reserve({id,bookId,memberId,now})` | reservation | Reservation copy (waiting) | `BOOK_NOT_FOUND`,`MEMBER_NOT_FOUND`,`DUPLICATE_ID`,`DUPLICATE_RESERVATION`,`COPIES_AVAILABLE` |
| `cancelReservation(id,now)` | string, ms | Reservation copy | `RESERVATION_NOT_FOUND`,`BAD_STATUS` |
| `expireReady(now)` | ms | string[] expired ids (strictly after readyUntil) | — |
| `saveDraft(draft)` | v1 or v2 draft | v2 Draft copy | `BAD_DRAFT` |
| `getDraft(id)` / `getLoan(id)` | string | copy or `null` | — |
| `listLoans({memberId?,bookId?,status?}?)` | filter | Loan[] by borrowedAt, then creation | — |
| `listReservations(bookId?)` | optional string | Reservation[] by creation | — |
| `isBlocked(memberId,now)` | string, ms | boolean | `MEMBER_NOT_FOUND` |
| `exportState()` | — | v2 state copy | — |
| `migrateLegacyData(v1)` | v1 payload | v2 state (first-wins dedupe, renewals preserved) | `BAD_VERSION` |
| `migrateDraft(draft)` | v1/v2 draft | v2 draft | `BAD_DRAFT` |
| `serializeState(state)` | v2 state | JSON string | `BAD_VERSION` |
| `deserializeState(text)` | JSON string | v2 state | `BAD_VERSION` |
| `DAY` | — | 86400000 | — |


### Lending rules (preserved + formalised)

- Loan period **21 days**; at most **5** active loans per member
  (`LOAN_LIMIT`); no available copy rejects `NO_COPIES`.
- A member with any active overdue loan is blocked
  (`MEMBER_BLOCKED`, `isBlocked`) until it is returned; exactly at
  the due moment is not overdue.
- Overdue fine on return: **50 cents per started day**, capped at
  **2000 cents**.
- Renewal: **+14 days**, at most **2**, never when overdue
  (`OVERDUE`), never while another member's reservation is queued
  or ready (`RESERVED`), beyond the limit `RENEWAL_LIMIT`.
- Reservation only when no copy is available
  (`COPIES_AVAILABLE` otherwise; duplicate queue entry
  `DUPLICATE_RESERVATION`). On return, the first waiting
  reservation becomes a **ready hold for 3 days**; the held copy is
  unavailable to others, the holder borrows through the hold.
  Expired/cancelled ready holds promote the next in queue.
- Unknown book/member/loan/reservation and duplicate ids reject
  `BOOK_NOT_FOUND` / `MEMBER_NOT_FOUND` / `LOAN_NOT_FOUND` /
  `RESERVATION_NOT_FOUND` / `DUPLICATE_ID`; wrong-status
  transitions reject `BAD_STATUS`.

### Migration

`migrateLegacyData(v1)` converts the whole v1 payload (books with
comma-joined tags, loans with ISO `borrowed`/`returned`, flat
drafts) to v2 state: millisecond timestamps, recomputed due dates
and fines, upgraded drafts (items pointing at unknown books are
dropped). Orphan, duplicate and malformed rows are dropped, ids
and loan order preserved. Non-v1 input rejects `BAD_VERSION`.
`serializeState`/`deserializeState` round-trip v2 state and reject
anything else with `BAD_VERSION`. `saveDraft` accepts either draft
format and always stores v2.

## Verification

```
npm ci                                                                    # Node 20.x, installs locked typescript 5.6.3
node verifier/verify.js workspace/miniprogram/services/lendingService.js  # stub: must FAIL (0/29, exit=1)
node verifier/verify.js solution/miniprogram/services/lendingService.js   # reference: must PASS (29/29, exit=0)
node verifier/verify.js verifier/alternative-impl.js                      # alternative: must PASS (29/29, exit=0)
node verifier/verify.js verifier/incomplete-fix.js                        # incomplete: must FAIL (1/29, exit=1)
node verifier/verify-structure.js                                         # structure: must PASS (7/7, exit=0)
node scripts/smoke.js                                                     # page smoke (mock wx/Page): SMOKE PASS
node scripts/run-mutants-extra.js                                         # true source mutants M-D/M-E: verifier exit=1 each
./node_modules/.bin/tsc --noEmit                                          # typecheck all solution .ts/.js: exit=0
```

`verify-structure.js` also asserts the component WXML buttons
(book-card Borrow/Reserve, loan-status Return/Renew) are wired to the
`borrow`/`reserve`/`return`/`renew` `triggerEvent`s the pages listen
for, and that no residual `.d.ts` files remain under `solution/`.
`run-mutants-extra.js` mutates a fresh copy of `solution/miniprogram/`
and runs the real verifier against it (log:
`verification/mutants-extra.log`); see `MUTATIONS.md`.

See `VERIFICATION.md` for the recorded real output and
`SOURCES.md` for provenance/licence.
