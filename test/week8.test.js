import { describe, it, test } from 'node:test';
import assert from 'node:assert';
import { VPATGenerator, generateVPATReport, exportVPATMarkdown, WCAG_22_AA_CRITERIA } from '../src/compliance/vpat-generator.js';
import { IS5568Certifier, generateCompliancePackage, generateIsraeliAccessibilityStatement, generateEAAStatement } from '../src/compliance/is5568-certifier.js';

describe('AEGIS Week 8: Legal Compliance & Regulatory Certification Engine', () => {

  test('VPAT 2.5: generates complete Section 508 / WCAG 2.2 AA conformance table', async () => {
    const cleanAudit = {
      productName: 'Aegis Portal',
      version: '2.5.0',
      vendor: 'Aegis Security Ltd',
      violations: [
        { id: 'color-contrast', status: 'resolved' },
        { id: 'image-alt', status: 'fixed' }
      ]
    };

    const report = generateVPATReport(cleanAudit);

    assert.strictEqual(report.standard, 'VPAT 2.5 (Revised Section 508 / WCAG 2.2 AA)');
    assert.strictEqual(report.complianceScore, 100);
    assert.strictEqual(report.isCompliant, true);
    assert.strictEqual(report.unresolvedViolations, 0);
    assert.ok(Array.isArray(report.criteria));
    assert.ok(report.criteria.length >= 40);
    assert.ok(typeof report.digitalSignature === 'string' && report.digitalSignature.length === 64);

    const md = exportVPATMarkdown(report);
    assert.ok(md.includes('Voluntary Product Accessibility Template (VPAT®) Version 2.5'));
    assert.ok(md.includes('| Criteria | Conformance Level | Remarks and Explanations |'));
    assert.ok(md.includes('1.4.3 Contrast (Minimum)'));
    assert.ok(md.includes('2.5.8 Target Size (Minimum)'));
  });

  test('VPAT 2.5: marks Partially Supports when unresolved violations exist', async () => {
    const dirtyAudit = {
      productName: 'Aegis Portal',
      violations: [
        { id: 'color-contrast', description: 'APCA Lc contrast below 60 on hero CTA button', status: 'open' },
        { id: 'target-size', description: 'Touch target collision under 24px', status: 'open' }
      ]
    };

    const report = generateVPATReport(dirtyAudit);

    assert.ok(report.complianceScore < 100);
    assert.strictEqual(report.isCompliant, false);
    assert.strictEqual(report.unresolvedViolations, 2);

    const contrastCriterion = report.criteria.find(c => c.wcagClause === '1.4.3');
    assert.ok(contrastCriterion);
    assert.strictEqual(contrastCriterion.conformanceLevel, 'Partially Supports');
    assert.ok(contrastCriterion.remarksAndExplanations.includes('APCA Lc contrast below 60'));
  });

  test('IS 5568: generates statutory bilingual Israeli Accessibility Statement', async () => {
    const certifier = new IS5568Certifier({
      organizationName: 'כלל פיננסים בע״מ',
      websiteUrl: 'https://clal-finance.co.il',
      accessibilityCoordinator: {
        name: 'דניאל כהן',
        email: 'accessibility@clal-finance.co.il',
        phone: '03-625-1100'
      }
    });

    const compliancePackage = certifier.generateCompliancePackage({ violations: [] });

    assert.strictEqual(compliancePackage.isCompliant, true);
    assert.strictEqual(compliancePackage.is5568Compliant, true);
    assert.strictEqual(compliancePackage.eaaCompliant, true);

    // Verify statutory Hebrew statement content
    assert.ok(compliancePackage.hebrewStatement.includes('הצהרת נגישות לאתר כלל פיננסים בע״מ'));
    assert.ok(compliancePackage.hebrewStatement.includes('תקן ישראלי ת"י 5568'));
    assert.ok(compliancePackage.hebrewStatement.includes('דניאל כהן'));
    assert.ok(compliancePackage.hebrewStatement.includes('W3C APCA 3.0'));

    // Verify statutory English statement content
    assert.ok(compliancePackage.englishStatement.includes('Accessibility Statement for כלל פיננסים בע״מ'));
    assert.ok(compliancePackage.englishStatement.includes('Israeli Standard IS 5568'));
  });

  test('EAA 2025: reflects non-conformance status when unresolved accessibility issues remain', async () => {
    const failingAudit = {
      organizationName: 'Euro-Fintech GmbH',
      violations: [
        { id: 'keyboard-trap', description: 'Modal focus trap missing on navigation dropdown', status: 'open' }
      ]
    };

    const pkg = generateCompliancePackage(failingAudit);

    assert.strictEqual(pkg.isCompliant, false);
    assert.strictEqual(pkg.eaaCompliant, false);
    assert.strictEqual(pkg.isEAACompliant, false);
    assert.ok(pkg.eaaStatement.includes('Partially compliant / Non-compliant'));
    assert.ok(pkg.eaaStatement.includes('Directive (EU) 2019/882'));
  });

});
