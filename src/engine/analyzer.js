/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Core Mathematical Analyzer & Axe-Core Bridge
 */

import { AxeBuilder } from '@axe-core/playwright';

/**
 * Converts sRGB channel (0-255) to linear luminance.
 * @param {number} val
 * @returns {number}
 */
function sRGBtoY(rgb) {
  const [r, g, b] = rgb.map(c => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
}

/**
 * W3C APCA 3.0 Photopic Ocular Contrast (Lc) calculation.
 * @param {[number, number, number]} txtRgb - Text [r, g, b]
 * @param {[number, number, number]} bgRgb - Background [r, g, b]
 * @returns {number} Lc lightness contrast (-108 to +106)
 */
export function calculateAPCA(txtRgb, bgRgb) {
  const yTxt = sRGBtoY(txtRgb);
  const yBg = sRGBtoY(bgRgb);

  // Soft clamp black threshold
  const clampYTxt = yTxt > 0.022 ? yTxt : yTxt + Math.pow(0.022 - yTxt, 1.414);
  const clampYBg = yBg > 0.022 ? yBg : yBg + Math.pow(0.022 - yBg, 1.414);

  if (Math.abs(clampYBg - clampYTxt) < 0.0005) return 0.0;

  let sapc = 0;
  if (clampYBg > clampYTxt) {
    // Dark text on light background (positive contrast)
    sapc = (Math.pow(clampYBg, 0.56) - Math.pow(clampYTxt, 0.57)) * 1.14;
    return (sapc - 0.027) * 100;
  } else {
    // Light text on dark background (negative / inverted contrast)
    sapc = (Math.pow(clampYBg, 0.65) - Math.pow(clampYTxt, 0.62)) * 1.14;
    return (sapc + 0.027) * 100;
  }
}

/**
 * 2D Euclidean Spatial Collision Matrix (<24px, WCAG 2.5.8 Target Size).
 * @param {Array<{ id: string, x: number, y: number, width: number, height: number }>} elements
 * @returns {Array<{ el1: string, el2: string, distance: number, collision: boolean }>}
 */
export function detectSpatialTouchCollisions(elements) {
  const violations = [];

  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const a = elements[i];
      const b = elements[j];

      // Centers
      const ax = a.x + a.width / 2;
      const ay = a.y + a.height / 2;
      const bx = b.x + b.width / 2;
      const by = b.y + b.height / 2;

      const dist = Math.sqrt(Math.pow(ax - bx, 2) + Math.pow(ay - by, 2));

      // Minimum target distance threshold (24px)
      if (dist < 24) {
        violations.push({
          el1: a.id,
          el2: b.id,
          distance: dist,
          collision: true,
        });
      }
    }
  }

  return violations;
}

/**
 * Kendall's Tau (τ) Reading-Order Rank Correlation.
 * @param {number[]} domOrder
 * @param {number[]} visualOrder
 * @returns {number} tau rank correlation between -1.0 and 1.0
 */
export function calculateKendallsTau(domOrder, visualOrder) {
  const n = domOrder.length;
  if (n <= 1) return 1.0;

  let concordant = 0;
  let discordant = 0;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const domDiff = domOrder[i] - domOrder[j];
      const visualDiff = visualOrder[i] - visualOrder[j];

      if (domDiff * visualDiff > 0) {
        concordant++;
      } else if (domDiff * visualDiff < 0) {
        discordant++;
      }
    }
  }

  const denominator = (n * (n - 1)) / 2;
  return (concordant - discordant) / denominator;
}

export const calculateKendallsTauReadingOrder = calculateKendallsTau;
export const calculateKendallTau = calculateKendallsTau;

/**
 * Runs Axe-Core compliance audit on Playwright page.
 * @param {import('playwright').Page} page
 */
export async function runAxeAudit(page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();

  return results;
}
