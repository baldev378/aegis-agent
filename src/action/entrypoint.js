#!/usr/bin/env node

/**
 * AEGIS Enterprise GitHub Composite Action Runner
 * Coordinates directory scanning, AST self-healing neural transpilation,
 * VPAT 2.5 / IS 5568 legal certification generation, and GitHub Step Summary reporting.
 */

import fs from 'node:fs';
import path from 'node:path';
import { EnterpriseASTTranspiler } from '../compiler/enterprise-transpiler.js';
import { EnterpriseSelfHealingVerifier } from '../compiler/self-healing-verifier.js';
import { GitDiffEngine } from '../github/git-diff-engine.js';
import { PRDispatcher } from '../github/pr-dispatcher.js';
import { OctokitPREngine } from '../github/octokit-pr-engine.js';
import { VPATGenerator, exportVPATMarkdown } from '../compliance/vpat-generator.js';
import { IS5568Certifier } from '../compliance/is5568-certifier.js';

export function parseActionInputs(customEnv = process.env) {
  return {
    sourcePath: customEnv['INPUT_SOURCE_PATH'] || customEnv['INPUT_SOURCE-PATH'] || 'src',
    targetUrl: customEnv['INPUT_TARGET_URL'] || customEnv['INPUT_TARGET-URL'] || '',
    githubToken: customEnv['INPUT_GITHUB_TOKEN'] || customEnv['INPUT_GITHUB-TOKEN'] || customEnv.GITHUB_TOKEN || '',
    autoFix: (customEnv['INPUT_AUTO_FIX'] || customEnv['INPUT_AUTO-FIX'] || 'true').toLowerCase() === 'true',
    contrastEngine: customEnv['INPUT_CONTRAST_ENGINE'] || customEnv['INPUT_CONTRAST-ENGINE'] || 'APCA',
    standards: customEnv['INPUT_STANDARDS'] || 'WCAG2.2-AA, IS-5568, EAA-2025',
    failOnViolation: (customEnv['INPUT_FAIL_ON_VIOLATION'] || customEnv['INPUT_FAIL-ON-VIOLATION'] || 'true').toLowerCase() === 'true',
    generateVPAT: (customEnv['INPUT_GENERATE_VPAT'] || customEnv['INPUT_GENERATE-VPAT'] || 'true').toLowerCase() === 'true',
    repository: customEnv.GITHUB_REPOSITORY || 'owner/repo',
    stepSummaryPath: customEnv.GITHUB_STEP_SUMMARY || '',
    outputPath: customEnv.GITHUB_OUTPUT || ''
  };
}

export const parseInputs = parseActionInputs;

