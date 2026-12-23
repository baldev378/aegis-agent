/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Core Mathematical Analyzer & Axe-Core Bridge
 */

import { AxeBuilder } from '@axe-core/playwright';

function sRGBtoY(rgb) {
  const [r, g, b] = rgb.map(c => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
}

export function calculateAPCA(txtRgb, bgRgb) {
  const yTxt = sRGBtoY(txtRgb);
  const yBg = sRGBtoY(bgRgb);

  const clampYTxt = yTxt > 0.022 ? yTxt : yTxt + Math.pow(0.022 - yTxt, 1.414);
  const clampYBg = yBg > 0.022 ? yBg : yBg + Math.pow(0.022 - yBg, 1.414);

  if (Math.abs(clampYBg - clampYTxt) < 0.0005) return 0.0;

  let sapc = 0;
  if (clampYBg > clampYTxt) {
    sapc = (Math.pow(clampYBg, 0.56) - Math.pow(clampYTxt, 0.57)) * 1.14;
    return (sapc - 0.027) * 100;
  } else {
    sapc = (Math.pow(clampYTxt, 0.62) - Math.pow(clampYBg, 0.65)) * 1.14;
    return (sapc - 0.027) * 100;
  }
}

export function analyzeSpatialCollisions(elements, threshold = 24) {
  const violations = [];
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const a = elements[i];
      const b = elements[j];

      const ax = a.x + a.width / 2;
      const ay = a.y + a.height / 2;
      const bx = b.x + b.width / 2;
      const by = b.y + b.height / 2;

      const dist = Math.sqrt(Math.pow(ax - bx, 2) + Math.pow(ay - by, 2));

      if (dist < threshold) {
        violations.push({
          a: a.id,
          b: b.id,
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

export const detectSpatialTouchCollisions = analyzeSpatialCollisions;

export function calculateKendallTau(domOrder, visualOrder) {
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

export const calculateKendallsTau = calculateKendallTau;
export const calculateKendallsTauReadingOrder = calculateKendallTau;

export async function runAxeAudit(page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();

  return results;
}
