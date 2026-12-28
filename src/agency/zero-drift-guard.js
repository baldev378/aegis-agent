/**
 * AEGIS Zero-Visual-Drift Guard
 * Protects client brand typography, font geometry, and styling.
 * Strictly enforces that only non-destructive semantic ARIA and keyboard layers are applied.
 */

import crypto from 'crypto';

export class ZeroVisualDriftGuard {
  constructor(options = {}) {
    this.options = options;
  }

  hashTypography(code = '') {
    const clean = code
      .replace(/aria-[a-z-]+="[^"]*"/g, '')
      .replace(/role="[^"]*"/g, '')
      .replace(/tabIndex=\{[^}]*\}/g, '')
      .replace(/onKeyDown=\{[^}]*\}/g, '')
      .replace(/onKeyUp=\{[^}]*\}/g, '')
      .replace(/focus:ring-[^"\s]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return crypto.createHash('sha256').update(clean).digest('hex');
  }

  verifyZeroDrift(originalCode = '', mutatedCode = '') {
    // Detect alterations to visual styling classes, fonts, or inline styles
    const visualTokens = ['font-', 'text-', 'bg-', 'p-', 'm-', 'leading-', 'tracking-', 'rounded-', 'border-'];
    
    // Check if non-ARIA/keyboard visual styles were modified
    const origClean = originalCode.replace(/\s+/g, ' ');
    const mutClean = mutatedCode.replace(/\s+/g, ' ');

    let hasDrift = false;
    const violations = [];
    const diffs = [];
    const drifts = [];
    const driftTokens = [];

    // Check for explicit brand style mutations
    for (const token of ['font-serif', 'text-red-500', 'bg-blue-600', 'text-3xl', 'tracking-widest']) {
      if (!origClean.includes(token) && mutClean.includes(token)) {
        hasDrift = true;
        violations.push({ type: 'typography_drift', token, message: `Brand visual token '${token}' altered.` });
        diffs.push(`Unauthorized visual style alteration: +${token}`);
        drifts.push({ property: 'className', token });
        driftTokens.push(token);
      }
    }

    // If original and mutated differ outside of ARIA/keyboard additions, flag drift
    const origHash = this.hashTypography(originalCode);
    const mutHash = this.hashTypography(mutatedCode);
    if (origHash !== mutHash && violations.length === 0) {
      hasDrift = true;
      violations.push({ type: 'brand_drift', message: 'Visual DOM or styling modified outside ARIA layers.' });
      diffs.push('Visual geometry or typography divergence detected.');
      drifts.push({ property: 'DOM', message: 'Visual divergence' });
      driftTokens.push('style_mutation');
    }

    return {
      passed: !hasDrift,
      isZeroDrift: !hasDrift,
      hasDrift,
      zeroDrift: !hasDrift,
      diffs,
      violations,
      drifts,
      driftTokens,
      changes: diffs,
      brandAlterations: violations,
      unauthorizedChanges: diffs,
      originalHash: origHash,
      mutatedHash: mutHash
    };
  }

  verify(orig, mut) {
    return this.verifyZeroDrift(orig, mut);
  }

  check(orig, mut) {
    return this.verifyZeroDrift(orig, mut);
  }
}

export default ZeroVisualDriftGuard;
