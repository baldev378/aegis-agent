import test from 'node:test';
import assert from 'node:assert/strict';
import { SEOCompiler, generateJsonLd, auditSeo } from '../src/seo/seo-compiler.js';

test('Aegis SEO Neural Compiler Suite', async (t) => {

  await t.test('Subtest 1: Generates valid Schema.org JSON-LD structured data', () => {
    const orgLd = generateJsonLd('Organization', {
      name: 'Aegis Platform Inc',
      url: 'https://aegis-platform.com',
      logo: 'https://aegis-platform.com/logo.png'
    });

    assert.equal(orgLd['@context'], 'https://schema.org');
    assert.equal(orgLd['@type'], 'Organization');
    assert.equal(orgLd.name, 'Aegis Platform Inc');

    const productLd = generateJsonLd('Product', {
      name: 'Autonomous Agent Pilot',
      price: '4500.00',
      currency: 'USD'
    });

    assert.equal(productLd['@type'], 'Product');
    assert.equal(productLd.offers.price, '4500.00');
    assert.equal(productLd.offers.priceCurrency, 'USD');
  });

  await t.test('Subtest 2: Generates valid XML sitemap with SHA-256 fingerprint', () => {
    const compiler = new SEOCompiler({ siteUrl: 'https://aegis-platform.com' });
    const sitemap = compiler.generateSitemap([
      { path: '/', priority: '1.0' },
      { path: '/audit', priority: '0.9' },
      { path: '/compliance', priority: '0.8' }
    ]);

    assert.ok(sitemap.xml.includes('<loc>https://aegis-platform.com/</loc>'));
    assert.ok(sitemap.xml.includes('<loc>https://aegis-platform.com/audit</loc>'));
    assert.equal(sitemap.totalUrls, 3);
    assert.equal(typeof sitemap.fingerprint, 'string');
    assert.equal(sitemap.fingerprint.length, 64);
  });

  await t.test('Subtest 3: Audits missing SEO tags and flags heading sequence skips', () => {
    const badCode = `
      export default function Page() {
        return (
          <main>
            <h1>Main Title</h1>
            <h3>Skipped Subtitle</h3>
            <p>Some content</p>
          </main>
        );
      }
    `;

    const audit = auditSeo(badCode);
    assert.equal(audit.valid, true);
    assert.ok(audit.issues.some(i => i.code === 'SEO_HEADING_SKIPPED'));
    assert.ok(audit.issues.some(i => i.code === 'SEO_TITLE_MISSING'));
    assert.ok(audit.issues.some(i => i.code === 'SEO_CANONICAL_MISSING'));
    assert.ok(audit.score < 100);
  });

  await t.test('Subtest 4: Programmatically heals skipped headings and normalizes AST', () => {
    const compiler = new SEOCompiler();
    const badHeadingCode = `
      export default function Article() {
        return (
          <div>
            <h1>Hero Title</h1>
            <h3>Wrong Heading Step</h3>
            <h1>Duplicate H1</h1>
          </div>
        );
      }
    `;

    const result = compiler.compile(badHeadingCode);
    assert.equal(result.modified, true);
    // The skipped h3 must be repaired to h2, and duplicate h1 to h2
    assert.ok(result.code.includes('<h2>Wrong Heading Step</h2>'));
    assert.ok(result.code.includes('<h2>Duplicate H1</h2>'));
    assert.ok(!result.code.includes('<h3>'));
  });
});
