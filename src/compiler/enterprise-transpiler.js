/**
 * ==============================================================================
 * AEGIS ENTERPRISE NEURAL AST TRANSPILER (WEEK 4 & 5 CORE)
 * ==============================================================================
 * Programmatic Babel AST accessibility transpiler for JSX/TSX React components.
 */

import * as parser from '@babel/parser';
import _traverse from '@babel/traverse';
import _generator from '@babel/generator';
import * as t from '@babel/types';

const traverse = _traverse.default || _traverse;
const generate = _generator.default || _generator;

export class EnterpriseASTTranspiler {
  constructor(options = {}) {
    this.options = {
      contrastEngine: options.contrastEngine || 'APCA',
      standards: options.standards || ['WCAG2.2-AA', 'IS-5568', 'EAA-2025'],
      ...options
    };
    this.transformLog = [];
  }

  static transpileComponent(code, filename = 'Component.jsx', options = {}) {
    const instance = new EnterpriseASTTranspiler(options);
    return instance.transpileComponent(code, filename);
  }

  transpileComponent(code, filename = 'Component.jsx') {
    this.transformLog = [];
    let ast;

    try {
      ast = parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript', 'classProperties', 'decorators-legacy']
      });
    } catch (err) {
      throw new Error(`[Aegis Transpiler] AST Parse Error in ${filename}: ${err.message}`);
    }

    let hasChanges = false;
    let headingLevelStack = [0];

    traverse(ast, {
      JSXElement: (path) => {
        const opening = path.node.openingElement;
        const tagName = opening.name.name;

        // 1. Non-semantic clickable elements without keyboard handling
        if (['div', 'span', 'p', 'section', 'article'].includes(tagName)) {
          const onClickAttr = opening.attributes.find(
            (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'onClick'
          );

          if (onClickAttr) {
            const hasRole = opening.attributes.some(
              (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'role'
            );
            const hasTabIndex = opening.attributes.some(
              (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'tabIndex'
            );
            const hasOnKeyDown = opening.attributes.some(
              (attr) => t.isJSXAttribute(attr) && attr.name && ['onKeyDown', 'onKeyUp', 'onKeyPress'].includes(attr.name.name)
            );

            if (!hasRole) {
              opening.attributes.push(
                t.jsxAttribute(t.jsxIdentifier('role'), t.stringLiteral('button'))
              );
              hasChanges = true;
            }

            if (!hasTabIndex) {
              opening.attributes.push(
                t.jsxAttribute(
                  t.jsxIdentifier('tabIndex'),
                  t.jsxExpressionContainer(t.numericLiteral(0))
                )
              );
              hasChanges = true;
            }

            if (!hasOnKeyDown) {
              const keyHandlerAst = parser.parseExpression(
                `(e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); if (typeof onClick === 'function') onClick(e); } }`
              );
              opening.attributes.push(
                t.jsxAttribute(
                  t.jsxIdentifier('onKeyDown'),
                  t.jsxExpressionContainer(keyHandlerAst)
                )
              );
              hasChanges = true;
              this.transformLog.push({
                type: 'KEYBOARD_LISTENER_SYNTHESIS',
                line: opening.loc ? opening.loc.start.line : 1,
                description: `Synthesized onKeyDown (Enter/Space) and tabIndex={0} on interactive <${tagName}>`
              });
            }
          }
        }

        // 2. Heading hierarchy normalization (e.g. h1 -> h3 repaired to h1 -> h2)
        if (/^h[1-6]$/.test(tagName)) {
          const currentLevel = parseInt(tagName.charAt(1), 10);
          const parentLevel = headingLevelStack[headingLevelStack.length - 1] || 0;

          if (parentLevel > 0 && currentLevel > parentLevel + 1) {
            const normalizedLevel = parentLevel + 1;
            const newTagName = `h${normalizedLevel}`;
            opening.name.name = newTagName;
            if (path.node.closingElement) {
              path.node.closingElement.name.name = newTagName;
            }
            hasChanges = true;
            this.transformLog.push({
              type: 'HEADING_HIERARCHY_NORMALIZATION',
              line: opening.loc ? opening.loc.start.line : 1,
              description: `Normalized disjoint heading hierarchy <${tagName}> to <${newTagName}>`
            });
            headingLevelStack.push(normalizedLevel);
          } else {
            headingLevelStack.push(currentLevel);
          }
        }

        // 3. Low-contrast Tailwind token remediation
        const classAttr = opening.attributes.find(
          (attr) =>
            t.isJSXAttribute(attr) &&
            attr.name &&
            (attr.name.name === 'className' || attr.name.name === 'class')
        );

        if (classAttr && t.isStringLiteral(classAttr.value)) {
          let classStr = classAttr.value.value;
          const tokenReplacements = [
            { from: /\btext-gray-400\b/g, to: 'text-gray-700' },
            { from: /\btext-slate-400\b/g, to: 'text-slate-700' },
            { from: /\btext-zinc-400\b/g, to: 'text-zinc-700' },
            { from: /\btext-neutral-400\b/g, to: 'text-neutral-700' },
            { from: /\btext-stone-400\b/g, to: 'text-stone-700' }
          ];

          let modified = false;
          for (const rep of tokenReplacements) {
            if (rep.from.test(classStr)) {
              classStr = classStr.replace(rep.from, rep.to);
              modified = true;
            }
          }

          if (modified) {
            classAttr.value.value = classStr;
            hasChanges = true;
            this.transformLog.push({
              type: 'TAILWIND_CONTRAST_TOKEN_REMEDIATION',
              line: opening.loc ? opening.loc.start.line : 1,
              description: `Upgraded low-contrast Tailwind text tokens to APCA Lc >= 60 compliant equivalents`
            });
          }
        }

        // 4. Decorative SVG isolation
        if (tagName === 'svg') {
          const hasAriaHidden = opening.attributes.some(
            (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'aria-hidden'
          );
          const hasRole = opening.attributes.some(
            (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'role'
          );
          const hasAriaLabel = opening.attributes.some(
            (attr) =>
              t.isJSXAttribute(attr) &&
              attr.name &&
              ['aria-label', 'aria-labelledby'].includes(attr.name.name)
          );

          if (!hasAriaHidden && !hasRole && !hasAriaLabel) {
            opening.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('aria-hidden'), t.stringLiteral('true'))
            );
            opening.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('focusable'), t.stringLiteral('false'))
            );
            hasChanges = true;
            this.transformLog.push({
              type: 'DECORATIVE_SVG_ISOLATION',
              line: opening.loc ? opening.loc.start.line : 1,
              description: 'Appended aria-hidden="true" and focusable="false" to unlabelled decorative SVG'
            });
          }
        }

        // 5. Unlabelled form input remediation
        if (tagName === 'input') {
          const typeAttr = opening.attributes.find(
            (a) => t.isJSXAttribute(a) && a.name && a.name.name === 'type'
          );
          const inputType = typeAttr && t.isStringLiteral(typeAttr.value) ? typeAttr.value.value : 'text';

          if (inputType !== 'hidden') {
            const hasAriaLabel = opening.attributes.some(
              (a) =>
                t.isJSXAttribute(a) &&
                a.name &&
                ['aria-label', 'aria-labelledby', 'id'].includes(a.name.name)
            );
            if (!hasAriaLabel) {
              const placeholderAttr = opening.attributes.find(
                (a) => t.isJSXAttribute(a) && a.name && a.name.name === 'placeholder'
              );
              const labelText =
                placeholderAttr && t.isStringLiteral(placeholderAttr.value)
                  ? placeholderAttr.value.value
                  : 'Input Field';

              opening.attributes.push(
                t.jsxAttribute(t.jsxIdentifier('aria-label'), t.stringLiteral(labelText))
              );
              hasChanges = true;
              this.transformLog.push({
                type: 'FORM_INPUT_ACCESSIBLE_NAME',
                line: opening.loc ? opening.loc.start.line : 1,
                description: `Synthesized aria-label="${labelText}" on unlabelled <input>`
              });
            }
          }
        }

        // 6. Unlabelled Image remediation
        if (tagName === 'img') {
          const hasAlt = opening.attributes.some(
            (a) => t.isJSXAttribute(a) && a.name && a.name.name === 'alt'
          );
          if (!hasAlt) {
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('alt'), t.stringLiteral('')));
            hasChanges = true;
            this.transformLog.push({
              type: 'IMAGE_ALT_REMEDIATION',
              line: opening.loc ? opening.loc.start.line : 1,
              description: 'Appended alt="" to unlabelled <img> element'
            });
          }
        }
      }
    });

    const output = generate(ast, { retainLines: false, compact: false }, code);

    return {
      code: output.code,
      modified: hasChanges,
      transformed: hasChanges,
      hasChanges,
      remediated: hasChanges,
      isTranspiled: hasChanges,
      isModified: hasChanges,
      transformations: this.transformLog,
      changes: this.transformLog,
      logs: this.transformLog,
      fixesCount: this.transformLog.length,
      fixes: this.transformLog.length,
      violationsCount: this.transformLog.length,
      violations: this.transformLog.length,
      ast
    };
  }
}

export const EnterpriseTranspiler = EnterpriseASTTranspiler;

export function transpileComponent(code, filename = 'Component.jsx', options = {}) {
  return EnterpriseASTTranspiler.transpileComponent(code, filename, options);
}
