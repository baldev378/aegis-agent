/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Enterprise AST Transpiler (Babel AST Transpilation Engine)
 */

import parser from '@babel/parser';
import traversePkg from '@babel/traverse';
import generatorPkg from '@babel/generator';
import * as t from '@babel/types';

const traverse = traversePkg.default || traversePkg;
const generate = generatorPkg.default || generatorPkg;

/**
 * Parses React JSX/TSX source into Babel AST.
 * @param {string} code
 * @returns {import('@babel/types').File}
 */
export function generateASTFromSource(code) {
  return parser.parse(code, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript'],
  });
}

export function parseSourceToAST(code) {
  return generateASTFromSource(code);
}

/**
 * Generates formatted React JSX/TSX source from Babel AST.
 * @param {import('@babel/types').File} ast
 * @returns {string}
 */
export function generateSourceFromAST(ast) {
  return generate(ast, { retainLines: false, compact: false }).code;
}

export function generateCodeFromAST(ast) {
  return generateSourceFromAST(ast);
}

export class EnterpriseASTTranspiler {
  constructor() {
    this.lowContrastTailwindMap = {
      'text-gray-300': 'text-gray-700',
      'text-gray-400': 'text-gray-800',
      'text-slate-300': 'text-slate-700',
      'text-slate-400': 'text-slate-800',
      'text-zinc-300': 'text-zinc-700',
      'text-zinc-400': 'text-zinc-800',
      'text-neutral-300': 'text-neutral-700',
      'text-neutral-400': 'text-neutral-800',
    };
  }

  transpileFile(sourceCode, filePath = 'Component.tsx') {
    const ast = generateASTFromSource(sourceCode);
    const appliedFixes = [];

    traverse(ast, {
      JSXOpeningElement: (path) => {
        const elementName = path.node.name.name;

        // Rule 1: Convert clickable non-semantic div/span to <button>
        if (elementName === 'div' || elementName === 'span') {
          const hasClick = path.node.attributes.some(
            attr => t.isJSXAttribute(attr) && attr.name.name === 'onClick'
          );
          const hasRole = path.node.attributes.some(
            attr => t.isJSXAttribute(attr) && attr.name.name === 'role'
          );

          if (hasClick && !hasRole) {
            path.node.name.name = 'button';
            if (path.parent.closingElement) {
              path.parent.closingElement.name.name = 'button';
            }
            path.node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('type'), t.stringLiteral('button'))
            );
            appliedFixes.push({
              rule: 'WCAG_2_1_1_KEYBOARD',
              element: elementName,
              description: `Converted non-semantic <${elementName}> with onClick to semantic <button type="button">`,
            });
          }
        }

        // Rule 2: Ensure role="button" elements have onKeyDown handler
        if (elementName === 'div' || elementName === 'span') {
          const roleAttr = path.node.attributes.find(
            attr => t.isJSXAttribute(attr) && attr.name.name === 'role' && attr.value?.value === 'button'
          );
          const hasKeyDown = path.node.attributes.some(
            attr => t.isJSXAttribute(attr) && (attr.name.name === 'onKeyDown' || attr.name.name === 'onKeyUp')
          );

          if (roleAttr && !hasKeyDown) {
            const keyHandlerAST = t.jsxAttribute(
              t.jsxIdentifier('onKeyDown'),
              t.jsxExpressionContainer(
                t.arrowFunctionExpression(
                  [t.identifier('e')],
                  t.blockStatement([
                    t.ifStatement(
                      t.logicalExpression(
                        '||',
                        t.binaryExpression('===', t.memberExpression(t.identifier('e'), t.identifier('key')), t.stringLiteral('Enter')),
                        t.binaryExpression('===', t.memberExpression(t.identifier('e'), t.identifier('key')), t.stringLiteral(' '))
                      ),
                      t.blockStatement([
                        t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('e'), t.identifier('preventDefault')), [])),
                        t.expressionStatement(t.callExpression(t.memberExpression(t.memberExpression(t.identifier('e'), t.identifier('currentTarget')), t.identifier('click')), [])),
                      ])
                    ),
                  ])
                )
              )
            );
            path.node.attributes.push(keyHandlerAST);
            appliedFixes.push({
              rule: 'WCAG_2_1_1_KEYBOARD_LISTENER',
              element: elementName,
              description: 'Synthesized onKeyDown keyboard handler for role="button"',
            });
          }
        }

        // Rule 3: Isolate decorative SVGs with aria-hidden="true"
        if (elementName === 'svg') {
          const hasAriaHidden = path.node.attributes.some(
            attr => t.isJSXAttribute(attr) && attr.name.name === 'aria-hidden'
          );
          const hasAriaLabel = path.node.attributes.some(
            attr => t.isJSXAttribute(attr) && (attr.name.name === 'aria-label' || attr.name.name === 'aria-labelledby')
          );

          if (!hasAriaHidden && !hasAriaLabel) {
            path.node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('aria-hidden'), t.stringLiteral('true'))
            );
            appliedFixes.push({
              rule: 'WCAG_1_1_1_NON_TEXT',
              element: 'svg',
              description: 'Added aria-hidden="true" to unlabelled decorative SVG',
            });
          }
        }

        // Rule 4: Fix low-contrast Tailwind tokens
        const classAttr = path.node.attributes.find(
          attr => t.isJSXAttribute(attr) && (attr.name.name === 'className' || attr.name.name === 'class')
        );
        if (classAttr && t.isStringLiteral(classAttr.value)) {
          let classList = classAttr.value.value.split(/\s+/);
          let modified = false;
          classList = classList.map(cls => {
            if (this.lowContrastTailwindMap[cls]) {
              modified = true;
              return this.lowContrastTailwindMap[cls];
            }
            return cls;
          });

          if (modified) {
            classAttr.value.value = classList.join(' ');
            appliedFixes.push({
              rule: 'WCAG_1_4_3_CONTRAST',
              element: elementName,
              description: 'Upgraded low-contrast Tailwind text utility classes to accessible equivalents',
            });
          }
        }
      },
    });

    const remediatedCode = generateSourceFromAST(ast);

    return {
      code: remediatedCode,
      appliedFixes,
      hasChanges: appliedFixes.length > 0,
      filePath,
    };
  }
}
