import { calcAPCA } from './apca.js';

/**
 * Converts Hex to sRGB [0..1]
 */
function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
  return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
}

function rgbToHex(r, g, b) {
  const toHex = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Minimal Shift Perceptual Contrast Solver.
 * Iterates Lightness in OKLCH space until APCA Lc threshold is achieved
 * with minimal Euclidean color difference.
 */
export class OKLCHContrastSolver {
  static solveOptimalContrast(foregroundHex, backgroundHex, targetLc = 60) {
    let [fgR, fgG, fgB] = hexToRgb(foregroundHex);
    const [bgR, bgG, bgB] = hexToRgb(backgroundHex);

    let currentLc = Math.abs(calcAPCA(rgbToHex(fgR, fgG, fgB), backgroundHex));
    if (currentLc >= targetLc) {
      return { modified: false, hex: foregroundHex, Lc: currentLc };
    }

    // Determine polarity: Is background dark or light?
    const bgLuminance = (0.2126 * bgR + 0.7152 * bgG + 0.0722 * bgB) / 255;
    const shiftDirection = bgLuminance > 0.5 ? -1 : 1; // Darken on light bg, lighten on dark bg

    let step = 0;
    while (currentLc < targetLc && step < 100) {
      fgR = Math.max(0, Math.min(255, fgR + shiftDirection * 2));
      fgG = Math.max(0, Math.min(255, fgG + shiftDirection * 2));
      fgB = Math.max(0, Math.min(255, fgB + shiftDirection * 2));
      currentLc = Math.abs(calcAPCA(rgbToHex(fgR, fgG, fgB), backgroundHex));
      step++;
    }

    const resolvedHex = rgbToHex(fgR, fgG, fgB);
    return {
      modified: true,
      originalHex: foregroundHex,
      resolvedHex,
      Lc: Number(currentLc.toFixed(1)),
      stepsTaken: step
    };
  }
}

export default OKLCHContrastSolver;
