/**
 * @file shape-shifter.js
 * @description Pillar 4: Autonomous CRO & Personalization Engine.
 * Features:
 * - Multi-Armed Bandit (ε-greedy) Variant Selection
 * - Real-Time Intent Classification (Transactional, Informational, Navigational)
 * - Two-Proportion Z-Test Statistical Significance & P-Value Calculator
 * - Non-Destructive AST Variant Injection & Personalization
 */

import * as parser from '@babel/parser';
import _traverse from '@babel/traverse';
import _generate from '@babel/generator';
import * as t from '@babel/types';

const traverse = _traverse.default || _traverse;
const generate = _generate.default || _generate;

/**
 * Standard Normal Cumulative Distribution Function (Abramowitz & Stegun approximation)
 * @param {number} z - Z-score
 * @returns {number} Cumulative probability
 */
function normalCDF(z) {
  const tVal = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp(-z * z / 2);
  const p = d * tVal * (0.31938153 + tVal * (-0.356563782 + tVal * (1.781477937 + tVal * (-1.821255978 + tVal * 1.330274429))));
  return z >= 0 ? 1 - p : p;
}

/**
 * Classify user search or browsing intent.
 * @param {string|object} input - Query string or context object
 * @param {object} [options={}] - Classification options
 * @returns {object} Intent classification result
 */
export function classifyIntent(input, options = {}) {
  const queryStr = typeof input === 'string' 
    ? input 
    : (input?.query || input?.search || input?.referrer || input?.path || '');
  
  const text = queryStr.toLowerCase();

  const transactionalPatterns = [
    'buy', 'purchase', 'order', 'pricing', 'price', 'discount', 'coupon',
    'deal', 'sale', 'shop', 'cart', 'checkout', 'subscribe', 'pro', 'enterprise', 'cost'
  ];
  const informationalPatterns = [
    'what', 'how', 'why', 'guide', 'tutorial', 'documentation', 'learn',
    'compare', 'review', 'difference', 'explained', 'standard', 'specification'
  ];
  const navigationalPatterns = [
    'login', 'signin', 'sign in', 'portal', 'dashboard', 'account', 'contact',
    'support', 'about', 'home', 'careers'
  ];

  let intent = 'INFORMATIONAL';
  let category = 'INFORMATIONAL';
  let score = 0.65;
  let urgency = 'LOW';
  const matchedKeywords = [];

  const hasTransactional = transactionalPatterns.some(kw => {
    if (text.includes(kw)) { matchedKeywords.push(kw); return true; }
    return false;
  });

  const hasNavigational = navigationalPatterns.some(kw => {
    if (text.includes(kw)) { matchedKeywords.push(kw); return true; }
    return false;
  });

  const hasInformational = informationalPatterns.some(kw => {
    if (text.includes(kw)) { matchedKeywords.push(kw); return true; }
    return false;
  });

  if (hasTransactional) {
    intent = 'HIGH_INTENT_PURCHASE';
    category = 'TRANSACTIONAL';
    score = 0.95;
    urgency = 'HIGH';
  } else if (hasNavigational) {
    intent = 'NAVIGATIONAL';
    category = 'NAVIGATIONAL';
    score = 0.88;
    urgency = 'MEDIUM';
  } else if (hasInformational) {
    intent = 'INFORMATIONAL';
    category = 'INFORMATIONAL';
    score = 0.82;
    urgency = 'LOW';
  } else {
    intent = 'BROWSING';
    category = 'EXPLORATORY';
    score = 0.50;
    urgency = 'LOW';
  }

  return {
    intent,
    category,
    score,
    confidence: score,
    urgency,
    keywords: matchedKeywords,
    recommendedVariant: intent === 'HIGH_INTENT_PURCHASE' ? 'urgency_discount_cta' : 'educational_social_proof',
    toString() { return intent; }
  };
}

/**
 * Select optimal variant using Multi-Armed Bandit ε-greedy strategy.
 * @param {Array<object>} variants - Variant list [{ id, impressions, conversions }]
 * @param {number|object} [epsilonOrOpts=0.1] - Exploration rate ε (0 to 1) or options object
 * @returns {object} Selected variant object
 */
