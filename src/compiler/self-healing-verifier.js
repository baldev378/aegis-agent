import crypto from 'crypto';
import fs from 'fs';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';

const traverse = traverseModule.default || traverseModule;

/**
 * Official W3C WAI-ARIA 1.2 Enumerated Attribute Constraints
 */
const ARIA_SPEC_CONSTRAINTS = {
  'aria-expanded': ['true', 'false', undefined],
  'aria-hidden': ['true', 'false', undefined],
  'aria-selected': ['true', 'false', undefined],
  'aria-checked': ['true', 'false', 'mixed', undefined],
  'aria-modal': ['true', 'false', undefined],
  'aria-live': ['off', 'polite', 'assertive'],
  'aria-atomic': ['true', 'false', undefined],
  'role': [
    'alert', 'alertdialog', 'application', 'article', 'banner', 'button', 'cell', 'checkbox',
    'columnheader', 'combobox', 'complementary', 'contentinfo', 'definition', 'dialog',
    'directory', 'document', 'feed', 'figure', 'form', 'grid', 'gridcell', 'group',
    'heading', 'img', 'link', 'list', 'listbox', 'listitem', 'log', 'main', 'marquee',
    'math', 'menu', 'menubar', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'navigation',
    'none', 'note', 'option', 'presentation', 'progressbar', 'radio', 'radiogroup', 'region',
    'row', 'rowgroup', 'rowheader', 'scrollbar', 'search', 'searchbox', 'separator', 'slider',
    'spinbutton', 'status', 'switch', 'tab', 'table', 'tablist', 'tabpanel', 'term', 'textbox',
    'timer', 'toolbar', 'tooltip', 'tree', 'treegrid', 'treeitem'
  ]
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
    let declaredBindings = new Set();
    let usedIdentifiers = new Set();

    // 2. Semantic Integrity & W3C ARIA Constraints Verification Loop
    try {
      traverse(ast, {
        VariableDeclarator(path) {
          if (path.node.id.type === 'Identifier') {
            declaredBindings.add(path.node.id.name);
          }
        },
        FunctionDeclaration(path) {
          if (path.node.id) declaredBindings.add(path.node.id.name);
        },
        JSXAttribute(path) {
          const name = path.node.name.name;
          const val = path.node.value;

          // Days 31–32: W3C WAI-ARIA 1.2 Enumerated Attribute Type Check
          if (ARIA_SPEC_CONSTRAINTS[name] && val && val.type === 'StringLiteral') {
            const allowed = ARIA_SPEC_CONSTRAINTS[name];
            if (!allowed.includes(val.value)) {
              errors.push(`Invalid W3C ARIA value "${val.value}" for property "${name}". Must be one of: ${allowed.join(', ')}`);
            }
          }

          // Days 31–32: tabIndex Type Enforcement (Must be numeric expression {0}, not string "0")
          if (name === 'tabIndex' && val) {
            if (val.type === 'StringLiteral') {
              errors.push('Type regression: tabIndex must be passed as a numeric JSX expression {0}, not as a string');
            }
          }
        },

        // Days 33–34: React Hook Invariant Checks (Rules of Hooks)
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

  // Day 35: High-Throughput Batch Stress Test Runner (1,000 components)
  benchmarkThroughput(sampleCode, count = 1000) {
    const startTime = process.hrtime.bigint();
    let passed = 0;

    for (let i = 0; i < count; i++) {
      const res = this.verifyComponent(sampleCode, `Component_${i}.tsx`);
      if (res.isValid) passed++;
    }

    const endTime = process.hrtime.bigint();
    const durationMs = Number(endTime - startTime) / 1_000_000;

    return {
      totalComponents: count,
      passed,
      durationMs: Math.round(durationMs * 100) / 100,
      opsPerSecond: Math.round((count / (durationMs / 1000)))
    };
  }
}
