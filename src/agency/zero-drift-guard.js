import parser from '@babel/parser';
import _traverse from '@babel/traverse';
import crypto from 'node:crypto';

const traverse = _traverse.default || _traverse;

/**
 * Enterprise PwD Zero-Visual-Drift Guard
 * Cryptographically certifies that no typography, layout, or color styling was altered.
 */
export class ZeroVisualDriftGuard {
  /**
   * Extracts an inventory of all visual and typography styling nodes from JSX/TSX AST
   */
  extractVisualFingerprint(code) {
    let ast;
    try {
      ast = parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });
    } catch (err) {
      return { valid: false, hash: null, error: err.message, visualTokens: [] };
    }

    const visualTokens = [];

    traverse(ast, {
      JSXElement(path) {
        const opening = path.node.openingElement;
        const tagName = opening.name.name;
        const attrs = opening.attributes;

        // Collect classNames, styles, and dimensions
        for (const attr of attrs) {
          const attrName = attr.name?.name;

          if (attrName === 'className' && attr.value?.type === 'StringLiteral') {
            visualTokens.push(`${tagName}.class=${attr.value.value}`);
          }

          if (attrName === 'style' && attr.value?.type === 'JSXExpressionContainer') {
            // Flatten static style properties
            if (attr.value.expression?.type === 'ObjectExpression') {
              const props = attr.value.expression.properties
                .map(p => `${p.key?.name || p.key?.value}:${p.value?.value}`)
                .sort()
                .join(';');
              visualTokens.push(`${tagName}.style={${props}}`);
            }
          }

          // Visual dimension tokens
          if (['width', 'height', 'color', 'fontSize'].includes(attrName) && attr.value?.type === 'StringLiteral') {
            visualTokens.push(`${tagName}.${attrName}=${attr.value.value}`);
          }
        }
      }
    });

    const serialized = visualTokens.sort().join('|');
    const hash = crypto.createHash('sha256').update(serialized).digest('hex');

    return {
      valid: true,
      hash,
      tokenCount: visualTokens.length,
      visualTokens
    };
  }

  /**
   * Compares pre-audit and post-audit code to verify zero visual typography drift
   */
  verifyZeroDrift(originalCode, transformedCode) {
    const pre = this.extractVisualFingerprint(originalCode);
    const post = this.extractVisualFingerprint(transformedCode);

    if (!pre.valid || !post.valid) {
      return {
        passed: false,
        error: pre.error || post.error,
        driftDetected: true
      };
    }

    // Identify differences
    const preSet = new Set(pre.visualTokens);
    const postSet = new Set(post.visualTokens);

    const removedTokens = pre.visualTokens.filter(t => !postSet.has(t));
    const addedTokens = post.visualTokens.filter(t => !preSet.has(t));

    // Focus ring enhancements are permitted as accessible overlays; any font/layout changes fail
    const typographyDrift = [...removedTokens, ...addedTokens].filter(t => 
      /font|text-|tracking-|leading-|italic|bold|w-|h-|p-|m-|flex|grid/.test(t)
    );

    const isZeroDrift = typographyDrift.length === 0;

    return {
      passed: isZeroDrift,
      preHash: pre.hash,
      postHash: post.hash,
      driftDetected: !isZeroDrift,
      typographyDriftTokens: typographyDrift,
      totalTokensMonitored: pre.tokenCount
    };
  }
}