export function selectVariant(variants = [], epsilonOrOpts = 0.1) {
  const epsilon = typeof epsilonOrOpts === 'number' ? epsilonOrOpts : (epsilonOrOpts?.epsilon ?? 0.1);

  if (!Array.isArray(variants) || variants.length === 0) {
    return {
      id: 'control',
      variantId: 'control',
      selectedVariant: 'control',
      conversionRate: 0,
      isExploration: false
    };
  }

  const evaluated = variants.map(v => {
    const imp = Number(v.impressions || v.views || v.trials || 0);
    const conv = Number(v.conversions || v.successes || v.wins || 0);
    const rate = imp > 0 ? conv / imp : 0;
    return {
      ...v,
      id: v.id || v.name || 'variant',
      impressions: imp,
      conversions: conv,
      conversionRate: rate
    };
  });

  const isExploration = Math.random() < epsilon;
  let selected;

  if (isExploration && evaluated.length > 1) {
    const randomIndex = Math.floor(Math.random() * evaluated.length);
    selected = evaluated[randomIndex];
  } else {
    selected = evaluated.reduce((best, cur) => cur.conversionRate > best.conversionRate ? cur : best, evaluated[0]);
  }

  return {
    id: selected.id,
    variantId: selected.id,
    selectedVariant: selected.id,
    conversionRate: selected.conversionRate,
    isExploration,
    variant: selected,
    variants: evaluated,
    toString() { return selected.id; }
  };
}

export const selectOptimalVariant = selectVariant;

/**
 * Calculate statistical significance between Control and Variant (Two-Proportion Z-Test).
 * Supports both:
 * - calculateSignificance(cImp, cConv, vImp, vConv)
 * - calculateSignificance({ impressions, conversions }, { impressions, conversions })
 */
export function calculateSignificance(arg1, arg2, arg3, arg4) {
  let cImp, cConv, vImp, vConv;

  if (typeof arg1 === 'object' && arg1 !== null && typeof arg2 === 'object' && arg2 !== null) {
    cImp = Number(arg1.impressions ?? arg1.views ?? 0);
    cConv = Number(arg1.conversions ?? arg1.wins ?? 0);
    vImp = Number(arg2.impressions ?? arg2.views ?? 0);
    vConv = Number(arg2.conversions ?? arg2.wins ?? 0);
  } else if (typeof arg1 === 'object' && arg1 !== null && arg1.control && arg1.variant) {
    cImp = Number(arg1.control.impressions ?? arg1.control.views ?? 0);
    cConv = Number(arg1.control.conversions ?? arg1.control.wins ?? 0);
    vImp = Number(arg1.variant.impressions ?? arg1.variant.views ?? 0);
    vConv = Number(arg1.variant.conversions ?? arg1.variant.wins ?? 0);
  } else {
    cImp = Number(arg1 || 0);
    cConv = Number(arg2 || 0);
    vImp = Number(arg3 || 0);
    vConv = Number(arg4 || 0);
  }

  const p1 = cImp > 0 ? cConv / cImp : 0;
  const p2 = vImp > 0 ? vConv / vImp : 0;

  if (cImp === 0 || vImp === 0) {
    return {
      zScore: 0,
      pValue: 1.0,
      isSignificant: false,
      significant: false,
      confidence: 0,
      confidenceLevel: 0,
      uplift: 0,
      relativeUplift: 0,
      controlCR: p1,
      variantCR: p2,
      winner: null
    };
  }

  const pooledP = (cConv + vConv) / (cImp + vImp);
  const se = Math.sqrt(pooledP * (1 - pooledP) * (1 / cImp + 1 / vImp));

  let z = 0;
  if (se > 0) {
    z = (p2 - p1) / se;
  }

  const pValue = 2 * (1 - normalCDF(Math.abs(z)));
  const confidence = Math.max(0, Math.min(100, (1 - pValue) * 100));
  const isSignificant = pValue < 0.05;
  const uplift = p1 > 0 ? ((p2 - p1) / p1) * 100 : 0;

  return {
    zScore: Number(z.toFixed(4)),
    pValue: Number(Math.max(0, pValue).toFixed(6)),
    isSignificant,
    significant: isSignificant,
    confidence: Number(confidence.toFixed(2)),
    confidenceLevel: Number(confidence.toFixed(2)),
    uplift: Number(uplift.toFixed(2)),
    relativeUplift: Number(uplift.toFixed(2)),
    controlCR: p1,
    variantCR: p2,
    winner: isSignificant ? (p2 > p1 ? 'variant' : 'control') : null
  };
}

export const calculateStatisticalSignificance = calculateSignificance;

