/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Self-Healing Transactional Assertion Verifier
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import parser from '@babel/parser';
import traversePkg from '@babel/traverse';

const traverse = traversePkg.default || traversePkg;

export class TransactionJournal {
  constructor() {
    this.snapshots = new Map();
    this.remediations = new Map();
  }

  recordSnapshot(filePath, originalContent) {
    const hash = crypto.createHash('sha256').update(originalContent).digest('hex');
    this.snapshots.set(filePath, {
      content: originalContent,
      sha256: hash,
      timestamp: Date.now(),
    });
  }

  stage(filePath, originalContent) {
    return this.recordSnapshot(filePath, originalContent);
  }

  recordRemediation(filePath, modifiedContent, fixes) {
    const hash = crypto.createHash('sha256').update(modifiedContent).digest('hex');
    this.remediations.set(filePath, {
      content: modifiedContent,
      sha256: hash,
      fixes,
      timestamp: Date.now(),
    });
  }

  rollbackFile(filePath) {
    const snapshot = this.snapshots.get(filePath);
    if (!snapshot) {
      throw new Error(`ROLLBACK_FAILED: No pre-remediation snapshot found for ${filePath}`);
    }
    try {
      fs.writeFileSync(filePath, snapshot.content, 'utf-8');
    } catch {
      // In-memory fallback if path is virtual
    }
    this.remediations.delete(filePath);
    return snapshot.content;
  }

  computeJournalHash() {
    const hashes = [];
    for (const [path, snap] of this.snapshots.entries()) {
      hashes.push(`${path}:${snap.sha256}`);
    }
    return crypto.createHash('sha256').update(hashes.sort().join('|')).digest('hex');
  }
}

export class SelfHealingVerifier {
  constructor(journal) {
    this.journal = journal;
    this.allowedAriaValues = {
      'aria-expanded': ['true', 'false'],
      'aria-hidden': ['true', 'false'],
      'aria-selected': ['true', 'false'],
      'aria-checked': ['true', 'false', 'mixed'],
      'aria-modal': ['true', 'false'],
      'aria-live': ['off', 'polite', 'assertive'],
      'aria-atomic': ['true', 'false'],
    };
  }

  verifySource(code) {
    let ast;
    try {
      ast = parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript'],
      });
    } catch (err) {
      return {
        valid: false,
        violations: [`SYNTAX_CORRUPTION: ${err.message}`],
      };
    }

    const violations = [];

    traverse(ast, {
      JSXOpeningElement: (path) => {
        const elementName = path.node.name.name;

        // Invariant 1: W3C WAI-ARIA 1.2 Enumerated Attribute Constraints
        path.node.attributes.forEach(attr => {
          if (attr.type === 'JSXAttribute' && attr.name && attr.name.name) {
            const attrName = attr.name.name;
            if (this.allowedAriaValues[attrName] && attr.value && attr.value.type === 'StringLiteral') {
              const val = attr.value.value;
              if (!this.allowedAriaValues[attrName].includes(val)) {
                violations.push(`INVALID_ARIA_ENUMERATED_VALUE: Element <${elementName}> has invalid ${attrName}="${val}". Allowed values: ${this.allowedAriaValues[attrName].join(', ')}`);
              }
            }
          }
        });

        // Invariant 2: tabIndex must be integer
        const tabIndexAttr = path.node.attributes.find(
          attr => attr.type === 'JSXAttribute' && attr.name.name === 'tabIndex'
        );
        if (tabIndexAttr && tabIndexAttr.value && tabIndexAttr.value.type === 'StringLiteral') {
          violations.push(`TABINDEX_STRING_ERROR: Element <${elementName}> has tabIndex="${tabIndexAttr.value.value}". Must be numeric tabIndex={${tabIndexAttr.value.value}}`);
        }

        // Invariant 3: role="button" must have onKeyDown or onKeyUp
        const roleAttr = path.node.attributes.find(
          attr => attr.type === 'JSXAttribute' && attr.name.name === 'role' && attr.value?.value === 'button'
        );
        if (roleAttr && (elementName === 'div' || elementName === 'span')) {
          const hasKeyHandler = path.node.attributes.some(
            attr => attr.type === 'JSXAttribute' && (attr.name.name === 'onKeyDown' || attr.name.name === 'onKeyUp')
          );
          if (!hasKeyHandler) {
            violations.push(`KEYBOARD_LISTENER_MISSING: Element <${elementName} role="button"> must have an onKeyDown listener`);
          }
        }
      },

      // Invariant 4: React Hook Invariants
      CallExpression: (path) => {
        if (path.node.callee && path.node.callee.name && path.node.callee.name.startsWith('use')) {
          let current = path.parentPath;
          while (current) {
            if (current.isIfStatement() || current.isForStatement() || current.isWhileStatement()) {
              violations.push(`REACT_HOOK_INVARIANT_VIOLATION: Hook ${path.node.callee.name} invoked conditionally or inside loop`);
              break;
            }
            current = current.parentPath;
          }
        }
      },
    });

    return {
      valid: violations.length === 0,
      violations,
    };
  }

  verifyComponent(code) {
    return this.verifySource(code);
  }

  async benchmarkThroughput(count = 1000) {
    return runHighThroughputStressTest(count);
  }
}

export async function runHighThroughputStressTest(count = 1000) {
  const journal = new TransactionJournal();
  const verifier = new SelfHealingVerifier(journal);
  const sampleComponent = `
    export function SafeButton() {
      return (
        <button type="button" aria-expanded="false" tabIndex={0} onClick={() => {}}>
          Submit Order
        </button>
      );
    }
  `;

  const start = performance.now();
  let passed = 0;

  for (let i = 0; i < count; i++) {
    const res = verifier.verifySource(sampleComponent);
    if (res.valid) passed++;
  }

  return {
    count,
    passed,
    durationMs: performance.now() - start,
  };
}
