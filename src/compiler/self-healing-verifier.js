import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import crypto from 'node:crypto';
import fs from 'node:fs';

const traverse = traverseModule.default || traverseModule;

// Valid ARIA 1.2 boolean / token constraints
const VALID_ARIA_ATTRIBUTES = {
  'aria-hidden': ['true', 'false'],
  'aria-expanded': ['true', 'false'],
  'aria-checked': ['true', 'false', 'mixed'],
  'aria-selected': ['true', 'false', 'undefined'],
  'aria-modal': ['true', 'false'],
  'aria-disabled': ['true', 'false'],
  'aria-invalid': ['true', 'false', 'grammar', 'spelling'],
  'aria-live': ['off', 'polite', 'assertive'],
  'aria-atomic': ['true', 'false'],
  'aria-busy': ['true', 'false']
};

const CONDITIONAL_OR_LOOP_NODES = new Set([
  'IfStatement',
  'ConditionalExpression',
  'LogicalExpression',
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
  'WhileStatement',
  'DoWhileStatement',
  'SwitchStatement',
  'SwitchCase'
]);

/**
 * High-Throughput Self-Healing Transaction Journal.
 * Manages SHA-256 pre-remediation checkpoints and executes atomic disk rollbacks upon assertion failure.
 */
export class TransactionJournal {
  constructor() {
    this.stagedFiles = new Map();
  }

  stage(filePath, content) {
    const hash = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
    this.stagedFiles.set(filePath, { content, hash, timestamp: Date.now() });
    return hash;
  }

  stageFile(filePath, content) {
    return this.stage(filePath, content);
  }

  rollback(filePath) {
    const entry = this.stagedFiles.get(filePath);
    if (!entry) {
      throw new Error(`[AEGIS Journal] No staged snapshot found for file: ${filePath}`);
    }
    fs.writeFileSync(filePath, entry.content, 'utf8');
    this.stagedFiles.delete(filePath);
    return true;
  }

  rollbackFile(filePath) {
    return this.rollback(filePath);
  }

  commit(filePath) {
    this.stagedFiles.delete(filePath);
    return true;
  }

  commitFile(filePath) {
    return this.commit(filePath);
  }

  rollbackAll() {
    for (const [filePath, entry] of this.stagedFiles.entries()) {
      try {
        fs.writeFileSync(filePath, entry.content, 'utf8');
      } catch (err) {
        console.error(`Failed to rollback ${filePath}:`, err);
      }
    }
    this.stagedFiles.clear();
  }
}

/**
 * Enterprise Self-Healing AST Assertion Verifier.
 */
export class EnterpriseSelfHealingVerifier {
  constructor(options = {}) {
    this.journal = new TransactionJournal();
    this.options = {
      enforceHookInvariants: true,
      enforceAria12Constraints: true,
      enforceNumericTabIndex: true,
      ...options
    };
  }

  /**
   * Verifies an AST or code string for syntactic and semantic accessibility compliance.
   * 
   * @param {string} remediatedCode Transpiled code
   * @param {string} [originalCode=null] Pre-transpilation code
   * @returns {Object} { valid: boolean, errors: string[], violations: string[] }
   */
  verify(remediatedCode, originalCode = null) {
    const errors = [];

    // 1. Syntactic Compilation Assertion
    let ast;
    try {
      ast = parse(remediatedCode, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });
    } catch (parseError) {
      return {
        valid: false,
        errors: [`Syntax error in remediated code: ${parseError.message}`],
        violations: [`Syntax error: ${parseError.message}`]
      };
    }

    const options = this.options;

