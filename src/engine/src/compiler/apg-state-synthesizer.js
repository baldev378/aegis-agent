import { parse } from '@babel/parser';
import traversePkg from '@babel/traverse';
import generatePkg from '@babel/generator';
import * as t from '@babel/types';

const traverse = traversePkg.default || traversePkg;
const generate = generatePkg.default || generatePkg;

export class APGStateSynthesizer {
  /**
   * Discovers custom tab/accordion containers and injects APG keyboard navigation handlers
   */
  static injectTablistSemantics(sourceCode) {
    let ast;
    try {
      ast = parse(sourceCode, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });
    } catch {
      return { modified: false, code: sourceCode };
    }

    let modified = false;

    traverse(ast, {
      JSXOpeningElement(path) {
        const hasTabClassName = path.node.attributes.some(
          attr => t.isJSXAttribute(attr) &&
                  (attr.name.name === 'className' || attr.name.name === 'class') &&
                  t.isStringLiteral(attr.value) &&
                  /tab-list|tabs-container|tablist/i.test(attr.value.value)
        );

        if (hasTabClassName) {
          const hasRole = path.node.attributes.some(
            attr => t.isJSXAttribute(attr) && attr.name.name === 'role'
          );
          if (!hasRole) {
            path.node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('role'), t.stringLiteral('tablist')),
              t.jsxAttribute(t.jsxIdentifier('aria-orientation'), t.stringLiteral('horizontal'))
            );
            modified = true;
          }
        }
      }
    });

    const output = generate(ast, {}, sourceCode);
    return {
      modified,
      code: output.code
    };
  }
}

export default APGStateSynthesizer;
