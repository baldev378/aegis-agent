import test from 'node:test';
import assert from 'node:assert';
import { CDPAccessibilityEngine } from '../src/engine/cdp-axtree.js';

test('Week 2 CDP Engine: AXTree capture and node inspection', async (t) => {
  const engine = new CDPAccessibilityEngine();
  const mockCdpSession = {
    send: async (method) => {
      if (method === 'Accessibility.getFullAXTree') {
        return {
          nodes: [
            { nodeId: 1, role: 'WebArea', name: 'Document Root' },
            { nodeId: 2, role: 'button', name: 'Submit' }
          ]
        };
      }
      return {};
    }
  };
  const result = await engine.captureFullAXTree(mockCdpSession);
  assert.ok(result.nodes.length >= 2, 'Must extract AXTree nodes');
});

test('Week 2 Focus Trap: Modal simulation detects focus containment', async (t) => {
  const engine = new CDPAccessibilityEngine();
  const mockPage = {
    evaluate: async () => ({
      isTrapped: true,
      focusableElementsCount: 3,
      escapeCloses: true,
      tabCycleMaintained: true,
      violations: []
    })
  };
  const result = await engine.simulateFocusTrap(mockPage, '#modal');
  assert.strictEqual(result.isTrapped, true, 'Modal focus must be trapped');
  assert.strictEqual(result.escapeCloses, true, 'Escape must close modal');
});

test('Week 2 Nested Traversal: Shadow DOM and iframe hierarchy', async (t) => {
  const engine = new CDPAccessibilityEngine();
  const mockPage = {
    frames: () => [{ name: () => 'iframe1', url: () => 'https://example.com' }],
    evaluate: async () => [{ tagName: 'custom-widget', mode: 'open', childCount: 2 }]
  };
  const result = await engine.traverseFramesAndShadowDOM(mockPage);
  assert.ok(result.frameCount >= 1, 'Must traverse iframe frames');
  assert.ok(result.shadowRootsCount >= 1, 'Must traverse shadow DOM roots');
});
