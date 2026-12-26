import test from 'node:test';
import assert from 'node:assert/strict';
import { PwDASTHealer } from '../src/compiler/pwd-ast-healer.js';
import { AssistiveTechSimulator } from '../src/engine/assistive-tech-simulator.js';

test('Aegis PwD Enterprise Non-Destructive Healing Suite', async (t) => {
  const healer = new PwDASTHealer();
  const simulator = new AssistiveTechSimulator();

  await t.test('Subtest 1: Preserves client typography classes while injecting keyboard and ARIA parity', () => {
    const clientBrandComponent = `
      export function BrandHero() {
        return (
          <div className="bg-slate-900 py-12">
            <h1 className="font-serif text-3xl font-bold tracking-tight text-white">
              Accessible Banking
            </h1>
            <div
              className="font-sans text-sm font-semibold text-emerald-400 hover:underline"
              onClick={() => window.location.href = '/apply'}
            >
              Open Account Now
            </div>
          </div>
        );
      }
    `;

    const result = healer.healComponent(clientBrandComponent);

    assert.equal(result.modified, true);
    assert.equal(result.visualStylesChanged, false);
    assert.ok(result.code.includes('font-serif text-3xl font-bold tracking-tight text-white'));
    assert.ok(result.code.includes('font-sans text-sm font-semibold text-emerald-400 hover:underline'));
    assert.ok(result.code.includes('role="button"'));
    assert.ok(result.code.includes('tabIndex={0}'));
    assert.ok(result.code.includes('onKeyDown='));

    const simOutput = simulator.simulateScreenReader(result.code);
    assert.equal(simOutput.isFullyAccessibleToPwD, true);
    assert.equal(simOutput.accessiblePercent, 100);
  });

  await t.test('Subtest 2: Intercepts outline-none and injects accessible focus ring without layout shift', () => {
    const componentWithBadFocus = `
      export function InputGroup() {
        return (
          <div className="flex flex-col">
            <label className="text-xs uppercase font-mono">Your Email</label>
            <input
              type="email"
              placeholder="user@example.com"
              className="border p-2 outline-none"
            />
          </div>
        );
      }
    `;

    const result = healer.healComponent(componentWithBadFocus);

    assert.equal(result.modified, true);
    assert.ok(result.code.includes('focus:ring-2 focus:ring-offset-2'));
    assert.ok(result.code.includes('aria-label="user@example.com"'));
    assert.ok(result.code.includes('text-xs uppercase font-mono'));
  });

  await t.test('Subtest 3: Protects icon-only buttons with accessible labels without modifying SVG geometries', () => {
    const iconButtonCode = `
      export function NavControls() {
        return (
          <button className="p-2 bg-transparent text-slate-200">
            <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current">
              <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
            </svg>
          </button>
        );
      }
    `;

    const result = healer.healComponent(iconButtonCode);

    assert.equal(result.modified, true);
    assert.ok(result.code.includes('aria-label="Interactive Action"'));
    assert.ok(result.code.includes('viewBox="0 0 24 24"'));
    assert.ok(result.code.includes('p-2 bg-transparent text-slate-200'));
  });
});
