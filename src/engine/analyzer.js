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
    // Dark text on light background: Negative polarity (WCAG APCA standard)
    sapc = (Math.pow(clampYBg, 0.56) - Math.pow(clampYTxt, 0.57)) * 1.14;
    return -((sapc - 0.027) * 100);
  } else {
    // Light text on dark background: Positive polarity
    sapc = (Math.pow(clampYTxt, 0.62) - Math.pow(clampYBg, 0.65)) * 1.14;
    return (sapc - 0.027) * 100;
  }
}

export function analyzeSpatialCollisions(elements, threshold = 24) {
  const violations = [];
  if (!Array.isArray(elements)) return violations;

  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const a = elements[i];
      const b = elements[j];

      const ax = a.x ?? a.left ?? a.rect?.x ?? a.rect?.left ?? 0;
      const ay = a.y ?? a.top ?? a.rect?.y ?? a.rect?.top ?? 0;
      const aw = a.width ?? a.w ?? a.rect?.width ?? a.rect?.w ?? 0;
      const ah = a.height ?? a.h ?? a.rect?.height ?? a.rect?.h ?? 0;

      const bx = b.x ?? b.left ?? b.rect?.x ?? b.rect?.left ?? 0;
      const by = b.y ?? b.top ?? b.rect?.y ?? b.rect?.top ?? 0;
      const bw = b.width ?? b.w ?? b.rect?.width ?? b.rect?.w ?? 0;
      const bh = b.height ?? b.h ?? b.rect?.height ?? b.rect?.h ?? 0;

      // Edge-to-edge bounding box distance
      const dx = Math.max(0, Math.max(ax - (bx + bw), bx - (ax + aw)));
      const dy = Math.max(0, Math.max(ay - (by + bh), by - (ay + ah)));
      const edgeDist = Math.sqrt(dx * dx + dy * dy);

      // Center-to-center distance
      const acx = ax + aw / 2;
      const acy = ay + ah / 2;
      const bcx = bx + bw / 2;
      const bcy = by + bh / 2;
      const centerDist = Math.sqrt(Math.pow(acx - bcx, 2) + Math.pow(acy - bcy, 2));

      if (edgeDist < threshold || centerDist < threshold) {
        violations.push({
          a: a.id || `el-${i}`,
          b: b.id || `el-${j}`,
          el1: a.id || `el-${i}`,
          el2: b.id || `el-${j}`,
          distance: edgeDist > 0 ? edgeDist : centerDist,
          collision: true,
        });
      }
    }
  }
  return violations;
}

export const detectSpatialTouchCollisions = analyzeSpatialCollisions;

export function calculateKendallTau(domOrder, visualOrder) {
  let dOrder = domOrder;
  let vOrder = visualOrder;

  // Handle string ID arrays: map IDs to their rank index
  if (Array.isArray(domOrder) && Array.isArray(visualOrder) && typeof domOrder[0] === 'string') {
    dOrder = domOrder.map((_, idx) => idx);
    vOrder = domOrder.map(id => visualOrder.indexOf(id));
  } else if (Array.isArray(domOrder) && domOrder.length > 0 && typeof domOrder[0] === 'object' && !visualOrder) {
    dOrder = domOrder.map(el => el.domIndex ?? el.domOrder ?? el.dom ?? el.index ?? 0);
    vOrder = domOrder.map(el => el.visualIndex ?? el.visualOrder ?? el.visual ?? 0);
  }

  if (!dOrder || !vOrder || dOrder.length <= 1) return 1.0;

  const n = dOrder.length;
  let concordant = 0;
  let discordant = 0;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const domDiff = dOrder[i] - dOrder[j];
      const visualDiff = vOrder[i] - vOrder[j];

      if (domDiff * visualDiff > 0) {
        concordant++;
      } else if (domDiff * visualDiff < 0) {
        discordant++;
      }
    }
  }

  const denominator = (n * (n - 1)) / 2;
  if (denominator === 0) return 1.0;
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
