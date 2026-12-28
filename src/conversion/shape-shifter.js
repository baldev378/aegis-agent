/**
 * Aegis Shape-Shifter Conversion Module
 * Intent Classification, Multi-Armed Bandit (ε-greedy), Statistical Significance, AST Variant Injection
 */

import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';
import _generate from '@babel/generator';
import * as t from '@babel/types';

const traverse = _traverse.default || _traverse;
const generate = _generate.default || _generate;

export class ShapeShifter {
  constructor(options = {}) {
    this.options = options;
    this.variants = new Map();
  }

  classifyIntent(signals = {}) {
    const { timeOnPage = 0, scrollDepth = 0, mouseVelocity = 0, referrer = '', cartTotal = 0 } = signals;

    if (cartTotal > 0 || (scrollDepth > 75 && timeOnPage > 45)) {
      return { intent: 'high_intent_buyer', score: 0.95, recommendedVariant: 'urgency_checkout' };
    }
    if (mouseVelocity > 800 || (timeOnPage < 5 && scrollDepth < 20)) {
      return { intent: 'exit_intent', score: 0.88, recommendedVariant: 'retention_offer' };
    }
    if (referrer.includes('google') || referrer.includes('bing') || scrollDepth > 50) {
      return { intent: 'information_seeking', score: 0.72, recommendedVariant: 'social_proof_detail' };
    }
    return { intent: 'general_browser', score: 0.50, recommendedVariant: 'control' };
  }

  registerVariant(id, stats = {}) {
    const impressions = Number(stats.impressions || stats.views || 1);
    const conversions = Number(stats.conversions || stats.clicks || 0);
    const cvr = impressions > 0 ? conversions / impressions : 0;

    const variant = {
      id,
      impressions,
      conversions,
      cvr,
      ...stats
    };
    this.variants.set(id, variant);
    return variant;
  }

  selectVariant(intent = 'general_browser', epsilon = 0.1) {
    const variantsList = Array.from(this.variants.values());
    if (variantsList.length === 0) return 'control';

    if (Math.random() < epsilon) {
      const randomIdx = Math.floor(Math.random() * variantsList.length);
      return variantsList[randomIdx].id;
    }

    let bestVariant = variantsList[0].id;
    let highestCVR = -1;

    for (const v of variantsList) {
      const cvr = v.impressions > 0 ? v.conversions / v.impressions : 0;
      if (cvr > highestCVR) {
        highestCVR = cvr;
        bestVariant = v.id;
      }
    }

    return bestVariant;
  }

  selectOptimalVariant(intent = 'general_browser', epsilon = 0.1) {
    return this.selectVariant(intent, epsilon);
  }

  calculateSignificance(controlStats = {}, variantStats = {}) {
    const nA = Number(controlStats.impressions || controlStats.views || 1);
    const cA = Number(controlStats.conversions || controlStats.clicks || 0);
    const nB = Number(variantStats.impressions || variantStats.views || 1);
    const cB = Number(variantStats.conversions || variantStats.clicks || 0);

    const pA = cA / nA;
    const pB = cB / nB;
    const pPool = (cA + cB) / (nA + nB);
    const se = Math.sqrt(pPool * (1 - pPool) * (1 / nA + 1 / nB));

    const zScore = se > 0 ? Math.abs((pB - pA) / se) : 0;
    const pValue = Math.exp(-0.717 * zScore - 0.416 * zScore * zScore);
    const isSignificant = zScore >= 1.96;

    return {
      zScore: Number(zScore.toFixed(4)),
      pValue: Number(pValue.toFixed(4)),
      isSignificant,
      lift: pA > 0 ? Number((((pB - pA) / pA) * 100).toFixed(2)) : 0
    };
  }

  calculateStatisticalSignificance(controlStats, variantStats) {
    return this.calculateSignificance(controlStats, variantStats);
  }

  injectVariant(code, variantId = 'control') {
    if (!code || typeof code !== 'string') return code;

    try {
      const ast = parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });

      let modified = false;

      traverse(ast, {
        JSXOpeningElement(path) {
          const isButton = t.isJSXIdentifier(path.node.name, { name: 'button' }) ||
            t.isJSXIdentifier(path.node.name, { name: 'Button' }) ||
            t.isJSXIdentifier(path.node.name, { name: 'a' });

          if (isButton && !modified) {
            const hasVariant = path.node.attributes.some(
              attr => t.isJSXAttribute(attr) && attr.name.name === 'data-variant'
            );

            if (!hasVariant) {
              path.node.attributes.push(
                t.jsxAttribute(t.jsxIdentifier('data-variant'), t.stringLiteral(variantId))
              );
              modified = true;
            }
          }
        }
      });

      if (!modified) {
        return code.replace(/<(button|a|Button)\s+/, `<$1 data-variant="${variantId}" `);
      }

      return generate(ast, { retainLines: true }, code).code;
    } catch (err) {
      return code.replace(/<(button|a|Button)\s+/, `<$1 data-variant="${variantId}" `);
    }
  }

  injectDynamicVariants(code, variantId = 'control') {
    return this.injectVariant(code, variantId);
  }

  injectDynamicVariant(code, variantId = 'control') {
    return this.injectVariant(code, variantId);
  }

  optimize(code, opts = {}) {
    return this.injectVariant(code, opts.variant || 'urgency_checkout');
  }
}

// Standalone Helper Function Exports
const defaultShapeShifter = new ShapeShifter();

export function classifyIntent(signals) {
  return defaultShapeShifter.classifyIntent(signals);
}

export function registerVariant(id, stats) {
  return defaultShapeShifter.registerVariant(id, stats);
}

export function selectVariant(intent, epsilon) {
  return defaultShapeShifter.selectVariant(intent, epsilon);
}

export function selectOptimalVariant(intent, epsilon) {
  return defaultShapeShifter.selectOptimalVariant(intent, epsilon);
}

export function calculateSignificance(controlStats, variantStats) {
  return defaultShapeShifter.calculateSignificance(controlStats, variantStats);
}

export function calculateStatisticalSignificance(controlStats, variantStats) {
  return defaultShapeShifter.calculateStatisticalSignificance(controlStats, variantStats);
}

export function injectVariant(code, variantId) {
  return defaultShapeShifter.injectVariant(code, variantId);
}

export function injectDynamicVariants(code, variantId) {
  return defaultShapeShifter.injectDynamicVariants(code, variantId);
}

export function injectDynamicVariant(code, variantId) {
  return defaultShapeShifter.injectDynamicVariant(code, variantId);
}

export function optimize(code, opts) {
  return defaultShapeShifter.optimize(code, opts);
}

export default ShapeShifter;
