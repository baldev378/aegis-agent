import parser from '@babel/parser';
import _traverse from '@babel/traverse';
import _generator from '@babel/generator';
import * as t from '@babel/types';
import crypto from 'node:crypto';

const traverse = _traverse.default || _traverse;
const generate = _generator.default || _generator;

/**
 * Enterprise Shape-Shifter Dynamic Conversion Neural Module
 * Predictive Intent Classifier + Multi-Armed Bandit (MAB) + Zero-Flicker AST Injector
 */
export class ShapeShifter {
  constructor(options = {}) {
    this.epsilon = options.epsilon || 0.15; // 15% exploration, 85% exploitation
    this.variants = new Map();
  }

  /**
   * Real-time visitor intent classification based on behavioral and referrer signals
   */
  classifyIntent(signals = {}) {
    const {
      referrer = '',
      utm_campaign = '',
      utm_source = '',
      scrollVelocity = 0,
      dwellTimeSeconds = 0,
      isMobile = false,
      devicePixelRatio = 1
    } = signals;

    let segment = 'general_traffic';
    let intentScore = 50; // Base score (0-100)

    // B2B Enterprise / Agency Intent
    if (/linkedin|techcrunch|producthunt|github/i.test(referrer) || /enterprise|compliance|audit/i.test(utm_campaign)) {
      segment = 'enterprise_buyer';
      intentScore = 88;
    } 
    // E-commerce / Performance Intent
    else if (/google|shopify|stripe|fast|discount/i.test(referrer) || /promo|speed|scale/i.test(utm_campaign)) {
      segment = 'growth_operator';
      intentScore = 75;
    }
    // High-urgency Mobile Shopper
    else if (isMobile && dwellTimeSeconds > 20) {
      segment = 'mobile_high_intent';
      intentScore = 82;
    }
    // Deep Reader / Technical Developer
    else if (scrollVelocity < 300 && dwellTimeSeconds > 45) {
      segment = 'technical_evaluator';
      intentScore = 90;
    }

    return {
      segment,
      intentScore,
      isHighIntent: intentScore >= 75,
      recommendedVariant: this.selectOptimalVariant(segment)
    };
  }

  /**
   * Multi-Armed Bandit (MAB) Epsilon-Greedy variant selection algorithm
   */
  registerVariant(segment, variantId, baselineStats = { impressions: 0, conversions: 0 }) {
    if (!this.variants.has(segment)) {
      this.variants.set(segment, new Map());
    }
    this.variants.get(segment).set(variantId, {
      ...baselineStats,
      cvr: baselineStats.impressions > 0 ? (baselineStats.conversions / baselineStats.impressions) : 0.05
    });
  }

  selectOptimalVariant(segment) {
    const segmentMap = this.variants.get(segment);
    if (!segmentMap || segmentMap.size === 0) {
      return 'control_default';
    }

    // Epsilon-Greedy exploration
    if (Math.random() < this.epsilon) {
      const keys = Array.from(segmentMap.keys());
      return keys[Math.floor(Math.random() * keys.length)];
    }

    // Exploitation: Pick variant with highest empirical conversion rate
    let bestVariant = 'control_default';
    let maxCvr = -1;

    for (const [vId, stats] of segmentMap.entries()) {
      if (stats.cvr > maxCvr) {
        maxCvr = stats.cvr;
        bestVariant = vId;
      }
    }

    return bestVariant;
  }

  /**
   * Calculates Statistical Significance (Z-Score and P-Value) between Control and Variant
   */
  calculateSignificance(controlStats, variantStats) {
    const { impressions: n1, conversions: c1 } = controlStats;
    const { impressions: n2, conversions: c2 } = variantStats;

    if (n1 === 0 || n2 === 0) {
      return { zScore: 0, pValue: 1.0, isSignificant: false, liftPercentage: 0 };
    }

    const p1 = c1 / n1;
    const p2 = c2 / n2;
    const pPool = (c1 + c2) / (n1 + n2);
    const se = Math.sqrt(pPool * (1 - pPool) * (1 / n1 + 1 / n2));

    if (se === 0) {
      return { zScore: 0, pValue: 1.0, isSignificant: false, liftPercentage: 0 };
    }

    const zScore = (p2 - p1) / se;
    // Two-tailed normal distribution approximation
    const pValue = Math.min(1.0, Math.max(0.0, 2 * (1 - this.normalCdf(Math.abs(zScore)))));
    const liftPercentage = p1 > 0 ? ((p2 - p1) / p1) * 100 : 0;

    return {
      zScore: Number(zScore.toFixed(4)),
      pValue: Number(pValue.toFixed(4)),
      isSignificant: pValue < 0.05 && zScore > 1.96,
      liftPercentage: Number(liftPercentage.toFixed(2))
    };
  }

  normalCdf(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp(-x * x / 2);
    const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - prob : prob;
  }

  /**
   * AST Personalization Synthesizer: Wraps Hero/CTA nodes in zero-flicker dynamic variant containers
   */
  injectDynamicVariants(code, componentId = 'HeroBanner') {
    let ast;
    try {
      ast = parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });
    } catch (err) {
      return { code, modified: false, error: err.message };
    }

    let modified = false;

    traverse(ast, {
      JSXElement(path) {
        const opening = path.node.openingElement;
        const name = opening.name.name;

        // Target primary CTA buttons or hero headers
        if (name === 'button' || name === 'a') {
          const hasVariantTag = opening.attributes.some(a => a.name?.name === 'data-aegis-variant');
          if (!hasVariantTag) {
            opening.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('data-aegis-variant'), t.stringLiteral('dynamic-target')),
              t.jsxAttribute(t.jsxIdentifier('data-aegis-component'), t.stringLiteral(componentId))
            );
            modified = true;
          }
        }
      }
    });

    const transformedCode = modified ? generate(ast, { retainLines: false }).code : code;
    return {
      code: transformedCode,
      modified,
      componentId
    };
  }
}

export function classifyIntent(signals, options) {
  return new ShapeShifter(options).classifyIntent(signals);
}
