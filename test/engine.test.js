import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAPCA, analyzeSpatialCollisions, calculateKendallTau } from '../src/engine/analyzer.js';

// ==========================================
// 1. W3C APCA 3.0 BENCHMARK TEST SUITE
// ==========================================
test('APCA Math Engine: Standard High Contrast Bounds', () => {
  // Pure Black text on Pure White background should be close to Lc -106
  const blackOnWhite = calculateAPCA([0, 0, 0], [255, 255, 255]);
  assert.ok(blackOnWhite <= -100, `Expected Lc <= -100 for black on white, got ${blackOnWhite}`);

  // Pure White text on Pure Black background should be close to Lc +108
  const whiteOnBlack = calculateAPCA([255, 255, 255], [0, 0, 0]);
  assert.ok(whiteOnBlack >= 100, `Expected Lc >= 100 for white on black, got ${whiteOnBlack}`);
});

test('APCA Math Engine: Low Contrast Failure Detection', () => {
  // Light gray (#A0A0A0) on White (#FFFFFF)
  const lowContrast = calculateAPCA([160, 160, 160], [255, 255, 255]);
  assert.ok(Math.abs(lowContrast) < 45, `Low contrast gray should fail APCA body text threshold (got ${lowContrast})`);
});

test('APCA Math Engine: Polarity Consistency', () => {
  // Dark text on light background MUST yield negative Lc
  const darkOnLight = calculateAPCA([50, 50, 50], [240, 240, 240]);
  assert.ok(darkOnLight < 0, 'Dark text on light background must be negative polarity');

  // Light text on dark background MUST yield positive Lc
  const lightOnDark = calculateAPCA([240, 240, 240], [50, 50, 50]);
  assert.ok(lightOnDark > 0, 'Light text on dark background must be positive polarity');
});

// ==========================================
// 2. 2D EUCLIDEAN TOUCH TARGET TEST SUITE
// ==========================================
test('Spatial Collision Matrix: Sub-Pixel Touch Collisions (<24px WCAG 2.5.8)', () => {
  const mockButtons = [
    { id: 'btn-1', rect: { x: 10, y: 10, width: 20, height: 20 } },
    { id: 'btn-2', rect: { x: 15, y: 15, width: 20, height: 20 } } // Heavily overlapping
  ];

  const collisions = analyzeSpatialCollisions(mockButtons);
  assert.equal(collisions.length, 1, 'Expected collision to be detected between adjacent sub-pixel buttons');
  assert.ok(collisions[0].distance < 24, `Distance should be < 24px, got ${collisions[0].distance}`);
});

test('Spatial Collision Matrix: Safe Distances Passes Cleanly', () => {
  const mockButtons = [
    { id: 'btn-1', rect: { x: 0, y: 0, width: 44, height: 44 } },
    { id: 'btn-2', rect: { x: 100, y: 100, width: 44, height: 44 } }
  ];

  const collisions = analyzeSpatialCollisions(mockButtons);
  assert.equal(collisions.length, 0, 'Buttons spaced far apart should yield zero collision warnings');
});

// ==========================================
// 3. KENDALL TAU TOPOLOGICAL READING ORDER
// ==========================================
test('Kendall Tau: Perfect Reading Order Concordance (Tau = 1.0)', () => {
  const domOrder = [1, 2, 3, 4, 5];
  const spatialOrder = [1, 2, 3, 4, 5];

  const tau = calculateKendallTau(domOrder, spatialOrder);
  assert.equal(tau, 1.0, 'Identical visual and DOM order must yield Tau = 1.0');
});

test('Kendall Tau: Completely Inverted Reading Order (Tau = -1.0)', () => {
  const domOrder = [1, 2, 3, 4];
  const spatialOrder = [4, 3, 2, 1];

  const tau = calculateKendallTau(domOrder, spatialOrder);
  assert.equal(tau, -1.0, 'Inverted visual order must yield Tau = -1.0');
});

test('Kendall Tau: Real-World Flexbox Reverse Discordance', () => {
  // DOM is [Nav, Main, Sidebar], but CSS flex-direction: row-reverse renders [Sidebar, Main, Nav]
  const domOrder = ['nav', 'main', 'sidebar'];
  const spatialOrder = ['sidebar', 'main', 'nav'];

  const tau = calculateKendallTau(domOrder, spatialOrder);
  assert.ok(tau < 0, `Row-reversed layout should produce negative Tau correlation (got ${tau})`);
});
