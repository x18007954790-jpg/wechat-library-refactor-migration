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
`exportState`. Objects handed out are copies. Errors are `Error`
objects with a `.code`.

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
node verifier/verify.js workspace/miniprogram/services/lendingService.js  # stub: must FAIL
node verifier/verify.js solution/miniprogram/services/lendingService.js   # reference: must PASS
node verifier/verify.js verifier/alternative-impl.js                      # alternative: must PASS
node verifier/verify.js verifier/incomplete-fix.js                        # incomplete: must FAIL
```

See `VERIFICATION.md` for the recorded real output and
`SOURCES.md` for provenance/licence.
