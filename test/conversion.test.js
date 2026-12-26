import test from 'node:test';
import assert from 'node:assert/strict';
import { ShapeShifter, classifyIntent } from '../src/conversion/shape-shifter.js';

test('Aegis Shape-Shifter Conversion Module Suite', async (t) => {

  await t.test('Subtest 1: Classifies real-time visitor intent from telemetry signals', () => {
    const enterpriseVisitor = classifyIntent({
      referrer: 'https://linkedin.com/feed',
      utm_campaign: 'enterprise-a11y-audit',
      dwellTimeSeconds: 50
    });

    assert.equal(enterpriseVisitor.segment, 'enterprise_buyer');
    assert.equal(enterpriseVisitor.isHighIntent, true);
    assert.ok(enterpriseVisitor.intentScore >= 75);

    const mobileShopper = classifyIntent({
      isMobile: true,
      dwellTimeSeconds: 25
    });

    assert.equal(mobileShopper.segment, 'mobile_high_intent');
    assert.equal(mobileShopper.isHighIntent, true);
  });

  await t.test('Subtest 2: Multi-Armed Bandit variant selection and Statistical Significance', () => {
    const shifter = new ShapeShifter({ epsilon: 0.0 });
    
    shifter.registerVariant('enterprise_buyer', 'variant_roi_calculator', {
      impressions: 1000,
      conversions: 80
    });
    shifter.registerVariant('enterprise_buyer', 'variant_legal_warning', {
      impressions: 1000,
      conversions: 140
    });

    const chosen = shifter.selectOptimalVariant('enterprise_buyer');
    assert.equal(chosen, 'variant_legal_warning');

    const stats = shifter.calculateSignificance(
      { impressions: 1000, conversions: 80 },
      { impressions: 1000, conversions: 140 }
    );

    assert.equal(stats.isSignificant, true);
    assert.ok(stats.zScore > 1.96);
    assert.ok(stats.pValue < 0.05);
    assert.equal(stats.liftPercentage, 75.0);
  });

  await t.test('Subtest 3: AST Dynamic Personalization Variant Injection', () => {
    const shifter = new ShapeShifter();
    const sourceCode = `
      export function Hero() {
        return (
          <div>
            <h1>Transform Your Business</h1>
            <button onClick={() => alert('Clicked')}>Start Free Trial</button>
          </div>
        );
      }
    `;

    const result = shifter.injectDynamicVariants(sourceCode, 'MainHeroCTA');
    assert.equal(result.modified, true);
    assert.ok(result.code.includes('data-aegis-variant="dynamic-target"'));
    assert.ok(result.code.includes('data-aegis-component="MainHeroCTA"'));
  });
});
