import test from 'node:test';
import assert from 'node:assert/strict';
import { SelfHealingVerifier } from '../src/compiler/self-healing-verifier.js';

test('Week 5 Self-Healing: Valid Remediated Component Passes Verification Loop', () => {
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
  assert.equal(result.isValid, true, 'Clean remediated component must pass verification');
  assert.equal(result.reverted, false, 'Must not trigger rollback on valid code');
  assert.equal(result.error, null);
});

test('Week 5 Self-Healing: Syntax Corruption Triggers Rollback', () => {
  const verifier = new SelfHealingVerifier();
  // Intentionally corrupted JSX with missing closing bracket
  const brokenCode = `
    export const Corrupt = () => {
      return <div role="button" onClick={() => {}}>Unclosed tag;
    };
  `;

  const result = verifier.verifyComponent(brokenCode, 'Corrupt.tsx');
  assert.equal(result.isValid, false, 'Syntax corruption must fail verification');
  assert.equal(result.reverted, true, 'Corrupted file must trigger automatic rollback flag');
  assert.ok(result.error.includes('SYNTAX_CORRUPTION'), 'Error must specify syntax corruption');
});

test('Week 5 Self-Healing: Incomplete Keyboard Handler Triggers Rollback', () => {
  const verifier = new SelfHealingVerifier();
  // Incomplete: has role="button" but missing onKeyDown companion
  const incompleteCode = `
    export const Incomplete = () => {
      return <div role="button" tabIndex={0}>No Keyboard Listener</div>;
    };
  `;

  const result = verifier.verifyComponent(incompleteCode, 'Incomplete.tsx');
  assert.equal(result.isValid, false, 'role="button" without onKeyDown must be rejected');
  assert.equal(result.reverted, true, 'Incomplete accessibility fix must trigger rollback');
});
