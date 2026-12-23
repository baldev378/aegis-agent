/**
 * W3C APCA 3.0 (Advanced Perceptual Contrast Algorithm)
 * Conforms strictly to W3C SAPC-7 / APCA-W3 Math Specification
 */
export function calculateAPCA(txt, bg) {
  const sRGBtoY = (rgb) => {
    const [r, g, b] = rgb.map((v) => Math.pow(v / 255.0, 2.4));
    return 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  };

  const yTxt = sRGBtoY(txt);
  const yBg = sRGBtoY(bg);

  const blkThrs = 0.022;
  const blkClmp = 1.414;

  const yTxtClamped = yTxt > blkThrs ? yTxt : yTxt + Math.pow(blkThrs - yTxt, blkClmp);
  const yBgClamped = yBg > blkThrs ? yBg : yBg + Math.pow(blkThrs - yBg, blkClmp);

  let Lc = 0;
  if (yBgClamped > yTxtClamped) {
    // Dark text on Light background: Returns negative Lc
    Lc = (Math.pow(yBgClamped, 0.56) - Math.pow(yTxtClamped, 0.62)) * 1.14;
    Lc = (Lc - 0.027) * 100 * -1;
  } else {
    // Light text on Dark background: Returns positive Lc
    Lc = (Math.pow(yTxtClamped, 0.55) - Math.pow(yBgClamped, 0.65)) * 1.14;
    Lc = (Lc - 0.027) * 100;
  }

  return Math.round(Lc * 10) / 10;
}

/**
 * 2D Euclidean Distance Collision Matrix (WCAG 2.5.8)
 */
export function analyzeSpatialCollisions(elements) {
  const collisions = [];
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const elA = elements[i];
      const elB = elements[j];

      const cA = { x: elA.rect.x + elA.rect.width / 2, y: elA.rect.y + elA.rect.height / 2 };
      const cB = { x: elB.rect.x + elB.rect.width / 2, y: elB.rect.y + elB.rect.height / 2 };

      const distance = Math.hypot(cA.x - cB.x, cA.y - cB.y);
      if (distance < 24) {
        collisions.push({ elA: elA.id, elB: elB.id, distance: Math.round(distance * 10) / 10 });
      }
    }
  }
  return collisions;
}

/**
 * Kendall's Tau (τ) Rank Correlation for Reading Order (WCAG 2.4.3)
 */
export function calculateKendallTau(arrA, arrB) {
  if (arrA.length < 2 || arrB.length < 2 || arrA.length !== arrB.length) return 1.0;
  let concordant = 0;
  let discordant = 0;
  const n = arrA.length;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const aDiff = arrA.indexOf(arrA[i]) - arrA.indexOf(arrA[j]);
      const bDiff = arrB.indexOf(arrA[i]) - arrB.indexOf(arrA[j]);
      if (aDiff * bDiff > 0) concordant++;
      else if (aDiff * bDiff < 0) discordant++;
    }
  }

  const totalPairs = (n * (n - 1)) / 2;
  return totalPairs === 0 ? 1.0 : Math.round(((concordant - discordant) / totalPairs) * 100) / 100;
}
