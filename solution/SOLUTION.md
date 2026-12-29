# Reference solution notes

Refactor mapping from the bid commitment:
- Book-list page split into components: `components/book-card`
  (title/availability/borrow action) and `components/loan-status`,
  page keeps rendering only.
- Shared lending rules service: `domain/lendingRules.js` (pure rules)
  + `services/lendingService.js` (single entry point for all pages),
  state shape/copying in `repositories/lendingRepository.js`.
- Borrow-draft format upgrade: v1 flat draft (comma-joined bookIds,
  pipe-joined notes, ISO `updated`) migrates to v2 structured draft
  (`items[]`, `tags[]`, millisecond `updatedAt`, `schemaVersion: 2`)
  via `migrateDraft`, also applied inside `migrateLegacyData` and
  `saveDraft`.
