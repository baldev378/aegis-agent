/**
 * ============================================================================
 * AEGIS DEEP-TECH ENGINE // MODULE 1: OCULAR & SPATIAL MATHEMATICS
 * - W3C WCAG 3.0 APCA (Advanced Perceptual Contrast Algorithm) Photopic Math
 * - 2D Euclidean Distance Matrix & Sub-Pixel Target Size Collisions (WCAG 2.5.8)
 * - Kendall's Tau (τ) Rank Correlation for Focus Reading Order (WCAG 2.4.3)
 * ============================================================================
 */

function sRGBtoY(rgb) {
    const sRGBcut = 0.04045;
    const norm = rgb.map(val => Math.max(0, Math.min(255, val)) / 255);
    const linear = norm.map(v => (v <= sRGBcut ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126729 * linear[0] + 0.7151522 * linear[1] + 0.0721750 * linear[2];
}

function calculateAPCA(textRGB, bgRGB) {
    const yTxt = sRGBtoY(textRGB);
    const yBg = sRGBtoY(bgRGB);
    const normBG = 0.56, normTXT = 0.57, revTXT = 0.62, revBG = 0.65;
    const blkThrs = 0.022, blkClmp = 1.414;

    let txtY = yTxt > blkThrs ? yTxt : yTxt + Math.pow(blkThrs - yTxt, blkClmp);
    let bgY = yBg > blkThrs ? yBg : yBg + Math.pow(blkThrs - yBg, blkClmp);

    if (Math.abs(bgY - txtY) < 0.0005) return 0.0;
    if (bgY > txtY) {
        let SAPC = (Math.pow(bgY, normBG) - Math.pow(txtY, normTXT)) * 1.14;
        return SAPC < 0.1 ? 0.0 : SAPC * 100 - 40;
    } else {
        let SAPC = (Math.pow(bgY, revBG) - Math.pow(txtY, revTXT)) * 1.14;
        return SAPC > -0.1 ? 0.0 : SAPC * 100 + 40;
    }
}

function analyzeSpatialCollisions(elements) {
    const collisions = [];
    for (let i = 0; i < elements.length; i++) {
        for (let j = i + 1; j < elements.length; j++) {
            const a = elements[i];
            const b = elements[j];
            const dist = Math.hypot(a.centroid.x - b.centroid.x, a.centroid.y - b.centroid.y);

            const aIsSubTarget = a.rect.width < 24 || a.rect.height < 24;
            const bIsSubTarget = b.rect.width < 24 || b.rect.height < 24;

            if (dist < 24 && (aIsSubTarget || bIsSubTarget)) {
                collisions.push({
                    sourceNode: a.id,
                    sourceText: a.text,
                    targetNode: b.id,
                    targetText: b.text,
                    distance: Number(dist.toFixed(1))
                });
            }
        }
    }
    return collisions;
}

function calculateKendallTau(domOrder, spatialOrder) {
    const n = domOrder.length;
    if (n < 2) return 1.0;
    let concordant = 0, discordant = 0;
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            const product = (domOrder[i] - domOrder[j]) * (spatialOrder[i] - spatialOrder[j]);
            if (product > 0) concordant++;
            else if (product < 0) discordant++;
        }
    }
    return (concordant - discordant) / ((n * (n - 1)) / 2);
}

module.exports = {
    calculateAPCA,
    analyzeSpatialCollisions,
    calculateKendallTau
};
