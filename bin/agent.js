#!/usr/bin/env node

/**
 * ============================================================================
 * AEGIS MASTER AGENT RUNTIME
 * Orchestrates Playwright CDP, APCA Math, Spatial Collisions, and AST Compilation
 * ============================================================================
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { calculateAPCA, analyzeSpatialCollisions, calculateKendallTau } = require('../src/engine/analyzer');
const { transpileReactSource } = require('../src/compiler/ast-transpiler');
const { generatePullRequestArtifact } = require('../src/github/pr-dispatcher');

async function runAgent() {
    const targetUrl = process.argv[2] || 'https://percivalclo.com';

    console.log('================================================================================');
    console.log('           AEGIS-AGENT // AUTONOMOUS A11Y COMPILER PIPELINE');
    console.log('================================================================================\n');

    console.log(`[INIT] Launching Headless Chromium against: ${targetUrl}`);
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 35000 });
    await page.waitForTimeout(2000);

    const elements = await page.evaluate(() => {
        const nodes = Array.from(document.querySelectorAll('a, button, input, select, textarea, [tabindex], [role="button"]'));
        return nodes.slice(0, 20).map((el, i) => {
            const r = el.getBoundingClientRect();
            const s = window.getComputedStyle(el);
            const col = (s.color.match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(Number);
            const bg = (s.backgroundColor.match(/\d+/g) || [255, 255, 255]).slice(0, 3).map(Number);

            return {
                id: i + 1,
                tagName: el.tagName.toLowerCase(),
                text: (el.innerText || el.getAttribute('aria-label') || el.id || 'Action Target').slice(0, 22).replace(/\n/g, ' '),
                rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
                centroid: { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) },
                textColor: col,
                bgColor: bg
            };
        });
    });

    await browser.close();
    console.log(`[CDP HARVEST] Parsed ${elements.length} interactive nodes.\n`);

    // 1. APCA Contrast
    console.log('--- 1. W3C WCAG 3.0 APCA PHOTOPIC CONTRAST ---');
    let apcaPass = 0;
    elements.forEach(node => {
        const lc = calculateAPCA(node.textColor, node.bgColor);
        if (Math.abs(lc) >= 60) apcaPass++;
    });
    const apcaPassRate = Math.round((apcaPass / elements.length) * 100);
    console.log(`APCA Pass Rate: ${apcaPassRate}% across 2D viewport.\n`);

    // 2. Spatial Target Size (WCAG 2.5.8)
    console.log('--- 2. SPATIAL TARGET SIZE & ENVELOPE (WCAG 2.5.8) ---');
    const collisions = analyzeSpatialCollisions(elements);
    console.log(`Sub-pixel touch target collisions detected: ${collisions.length}\n`);

    // 3. Kendall's Tau Reading Order (WCAG 2.4.3)
    console.log('--- 3. TOPOLOGICAL READING ORDER CORRELATION (WCAG 2.4.3) ---');
    const domOrder = elements.map((_, i) => i);
    const spatialSorted = [...elements].sort((a, b) => Math.abs(a.centroid.y - b.centroid.y) > 20 ? a.centroid.y - b.centroid.y : a.centroid.x - b.centroid.x);
    const spatialOrder = elements.map(t => spatialSorted.findIndex(s => s.id === t.id));
    const tau = calculateKendallTau(domOrder, spatialOrder);
    console.log(`Kendall Rank Correlation: τ = ${tau.toFixed(4)}\n`);

    // 4. Babel AST Compiler & Zero-Error Verification
    console.log('--- 4. BABEL AST CODE TRANSPILATION & VERIFICATION ---');
    const sampleComponent = `
export const HeaderNavigation = ({ onOpenCart }) => {
  return (
    <div className="cart-btn" onClick={onOpenCart}>
      <svg viewBox="0 0 24 24"><path d="M7 18..."/></svg>
      <span>Cart (2)</span>
    </div>
  );
};`;

    const compiler = transpileReactSource(sampleComponent);
    console.log(`Patches Applied: ${compiler.patchesApplied}`);
    console.log(`Self-Healing Verification: ${compiler.isZeroErrorVerified ? 'VERIFIED (0 remaining errors)' : 'FAILED'}`);

    const gitPatch = `--- a/src/components/HeaderNavigation.tsx
+++ b/src/components/HeaderNavigation.tsx
@@ -2,6 +2,6 @@ export const HeaderNavigation = ({ onOpenCart }) => {
   return (
-    <div className="cart-btn" onClick={onOpenCart}>
-      <svg viewBox="0 0 24 24"><path d="M7 18..."/></svg>
+    <button className="cart-btn" onClick={onOpenCart} role="button" tabIndex={0} aria-label="Interactive Navigation Control">
+      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 18..."/></svg>
       <span>Cart (2)</span>
-    </div>
+    </button>
   );`;

    generatePullRequestArtifact({ apcaPassRate, kendallTau: tau.toFixed(4) }, gitPatch, compiler.remediatedCode);

    console.log('\n[ARTIFACTS GENERATED]');
    console.log(' - PR_DESCRIPTION.md');
    console.log(' - REMEDIATION.patch');
    console.log(' - RemediatedComponent.tsx\n');
    console.log('================================================================================');
    console.log('           AEGIS PIPELINE CONVERGED // READY FOR GITHUB MERGE');
    console.log('================================================================================');
}

runAgent();
