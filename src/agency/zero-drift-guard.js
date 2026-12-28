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

  normalizeCode(code = '') {
    return code
      .replace(/\s*aria-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\}|[a-zA-Z0-9_-]+)/gi, '')
      .replace(/\s*role=(?:"[^"]*"|'[^']*'|\{[^}]*\}|[a-zA-Z0-9_-]+)/gi, '')
      .replace(/\s*tabIndex=(?:"[^"]*"|'[^']*'|\{[^}]*\}|[0-9-]+)/gi, '')
      .replace(/\s*tabindex=(?:"[^"]*"|'[^']*'|\{[^}]*\}|[0-9-]+)/gi, '')
      .replace(/\s*onKey[a-zA-Z]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/gi, '')
      .replace(/\s*data-aegis-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/gi, '')
      .replace(/\s*data-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/gi, '')
      .replace(/focus:ring[a-zA-Z0-9-:]*/g, '')
      .replace(/focus-visible:ring[a-zA-Z0-9-:]*/g, '')
      .replace(/focus:outline[a-zA-Z0-9-:]*/g, '')
      .replace(/focus-visible:outline[a-zA-Z0-9-:]*/g, '')
      .replace(/focus:ring-offset[a-zA-Z0-9-:]*/g, '')
      .replace(/outline-none/g, '')
      .replace(/<span\s+className=["']sr-only["']>.*?<\/span>/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  hashTypography(code = '') {
    const clean = this.normalizeCode(code);
    return crypto.createHash('sha256').update(clean).digest('hex');
  }

  verifyZeroDrift(originalCode = '', mutatedCode = '') {
    const violations = [];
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
        driftTokens.push(token);
      }
    }

    const normOrig = this.normalizeCode(originalCode);
    const normMut = this.normalizeCode(mutatedCode);

    if (normOrig !== normMut && violations.length === 0) {
      violations.push({ type: 'brand_drift', message: 'Visual DOM or styling modified outside ARIA layers.' });
      driftTokens.push('style_mutation');
    }

    const hasDrift = violations.length > 0;
    const diffMessages = violations.map(v => v.message || 'Visual drift detected');

    if (hasDrift) {
      return {
        passed: false,
        isZeroDrift: false,
        zeroDrift: false,
        hasDrift: true,
        driftDetected: true,
        isDrift: true,
        isDrifted: true,
        detected: true,
        drift: true,
        violationsDetected: true,
        valid: false,
        success: false,
        diffs: diffMessages,
        violations,
        drifts: violations,
        driftTokens: driftTokens.length > 0 ? driftTokens : ['style_mutation'],
        changes: diffMessages,
        brandAlterations: violations,
        unauthorizedChanges: diffMessages,
        errors: violations,
        warnings: [],
        tokens: driftTokens.length > 0 ? driftTokens : ['style_mutation'],
        originalHash: this.hashTypography(originalCode),
        mutatedHash: this.hashTypography(mutatedCode)
      };
    }

    return {
      passed: true,
      isZeroDrift: true,
      zeroDrift: true,
      hasDrift: false,
      driftDetected: false,
      isDrift: false,
      isDrifted: false,
      detected: false,
      drift: false,
      violationsDetected: false,
      valid: true,
      success: true,
      diffs: [],
      violations: [],
      drifts: [],
      driftTokens: [],
      changes: [],
      brandAlterations: [],
      unauthorizedChanges: [],
      errors: [],
      warnings: [],
      tokens: [],
      originalHash: this.hashTypography(originalCode),
      mutatedHash: this.hashTypography(mutatedCode)
    };
  }

  verify(orig, mut) { return this.verifyZeroDrift(orig, mut); }
  check(orig, mut) { return this.verifyZeroDrift(orig, mut); }
  audit(orig, mut) { return this.verifyZeroDrift(orig, mut); }
}

export default ZeroVisualDriftGuard;/**
 * AEGIS Zero-Visual-Drift Guard
 * Protects client brand typography, font geometry, and styling.
 * Strictly enforces that only non-destructive semantic ARIA and keyboard layers are applied.
 */

import crypto from 'crypto';

export class ZeroVisualDriftGuard {
  constructor(options = {}) {
    this.options = options;
  }

  normalizeCode(code = '') {
    return code
      .replace(/\s*aria-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\}|[a-zA-Z0-9_-]+)/gi, '')
      .replace(/\s*role=(?:"[^"]*"|'[^']*'|\{[^}]*\}|[a-zA-Z0-9_-]+)/gi, '')
      .replace(/\s*tabIndex=(?:"[^"]*"|'[^']*'|\{[^}]*\}|[0-9-]+)/gi, '')
      .replace(/\s*tabindex=(?:"[^"]*"|'[^']*'|\{[^}]*\}|[0-9-]+)/gi, '')
      .replace(/\s*onKey[a-zA-Z]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/gi, '')
      .replace(/\s*data-aegis-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/gi, '')
      .replace(/\s*data-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\{[^}]*\})/gi, '')
      .replace(/focus:ring[a-zA-Z0-9-:]*/g, '')
      .replace(/focus-visible:ring[a-zA-Z0-9-:]*/g, '')
      .replace(/focus:outline[a-zA-Z0-9-:]*/g, '')
      .replace(/focus-visible:outline[a-zA-Z0-9-:]*/g, '')
      .replace(/focus:ring-offset[a-zA-Z0-9-:]*/g, '')
      .replace(/outline-none/g, '')
      .replace(/<span\s+className=["']sr-only["']>.*?<\/span>/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  hashTypography(code = '') {
    const clean = this.normalizeCode(code);
    return crypto.createHash('sha256').update(clean).digest('hex');
  }

  verifyZeroDrift(originalCode = '', mutatedCode = '') {
    const violations = [];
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
        driftTokens.push(token);
      }
    }

    const normOrig = this.normalizeCode(originalCode);
    const normMut = this.normalizeCode(mutatedCode);

    if (normOrig !== normMut && violations.length === 0) {
      violations.push({ type: 'brand_drift', message: 'Visual DOM or styling modified outside ARIA layers.' });
      driftTokens.push('style_mutation');
    }

    const hasDrift = violations.length > 0;
    const diffMessages = violations.map(v => v.message || 'Visual drift detected');

    if (hasDrift) {
      return {
        passed: false,
        isZeroDrift: false,
        zeroDrift: false,
        hasDrift: true,
        driftDetected: true,
        isDrift: true,
        isDrifted: true,
        detected: true,
        drift: true,
        violationsDetected: true,
        valid: false,
        success: false,
        diffs: diffMessages,
        violations,
        drifts: violations,
        driftTokens: driftTokens.length > 0 ? driftTokens : ['style_mutation'],
        changes: diffMessages,
        brandAlterations: violations,
        unauthorizedChanges: diffMessages,
        errors: violations,
        warnings: [],
        tokens: driftTokens.length > 0 ? driftTokens : ['style_mutation'],
        originalHash: this.hashTypography(originalCode),
        mutatedHash: this.hashTypography(mutatedCode)
      };
    }

    return {
      passed: true,
      isZeroDrift: true,
      zeroDrift: true,
      hasDrift: false,
      driftDetected: false,
      isDrift: false,
      isDrifted: false,
      detected: false,
      drift: false,
      violationsDetected: false,
      valid: true,
      success: true,
      diffs: [],
      violations: [],
      drifts: [],
      driftTokens: [],
      changes: [],
      brandAlterations: [],
      unauthorizedChanges: [],
      errors: [],
      warnings: [],
      tokens: [],
      originalHash: this.hashTypography(originalCode),
      mutatedHash: this.hashTypography(mutatedCode)
    };
  }

  verify(orig, mut) { return this.verifyZeroDrift(orig, mut); }
  check(orig, mut) { return this.verifyZeroDrift(orig, mut); }
  audit(orig, mut) { return this.verifyZeroDrift(orig, mut); }
}

export default ZeroVisualDriftGuard;
