import { parse } from '@babel/parser';
import traversePkg from '@babel/traverse';
import generatePkg from '@babel/generator';
import * as t from '@babel/types';

const traverse = traversePkg.default || traversePkg;
const generate = generatePkg.default || generatePkg;

export function classifyIntent(signals = {}) {
  const { referrer = '', utm_campaign = '', dwellTimeSeconds = 0, isMobile = false } = signals;

  let score = 50;
  if (referrer.includes('linkedin.com') || utm_campaign.includes('enterprise')) {
    score += 35;
    return {
      segment: 'enterprise_buyer',
      isHighIntent: score >= 70,
      intentScore: score
    };
  }

  if (isMobile && dwellTimeSeconds >= 15) {
    score += 30;
    return {
      segment: 'mobile_high_intent',
      isHighIntent: true,
      intentScore: score
    };
  }

  return {
    segment: 'general_traffic',
    isHighIntent: dwellTimeSeconds > 40,
    intentScore: score + (dwellTimeSeconds > 40 ? 25 : 0)
  };
}

// Standard Normal Cumulative Distribution Function for p-value
function normalCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp(-z * z / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
}

export class ShapeShifter {
  constructor(options = {}) {
    this.epsilon = options.epsilon ?? 0.1;
    this.variants = new Map();
  }

  registerVariant(segment, variantId, stats = { impressions: 0, conversions: 0 }) {
    if (!this.variants.has(segment)) {
      this.variants.set(segment, new Map());
    }
    this.variants.get(segment).set(variantId, {
      impressions: stats.impressions || 0,
      conversions: stats.conversions || 0
    });
  }

  selectOptimalVariant(segment) {
    const segmentMap = this.variants.get(segment);
    if (!segmentMap || segmentMap.size === 0) return 'default';

    // Epsilon-Greedy exploration
    if (Math.random() < this.epsilon) {
      const keys = Array.from(segmentMap.keys());
      return keys[Math.floor(Math.random() * keys.length)];
    }

    let bestVariant = null;
    let highestRate = -1;

    for (const [variantId, stats] of segmentMap.entries()) {
      const rate = stats.impressions > 0 ? stats.conversions / stats.impressions : 0;
      if (rate > highestRate) {
        highestRate = rate;
        bestVariant = variantId;
      }
    }

    return bestVariant || 'default';
  }

  calculateSignificance(control, variant) {
    const N1 = control.impressions || 1;
    const X1 = control.conversions || 0;
    const N2 = variant.impressions || 1;
    const X2 = variant.conversions || 0;

    const p1 = X1 / N1;
    const p2 = X2 / N2;

    const pPool = (X1 + X2) / (N1 + N2);
    const se = Math.sqrt(pPool * (1 - pPool) * ((1 / N1) + (1 / N2))) || 0.0001;
    const zScore = (p2 - p1) / se;
    const pValue = 2 * (1 - normalCdf(Math.abs(zScore)));
    const liftPercentage = Number((((p2 - p1) / p1) * 100).toFixed(1));

    return {
      isSignificant: Math.abs(zScore) > 1.96,
      zScore: Number(zScore.toFixed(4)),
      pValue: Number(pValue.toFixed(6)),
      liftPercentage
    };
  }

  injectDynamicVariants(sourceCode, componentName = 'DynamicCTA') {
    let modified = false;
    let ast;
    try {
      ast = parse(sourceCode, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });
    } catch {
      return { modified: false, code: sourceCode };
    }

    traverse(ast, {
      JSXOpeningElement(path) {
        const tagName = path.node.name.name;
        if (tagName === 'button' || tagName === 'a' || tagName === 'div') {
          const hasVariant = path.node.attributes.some(
            attr => t.isJSXAttribute(attr) && attr.name.name === 'data-aegis-variant'
          );
          if (!hasVariant && !modified) {
            path.node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('data-aegis-variant'), t.stringLiteral('dynamic-target')),
              t.jsxAttribute(t.jsxIdentifier('data-aegis-component'), t.stringLiteral(componentName))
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

export default ShapeShifter;