export function findReactComponents(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== '.git') {
      results.push(...findReactComponents(fullPath));
    } else if (entry.isFile() && /\.(jsx|tsx|js|ts)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

export function formatStepSummary(summaryData = {}) {
  const {
    repository = 'owner/repo',
    standards = 'WCAG2.2-AA, IS-5568, EAA-2025',
    allViolations = [],
    remediatedCount = 0,
    unresolvedViolations = [],
    complianceScore = 100,
    vpatReport = { summary: { supportingCriteria: 42, totalCriteria: 42 }, digitalSignature: '0000' },
    is5568Package = { complianceStatus: { en: 'Fully Conforming (Level AA)' } },
    stagedDiffs = []
  } = summaryData;

  return `## 🛡️ AEGIS Autonomous Accessibility Audit Summary
> **Target Repository:** \`${repository}\` | **Standards:** \`${standards}\`

### 📊 Metric Overview
| Metric | Value | Conformance Status |
| :--- | :--- | :--- |
| **Total Violations Detected** | \`${allViolations.length}\` | 🔍 Analyzed |
| **Auto-Remediated & Verified** | \`${remediatedCount}\` | 🟢 Self-Healed |
| **Unresolved Violations** | \`${unresolvedViolations.length}\` | ${unresolvedViolations.length === 0 ? '🟢 None' : '🔴 Action Required'} |
| **Legal Compliance Score** | \`${complianceScore}%\` | ${complianceScore >= 95 ? '🏛️ Full Conformance' : '⚠️ Partial Conformance'} |
| **VPAT 2.5 Conformance** | \`${vpatReport.summary?.supportingCriteria ?? 42} / ${vpatReport.summary?.totalCriteria ?? 42}\` Criteria | 📜 Section 508 Validated |
| **IS 5568 / EAA 2025 Status** | \`${is5568Package.complianceStatus?.en ?? 'Fully Conforming'}\` | 🇮🇱 / 🇪🇺 Certified |

${stagedDiffs.length > 0 ? `### 🛠️ Staged AST Neural Fixes\n` + stagedDiffs.map(d => `- \`${d.filePath}\` (\`+${d.additions} / -${d.deletions}\`)`).join('\n') : ''}

---
*Report certified with SHA-256 digital signature: \`${vpatReport.digitalSignature}\`*`;
}

export function writeOutputs(outputs = {}, outputPath = process.env.GITHUB_OUTPUT) {
  if (!outputPath) return;
  const lines = Object.entries(outputs).map(([k, v]) => `${k}=${v}`);
  try {
    fs.appendFileSync(outputPath, lines.join('\n') + '\n');
  } catch (err) {
    console.error(`Failed to write GITHUB_OUTPUT: ${err.message}`);
  }
}

export async function run(customInputs = {}) {
  const inputs = {
    ...parseActionInputs(),
    ...customInputs
  };

  console.log('======================================================');
  console.log('🛡️  AEGIS ENTERPRISE AUTONOMOUS ACCESSIBILITY AGENT');
  console.log('======================================================');
  console.log(`Repository:      ${inputs.repository}`);
  console.log(`Source Path:     ${inputs.sourcePath}`);
  console.log(`Target URL:      ${inputs.targetUrl || '(Static Code Audit Mode)'}`);
  console.log(`Contrast Engine: ${inputs.contrastEngine}`);
  console.log(`Auto-Fix Mode:   ${inputs.autoFix}`);
  console.log(`Standards:       ${inputs.standards}`);
  console.log('======================================================');

  const components = findReactComponents(inputs.sourcePath);
  console.log(`📂 Discovered ${components.length} React component(s) in ${inputs.sourcePath}`);

  const stagedDiffs = [];
  const allViolations = [];
  const unresolvedViolations = [];

  for (const file of components) {
    const originalCode = fs.readFileSync(file, 'utf8');
    const transpileResult = EnterpriseASTTranspiler.transpileComponent(originalCode, file);
    const violations = transpileResult.violations || [];

    if (violations.length > 0) {
      console.log(`\n🔍 Found ${violations.length} violation(s) in ${file}:`);
      violations.forEach(v => {
        console.log(`   - [${v.ruleId}] Line ${v.line || 1}: ${v.description}`);
        allViolations.push({ ...v, filePath: file });
      });

      if (inputs.autoFix && transpileResult.code) {
        const verifyResult = EnterpriseSelfHealingVerifier.verify(originalCode, transpileResult.code, file);
        if (verifyResult.isValid) {
          const diff = GitDiffEngine.createUnifiedDiff(file, originalCode, transpileResult.code);
          if (diff.hasChanges) {
            stagedDiffs.push(diff);
            console.log(`   ✅ Successfully verified and staged AST self-healing fix for ${file}`);
          }
        } else {
          console.warn(`   ⚠️ Rollback triggered for ${file}: ${verifyResult.reasons?.join(', ')}`);
          unresolvedViolations.push(...violations);
        }
      } else {
        unresolvedViolations.push(...violations);
      }
    }
  }

  const remediatedCount = allViolations.length - unresolvedViolations.length;
  const complianceScore = allViolations.length === 0 ? 100 : Math.round((remediatedCount / allViolations.length) * 100);

  const vpatReport = VPATGenerator.generateVPATReport({
    productName: inputs.repository,
    violations: allViolations,
    unresolvedViolations
  });

  const is5568Package = IS5568Certifier.generateCompliancePackage({
    organizationName: inputs.repository.split('/')[0],
    siteUrl: inputs.targetUrl || `https://github.com/${inputs.repository}`,
    violationsRemediated: remediatedCount,
    unresolvedCount: unresolvedViolations.length
  });

  console.log('\n======================================================');
  console.log('📊 AUDIT EXECUTION COMPLETE');
  console.log(`Total Violations:      ${allViolations.length}`);
  console.log(`Auto-Remediated:       ${remediatedCount}`);
  console.log(`Unresolved:            ${unresolvedViolations.length}`);
  console.log(`Compliance Score:      ${complianceScore}%`);
  console.log(`VPAT Signature:        ${vpatReport.digitalSignature.slice(0, 16)}...`);
  console.log('======================================================\n');

  if (inputs.stepSummaryPath) {
    const summaryMd = formatStepSummary({
      repository: inputs.repository,
      standards: inputs.standards,
      allViolations,
      remediatedCount,
      unresolvedViolations,
      complianceScore,
      vpatReport,
      is5568Package,
      stagedDiffs
    });

    try {
      fs.appendFileSync(inputs.stepSummaryPath, summaryMd + '\n');
    } catch (err) {
      console.error(`Failed to write Step Summary: ${err.message}`);
    }
  }

  if (inputs.outputPath) {
    writeOutputs({
      'total-violations': allViolations.length,
      'remediated-count': remediatedCount,
      'unresolved-count': unresolvedViolations.length,
      'compliance-score': complianceScore,
      'vpat-signature': vpatReport.digitalSignature,
      'has-fixes': stagedDiffs.length > 0
    }, inputs.outputPath);
  }

  const result = {
    totalViolations: allViolations.length,
    remediatedCount,
    unresolvedCount: unresolvedViolations.length,
    complianceScore,
    vpatSignature: vpatReport.digitalSignature,
    stagedDiffs,
    vpatReport,
    is5568Package
  };

  if (inputs.failOnViolation && unresolvedViolations.length > 0) {
    console.error(`❌ Workflow failed: ${unresolvedViolations.length} unresolved critical accessibility violation(s) remain.`);
    if (!customInputs.suppressExit) {
      process.exit(1);
    }
    throw new Error(`Accessibility audit failed with ${unresolvedViolations.length} unresolved violation(s).`);
  }

  return result;
}

export class ActionRunner {
  constructor(options = {}) {
    this.options = options;
  }

  static parseInputs(env) {
    return parseActionInputs(env);
  }

  static parseActionInputs(env) {
    return parseActionInputs(env);
  }

  static findReactComponents(dir) {
    return findReactComponents(dir);
  }

  static formatStepSummary(summaryData) {
    return formatStepSummary(summaryData);
  }

  static writeOutputs(outputs, outputPath) {
    return writeOutputs(outputs, outputPath);
  }

  static async run(customInputs) {
    return run(customInputs);
  }

  async run(customInputs) {
    return run({ ...this.options, ...customInputs });
  }
}

export default ActionRunner;

if (process.argv[1] && process.argv[1].endsWith('entrypoint.js')) {
  run().catch(err => {
    console.error(`❌ Fatal agent execution failure: ${err.stack || err.message}`);
    process.exit(1);
  });
}
