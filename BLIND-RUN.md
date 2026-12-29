# Blind run / anti-cheating
- Verifier is black-box: only public API, fixed timestamps, generated
  fine model, alternative implementation must also pass (behaviour,
  not structure), incomplete refactor must fail.
- No network, no real data, fictional seed only; hard-coding check
  answers fails the generated-model and migration checks.
- Blind run: clean clone, `npm ci` (Node 20), run both verifiers.
