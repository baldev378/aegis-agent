import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { CDPAccessibilityEngine } from '../src/engine/cdp-axtree.js';
import { AriaStateTracker } from '../src/engine/aria-state-tracker.js';

test('Week 2 CDP Engine: Internal AXTree Extraction & Shadow DOM Penetration', async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Create isolated DOM containing standard buttons and encapsulated Shadow DOM
  await page.setContent(`
    <!DOCTYPE html>
    <html>
      <body>
        <main>
          <button id="standard-btn" aria-label="Submit Order">Submit</button>
          <div id="shadow-host"></div>
        </main>
        <script>
          const host = document.getElementById('shadow-host');
          const shadow = host.attachShadow({ mode: 'open' });
          const shadowBtn = document.createElement('button');
          shadowBtn.innerText = 'Shadow Action Button';
          shadow.appendChild(shadowBtn);
        </script>
      </body>
    </html>
  `);

  const cdp = new CDPAccessibilityEngine(page);
  await cdp.initCDPSession();

  // 1. Verify CDP AXTree reads computed names and roles
  const axTree = await cdp.getFullAXTree();
  assert.ok(axTree.length > 0, 'AXTree must return computed nodes');
  const submitBtn = axTree.find(n => n.role === 'button' && n.name === 'Submit Order');
  assert.ok(submitBtn, 'CDP AXTree must identify button with computed accessible name');

  // 2. Verify Shadow DOM penetration finds encapsulated elements
  const deepNodes = await cdp.extractDeepDOMNodes();
  const foundShadow = deepNodes.find(n => n.innerText.includes('Shadow Action Button'));
  assert.ok(foundShadow, 'Engine must penetrate open ShadowRoot and index inner elements');

  await browser.close();
});

test('Week 2 ARIA Engine: Broken Controls & Ghost ARIA Detection', async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // DOM with broken aria-controls reference
  await page.setContent(`
    <!DOCTYPE html>
    <html>
      <body>
        <button id="toggle-btn" aria-expanded="false" aria-controls="missing-drawer-id">Menu</button>
      </body>
    </html>
  `);

  const tracker = new AriaStateTracker(page);
  const issues = await tracker.auditDynamicToggles();

  assert.ok(issues.length > 0, 'Must detect broken aria-controls reference');
  const brokenRef = issues.find(i => i.type === 'BROKEN_ARIA_CONTROLS');
  assert.ok(brokenRef, 'Must flag pointer to non-existent ID');
  assert.equal(brokenRef.controlsId, 'missing-drawer-id');

  await browser.close();
});
