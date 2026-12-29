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
