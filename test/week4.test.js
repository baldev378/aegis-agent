import test from 'node:test';
import assert from 'node:assert';
import { EnterpriseASTTranspiler } from '../src/compiler/enterprise-transpiler.js';

test('Week 4 AST Transpiler: Keyboard Listener Synthesis on Interactive Div', async (t) => {
  const transpiler = new EnterpriseASTTranspiler();
  const inputCode = `<div className="custom-btn" onClick={() => handleClick()}>Submit</div>`;
  const result = transpiler.transpileComponent(inputCode);

  assert.strictEqual(result.modified, true, 'Transpiler must flag and modify non-semantic interactive element');
  assert.ok(result.code.includes('role="button"'), 'Must inject role="button"');
  assert.ok(result.code.includes('tabIndex={0}') || result.code.includes('tabIndex='), 'Must inject numeric tabIndex');
  assert.ok(result.code.includes('onKeyDown='), 'Must synthesize onKeyDown listener');
});

test('Week 4 AST Transpiler: Heading Hierarchy Normalization', async (t) => {
  const transpiler = new EnterpriseASTTranspiler();
  const inputCode = `
    function Header() {
      return (
        <div>
          <h1>Main Title</h1>
          <h3>Skipped Subtitle</h3>
        </div>
      );
    }
  `;
  const result = transpiler.transpileComponent(inputCode);
  assert.strictEqual(result.modified, true, 'Transpiler must flag modified heading hierarchy');
  assert.ok(result.code.includes('<h2>') && result.code.includes('</h2>'), 'Transpiler must correct skipped heading levels to h2');
});

test('Week 4 AST Transpiler: Tailwind Contrast Token Remediation & SVG Isolation', async (t) => {
  const transpiler = new EnterpriseASTTranspiler();
  const inputCode = `
    function Card() {
      return (
        <div>
          <p className="text-gray-400 font-medium">Subdued text</p>
          <svg className="icon"><path d="M0 0h24v24H0z"/></svg>
          <input placeholder="Enter email" />
        </div>
      );
    }
  `;
  const result = transpiler.transpileComponent(inputCode);
  assert.ok(result.code.includes('text-gray-700'), 'Must upgrade failing text-gray-400 to compliant text-gray-700');
  assert.ok(result.code.includes('aria-hidden="true"'), 'Must isolate decorative SVG with aria-hidden="true"');
  assert.ok(result.code.includes('aria-label="Enter email"'), 'Must derive accessible name from placeholder');
});
