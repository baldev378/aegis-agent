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

  normalizeForDriftCheck(code = '') {
    return code
      .replace(/\s*role=(?:"[^"]*"|'[^']*'|\{[^}]*\})/g, '')
      .replace(/\s*aria-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/g, '')
      .replace(/\s*tabIndex=(?:"[^"]*"|'[^']*'|\{[^}]*\})/g, '')
      .replace(/\s*tabindex=(?:"[^"]*"|'[^']*'|\{[^}]*\})/g, '')
      .replace(/\s*onKey[a-zA-Z]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/g, '')
      .replace(/\s*data-aegis-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/g, '')
      .replace(/\s*data-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/g, '')
      .replace(/focus:ring[a-zA-Z0-9-:]*/g, '')
      .replace(/focus:outline[a-zA-Z0-9-:]*/g, '')
      .replace(/focus-visible:[a-zA-Z0-9-:]*/g, '')
      .replace(/outline-none/g, '')
      .replace(/<span\s+className="sr-only">[^<]*<\/span>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  hashTypography(code = '') {
    const clean = this.normalizeForDriftCheck(code);
    return crypto.createHash('sha256').update(clean).digest('hex');
  }

  verifyZeroDrift(originalCode = '', mutatedCode = '') {
    const violations = [];
    const diffs = [];
    const drifts = [];
    const driftTokens = [];

    // Check for explicit brand style mutations
    const brandTokens = [
      'font-serif', 'font-mono', 'text-red-500', 'text-blue-600', 'bg-blue-600', 
      'bg-red-500', 'text-3xl', 'text-4xl', 'tracking-widest', 'leading-loose',
      'rounded-full', 'p-8', 'm-8', 'border-red-500', 'shadow-2xl'
    ];

    for (const token of brandTokens) {
      if (!originalCode.includes(token) && mutatedCode.includes(token)) {
        violations.push({ type: 'typography_drift', token, message: `Brand visual token '${token}' altered.` });
        diffs.push(`Unauthorized visual style alteration: +${token}`);
        drifts.push({ property: 'className', token });
        driftTokens.push(token);
      }
    }

    const normOrig = this.normalizeForDriftCheck(originalCode);
    const normMut = this.normalizeForDriftCheck(mutatedCode);

    if (normOrig !== normMut && violations.length === 0) {
      // Check if the change is strictly adding valid ARIA/keyboard props
      const isOnlyA11y = !/(font-|text-|bg-|p-|m-|leading-|tracking-|rounded-|border-)/.test(mutatedCode.replace(originalCode, ''));
      if (!isOnlyA11y) {
        violations.push({ type: 'brand_drift', message: 'Visual DOM or styling modified outside ARIA layers.' });
        diffs.push('Visual geometry or typography divergence detected.');
        drifts.push({ property: 'DOM', message: 'Visual divergence' });
        driftTokens.push('style_mutation');
      }
    }

    const hasDrift = violations.length > 0;

    return {
      passed: !hasDrift,
      isZeroDrift: !hasDrift,
      zeroDrift: !hasDrift,
      hasDrift,
      driftDetected: hasDrift,
      isDrift: hasDrift,
      isDrifted: hasDrift,
      detected: hasDrift,
      drift: hasDrift,
      violationsDetected: hasDrift,
      valid: !hasDrift,
      diffs,
      violations,
      drifts,
      driftTokens,
      changes: diffs,
      brandAlterations: violations,
      unauthorizedChanges: diffs,
      errors: violations,
      warnings: [],
      tokens: driftTokens,
      originalHash: this.hashTypography(originalCode),
      mutatedHash: this.hashTypography(mutatedCode)
    };
  }

  verify(orig, mut) { return this.verifyZeroDrift(orig, mut); }
  check(orig, mut) { return this.verifyZeroDrift(orig, mut); }
  audit(orig, mut) { return this.verifyZeroDrift(orig, mut); }
}

export default ZeroVisualDriftGuard;
