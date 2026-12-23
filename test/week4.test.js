import test from 'node:test';
import assert from 'node:assert/strict';
import { EnterpriseTranspiler } from '../src/compiler/enterprise-transpiler.js';

test('Week 4 AST Transpiler: Keyboard Listener Synthesis on Interactive Div', () => {
  const transpiler = new EnterpriseTranspiler();
  const rawJSX = `
    export const Drawer = () => {
      return <div className="btn" onClick={() => toggle()}>Open Cart</div>;
    };
  `;

  const result = transpiler.transpileComponent(rawJSX, 'Drawer.tsx');

  assert.ok(result.hasChanges, 'Transpiler must flag and modify non-semantic interactive element');
  assert.ok(result.code.includes('role="button"'), 'Must inject role="button"');
  assert.ok(result.code.includes('tabIndex={0}'), 'Must inject tabIndex={0}');
  assert.ok(result.code.includes('onKeyDown='), 'Must synthesize onKeyDown listener');
  assert.ok(result.code.includes('Enter'), 'onKeyDown listener must handle Enter key');
});

test('Week 4 AST Transpiler: Heading Hierarchy Normalization', () => {
  const transpiler = new EnterpriseTranspiler();
  // Invalid hierarchy: h1 followed immediately by h4 (skipping h2 and h3)
  const rawJSX = `
    export const Article = () => {
      return (
        <section>
          <h1>Main Article Title</h1>
          <h4>Deep Section (Skipped h2/h3)</h4>
        </section>
      );
    };
  `;

  const result = transpiler.transpileComponent(rawJSX, 'Article.tsx');

  assert.ok(result.hasChanges, 'Transpiler must correct skipped heading levels');
  assert.ok(result.code.includes('<h2>Deep Section'), 'Must normalize <h4> to sequential <h2>');
  assert.ok(!result.code.includes('<h4>'), 'Original broken <h4> must be eliminated');
});

test('Week 4 AST Transpiler: Tailwind Contrast Token Remediation & SVG Isolation', () => {
  const transpiler = new EnterpriseTranspiler();
  const rawJSX = `
    export const Card = () => {
      return (
        <div>
          <p className="text-sm text-gray-400">Low contrast muted disclaimer</p>
          <svg width="16" height="16"><path d="M0 0h16v16H0z"/></svg>
          <input type="email" placeholder="Enter your email" />
        </div>
      );
    };
  `;

  const result = transpiler.transpileComponent(rawJSX, 'Card.tsx');

  assert.ok(result.code.includes('text-gray-700'), 'Must upgrade failing text-gray-400 to compliant text-gray-700');
  assert.ok(result.code.includes('aria-hidden="true"'), 'Must isolate decorative SVG');
  assert.ok(result.code.includes('aria-label="Enter your email"'), 'Must derive accessible name from placeholder');
});
