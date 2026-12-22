import fs from 'fs';
import path from 'path';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import generateModule from '@babel/generator';
import * as t from '@babel/types';

const traverse = traverseModule.default || traverseModule;
const generate = generateModule.default || generateModule;

export class EnterpriseTranspiler {
  constructor(options = {}) {
    this.options = {
      standard: options.standard || 'IS_5568_EAA_2025',
      autoAriaLabel: true,
      fixHeadings: true,
      fixContrast: true,
      ...options
    };
    this.stats = { filesScanned: 0, filesModified: 0, mutationsApplied: 0 };
  }

  scanAndRemediateDirectory(directoryPath) {
    if (!fs.existsSync(directoryPath)) {
      console.warn(`[AEGIS] Source directory not found: ${directoryPath}`);
      return [];
    }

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
    } catch (e) {
      return { code: sourceCode, hasChanges: false, mutations: [] };
    }

    const mutations = [];
    let headingLevelStack = [0];

    traverse(ast, {
      JSXElement: (nodePath) => {
        const opening = nodePath.node.openingElement;
        const tagName = opening.name.name;

        // 1. Interactive DIV/SPAN without role or tabIndex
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

            // Inject Enter/Space Keyboard accessibility listener if missing
            const hasKeyDown = opening.attributes.some(a => t.isJSXAttribute(a) && ['onKeyDown', 'onKeyPress'].includes(a.name.name));
            if (!hasKeyDown) {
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
                            t.expressionStatement(t.callExpression(opening.attributes.find(a => a.name?.name === 'onClick').value.expression, [t.identifier('e')]))
                          ])
                        )
                      ])
                    )
                  )
                )
              );
            }

            mutations.push({ type: 'KEYBOARD_ACCESSIBILITY', tag: tagName, detail: 'Injected role="button", tabIndex={0}, and onKeyDown handler' });
          }
        }

        // 2. Images missing alt attribute
        if (tagName === 'img' || tagName === 'Image') {
          const hasAlt = opening.attributes.some(a => t.isJSXAttribute(a) && a.name.name === 'alt');
          if (!hasAlt) {
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('alt'), t.stringLiteral('')));
            mutations.push({ type: 'MISSING_ALT', tag: tagName, detail: 'Injected empty alt="" for decorative baseline' });
          }
        }

        // 3. SVGs missing aria-hidden
        if (tagName === 'svg') {
          const hasAriaHidden = opening.attributes.some(a => t.isJSXAttribute(a) && a.name.name === 'aria-hidden');
          const hasAriaLabel = opening.attributes.some(a => t.isJSXAttribute(a) && (a.name.name === 'aria-label' || a.name.name === 'aria-labelledby'));
          if (!hasAriaHidden && !hasAriaLabel) {
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('aria-hidden'), t.stringLiteral('true')));
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('focusable'), t.stringLiteral('false')));
            mutations.push({ type: 'SVG_ISOLATION', tag: tagName, detail: 'Injected aria-hidden="true" and focusable="false"' });
          }
        }

        // 4. Form Controls (input, select, textarea) missing aria-label
        if (['input', 'textarea', 'select'].includes(tagName)) {
          const hasAriaLabel = opening.attributes.some(a => t.isJSXAttribute(a) && ['aria-label', 'aria-labelledby', 'id'].includes(a.name.name));
          if (!hasAriaLabel) {
            const placeholderAttr = opening.attributes.find(a => t.isJSXAttribute(a) && a.name.name === 'placeholder');
            const fallbackLabel = placeholderAttr && t.isStringLiteral(placeholderAttr.value) ? placeholderAttr.value.value : `${tagName} input`;
            opening.attributes.push(t.jsxAttribute(t.jsxIdentifier('aria-label'), t.stringLiteral(fallbackLabel)));
            mutations.push({ type: 'FORM_ACCESSIBILITY', tag: tagName, detail: `Injected aria-label="${fallbackLabel}"` });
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
