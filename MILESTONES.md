# Milestones

All milestones were completed on 2026-12-29. Output links are
relative to this repository root; the published package is at
<https://github.com/x18007954790-jpg/wechat-library-refactor-migration>.

| # | Date | Milestone | Output |
|---|---|---|---|
| M1 | 2026-12-29 | Legacy inventory: v1 seed, monolith rules, flat drafts documented | [workspace/miniprogram/data/legacy-v1.json](workspace/miniprogram/data/legacy-v1.json), [workspace/miniprogram/legacy/legacyLending.js](workspace/miniprogram/legacy/legacyLending.js), [README.md](README.md) |
| M2 | 2026-12-29 | Shared service: domain rules + repository + lendingService API (TypeScript source, compiled JS entry) | [solution/miniprogram/domain/lendingRules.ts](solution/miniprogram/domain/lendingRules.ts), [solution/miniprogram/repositories/lendingRepository.ts](solution/miniprogram/repositories/lendingRepository.ts), [solution/miniprogram/services/lendingService.ts](solution/miniprogram/services/lendingService.ts) |
| M3 | 2026-12-29 | Components: book-card / loan-status split, wired via usingComponents, Borrow/Reserve/Return/Renew buttons fire triggerEvents | [solution/miniprogram/components/book-card/book-card.wxml](solution/miniprogram/components/book-card/book-card.wxml), [solution/miniprogram/components/loan-status/loan-status.wxml](solution/miniprogram/components/loan-status/loan-status.wxml), [solution/miniprogram/pages/booklist/booklist.wxml](solution/miniprogram/pages/booklist/booklist.wxml) |
| M4 | 2026-12-29 | Migration: v1 payload + draft v1->v2, first-wins dedupe (books/loans/drafts), BAD_VERSION guards | [solution/miniprogram/services/lendingService.ts](solution/miniprogram/services/lendingService.ts), [solution/miniprogram/repositories/lendingRepository.ts](solution/miniprogram/repositories/lendingRepository.ts), [solution/SOLUTION.md](solution/SOLUTION.md) |
| M5 | 2026-12-29 | Verification: service verifier (33 checks), structural verifier (7 checks), page smoke, true source mutants | [verifier/verify.js](verifier/verify.js), [verifier/verify-structure.js](verifier/verify-structure.js), [scripts/smoke.js](scripts/smoke.js), [scripts/run-mutants-extra.js](scripts/run-mutants-extra.js), [VERIFICATION.md](VERIFICATION.md), [MUTATIONS.md](MUTATIONS.md) |
| M6 | 2026-12-29 | Review-fix rounds: blind-spot assertions (renew/expireReady/migration/listLoans/listBooks/reserve/cancel-waiting, exportState deep copy, listReservations bookId filter, draft dedupe, addBook tags isolation), Public API contract, page closure | [README.md](README.md), [VERIFICATION.md](VERIFICATION.md), [BLIND-RUN.md](BLIND-RUN.md) |
