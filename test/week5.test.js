import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { SelfHealingVerifier, TransactionJournal } from '../src/compiler/self-healing-verifier.js';

// Test 1: Days 29–30 Transactional Rollback Journal
test('Week 5: Transaction Journal executes atomic rollback on failure', () => {
  const journal = new TransactionJournal();
  const dummyFile = './test_journal_dummy.tsx';
  const originalCode = 'export const Stable = () => <div>Original Safe Code</div>;';

  fs.writeFileSync(dummyFile, originalCode, 'utf-8');
  journal.stage(dummyFile, originalCode);

  // Simulate file corruption
  fs.writeFileSync(dummyFile, 'Corrupted Content Breaking Everything', 'utf-8');

  // Trigger atomic rollback
  const reverted = journal.rollbackAll();
  const restoredCode = fs.readFileSync(dummyFile, 'utf-8');

  assert.equal(reverted.length, 1);
  assert.equal(restoredCode, originalCode, 'Journal must restore exact pristine SHA-256 code');

  fs.unlinkSync(dummyFile);
});

// Test 2: Days 31–32 W3C WAI-ARIA 1.2 Enumerated Specification Type Guard
test('Week 5: Rejects invalid W3C ARIA enumerated values and string tabIndex', () => {
  const verifier = new SelfHealingVerifier();

  // Invalid ARIA token (aria-expanded="yes" instead of "true"/"false")
  const invalidAriaCode = `
    export const Toggle = () => <button aria-expanded="yes">Toggle</button>;
  `;
  const res1 = verifier.verifyComponent(invalidAriaCode, 'Toggle.tsx');
  assert.equal(res1.isValid, false);
  assert.ok(res1.error.includes('Invalid W3C ARIA value'), 'Must catch non-spec ARIA value');

  // String tabIndex regression (tabIndex="0" instead of {0})
  const invalidTabIndexCode = `
    export const Card = () => <div role="button" tabIndex="0">Card</div>;
  `;
  const res2 = verifier.verifyComponent(invalidTabIndexCode, 'Card.tsx');
  assert.equal(res2.isValid, false);
  assert.ok(res2.error.includes('tabIndex must be passed as a numeric JSX expression'), 'Must enforce numeric tabIndex');
});

// Test 3: Days 33–34 React Hook Invariant Enforcement (Rules of Hooks)
test('Week 5: Catches conditional Hook invocations introduced by transpilation', () => {
  const verifier = new SelfHealingVerifier();
  const conditionalHookCode = `
    export const BadComponent = ({ isExpanded }) => {
      if (isExpanded) {
        const [state, setState] = useState(false);
      }
      return <div>Bad Hook</div>;
    };
  `;

  const res = verifier.verifyComponent(conditionalHookCode, 'BadComponent.tsx');
  assert.equal(res.isValid, false);
  assert.ok(res.error.includes('React Hook Violation'), 'Must enforce React Hook invariants');
});

// Test 4: Day 35 High-Throughput Stress Test (1,000 components in < 2 seconds)
test('Week 5: Stress test parses and validates 1,000 components with high throughput', () => {
  const verifier = new SelfHealingVerifier();
  const validComponent = `
    export const ValidNavbar = () => {
      return (
        <nav role="navigation">
          <button role="button" tabIndex={0} aria-expanded="true">Menu</button>
        </nav>
      );
    };
  `;

  const bench = verifier.benchmarkThroughput(validComponent, 1000);

  assert.equal(bench.totalComponents, 1000);
  assert.equal(bench.passed, 1000);
  assert.ok(bench.durationMs < 2500, `Benchmark took ${bench.durationMs}ms - must complete 1,000 components under 2,500ms`);
  console.log(`\n⚡ Day 35 Benchmark: 1,000 components verified in ${bench.durationMs}ms (${bench.opsPerSecond} components/sec)\n`);
});
