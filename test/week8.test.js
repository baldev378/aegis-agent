import { describe, it } from 'node:test';
import assert from 'node:assert';
import { VPATGenerator, generateVPATReport, exportVPATMarkdown } from '../src/compliance/vpat-generator.js';
import { IS5568Certifier, generateCompliancePackage } from '../src/compliance/is5568-certifier.js';

describe('AEGIS Week 8: Legal Compliance & Regulatory Certification Engine', () => {

  it('VPAT 2.5: generates complete Section 508 / WCAG 2.2 AA conformance table', () => {
    const report = generateVPATReport({
      productName: 'Aegis Client Dashboard',
      organization: 'FinTech Corp',
      violations: [
        { wcagCriteria: '1.4.3', ruleId: 'COLOR_CONTRAST_APCA' },
        { wcagCriteria: '2.1.1', ruleId: 'NON_SEMANTIC_CLICKABLE' }
      ],
      unresolvedViolations: []
    });

    assert.strictEqual(report.standard, 'VPAT 2.5 (Revised Section 508 / WCAG 2.2 AA)');
    assert.strictEqual(report.complianceScore, 100);
    assert.strictEqual(report.summary.totalCriteria, 42);
    assert.strictEqual(report.summary.supportingCriteria, 42);
    assert.strictEqual(report.summary.partiallySupporting, 0);
    assert.ok(report.digitalSignature.length === 64, 'Should contain valid SHA-256 signature');

    const markdown = exportVPATMarkdown(report);
    assert.match(markdown, /# 🏛️ VPAT® Version 2.5 Accessibility Conformance Report/);
    assert.match(markdown, /Aegis Client Dashboard/);
    assert.match(markdown, /APCA 3\.0/);
    assert.match(markdown, /Target Size \(Minimum\)/);
  });

  it('VPAT 2.5: marks Partially Supports when unresolved violations exist', () => {
    const report = generateVPATReport({
      productName: 'E-Commerce Storefront',
      violations: [],
      unresolvedViolations: [
        { wcagCriteria: '2.1.2', ruleId: 'KEYBOARD_TRAP' }
      ]
    });

    assert.ok(report.complianceScore < 100);
    assert.strictEqual(report.summary.partiallySupporting, 1);

    const trapCriterion = report.criteriaEvaluations.find(c => c.id === '2.1.2');
    assert.strictEqual(trapCriterion.conformanceLevel, 'Partially Supports');
    assert.ok(trapCriterion.remarks.includes('unresolved element(s) detected'));
  });

  it('IS 5568: generates statutory bilingual Israeli Accessibility Statement', () => {
    const pkg = generateCompliancePackage({
      organizationName: 'Tel Aviv Tech Ltd.',
      organizationNameHe: 'תל אביב טק בע״מ',
      siteUrl: 'https://telaviv-tech.co.il',
      coordinatorName: 'Yossi Cohen',
      coordinatorNameHe: 'יוסי כהן',
      coordinatorEmail: 'access@telaviv-tech.co.il',
      coordinatorPhone: '03-5551234',
      violationsRemediated: 8,
      unresolvedCount: 0
    });

    assert.strictEqual(pkg.isFullyConforming, true);
    assert.strictEqual(pkg.complianceStatus.he, 'עומד במלואו בדרישות התקן (רמה AA)');
    assert.match(pkg.statements.hebrew, /הצהרת נגישות \(תקן ישראלי ת״י 5568/);
    assert.match(pkg.statements.hebrew, /תל אביב טק בע״מ/);
    assert.match(pkg.statements.hebrew, /יוסי כהן/);
    assert.match(pkg.statements.hebrew, /access@telaviv-tech\.co\.il/);

    assert.match(pkg.statements.english, /European Accessibility Act EAA 2025/);
    assert.match(pkg.statements.english, /Fully Conforming \(Level AA\)/);
    assert.ok(pkg.certificateChecksum.length === 64, 'Checksum must be 256-bit hash');
  });

  it('EAA 2025: reflects non-conformance status when unresolved accessibility issues remain', () => {
    const pkg = generateCompliancePackage({
      organizationName: 'EU Retail Services S.A.',
      siteUrl: 'https://eu-retail.eu',
      unresolvedCount: 3
    });

    assert.strictEqual(pkg.isFullyConforming, false);
    assert.strictEqual(pkg.complianceStatus.en, 'Partially Conforming');
    assert.match(pkg.statements.english, /Partially Conforming/);
  });
});