    // 2. Structural & Semantic AST Traversal Assertions
    traverse(ast, {
      JSXOpeningElement(path) {
        const node = path.node;
        const tagName = node.name.name;

        // Assertion A: Interactive Role must have corresponding KeyDown listener
        const hasButtonRole = node.attributes.some(
          (attr) =>
            attr.type === 'JSXAttribute' &&
            attr.name &&
            attr.name.name === 'role' &&
            attr.value &&
            attr.value.value === 'button'
        );
        const hasOnClick = node.attributes.some(
          (attr) => attr.type === 'JSXAttribute' && attr.name && attr.name.name === 'onClick'
        );
        const hasOnKeyDown = node.attributes.some(
          (attr) =>
            attr.type === 'JSXAttribute' &&
            attr.name &&
            (attr.name.name === 'onKeyDown' || attr.name.name === 'onKeyPress' || attr.name.name === 'onKeyUp')
        );

        if (hasOnClick && hasButtonRole && !hasOnKeyDown && ['div', 'span', 'p'].includes(tagName)) {
          errors.push(
            `Incomplete remediation on <${tagName}>: role="button" requires keyboard event handler (onKeyDown).`
          );
        }

        // Assertion B: Strict W3C WAI-ARIA 1.2 Enumerated Value Validation
        if (options.enforceAria12Constraints) {
          node.attributes.forEach((attr) => {
            if (attr.type === 'JSXAttribute' && attr.name && attr.name.name) {
              const attrName = attr.name.name;
              if (VALID_ARIA_ATTRIBUTES[attrName]) {
                const allowed = VALID_ARIA_ATTRIBUTES[attrName];
                if (attr.value && attr.value.type === 'StringLiteral') {
                  if (!allowed.includes(attr.value.value)) {
                    errors.push(
                      `Invalid ARIA value: "${attr.value.value}" is not permitted for "${attrName}". Allowed: [${allowed.join(', ')}]`
                    );
                  }
                }
              }
            }
          });
        }

        // Assertion C: tabIndex must be numeric literal or JSX expression container
        if (options.enforceNumericTabIndex) {
          node.attributes.forEach((attr) => {
            if (attr.type === 'JSXAttribute' && attr.name && attr.name.name === 'tabIndex') {
              if (attr.value && attr.value.type === 'StringLiteral') {
                errors.push(
                  `tabIndex attribute regression: string value "${attr.value.value}" detected. tabIndex must be numeric {0} or {-1}.`
                );
              }
            }
          });
        }
      },

      // Assertion D: React Hook Rules (Hooks must never be called inside conditions/loops)
      CallExpression(path) {
        if (!options.enforceHookInvariants) return;
        const callee = path.node.callee;
        let funcName = null;

        if (callee.type === 'Identifier') {
          funcName = callee.name;
        } else if (callee.type === 'MemberExpression' && callee.property && callee.property.type === 'Identifier') {
          funcName = callee.property.name;
        }

        if (funcName && /^use[A-Z]/.test(funcName)) {
          let curr = path.parentPath;
          while (curr) {
            if (CONDITIONAL_OR_LOOP_NODES.has(curr.node.type)) {
              errors.push(
                `React Hook invariant violation: "${funcName}" is invoked inside conditional/loop node (${curr.node.type}).`
              );
              break;
            }
            curr = curr.parentPath;
          }
        }
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      violations: errors
    };
  }

  // Method Aliases for complete cross-version compatibility
  verifyComponent(code, options = {}) {
    return this.verify(code, null);
  }

  verifyRemediation(originalCode, remediatedCode) {
    return this.verify(remediatedCode, originalCode);
  }

  validateComponent(code) {
    return this.verify(code);
  }

  validate(code) {
    return this.verify(code);
  }

  benchmarkThroughput(count = 1000, durationLimitMs = 2500) {
    const sample = `import React from 'react';
export function CleanButton({ onClick, label }) {
  return (
    <button onClick={onClick} className="px-4 py-2 bg-blue-600 text-white" aria-label={label}>
      {label}
    </button>
  );
}`;

    const start = Date.now();
    let validated = 0;
    for (let i = 0; i < count; i++) {
      const res = this.verify(sample);
      if (res.valid) validated++;
    }
    const durationMs = Date.now() - start;

    return {
      count: validated,
      total: count,
      iterations: count,
      validated,
      durationMs,
      passedWithinLimit: durationMs <= durationLimitMs,
      ratePerSec: Math.round((count / (durationMs / 1000)))
    };
  }

  static verify(code) {
    const instance = new EnterpriseSelfHealingVerifier();
    return instance.verify(code);
  }

  static verifyComponent(code) {
    const instance = new EnterpriseSelfHealingVerifier();
    return instance.verifyComponent(code);
  }

  static verifyRemediation(originalCode, remediatedCode) {
    const instance = new EnterpriseSelfHealingVerifier();
    return instance.verify(remediatedCode, originalCode);
  }
}

export const SelfHealingVerifier = EnterpriseSelfHealingVerifier;
export const verifyRemediation = (orig, rem) => new EnterpriseSelfHealingVerifier().verify(rem, orig);
export const validateRemediation = (rem) => new EnterpriseSelfHealingVerifier().verify(rem);
export const verifyComponent = (code) => new EnterpriseSelfHealingVerifier().verifyComponent(code);
export const verify = (code) => new EnterpriseSelfHealingVerifier().verify(code);
export default EnterpriseSelfHealingVerifier;
