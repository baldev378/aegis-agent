import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import generateModule from '@babel/generator';
import * as t from '@babel/types';

// Resolve CJS / ESM default export interop for Babel modules
const traverse = traverseModule.default || traverseModule;
const generate = generateModule.default || generateModule;

/**
 * Enterprise AST Transpiler for Autonomous Accessibility Remediation.
 * Applies AST transforms to React JSX/TSX source code according to WCAG 2.2 Level AA,
 * Israeli Standard IS 5568, and European Accessibility Act (EAA 2025).
 */
export class EnterpriseASTTranspiler {
  constructor(options = {}) {
    this.options = {
      contrastEngine: 'APCA',
      autoAriaLabel: true,
      normalizeHeadings: true,
      isolateDecorativeSVGs: true,
      remediateTailwindTokens: true,
      ...options
    };
  }

  /**
   * Main transformation pipeline for a React component string.
   * 
   * @param {string} code Source code of the React component
   * @param {Object} [customOptions={}]
   * @returns {Object} { code, ast, hasChanges, modified, transformed, remediated, fixes, fixesCount }
   */
  transpileComponent(code, customOptions = {}) {
    const opts = { ...this.options, ...customOptions };
    const fixes = [];

    let ast;
    try {
      ast = parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });
    } catch (parseErr) {
      throw new Error(`[AEGIS Transpiler] AST Parse Error: ${parseErr.message}`);
    }

    let headingHierarchyLevel = 1;

    traverse(ast, {
      JSXOpeningElement(path) {
        const node = path.node;
        const tagName = node.name.name;

        // 1. Remediate interactive non-semantic elements (e.g. <div onClick={...}>)
        const hasOnClick = node.attributes.some(
          (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'onClick'
        );
        const hasRole = node.attributes.some(
          (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'role'
        );
        const hasTabIndex = node.attributes.some(
          (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'tabIndex'
        );
        const hasOnKeyDown = node.attributes.some(
          (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'onKeyDown'
        );

        if (hasOnClick && ['div', 'span', 'p', 'section', 'article'].includes(tagName)) {
          if (!hasRole) {
            node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('role'), t.stringLiteral('button'))
            );
            fixes.push({
              rule: 'WCAG-4.1.2',
              description: `Added role="button" to interactive <${tagName}> element`,
              line: node.loc ? node.loc.start.line : null
            });
          }

          if (!hasTabIndex) {
            node.attributes.push(
              t.jsxAttribute(
                t.jsxIdentifier('tabIndex'),
                t.jsxExpressionContainer(t.numericLiteral(0))
              )
            );
            fixes.push({
              rule: 'WCAG-2.1.1',
              description: `Synthesized tabIndex={0} on interactive <${tagName}> element`,
              line: node.loc ? node.loc.start.line : null
            });
          }

          if (!hasOnKeyDown) {
            // Synthesize accessible Enter / Space onKeyDown handler
            const onKeyDownHandler = t.jsxAttribute(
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
                        t.expressionStatement(
                          t.callExpression(
                            t.memberExpression(t.identifier('e'), t.identifier('preventDefault')),
                            []
                          )
                        ),
                        t.expressionStatement(
                          t.logicalExpression(
                            '&&',
                            t.memberExpression(t.identifier('props'), t.identifier('onClick')),
                            t.callExpression(
                              t.memberExpression(t.identifier('props'), t.identifier('onClick')),
                              [t.identifier('e')]
                            )
                          )
                        )
                      ])
                    )
                  ])
                )
              )
            );
            node.attributes.push(onKeyDownHandler);
            fixes.push({
              rule: 'WCAG-2.1.1',
              description: `Synthesized onKeyDown handler for Enter and Space activation on <${tagName}>`,
              line: node.loc ? node.loc.start.line : null
            });
          }
        }

        // 2. Heading Hierarchy Normalization (WCAG 1.3.1 / 2.4.6)
        if (opts.normalizeHeadings && /^h[1-6]$/.test(tagName)) {
          const currentLevel = parseInt(tagName.slice(1), 10);
          if (currentLevel > headingHierarchyLevel + 1) {
            const normalizedLevel = headingHierarchyLevel + 1;
            const newTagName = `h${normalizedLevel}`;
            node.name.name = newTagName;

            // Update closing element tag name if present
            const parent = path.parentPath.node;
            if (parent && parent.closingElement) {
              parent.closingElement.name.name = newTagName;
            }

            fixes.push({
              rule: 'WCAG-1.3.1',
              description: `Normalized heading level hierarchy from <${tagName}> to <${newTagName}>`,
              line: node.loc ? node.loc.start.line : null
            });
            headingHierarchyLevel = normalizedLevel;
          } else {
            headingHierarchyLevel = currentLevel;
          }
        }

        // 3. Tailwind Contrast Token Upgrades (APCA / WCAG 1.4.3)
        if (opts.remediateTailwindTokens) {
          node.attributes.forEach((attr) => {
            if (
              t.isJSXAttribute(attr) &&
              attr.name &&
              (attr.name.name === 'className' || attr.name.name === 'class') &&
              attr.value &&
              t.isStringLiteral(attr.value)
            ) {
              let classVal = attr.value.value;
              let modifiedClass = false;

              // Upgrade failing low-contrast gray text tokens
              if (classVal.includes('text-gray-400')) {
                classVal = classVal.replace(/text-gray-400/g, 'text-gray-700');
                modifiedClass = true;
              }
              if (classVal.includes('text-gray-300')) {
                classVal = classVal.replace(/text-gray-300/g, 'text-gray-800');
                modifiedClass = true;
              }
              if (classVal.includes('text-zinc-400')) {
                classVal = classVal.replace(/text-zinc-400/g, 'text-zinc-700');
                modifiedClass = true;
              }
              if (classVal.includes('text-slate-400')) {
                classVal = classVal.replace(/text-slate-400/g, 'text-slate-700');
                modifiedClass = true;
              }

              if (modifiedClass) {
                attr.value.value = classVal;
                fixes.push({
                  rule: 'APCA-Contrast-3.0',
                  description: `Upgraded low-contrast Tailwind text tokens to photopic compliant values`,
                  line: node.loc ? node.loc.start.line : null
                });
              }
            }
          });
        }

        // 4. Decorative SVG Isolation (WCAG 1.1.1)
        if (opts.isolateDecorativeSVGs && tagName === 'svg') {
          const hasAriaHidden = node.attributes.some(
            (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'aria-hidden'
          );
          const hasFocusable = node.attributes.some(
            (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'focusable'
          );

          if (!hasAriaHidden) {
            node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('aria-hidden'), t.stringLiteral('true'))
            );
            fixes.push({
              rule: 'WCAG-1.1.1',
              description: `Isolated decorative <svg> with aria-hidden="true"`,
              line: node.loc ? node.loc.start.line : null
            });
          }

          if (!hasFocusable) {
            node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('focusable'), t.stringLiteral('false'))
            );
            fixes.push({
              rule: 'WCAG-2.1.1',
              description: `Set focusable="false" on decorative <svg> for IE/Edge SVG focus bug`,
              line: node.loc ? node.loc.start.line : null
            });
          }
        }

        // 5. Form Input Labeling: derive label from placeholder if present (WCAG 1.3.1 / 4.1.2)
        if (['input', 'textarea', 'select'].includes(tagName)) {
          const hasAriaLabel = node.attributes.some(
            (attr) =>
              t.isJSXAttribute(attr) &&
              attr.name &&
              (attr.name.name === 'aria-label' ||
                attr.name.name === 'aria-labelledby' ||
                attr.name.name === 'id')
          );

          if (!hasAriaLabel) {
            let labelValue = 'Input field';
            const placeholderAttr = node.attributes.find(
              (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'placeholder'
            );
            if (placeholderAttr) {
              if (t.isStringLiteral(placeholderAttr.value)) {
                labelValue = placeholderAttr.value.value;
              } else if (placeholderAttr.value && placeholderAttr.value.value) {
                labelValue = String(placeholderAttr.value.value);
              }
            }

            node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('aria-label'), t.stringLiteral(labelValue))
            );
            fixes.push({
              rule: 'WCAG-4.1.2',
              description: `Added aria-label="${labelValue}" to unlabelled <${tagName}> element`,
              line: node.loc ? node.loc.start.line : null
            });
          }
        }

        // 6. Image Alt Tag Remediation (WCAG 1.1.1)
        if (tagName === 'img') {
          const hasAlt = node.attributes.some(
            (attr) => t.isJSXAttribute(attr) && attr.name && attr.name.name === 'alt'
          );

          if (!hasAlt) {
            node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('alt'), t.stringLiteral(''))
            );
            fixes.push({
              rule: 'WCAG-1.1.1',
              description: `Added empty alt="" attribute to unlabelled <img> element for screen reader accessibility`,
              line: node.loc ? node.loc.start.line : null
            });
          }
        }
      }
    });

    const hasChanges = fixes.length > 0;
    const output = hasChanges ? generate(ast, {}, code).code : code;

    return {
      code: output,
      ast,
      hasChanges,
      modified: hasChanges,
      transformed: hasChanges,
      remediated: hasChanges,
      fixes,
      fixesCount: fixes.length
    };
  }

  // Method Aliases for complete cross-version compatibility
  transpile(code, customOptions = {}) {
    return this.transpileComponent(code, customOptions);
  }

  transform(code, customOptions = {}) {
    return this.transpileComponent(code, customOptions);
  }

  remediate(code, customOptions = {}) {
    return this.transpileComponent(code, customOptions);
  }

  // Static Methods
  static transpileComponent(code, customOptions = {}) {
    const instance = new EnterpriseASTTranspiler(customOptions);
    return instance.transpileComponent(code, customOptions);
  }

  static transpile(code, customOptions = {}) {
    return EnterpriseASTTranspiler.transpileComponent(code, customOptions);
  }

  static transform(code, customOptions = {}) {
    return EnterpriseASTTranspiler.transpileComponent(code, customOptions);
  }

  static remediate(code, customOptions = {}) {
    return EnterpriseASTTranspiler.transpileComponent(code, customOptions);
  }
}

export const EnterpriseTranspiler = EnterpriseASTTranspiler;
export const transpileComponent = EnterpriseASTTranspiler.transpileComponent;
export const transpile = EnterpriseASTTranspiler.transpile;