/**
 * Injects dynamic personalization variant into JSX/TSX source code.
 * @param {string} code - React JSX/TSX source code
 * @param {object} variant - Variant config { id, text, cta, intent }
 * @returns {object} Transform result { code, modified, appliedVariant }
 */
export function injectDynamicVariants(code, variant = {}) {
  if (typeof code !== 'string' || !code.trim()) {
    return {
      code: code || '',
      transformedCode: code || '',
      modified: false,
      appliedVariant: variant?.id || 'control',
      toString() { return this.code; }
    };
  }

  const variantId = variant.id || variant.variantId || 'variant_dynamic';
  let modified = false;

  try {
    const ast = parser.parse(code, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript']
    });

    traverse(ast, {
      JSXOpeningElement(path) {
        const tagName = path.node.name?.name;
        if (tagName === 'button' || tagName === 'a' || tagName === 'Button') {
          const hasVariantAttr = path.node.attributes.some(
            attr => t.isJSXAttribute(attr) && (attr.name?.name === 'data-variant' || attr.name?.name === 'data-shape-shifter')
          );

          if (!hasVariantAttr) {
            path.node.attributes.push(
              t.jsxAttribute(t.jsxIdentifier('data-shape-shifter'), t.stringLiteral('active')),
              t.jsxAttribute(t.jsxIdentifier('data-variant-id'), t.stringLiteral(variantId))
            );
            modified = true;
          }
        }
      }
    });

    const transformedCode = modified ? generate(ast, { retainLines: true }, code).code : code;

    return {
      code: transformedCode,
      transformedCode,
      modified,
      appliedVariant: variantId,
      toString() { return transformedCode; }
    };
  } catch (_e) {
    // Non-destructive fallback for malformed snippets
    let fallbackCode = code;
    if (code.includes('<button') && !code.includes('data-shape-shifter')) {
      fallbackCode = code.replace('<button', `<button data-shape-shifter="active" data-variant-id="${variantId}"`);
      modified = true;
    }

    return {
      code: fallbackCode,
      transformedCode: fallbackCode,
      modified,
      appliedVariant: variantId,
      toString() { return fallbackCode; }
    };
  }
}

export const injectVariant = injectDynamicVariants;
export const injectDynamicVariant = injectDynamicVariants;
export const optimize = injectDynamicVariants;

/**
 * ShapeShifter Class
 */
export class ShapeShifter {
  constructor(options = {}) {
    this.options = options;
    this.epsilon = options.epsilon ?? 0.1;
    this.variants = new Map();
  }

  registerVariant(experimentId, variant) {
    if (!this.variants.has(experimentId)) {
      this.variants.set(experimentId, []);
    }
    this.variants.get(experimentId).push(variant);
    return this;
  }

  classifyIntent(input, options) {
    return classifyIntent(input, options || this.options);
  }

  selectVariant(variants, epsilon) {
    return selectVariant(variants || this.variants.get('default') || [], epsilon ?? this.epsilon);
  }

  selectOptimalVariant(variants, epsilon) {
    return this.selectVariant(variants, epsilon);
  }

  calculateSignificance(cImp, cConv, vImp, vConv) {
    return calculateSignificance(cImp, cConv, vImp, vConv);
  }

  calculateStatisticalSignificance(cImp, cConv, vImp, vConv) {
    return calculateSignificance(cImp, cConv, vImp, vConv);
  }

  injectVariant(code, variant) {
    return injectDynamicVariants(code, variant);
  }

  injectDynamicVariants(code, variant) {
    return injectDynamicVariants(code, variant);
  }

  optimize(code, options) {
    return injectDynamicVariants(code, options);
  }

  static classifyIntent(input, options) {
    return classifyIntent(input, options);
  }

  static selectVariant(variants, epsilon) {
    return selectVariant(variants, epsilon);
  }

  static selectOptimalVariant(variants, epsilon) {
    return selectVariant(variants, epsilon);
  }

  static calculateSignificance(cImp, cConv, vImp, vConv) {
    return calculateSignificance(cImp, cConv, vImp, vConv);
  }

  static calculateStatisticalSignificance(cImp, cConv, vImp, vConv) {
    return calculateSignificance(cImp, cConv, vImp, vConv);
  }

  static injectDynamicVariants(code, variant) {
    return injectDynamicVariants(code, variant);
  }
}

export default ShapeShifter;
