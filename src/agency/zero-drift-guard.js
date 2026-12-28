import crypto from 'crypto';
import { parse } from '@babel/parser';
import traversePkg from '@babel/traverse';
import * as t from '@babel/types';

const traverse = traversePkg.default || traversePkg;

export class ZeroVisualDriftGuard {
  extractVisualTokens(code) {
    const tokens = [];
    try {
      const ast = parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });

      traverse(ast, {
        JSXOpeningElement(path) {
          const tag = path.node.name.name;
          const elementTokens = [tag];
          for (const attr of path.node.attributes) {
            if (t.isJSXAttribute(attr)) {
              const name = attr.name.name;
              if (name === 'className' || name === 'class') {
                if (t.isStringLiteral(attr.value)) {
                  elementTokens.push(...attr.value.value.trim().split(/\s+/).filter(Boolean));
                }
              } else if (name === 'style') {
                if (t.isJSXExpressionContainer(attr.value)) {
                  elementTokens.push('style:' + JSON.stringify(attr.value.expression));
                }
              }
            }
          }
          tokens.push(elementTokens.join('|'));
        }
      });
    } catch {
      const classMatches = code.match(/className=["']([^"']+)["']/g) || [];
      for (const m of classMatches) {
        tokens.push(m);
      }
    }
    return tokens;
  }

  computeVisualHash(tokens) {
    return crypto.createHash('sha256').update(tokens.join(':::')).digest('hex');
  }

  verifyZeroDrift(originalCode, transformedCode) {
    const preTokens = this.extractVisualTokens(originalCode);
    const postTokens = this.extractVisualTokens(transformedCode);

    const preHash = this.computeVisualHash(preTokens);
    const postHash = this.computeVisualHash(postTokens);

    const preSet = new Set(preTokens.flatMap(t => t.split('|')));
    const postSet = new Set(postTokens.flatMap(t => t.split('|')));

    const driftTokens = [];
    for (const token of preSet) {
      if (!postSet.has(token) && token) {
        driftTokens.push(`removed:${token}`);
      }
    }
    for (const token of postSet) {
      if (!preSet.has(token) && token) {
        driftTokens.push(`added:${token}`);
      }
    }

    const passed = preHash === postHash;
    return {
      passed,
      driftDetected: !passed,
      preHash,
      postHash,
      typographyDriftTokens: driftTokens
    };
  }
}

export default ZeroVisualDriftGuard;
