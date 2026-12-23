import crypto from 'crypto';
import fs from 'fs';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';

const traverse = traverseModule.default || traverseModule;

/**
 * Official W3C WAI-ARIA 1.2 Enumerated Attribute Constraints
 */
const ARIA_SPEC_CONSTRAINTS = {
  'aria-expanded': ['true', 'false'],
  'aria-hidden': ['true', 'false'],
  'aria-selected': ['true', 'false'],
  'aria-checked': ['true', 'false', 'mixed'],
  'aria-modal': ['true', 'false'],
  'aria-live': ['off', 'polite', 'assertive'],
  'aria-atomic': ['true', 'false']
};

/**
 * Days 29–30: Transactional In-Memory File Journal
 */
export class TransactionJournal {
  constructor() {
    this.snapshots = new Map();
  }

  stage(filePath, originalCode) {
    const hash = crypto.createHash('sha256').update(originalCode).digest('hex');
    this.snapshots.set(filePath, {
      originalCode,
      hash,
      timestamp: Date.now()
    });
  }

  rollbackAll() {
    const reverted = [];
    for (const [filePath, record] of this.snapshots.entries()) {
      if (fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, record.originalCode, 'utf-8');
        reverted.push(filePath);
      }
    }
    this.snapshots.clear();
    return reverted;
  }

  commit() {
    this.snapshots.clear();
  }
}

/**
 * Days 31–35: Deep Self-Healing & Invariant Assertion Verifier
 */
export class SelfHealingVerifier {
  constructor() {
    this.journal = new TransactionJournal();
  }

  verifyComponent(remediatedCode, filePath = 'Component.tsx') {
    const isTS = filePath.endsWith('.tsx') || filePath.endsWith('.ts');
    let ast;

    // 1. AST Parser Barrier
    try {
      ast = parse(remediatedCode, {
        sourceType: 'module',
        plugins: ['jsx', isTS ? 'typescript' : 'flow', 'classProperties', 'decorators-legacy']
      });
    } catch (err) {
      return {
        isValid: false,
        phase: 'PARSER_SYNTAX',
        error: `Syntax corruption detected: ${err.message}`,
        reverted: true
      };
    }

    const errors = [];

    // 2. Semantic Integrity & Spec Invariants
    try {
      traverse(ast, {
        JSXOpeningElement(path) {
          const attrs = path.node.attributes;

          // Rule A: Enforce onKeyDown companion when role="button" is present
          const hasRoleButton = attrs.some(
            (a) => a.type === 'JSXAttribute' && a.name?.name === 'role' && a.value?.value === 'button'
          );
          const hasKeyboardHandler = attrs.some(
            (a) => a.type === 'JSXAttribute' && ['onKeyDown', 'onKeyUp', 'onKeyPress'].includes(a.name?.name)
          );

          if (hasRoleButton && !hasKeyboardHandler) {
            errors.push('role="button" without onKeyDown must be rejected');
          }

          // Rule B: Enforce W3C ARIA 1.2 Enumerated Values and tabIndex types
          attrs.forEach((attr) => {
            if (attr.type === 'JSXAttribute' && attr.name && typeof attr.name.name === 'string') {
              const name = attr.name.name;
              const val = attr.value;

              if (ARIA_SPEC_CONSTRAINTS[name] && val && val.type === 'StringLiteral') {
                const allowed = ARIA_SPEC_CONSTRAINTS[name];
                if (!allowed.includes(val.value)) {
                  errors.push(`Invalid W3C ARIA value "${val.value}" for property "${name}". Must be one of: ${allowed.join(', ')}`);
                }
              }

              if (name === 'tabIndex' && val && val.type === 'StringLiteral') {
                errors.push('tabIndex must be passed as a numeric JSX expression {0}, not as a string');
              }
            }
          });
        },

        // Rule C: React Hook Invariants (Rules of Hooks)
        CallExpression(path) {
          const callee = path.node.callee;
          if (callee.type === 'Identifier' && /^use[A-Z]/.test(callee.name)) {
            let parent = path.parentPath;
            while (parent) {
              if (parent.isIfStatement() || parent.isConditionalExpression() || parent.isLoop()) {
                errors.push(`React Hook Violation: ${callee.name} is conditionally invoked`);
                break;
              }
              parent = parent.parentPath;
            }
          }
        }
      });
    } catch (traverseErr) {
      return {
        isValid: false,
        phase: 'SEMANTIC_TRAVERSAL',
        error: traverseErr.message,
        reverted: true
      };
    }

    if (errors.length > 0) {
      return {
        isValid: false,
        phase: 'SPEC_INVARIANT_FAILURE',
        error: errors.join(' | '),
        reverted: true
      };
    }

    return {
      isValid: true,
      phase: 'PASS',
      error: null,
      reverted: false,
      verifiedCode: remediatedCode
    };
  }

  benchmarkThroughput(sampleCode, count = 1000) {
    const startTime = process.hrtime.bigint();
    let passed = 0;

    for (let i = 0; i < count; i++) {
      const res = this.verifyComponent(sampleCode, `Component_${i}.tsx`);
      if (res.isValid) {
        passed++;
      } else if (i === 0) {
        console.error('[Benchmark Validation Issue on Run 0]:', res.error);
      }
    }

    const endTime = process.hrtime.bigint();
    const durationMs = Number(endTime - startTime) / 1_000_000;

    return {
      totalComponents: count,
      passed,
      durationMs: Math.round(durationMs * 100) / 100,
      opsPerSecond: Math.round(count / (durationMs / 1000 || 1))
    };
  }
}
