import fs from 'fs';
import path from 'path';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import generateModule from '@babel/generator';
import * as t from '@babel/types';

const traverse = traverseModule.default || traverseModule;
const generate = generateModule.default || generateModule;

/**
 * AEGIS Enterprise AST Transpiler (Week 4: Days 22–28)
 * Programmatically transforms React JSX/TSX source code to satisfy
 * WCAG 2.2 AA, IS 5568, and European Accessibility Act (EAA 2025).
 */
export class EnterpriseTranspiler {
  constructor(options = {}) {
    this.options = {
      standard: options.standard || 'IS_5568_EAA_2025',
      autoAriaLabel: true,
      fixHeadings: true,
      normalizeContrast: true,
      ...options
    };
    this.stats = { filesScanned: 0, filesModified: 0, mutationsApplied: 0 };
  }

  scanAndRemediateDirectory(directoryPath) {
    if (!fs.existsSync(directoryPath)) return [];

    const files = this.getComponentFiles(directoryPath);
    const remediatedFiles = [];

    for (const filePath of files) {
      this.stats.filesScanned++;
      const originalCode = fs.readFileSync(filePath, 'utf-8');
      const result = this.transpileComponent(originalCode, filePath);

      if (result.hasChanges) {
        fs.writeFileSync(filePath, result.code, 'utf-8');
        this.stats.filesModified++;
        this.stats.mutationsApplied += result.mutations.length;
        remediatedFiles.push({
          filePath,
          mutations: result.mutations,
          originalCode,
          remediatedCode: result.code
        });
      }
    }

    return remediatedFiles;
  }

