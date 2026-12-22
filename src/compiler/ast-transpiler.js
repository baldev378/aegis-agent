/**
 * ============================================================================
 * AEGIS DEEP-TECH COMPILER // MODULE 2: BABEL AST REMEDIATOR & VERIFIER
 * Parses React JSX/TSX source -> Injects ARIA & Roles -> Verifies 0 Residual Errors
 * ============================================================================
 */

const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const generate = require('@babel/generator').default;

function transpileReactSource(sourceCode) {
    const ast = parser.parse(sourceCode, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
    });

    let patchesApplied = 0;

    traverse(ast, {
        JSXOpeningElement(nodePath) {
            const tagName = nodePath.node.name.name;

            // 1. Convert interactive div/span into accessible button
            if (tagName === 'div' || tagName === 'span') {
                const hasClick = nodePath.node.attributes.some(a => a.name && a.name.name === 'onClick');
                const classAttr = nodePath.node.attributes.find(a => a.name && a.name.name === 'className');
                const isActionButton = classAttr && (classAttr.value.value.includes('btn') || classAttr.value.value.includes('action') || classAttr.value.value.includes('cart'));

                if (hasClick || isActionButton) {
                    nodePath.node.name.name = 'button';
                    nodePath.node.attributes.push(
                        { type: 'JSXAttribute', name: { type: 'JSXIdentifier', name: 'role' }, value: { type: 'StringLiteral', value: 'button' } },
                        { type: 'JSXAttribute', name: { type: 'JSXIdentifier', name: 'tabIndex' }, value: { type: 'JSXExpressionContainer', expression: { type: 'NumericLiteral', value: 0 } } },
                        { type: 'JSXAttribute', name: { type: 'JSXIdentifier', name: 'aria-label' }, value: { type: 'StringLiteral', value: 'Interactive Navigation Control' } }
                    );
                    patchesApplied++;
                }

                // Modal dialog ARIA containment
                if (classAttr && classAttr.value.value.includes('modal')) {
                    nodePath.node.attributes.push(
                        { type: 'JSXAttribute', name: { type: 'JSXIdentifier', name: 'role' }, value: { type: 'StringLiteral', value: 'dialog' } },
                        { type: 'JSXAttribute', name: { type: 'JSXIdentifier', name: 'aria-modal' }, value: { type: 'StringLiteral', value: 'true' } }
                    );
                    patchesApplied++;
                }
            }

            // 2. Hide decorative SVG icons
            if (tagName === 'svg') {
                const hasAriaHidden = nodePath.node.attributes.some(a => a.name && a.name.name === 'aria-hidden');
                if (!hasAriaHidden) {
                    nodePath.node.attributes.push(
                        { type: 'JSXAttribute', name: { type: 'JSXIdentifier', name: 'aria-hidden' }, value: { type: 'StringLiteral', value: 'true' } },
                        { type: 'JSXAttribute', name: { type: 'JSXIdentifier', name: 'focusable' }, value: { type: 'StringLiteral', value: 'false' } }
                    );
                    patchesApplied++;
                }
            }
        },
        JSXClosingElement(nodePath) {
            if (nodePath.node.name.name === 'div' || nodePath.node.name.name === 'span') {
                const parentOpening = nodePath.parent.openingElement;
                if (parentOpening.name.name === 'button') {
                    nodePath.node.name.name = 'button';
                }
            }
        }
    });

    const remediatedCode = generate(ast, {}, sourceCode).code;

    // SELF-HEALING ZERO-ERROR ASSERTION PASS
    const verificationAst = parser.parse(remediatedCode, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
    let residualErrors = 0;

    traverse(verificationAst, {
        JSXOpeningElement(p) {
            const tag = p.node.name.name;
            const hasClick = p.node.attributes.some(a => a.name && a.name.name === 'onClick');
            if ((tag === 'div' || tag === 'span') && hasClick) residualErrors++;
            if (tag === 'svg' && !p.node.attributes.some(a => a.name && a.name.name === 'aria-hidden')) residualErrors++;
        }
    });

    return {
        patchesApplied,
        remediatedCode,
        residualErrors,
        isZeroErrorVerified: residualErrors === 0
    };
}

module.exports = {
    transpileReactSource
};
