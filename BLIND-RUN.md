# Blind run / anti-cheating
- Verifier is black-box: only public API, fixed timestamps, generated
  fine model, alternative implementation must also pass (behaviour,
  not structure), incomplete refactor must fail.
- No network, no real data, fictional seed only; hard-coding check
  answers fails the generated-model and migration checks.
- Blind run: clean clone, `npm ci` (Node 20), run both verifiers.

## Blind-run record
- Timestamp: 2026-12-29T05:14:49Z (recorded at run time)
- Environment: Node v24.22.1, clean copy, npm ci, both verifiers + smoke.
- Commands: node verifier/verify.js solution/miniprogram/services/lendingService.js; node verifier/verify-structure.js; node scripts/smoke.js

## Blind-run record 2 (review-fix round 3)
- Timestamp: 2026-12-29T05:23:21Z (recorded at run time)
- Environment: Node v24.22.1 locally (package engines pin Node 20.x;
  `npm ci` warns EBADENGINE on v24 but installs locked
  typescript 5.6.3), no network use by the verifiers themselves.
- Commands and results:
  - `node verifier/verify.js workspace/miniprogram/services/lendingService.js` -> 0 passed, 29 failed, exit=1
  - `node verifier/verify.js solution/miniprogram/services/lendingService.js` -> 29 passed, 0 failed, exit=0
  - `node verifier/verify.js verifier/alternative-impl.js` -> 29 passed, 0 failed, exit=0
  - `node verifier/verify.js verifier/incomplete-fix.js` -> 1 passed, 28 failed, exit=1
  - `node verifier/verify-structure.js` -> 7 passed, 0 failed, exit=0
    (incl. component WXML reserve/return/renew buttons wired to
    triggerEvents, and no residual .d.ts under solution/)
  - `node scripts/smoke.js` -> SMOKE PASS
  - `node scripts/run-mutants-extra.js` -> baseline copy 29/29 exit=0;
    M-D true source mutant verifier exit=1 (27/29);
    M-E true source mutant verifier exit=1 (28/29);
    log in verification/mutants-extra.log
  - `npm ci` + `./node_modules/.bin/tsc --noEmit` -> exit=0
- Anti-cheating note: M-D/M-E mutate a copy of the graded source and
  are judged by the real verifier's exit code, not by assertions
  re-implemented in the mutant script. The cancel-waiting check uses
  a constructed available-copy state so unconditional-promote
  mutants cannot hide behind availableCopies === 0.
