'use strict';
// Extra mutants M-D/M-E as TRUE source mutants: each mutant is applied
// to a fresh copy of solution/miniprogram/ (the exact source the
// verifier grades), then the real verifier is run against the mutated
// copy and must exit 1. No hand-built mutant objects, no re-implemented
// assertions: if the verifier cannot kill the mutant, this script fails.
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const verifier = path.join(root, 'verifier', 'verify.js');
const sourceTree = path.join(root, 'solution', 'miniprogram');

const MUTANTS = [
  {
    id: 'M-D',
    title: 'old-draft-clear (v1 draft migration drops all items)',
    file: 'repositories/lendingRepository.js',
    find: "const items = ids.map((bookId, i) => ({ bookId, note: (notes[i] || '').trim() }));",
    replace: 'const items = []; // MUTANT M-D: old draft items cleared',
    describe: 'const items = ids.map(...)  ->  const items = []',
  },
  {
    id: 'M-E',
    title: 'component double-trigger (duplicate-loan guard removed, ' +
      'a double-fired borrow creates a second loan with the same id)',
    file: 'services/lendingService.js',
    find: "            if (s.loans.some(l => l.id === id))\n" +
          "                fail('DUPLICATE_ID');",
    replace: '            // MUTANT M-E: duplicate-loan guard removed',
    describe: "borrow(): if (s.loans.some(l => l.id === id)) fail('DUPLICATE_ID')  ->  (removed)",
  },
];

function runVerifier(servicePath) {
  const r = spawnSync(process.execPath, [verifier, servicePath],
    { encoding: 'utf8' });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

function freshCopy() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lending-mutant-'));
  const tree = path.join(tmp, 'miniprogram');
  fs.cpSync(sourceTree, tree, { recursive: true });
  return { tmp, tree, service: path.join(tree, 'services', 'lendingService.js') };
}

// Baseline: the unmutated copy must pass, proving the copy itself is
// the graded source and any failure below is caused by the mutation.
{
  const { tmp, service } = freshCopy();
  try {
    const r = runVerifier(service);
    const summary = r.out.trim().split('\n').pop();
    console.log('baseline (unmutated copy): exit=' + r.status + '  ' + summary);
    assert.strictEqual(r.status, 0, 'unmutated copy must pass the verifier');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

let killed = 0;
for (const m of MUTANTS) {
  const { tmp, tree, service } = freshCopy();
  try {
    const target = path.join(tree, m.file);
    const before = fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n');
    assert.strictEqual(before.split(m.find).length - 1, 1,
      m.id + ': mutation anchor must occur exactly once in ' + m.file);
    fs.writeFileSync(target, before.replace(m.find, m.replace));

    const r = runVerifier(service);
    const lines = r.out.trim().split('\n');
    console.log('');
    console.log(m.id + ' ' + m.title);
    console.log('  mutate copy of solution/miniprogram/' + m.file + ': ' + m.describe);
    console.log('  command: node verifier/verify.js <tmp>/miniprogram/services/lendingService.js');
    console.log('  exit=' + r.status + ' (expected 1)');
    for (const line of lines.filter(l => l.startsWith('FAIL ')))
      console.log('  ' + line);
    console.log('  ' + lines[lines.length - 1]);
    assert.strictEqual(r.status, 1, m.id + ' mutant survived: verifier exit=' + r.status);
    killed++;
    console.log('  ' + m.id + ' killed: true');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

console.log('');
console.log('EXTRA MUTANTS PASS (' + killed + '/' + MUTANTS.length +
  ' true source mutants killed by verifier, exit=1 each)');
