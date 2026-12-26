import test from 'node:test';
import assert from 'node:assert/strict';
import { PerformanceAgent, optimizeCoreWebVitals } from '../src/perf/performance-agent.js';

test('Aegis Performance & Core Web Vitals Agent Suite', async (t) => {

  await t.test('Subtest 1: Optimizes LCP by preloading hero image and setting fetchPriority', () => {
    const unoptimizedCode = `
      export function Banner() {
        return (
          <div>
            <img src="/hero-banner.jpg" alt="Hero" />
            <img src="/footer-thumb.jpg" alt="Thumbnail" />
          </div>
        );
      }
    `;

    const agent = new PerformanceAgent();
    const result = agent.optimizeAST(unoptimizedCode);

    assert.equal(result.modified, true);
    assert.ok(result.code.includes('fetchPriority="high"'));
    assert.ok(result.code.includes('loading="eager"'));
    assert.ok(result.code.includes('loading="lazy"'));
    assert.ok(result.code.includes('decoding="async"'));
    assert.ok(result.cwvPredictions.lcpImprovementMs < 0);
  });

  await t.test('Subtest 2: Stabilizes CLS by injecting explicit width and height on media', () => {
    const shiftCode = `
      export function MediaFeed() {
        return (
          <section>
            <iframe src="https://youtube.com/embed/123" />
            <img src="/test.png" alt="Test" />
          </section>
        );
      }
    `;

    const result = optimizeCoreWebVitals(shiftCode);
    assert.equal(result.modified, true);
    assert.ok(result.code.includes('width="100%"'));
    assert.ok(result.code.includes('height="450"'));
    assert.ok(result.optimizations.some(o => o.type.startsWith('CLS')));
    assert.ok(result.cwvPredictions.clsReduction < 0);
  });

  await t.test('Subtest 3: Eliminates render-blocking scripts by injecting defer attribute', () => {
    const blockingCode = `
      export function Head() {
        return (
          <head>
            <script src="https://analytics.com/tag.js"></script>
          </head>
        );
      }
    `;

    const agent = new PerformanceAgent();
    const result = agent.optimizeAST(blockingCode);

    assert.equal(result.modified, true);
    assert.ok(result.code.includes('defer'));
    assert.ok(result.optimizations.some(o => o.type === 'INP_SCRIPT_DEFER'));
  });

  await t.test('Subtest 4: Enforces font-display: swap in CSS stylesheets', () => {
    const cssCode = `
      @font-face {
        font-family: 'Inter';
        src: url('/fonts/inter.woff2') format('woff2');
      }
    `;

    const agent = new PerformanceAgent();
    const result = agent.optimizeCSS(cssCode);

    assert.equal(result.modified, true);
    assert.ok(result.css.includes('font-display: swap;'));
    assert.equal(result.fontDisplayInjected, true);
  });
});
