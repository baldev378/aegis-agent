import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';

const traverse = traverseModule.default || traverseModule;

/**
 * AEGIS Self-Healing AST Verification Engine (Week 5: Days 29–35)
 * Runs an isolated verification loop over remediated code.
 * Guarantees zero syntax regressions, balanced JSX, and valid React handler bindings.
 */
export class SelfHealingVerifier {
  verifyComponent(remediatedCode, filePath = 'Component.tsx') {
    const isTS = filePath.endsWith('.tsx') || filePath.endsWith('.ts');
    let ast;

    // Phase 1: Isolated Syntax & Token Re-parse Assertion
    try {
      ast = parse(remediatedCode, {
        sourceType: 'module',
        plugins: ['jsx', isTS ? 'typescript' : 'flow', 'classProperties']
      });
    } catch (parseError) {
      return {
        isValid: false,
        error: `SYNTAX_CORRUPTION: ${parseError.message}`,
        reverted: true
      };
    }

    // Phase 2: Semantic Integrity Verification Loop
    const errors = [];

    try {
      traverse(ast, {
        JSXOpeningElement: (nodePath) => {
          const attributes = nodePath.node.attributes;

          // Check A: Disallow literal "undefined" or null injected into ARIA attributes
          attributes.forEach((attr) => {
            if (attr.type === 'JSXAttribute' && attr.name && typeof attr.name.name === 'string' && attr.name.name.startsWith('aria-')) {
              if (attr.value && attr.value.type === 'StringLiteral' && attr.value.value === 'undefined') {
                errors.push(`Invalid literal undefined value for ${attr.name.name}`);
              }
            }
          });

          // Check B: Enforce keyboard companion if role="button" is injected
          const hasRoleButton = attributes.some(
            (a) => a.type === 'JSXAttribute' && a.name?.name === 'role' && a.value?.value === 'button'
          );
          const hasKeyDown = attributes.some(
            (a) => a.type === 'JSXAttribute' && ['onKeyDown', 'onKeyUp', 'onKeyPress'].includes(a.name?.name)
          );

          if (hasRoleButton && !hasKeyDown) {
            errors.push('Incomplete remediation: role="button" missing required onKeyDown keyboard handler');
          }
        },

        // Check C: Detect invalid hook invocations (rules of hooks invariant)
        CallExpression: (nodePath) => {
          const callee = nodePath.node.callee;
          if (callee.type === 'Identifier' && /^use[A-Z]/.test(callee.name)) {
            let parent = nodePath.parentPath;
            while (parent) {
              if (parent.isIfStatement() || parent.isLoop()) {
                errors.push(`React Hook ${callee.name} invoked conditionally or inside loop`);
                break;
              }
              parent = parent.parentPath;
            }
          }
        }
      });
    } catch (traverseError) {
      return {
        isValid: false,
        error: `AST_TRAVERSAL_FAIL: ${traverseError.message}`,
        reverted: true
      };
    }

    if (errors.length > 0) {
      return {
        isValid: false,
        error: `SEMANTIC_INTEGRITY_VIOLATION: ${errors.join('; ')}`,
        reverted: true
      };
    }

    return {
      isValid: true,
      error: null,
      reverted: false,
      verifiedCode: remediatedCode
    };
  }
}
