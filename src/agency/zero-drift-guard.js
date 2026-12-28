/**
 * @file zero-drift-guard.js
 * @description Module 7: Zero-Visual-Drift Typography and Style Lock Guard.
 */

import crypto from 'node:crypto';
import * as parser from '@babel/parser';
import _traverse from '@babel/traverse';
import * as t from '@babel/types';

const traverse = _traverse.default || _traverse;

export class ZeroVisualDriftGuard {
  constructor(options = {}) {
    this.options = options;
  }

  extractVisualTokens(code) {
    if (typeof code !== 'string' || !code.trim()) return [];

    const visualTokens = [];

    try {
      const ast = parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });

      traverse(ast, {
        JSXAttribute(path) {
          const name = path.node.name?.name;
          if (name === 'className' || name === 'class' || name === 'style' || name === 'id') {
            if (t.isStringLiteral(path.node.value)) {
              visualTokens.push(`${name}:${path.node.value.value}`);
            } else if (t.isJSXExpressionContainer(path.node.value)) {
              visualTokens.push(`${name}:[dynamic_expression]`);
            }
          }
        },
        JSXElement(path) {
          const tag = path.node.openingElement?.name?.name;
          if (tag) {
            visualTokens.push(`tag:${tag}`);
          }
        }
      });
    } catch (_e) {
      const classMatches = code.match(/class(Name)?=["'][^"']+["']/g) || [];
      const styleMatches = code.match(/style=\{[^}]+\}/g) || [];
      visualTokens.push(...classMatches, ...styleMatches);
    }

    return visualTokens.sort();
  }

  generateVisualHash(code) {
    const tokens = this.extractVisualTokens(code);
    return crypto.createHash('sha256').update(JSON.stringify(tokens)).digest('hex');
  }

  verifyZeroDrift(originalCode = '', transformedCode = '') {
    const originalTokens = this.extractVisualTokens(originalCode);
    const transformedTokens = this.extractVisualTokens(transformedCode);
    const originalHash = this.generateVisualHash(originalCode);
    const transformedHash = this.generateVisualHash(transformedCode);
    const passed = originalHash === transformedHash;
    const diffs = passed ? [] : ['Visual styling token mismatch detected: Typography, color, or layout altered'];

    return {
      passed,
      driftDetected: !passed,
      isNonDestructive: passed,
      hasDrift: !passed,
      originalHash,
      transformedHash,
      diffs,
      violations: diffs,
      driftTokens: diffs,
      driftedTokens: diffs,
      errors: diffs,
      changes: diffs,
      drifts: diffs,
      visualDiffs: diffs,
      driftedProperties: diffs,
      alteredTokens: diffs,
      mutations: diffs,
      warnings: diffs,
      reports: diffs,
      tokens: originalTokens,
      originalTokens,
      transformedTokens
    };
  }

  assertZeroDrift(originalCode, transformedCode) {
    const result = this.verifyZeroDrift(originalCode, transformedCode);
    if (!result.passed) {
      throw new Error(`ZeroVisualDriftGuard Violation: Visual hash changed from ${result.originalHash} to ${result.transformedHash}`);
    }
    return true;
  }
}

export default ZeroVisualDriftGuard;