  getComponentFiles(dir) {
    let results = [];
    if (!fs.existsSync(dir)) return results;
    const list = fs.readdirSync(dir);
    for (const file of list) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (stat && stat.isDirectory()) {
        if (!['node_modules', '.git', 'dist', 'build', '.next'].includes(file)) {
          results = results.concat(this.getComponentFiles(fullPath));
        }
      } else if (/\.(jsx|tsx|js|ts)$/.test(file) && !/\.(test|spec)\./.test(file)) {
        results.push(fullPath);
      }
    }
    return results;
  }

  transpileComponent(sourceCode, fileName = 'Component.tsx') {
    const isTS = fileName.endsWith('.tsx') || fileName.endsWith('.ts');
    let ast;

    try {
      ast = parse(sourceCode, {
        sourceType: 'module',
        plugins: ['jsx', isTS ? 'typescript' : 'flow', 'classProperties', 'decorators-legacy']
      });
    } catch {
      return { code: sourceCode, hasChanges: false, mutations: [] };
    }

    const mutations = [];
    let lastHeadingLevel = 1;

    traverse(ast, {
      JSXElement: (nodePath) => {
        const opening = nodePath.node.openingElement;
        const tagName = opening.name.name;

        // 1. Days 22–25: Interactive DIV/SPAN -> Accessible Button Semantics & Keyboard Handler
        if (['div', 'span', 'a'].includes(tagName)) {
          const hasOnClick = opening.attributes.some(a => t.isJSXAttribute(a) && a.name.name === 'onClick');
          const hasRole = opening.attributes.some(a => t.isJSXAttribute(a) && a.name.name === 'role');
          const hasTabIndex = opening.attributes.some(a => t.isJSXAttribute(a) && a.name.name === 'tabIndex');

          if (hasOnClick && (!hasRole || !hasTabIndex)) {
            if (!hasRole) {
              opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('role'), t.stringLiteral('button')));
            }
            if (!hasTabIndex) {
              opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('tabIndex'), t.jsxExpressionContainer(t.numericLiteral(0))));
            }

            const hasKeyDown = opening.attributes.some(a => t.isJSXAttribute(a) && ['onKeyDown', 'onKeyPress'].includes(a.name.name));
            if (!hasKeyDown) {
              const clickAttr = opening.attributes.find(a => t.isJSXAttribute(a) && a.name.name === 'onClick');
              if (clickAttr && clickAttr.value && t.isJSXExpressionContainer(clickAttr.value)) {
                const clickExpr = clickAttr.value.expression;

                // Synthesize accessible onKeyDown listener
                opening.attributes.push(
                  t.jsxAttribute(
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
                              t.expressionStatement(t.callExpression(clickExpr, [t.identifier('e')]))
                            ])
                          )
                        ])
                      )
                    )
                  )
                );
              }
            }

            mutations.push({
              type: 'KEYBOARD_ACCESSIBILITY',
              tag: tagName,
              detail: 'Injected role="button", tabIndex={0}, and Enter/Space onKeyDown handler'
            });
          }
        }

        // 2. Days 26–27: Heading Hierarchy Normalization (h1 -> h4 fixed to h1 -> h2)
        if (/^h[1-6]$/.test(tagName) && this.options.fixHeadings) {
          const currentLevel = parseInt(tagName.charAt(1), 10);
          if (currentLevel > lastHeadingLevel + 1) {
            const normalizedLevel = lastHeadingLevel + 1;
            const newTagName = `h${normalizedLevel}`;

            opening.name.name = newTagName;
            if (nodePath.node.closingElement) {
              nodePath.node.closingElement.name.name = newTagName;
            }

            mutations.push({
              type: 'HEADING_HIERARCHY_NORMALIZED',
              tag: tagName,
              detail: `Normalized skipped heading <${tagName}> to sequential <${newTagName}>`
            });

            lastHeadingLevel = normalizedLevel;
          } else {
            lastHeadingLevel = currentLevel;
          }
        }

        // 3. Low-Contrast Tailwind Class Replacement
        if (this.options.normalizeContrast) {
          const classAttr = opening.attributes.find(a => t.isJSXAttribute(a) && ['className', 'class'].includes(a.name.name));
          if (classAttr && classAttr.value && t.isStringLiteral(classAttr.value)) {
            let classVal = classAttr.value.value;
            // Catch notoriously failing Tailwind contrast tokens
            if (classVal.includes('text-gray-300') || classVal.includes('text-gray-400')) {
              classAttr.value.value = classVal.replace(/text-gray-(300|400)/g, 'text-gray-700');
              mutations.push({
                type: 'CONTRAST_TOKEN_REMEDIATED',
                tag: tagName,
                detail: 'Upgraded low APCA contrast Tailwind class to text-gray-700'
              });
            }
          }
        }

        // 4. Day 28: SVGs Missing aria-hidden
        if (tagName === 'svg') {
          const hasAriaHidden = opening.attributes.some(a => t.isJSXAttribute(a) && a.name.name === 'aria-hidden');
          const hasAriaLabel = opening.attributes.some(a => t.isJSXAttribute(a) && ['aria-label', 'aria-labelledby'].includes(a.name.name));
          if (!hasAriaHidden && !hasAriaLabel) {
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('aria-hidden'), t.stringLiteral('true')));
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('focusable'), t.stringLiteral('false')));
            mutations.push({
              type: 'SVG_ISOLATION',
              tag: tagName,
              detail: 'Injected aria-hidden="true" and focusable="false" for decorative icon'
            });
          }
        }

        // 5. Day 28: Form Inputs Missing Labels
        if (['input', 'textarea', 'select'].includes(tagName)) {
          const hasLabel = opening.attributes.some(a => t.isJSXAttribute(a) && ['aria-label', 'aria-labelledby', 'id'].includes(a.name.name));
          if (!hasLabel) {
            const placeholderAttr = opening.attributes.find(a => t.isJSXAttribute(a) && a.name.name === 'placeholder');
            const fallbackLabel = placeholderAttr && t.isStringLiteral(placeholderAttr.value) ? placeholderAttr.value.value : `${tagName} field`;
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('aria-label'), t.stringLiteral(fallbackLabel)));
            mutations.push({
              type: 'FORM_ACCESSIBILITY',
              tag: tagName,
              detail: `Injected aria-label="${fallbackLabel}"`
            });
          }
        }

        // 6. Day 28: Images Missing alt
        if (['img', 'Image'].includes(tagName)) {
          const hasAlt = opening.attributes.some(a => t.isJSXAttribute(a) && a.name.name === 'alt');
          if (!hasAlt) {
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('alt'), t.stringLiteral('')));
            mutations.push({
              type: 'IMAGE_BASELINE_ALT',
              tag: tagName,
              detail: 'Injected decorative baseline alt=""'
            });
          }
        }
      }
    });

    if (mutations.length === 0) {
      return { code: sourceCode, hasChanges: false, mutations: [] };
    }

    const output = generate(ast, { retainLines: false, compact: false }, sourceCode);
    return { code: output.code, hasChanges: true, mutations };
  }
}
