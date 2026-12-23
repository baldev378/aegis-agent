import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { SelfHealingVerifier, TransactionJournal } from '../src/compiler/self-healing-verifier.js';

test('Week 5 Self-Healing: Valid Remediated Component Passes Verification', () => {
  const verifier = new SelfHealingVerifier();
  const validCode = `
    export const SafeButton = () => {
      return (
        <button role="button" tabIndex={0} onKeyDown={(e) => {}} aria-label="Submit">
          Click Me
        </button>
      );
    };
  `;

  const result = verifier.verifyComponent(validCode, 'SafeButton.tsx');
  assert.equal(result.isValid, true);
  assert.equal(result.reverted, false);
  assert.equal(result.error, null);
});

test('Week 5 Self-Healing: Syntax Corruption Triggers Rollback', () => {
  const verifier = new SelfHealingVerifier();
  const brokenCode = `
    export const Corrupt = () => {
      return <div role="button" onClick={() => {}}>Unclosed tag;
    };
  `;

  const result = verifier.verifyComponent(brokenCode, 'Corrupt.tsx');
  assert.equal(result.isValid, false);
  assert.equal(result.reverted, true);
  assert.ok(result.error.includes('Syntax corruption detected'));
});

test('Week 5 Self-Healing: Incomplete Keyboard Handler Triggers Rollback', () => {
  const verifier = new SelfHealingVerifier();
  const incompleteCode = `
    export const Incomplete = () => {
      return <div role="button" tabIndex={0}>No Keyboard Listener</div>;
    };
  `;

  const result = verifier.verifyComponent(incompleteCode, 'Incomplete.tsx');
  assert.equal(result.isValid, false);
  assert.equal(result.reverted, true);
  assert.ok(result.error.includes('role="button" without onKeyDown must be rejected'));
});

test('Week 5 Self-Healing: Invalid W3C ARIA Value Triggers Rollback', () => {
  const verifier = new SelfHealingVerifier();
  const invalidAriaCode = `
    export const Toggle = () => <button role="button" tabIndex={0} onKeyDown={(e) => {}} aria-expanded="yes">Toggle</button>;
  `;

  const result = verifier.verifyComponent(invalidAriaCode, 'Toggle.tsx');
  assert.equal(result.isValid, false);
  assert.equal(result.reverted, true);
  assert.ok(result.error.includes('Invalid W3C ARIA value'));
});

test('Week 5 Self-Healing: String tabIndex Regression Triggers Rollback', () => {
  const verifier = new SelfHealingVerifier();
  const invalidTabIndexCode = `
    export const Card = () => <div role="button" tabIndex="0" onKeyDown={(e) => {}}>Card</div>;
  `;

  const result = verifier.verifyComponent(invalidTabIndexCode, 'Card.tsx');
  assert.equal(result.isValid, false);
  assert.equal(result.reverted, true);
  assert.ok(result.error.includes('tabIndex must be passed as a numeric JSX expression'));
});

test('Week 5 Self-Healing: React Hook Invariant Enforcement', () => {
  const verifier = new SelfHealingVerifier();
  const badHookCode = `
    export const Bad = ({ open }) => {
      if (open) {
        const [x, setX] = useState(0);
      }
      return <div>Test</div>;
    };
  `;

  const result = verifier.verifyComponent(badHookCode, 'Bad.tsx');
  assert.equal(result.isValid, false);
  assert.equal(result.reverted, true);
  assert.ok(result.error.includes('React Hook Violation'));
});

test('Week 5 Transaction Journal: Executes atomic rollback on disk', () => {
  const journal = new TransactionJournal();
  const dummyFile = './test_journal_dummy.tsx';
  const originalCode = 'export const Safe = () => <div>Safe</div>;';

  fs.writeFileSync(dummyFile, originalCode, 'utf-8');
  journal.stage(dummyFile, originalCode);

  fs.writeFileSync(dummyFile, 'Corrupted Content', 'utf-8');

  const reverted = journal.rollbackAll();
  const restoredCode = fs.readFileSync(dummyFile, 'utf-8');

  assert.equal(reverted.length, 1);
  assert.equal(restoredCode, originalCode);

  fs.unlinkSync(dummyFile);
});

test('Week 5 Stress Test: 1,000 components validated under 2,500ms', () => {
  const verifier = new SelfHealingVerifier();
  const validComponent = `
    export const ValidNavbar = () => {
      return (
        <nav role="navigation">
          <button role="button" tabIndex={0} onKeyDown={(e) => {}} aria-expanded="true">Menu</button>
        </nav>
      );
    };
  `;

  const bench = verifier.benchmarkThroughput(validComponent, 1000);
  assert.equal(bench.totalComponents, 1000);
  assert.equal(bench.passed, 1000);
  assert.ok(bench.durationMs < 2500);
});
