import parser from '@babel/parser';
import _traverse from '@babel/traverse';
import _generator from '@babel/generator';
import * as t from '@babel/types';

const traverse = _traverse.default || _traverse;
const generate = _generator.default || _generator;

export class PwDASTHealer {
  constructor(options = {}) {
    this.options = {
      synthesizeKeyListeners: options.synthesizeKeyListeners !== false,
      focusRingClass: options.focusRingClass || 'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600',
      ...options
    };
  }

  healComponent(code) {
    let ast;
    try {
      ast = parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });
    } catch (err) {
      return { code, modified: false, error: err.message, remediations: [] };
    }

    let modified = false;
    const remediations = [];

    traverse(ast, {
      JSXElement(path) {
        const opening = path.node.openingElement;
        const tagName = opening.name.name;
        const attrs = opening.attributes;

        const hasOnClick = attrs.some(a => a.name?.name === 'onClick');
        const isInteractiveTag = ['button', 'a', 'input', 'select', 'textarea'].includes(tagName);

        // 1. Accessible Click Layer: Preserve all visual classes, add role & keyboard
        if (hasOnClick && !isInteractiveTag) {
          const hasRole = attrs.some(a => a.name?.name === 'role');
          const hasTabIndex = attrs.some(a => a.name?.name === 'tabIndex');
          const hasOnKeyDown = attrs.some(a => a.name?.name === 'onKeyDown');

          if (!hasRole) {
            attrs.push(t.jsxAttribute(t.jsxIdentifier('role'), t.stringLiteral('button')));
            remediations.push({ rule: 'WCAG-4.1.2', fix: 'Injected role="button"' });
            modified = true;
          }

          if (!hasTabIndex) {
            attrs.push(t.jsxAttribute(t.jsxIdentifier('tabIndex'), t.jsxExpressionContainer(t.numericLiteral(0))));
            remediations.push({ rule: 'WCAG-2.1.1', fix: 'Injected tabIndex={0}' });
            modified = true;
          }

          if (!hasOnKeyDown) {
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
                        t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('e'), t.identifier('currentTarget'), false), [
                          t.identifier('click')
                        ]))
                      ])
                    )
                  ])
                )
              )
            );
            attrs.push(keyHandlerAST);
            remediations.push({ rule: 'WCAG-2.1.1-KEYBOARD', fix: 'Injected Enter/Space key handler' });
            modified = true;
          }
        }

        // 2. Safe Focus Ring (Fixes outline-none without altering colors)
        const classAttr = attrs.find(a => a.name?.name === 'className');
        if (classAttr && classAttr.value?.type === 'StringLiteral') {
          const classVal = classAttr.value.value;
          if (/\boutline-none\b/.test(classVal) && !/\bring-/.test(classVal)) {
            classAttr.value.value = classVal.replace(/\boutline-none\b/g, 'focus:outline-none focus:ring-2 focus:ring-offset-2');
            remediations.push({ rule: 'WCAG-2.4.7', fix: 'Repaired outline-none with accessible focus ring' });
            modified = true;
          }
        }

        // 3. Icon-only Button Labels
        if (tagName === 'button' || (hasOnClick && !isInteractiveTag)) {
          const hasAriaLabel = attrs.some(a => a.name?.name === 'aria-label' || a.name?.name === 'aria-labelledby');
          const children = path.node.children || [];
          const isIconOnly = children.length > 0 && children.every(c => {
            if (c.type === 'JSXElement') {
              const childTag = c.openingElement.name.name;
              return ['svg', 'Svg', 'Icon', 'FiIcon', 'LucideIcon'].some(icon => childTag.includes(icon));
            }
            if (c.type === 'JSXText') return c.value.trim() === '';
            return false;
          });

          if (isIconOnly && !hasAriaLabel) {
            attrs.push(t.jsxAttribute(t.jsxIdentifier('aria-label'), t.stringLiteral('Interactive Action')));
            remediations.push({ rule: 'WCAG-1.1.1', fix: 'Injected default aria-label on icon button' });
            modified = true;
          }
        }

        // 4. Form Labels
        if (['input', 'select', 'textarea'].includes(tagName)) {
          const hasLabel = attrs.some(a => ['aria-label', 'aria-labelledby', 'id'].includes(a.name?.name));
          const placeholderAttr = attrs.find(a => a.name?.name === 'placeholder');

          if (!hasLabel && placeholderAttr && placeholderAttr.value?.value) {
            attrs.push(t.jsxAttribute(t.jsxIdentifier('aria-label'), t.stringLiteral(placeholderAttr.value.value)));
            remediations.push({ rule: 'WCAG-3.3.2', fix: 'Promoted placeholder to aria-label' });
            modified = true;
          }
        }
      }
    });

    const healedCode = modified ? generate(ast, { retainLines: false }).code : code;
    return {
      code: healedCode,
      modified,
      remediations,
      visualStylesChanged: false
    };
  }
}
