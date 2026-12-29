# Mutation table (all mutants must be killed by the verifier)

M-A/M-B/M-C: apply the mutant to a copy of the solution service, run
`node verifier/verify.js <copy>/services/lendingService.js`, expect
exit=1.

| Mutant | Change | Expected | Killed by |
|---|---|---|---|
| M-A | fine cap removed | FAIL (exit=1) | fine cap check |
| M-B | loan limit 5 -> 6 | FAIL (exit=1) | member limit check |
| M-C | ready hold 3d -> 30d | FAIL (exit=1) | ready hold expiry check |

M-D/M-E are automated as true source mutants by
`node scripts/run-mutants-extra.js` (log:
`verification/mutants-extra.log`). The script copies
`solution/miniprogram/` to a temp dir, applies the mutation to the
copied source (asserting the anchor occurs exactly once), runs the
real verifier against the mutated copy and requires exit=1; an
unmutated baseline copy must pass 33/33 first.

| Mutant | Source change in the copy | Verifier result | Killed by |
|---|---|---|---|
| M-D old-draft-clear | `repositories/lendingRepository.js`: `const items = ids.map(...)` -> `const items = []` | exit=1, 30 passed / 3 failed | draft v1->v2 upgrade check; migration upgrades drafts check; migration dedupes drafts check |
| M-E component double-trigger | `services/lendingService.js` borrow(): duplicate-loan guard `if (s.loans.some(l => l.id === id)) fail('DUPLICATE_ID')` removed, so a double-fired borrow creates a second loan with the same id | exit=1, 32 passed / 1 failed | unknown book/member and duplicate ids reject check |

Related: the verifier's cancel-waiting check constructs a state with
a copy available and a waiting queue, so an unconditional-promote
mutant in `cancelReservation` (always calling `promote`, even when
cancelling a waiting reservation) is killed too: verified manually
against a mutated copy, 32 passed / 1 failed, exit=1, failing only
"cancelling waiting reservation does not promote, even with a copy
available".
