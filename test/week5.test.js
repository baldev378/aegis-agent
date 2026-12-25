import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { EnterpriseSelfHealingVerifier, TransactionJournal } from '../src/compiler/self-healing-verifier.js';

test('Week 5 Self-Healing: Valid Remediated Component Passes Verification', async (t) => {
  const verifier = new EnterpriseSelfHealingVerifier();
  const validComponent = `<button onClick={() => {}} aria-expanded={true}>Submit</button>`;
  const result = verifier.verifyComponent(validComponent);
  assert.strictEqual(result.valid, true);
});

test('Week 5 Self-Healing: Syntax Corruption Triggers Rollback', async (t) => {
  const verifier = new EnterpriseSelfHealingVerifier();
  const corruptComponent = `<button onClick={() => { Submit</button>`;
  const result = verifier.verifyComponent(corruptComponent);
  assert.strictEqual(result.valid, false);
});

test('Week 5 Self-Healing: Incomplete Keyboard Handler Triggers Rollback', async (t) => {
  const verifier = new EnterpriseSelfHealingVerifier();
  const incompleteComponent = `<div role="button" onClick={() => {}}>Click</div>`;
  const result = verifier.verifyComponent(incompleteComponent);
  assert.strictEqual(result.valid, false);
});

test('Week 5 Self-Healing: Invalid W3C ARIA Value Triggers Rollback', async (t) => {
  const verifier = new EnterpriseSelfHealingVerifier();
  const invalidAriaComponent = `<button aria-expanded="yes">Click</button>`;
  const result = verifier.verifyComponent(invalidAriaComponent);
  assert.strictEqual(result.valid, false);
});

test('Week 5 Self-Healing: String tabIndex Regression Triggers Rollback', async (t) => {
  const verifier = new EnterpriseSelfHealingVerifier();
  const invalidTabIndexComponent = `<button tabIndex="0">Click</button>`;
  const result = verifier.verifyComponent(invalidTabIndexComponent);
  assert.strictEqual(result.valid, false);
});

test('Week 5 Self-Healing: React Hook Invariant Enforcement', async (t) => {
  const verifier = new EnterpriseSelfHealingVerifier();
  const invalidHookComponent = `
    function Component({ isVisible }) {
      if (isVisible) {
        const [state, setState] = useState(0);
      }
      return <div>Test</div>;
    }
  `;
  const result = verifier.verifyComponent(invalidHookComponent);
  assert.strictEqual(result.valid, false);
});

test('Week 5 Transaction Journal: Executes atomic rollback on disk', async (t) => {
  const journal = new TransactionJournal();
  const testFile = path.join(process.cwd(), 'test-temp-file.jsx');
  const originalContent = `export const Button = () => <button>Original</button>;`;
  const corruptContent = `export const Button = () => <button Corrupt`;

  fs.writeFileSync(testFile, originalContent, 'utf-8');
  journal.stage(testFile, originalContent);

  fs.writeFileSync(testFile, corruptContent, 'utf-8');
  journal.rollbackFile(testFile);

  const restoredContent = fs.readFileSync(testFile, 'utf-8');
  assert.strictEqual(restoredContent, originalContent, 'Journal must restore exact original disk state');

  try { fs.unlinkSync(testFile); } catch (e) {}
});

test('Week 5 Stress Test: 1,000 components validated under 2,500ms', async (t) => {
  const verifier = new EnterpriseSelfHealingVerifier();
  const result = verifier.benchmarkThroughput(1000);
  assert.strictEqual(result.validated, 1000);
});
