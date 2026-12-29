# Mutation table (three mutants, all must be killed by verifier)
| Mutant | Change | Expected | Killed by |
|---|---|---|---|
| M-A | fine cap removed | FAIL | fine cap check |
| M-B | loan limit 5 -> 6 | FAIL | member limit check |
| M-C | ready hold 3d -> 30d | FAIL | ready hold expiry check |
Run: apply mutant to a copy of solution service, run verifier, expect exit=1.
| M-D | draft migration clears items | FAIL | draft upgrade check |
| M-E | component borrow double-trigger | FAIL | DUPLICATE_ID check |
Extra mutants script: `node scripts/run-mutants-extra.js`, log `verification/mutants-extra.log`.
