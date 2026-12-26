/**
 * W3C APCA 3.0 (Advanced Perceptual Contrast Algorithm) Math Engine
 */

export function sRGBtoY(rgb) {
  const [r, g, b] = rgb.map(v => {
    const val = v / 255;
    return val <= 0.04045 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  });
  return 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
}

export function parseColor(colorStr) {
  if (!colorStr) return [0, 0, 0];
  if (colorStr.startsWith('#')) {
    let hex = colorStr.slice(1);
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const num = parseInt(hex, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
  const match = colorStr.match(/\d+/g);
  if (match && match.length >= 3) {
    return [parseInt(match[0], 10), parseInt(match[1], 10), parseInt(match[2], 10)];
  }
  return [0, 0, 0];
}

export function calcAPCA(textHex, bgHex) {
  const txtY = sRGBtoY(parseColor(textHex));
  const bgY = sRGBtoY(parseColor(bgHex));

  // APCA Lightness Contrast (Lc) approximation
  if (Math.abs(txtY - bgY) < 0.0005) return 0.0;

  let Lc;
  if (bgY > txtY) {
    // Dark text on light background (positive Lc)
    Lc = (Math.pow(bgY, 0.56) - Math.pow(txtY, 0.62)) * 1.14;
  } else {
    // Light text on dark background (negative Lc)
    Lc = (Math.pow(bgY, 0.65) - Math.pow(txtY, 0.55)) * 1.14;
  }

  return Number((Lc * 100).toFixed(2));
}

export class ContrastEngine {
  constructor(options = {}) {
    this.minLc = options.minLc || 60.0;
  }

  evaluateContrast(textColor, bgColor) {
    const lc = calcAPCA(textColor, bgColor);
    const absLc = Math.abs(lc);
    const passes = absLc >= this.minLc;

    return {
      lc,
      absLc,
      passes,
      polarity: lc >= 0 ? 'dark-on-light' : 'light-on-dark',
      rating: absLc >= 75 ? 'AAA' : absLc >= 60 ? 'AA' : 'FAIL'
    };
  }
}

export const APCAContrast = ContrastEngine;
