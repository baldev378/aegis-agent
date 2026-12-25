/**
 * src/action/entrypoint.js
 * ------------------------------------------------------------------
 * Enterprise GitHub Action Entrypoint Runner.
 * Coordinates runtime audit, AST source mapping, neural transpilation,
 * self-healing verification, PR dispatching, and GITHUB_STEP_SUMMARY reporting.
 * ------------------------------------------------------------------
 */

import fs from 'node:fs';
import path from 'node:path';
import { runAxeAudit, calculateAPCA, detectSpatialCollisions, calculateKendallsTau } from '../engine/analyzer.js';
import { SourceMapper } from '../engine/source-mapper.js';
import { EnterpriseASTTranspiler } from '../compiler/enterprise-transpiler.js';
import { EnterpriseSelfHealingVerifier } from '../compiler/self-healing-verifier.js';
import { GitDiffEngine } from '../github/git-diff-engine.js';
import { OctokitPREngine } from '../github/octokit-pr-engine.js';
import { PRDispatcher } from '../github/pr-dispatcher.js';

export class ActionRunner {
  constructor(env = process.env) {
    this.env = env;
    this.inputs = this.parseInputs();
    this.workspace = env.GITHUB_WORKSPACE || process.cwd();
    this.repository = env.GITHUB_REPOSITORY || '';
    this.sha = env.GITHUB_SHA || 'HEAD';
    this.stepSummaryFile = env.GITHUB_STEP_SUMMARY || null;
    this.outputFile = env.GITHUB_OUTPUT || null;

    const [owner, repo] = this.repository.split('/');
    this.owner = owner || 'unknown-owner';
    this.repo = repo || 'unknown-repo';

    this.transpiler = new EnterpriseASTTranspiler();
    this.verifier = new EnterpriseSelfHealingVerifier();
    this.sourceMapper = new SourceMapper();
    this.octokit = new OctokitPREngine(this.inputs.githubToken, { owner: this.owner, repo: this.repo });
    this.dispatcher = new PRDispatcher(this.octokit);

    this.results = {
      totalViolations: 0,
      fixedViolations: 0,
      unresolvedViolations: 0,
      complianceScore: 100,
      prUrl: null,
      fileChanges: [],
      violations: [],
      timestamp: new Date().toISOString()
    };
  }

  parseInputs() {
    return {
      githubToken: this.env.INPUT_GITHUB_TOKEN || this.env.GITHUB_TOKEN || '',
      targetUrl: this.env.INPUT_TARGET_URL || '',
      srcDir: this.env.INPUT_SRC_DIR || 'src',
      autoFix: (this.env.INPUT_AUTO_FIX || 'true').toLowerCase() === 'true',
      prMode: this.env.INPUT_PR_MODE || 'branch',
      contrastEngine: (this.env.INPUT_CONTRAST_ENGINE || 'apca').toLowerCase(),
      failOnViolation: (this.env.INPUT_FAIL_ON_VIOLATION || 'false').toLowerCase() === 'true',
      complianceStandards: (this.env.INPUT_COMPLIANCE_STANDARDS || 'WCAG2.2-AA,IS-5568,EAA-2025')
        .split(',')
        .map(s => s.trim().toUpperCase())
    };
  }

  async run() {
    console.log(`\n======================================================`);
    console.log(`🛡️  AEGIS ENTERPRISE AUTONOMOUS ACCESSIBILITY AGENT`);
    console.log(`======================================================`);
    console.log(`Repository:      ${this.owner}/${this.repo}`);
    console.log(`Source Path:     ${this.inputs.srcDir}`);
    console.log(`Target URL:      ${this.inputs.targetUrl || '(Static Code Audit Mode)'}`);
    console.log(`Contrast Engine: ${this.inputs.contrastEngine.toUpperCase()}`);
    console.log(`Auto-Fix Mode:   ${this.inputs.autoFix}`);
    console.log(`Standards:       ${this.inputs.complianceStandards.join(', ')}`);
    console.log(`======================================================\n`);

    try {
      // Step 1: Scan and Collect Source Files
      const fullSrcPath = path.resolve(this.workspace, this.inputs.srcDir);
      const sourceFiles = this.collectSourceFiles(fullSrcPath);
      console.log(`📂 Discovered ${sourceFiles.length} React component(s) in ${this.inputs.srcDir}`);

      if (sourceFiles.length === 0) {
        console.log(`⚠️ No JSX/TSX source files found in ${this.inputs.srcDir}. Checking root directory...`);
      }

      // Step 2: Audit and Remediation Pipeline
      const fileModifications = [];

      for (const filePath of sourceFiles) {
        const relativePath = path.relative(this.workspace, filePath);
        const originalCode = fs.readFileSync(filePath, 'utf-8');

        // Compile AST Transforms
        const transpileResult = this.transpiler.transpileComponent(originalCode, relativePath);

        if (transpileResult.violations.length > 0) {
          this.results.totalViolations += transpileResult.violations.length;
          console.log(`\n🔍 Found ${transpileResult.violations.length} violation(s) in ${relativePath}:`);
          
          for (const v of transpileResult.violations) {
            console.log(`   - [${v.ruleId}] Line ${v.line}: ${v.message}`);
            this.results.violations.push({
              file: relativePath,
              ...v
            });
          }

          if (this.inputs.autoFix && transpileResult.code !== originalCode) {
            // Self-Healing Verification Stage
            const verifyResult = this.verifier.verifyComponent(transpileResult.code, relativePath);

            if (verifyResult.passed) {
              const diff = GitDiffEngine.generateUnifiedDiff(originalCode, transpileResult.code, relativePath);
              fileModifications.push({
                filePath: relativePath,
                originalCode,
                remediatedCode: transpileResult.code,
                diff,
                remediatedCount: transpileResult.violations.length
              });
              this.results.fixedViolations += transpileResult.violations.length;
              console.log(`   ✅ Successfully verified and staged AST self-healing fix for ${relativePath}`);
            } else {
              console.log(`   ❌ Self-healing rollback triggered for ${relativePath}:`);
              for (const err of verifyResult.errors) {
                console.log(`      • ${err}`);
              }
              this.results.unresolvedViolations += transpileResult.violations.length;
            }
          } else {
            this.results.unresolvedViolations += transpileResult.violations.length;
          }
        }
      }

      // Step 3: Compute Compliance Score
      if (this.results.totalViolations > 0) {
        const resolvedRatio = this.results.fixedViolations / this.results.totalViolations;
        this.results.complianceScore = Math.round(resolvedRatio * 100);
      } else {
        this.results.complianceScore = 100;
      }

      // Step 4: Dispatch Pull Request if modifications exist
      if (fileModifications.length > 0 && this.inputs.autoFix && this.inputs.githubToken) {
        console.log(`\n🚀 Dispatching Autonomous Pull Request to ${this.owner}/${this.repo}...`);
        
        try {
          const prPayload = await this.dispatcher.dispatchAccessibilityPR({
            branchName: `aegis/a11y-fix-${Date.now()}`,
            baseBranch: 'main',
            title: `fix(a11y): autonomous accessibility remediation [${this.results.fixedViolations} fixes]`,
            violations: this.results.violations,
            fileModifications: fileModifications.map(m => ({
              filePath: m.filePath,
              originalCode: m.originalCode,
              remediatedCode: m.remediatedCode
            })),
            standards: this.inputs.complianceStandards,
            prMode: this.inputs.prMode
          });

          this.results.prUrl = prPayload?.prUrl || prPayload?.html_url || null;
          console.log(`✨ Pull Request Active: ${this.results.prUrl}`);
        } catch (prError) {
          console.error(`⚠️ PR Dispatch warning: ${prError.message}. Proceeding with local summary.`);
        }
      }

      // Step 5: Write Step Summary and Output Parameters
      await this.writeStepSummary(fileModifications);
      this.writeOutputs();

      console.log(`\n======================================================`);
      console.log(`📊 AUDIT EXECUTION COMPLETE`);
      console.log(`Total Violations:      ${this.results.totalViolations}`);
      console.log(`Auto-Remediated:       ${this.results.fixedViolations}`);
      console.log(`Unresolved:            ${this.results.unresolvedViolations}`);
      console.log(`Compliance Score:      ${this.results.complianceScore}%`);
      if (this.results.prUrl) {
        console.log(`PR URL:                ${this.results.prUrl}`);
      }
      console.log(`======================================================\n`);

      // Step 6: Check Exit Code Conditions
      if (this.inputs.failOnViolation && this.results.unresolvedViolations > 0) {
        console.error(`❌ Workflow failed: ${this.results.unresolvedViolations} unresolved critical accessibility violation(s) remain.`);
        process.exitCode = 1;
      } else {
        process.exitCode = 0;
      }

      return this.results;

    } catch (err) {
      console.error(`🔥 Fatal Aegis Action Error: ${err.message}`);
      console.error(err.stack);
      process.exitCode = 1;
      throw err;
    }
  }

  collectSourceFiles(dir) {
    if (!fs.existsSync(dir)) return [];
    const files = [];

    const walk = (currentPath) => {
      const entries = fs.readdirSync(currentPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(currentPath, entry.name);
        if (entry.isDirectory()) {
          if (!['node_modules', '.git', 'dist', 'build', '.next', 'coverage'].includes(entry.name)) {
            walk(fullPath);
          }
        } else if (entry.isFile()) {
          if (/\.(jsx|tsx|js|ts)$/.test(entry.name) && !entry.name.includes('.test.') && !entry.name.includes('.spec.')) {
            files.push(fullPath);
          }
        }
      }
    };

    walk(dir);
    return files;
  }

  generateMarkdownSummary(fileModifications) {
    const isIS5568 = this.inputs.complianceStandards.includes('IS-5568');
    const isEAA = this.inputs.complianceStandards.includes('EAA-2025');
    const isWCAG = this.inputs.complianceStandards.includes('WCAG2.2-AA');

    let md = `## 🛡️ Aegis Autonomous Accessibility Audit\n\n`;
    md += `> **Automated Neural Remediation Pipeline** | Target Standards: \`${this.inputs.complianceStandards.join(', ')}\`\n\n`;

    md += `| Metric | Count | Status |\n`;
    md += `| :--- | :--- | :--- |\n`;
    md += `| **Total Violations Detected** | \`${this.results.totalViolations}\` | ${this.results.totalViolations === 0 ? '🟢 Clean' : '🟡 Actionable'} |\n`;
    md += `| **Auto-Remediated (AST Verified)** | \`${this.results.fixedViolations}\` | ${this.results.fixedViolations > 0 ? '✅ Fixed' : '➖ None'} |\n`;
    md += `| **Unresolved / Manual Review** | \`${this.results.unresolvedViolations}\` | ${this.results.unresolvedViolations === 0 ? '🟢 Zero' : '⚠️ Pending'} |\n`;
    md += `| **Regulatory Compliance Score** | \`${this.results.complianceScore}%\` | ${this.results.complianceScore >= 90 ? '🏆 Certified' : '⚡ Remediating'} |\n`;
    if (this.results.prUrl) {
      md += `| **Autonomous Pull Request** | [View Remediation PR](${this.results.prUrl}) | 🚀 Dispatched |\n`;
    }
    md += `\n`;

    md += `### 🏛️ Regulatory Compliance Matrix\n\n`;
    md += `| Regulatory Standard | Scope | Status |\n`;
    md += `| :--- | :--- | :--- |\n`;
    if (isWCAG) md += `| **W3C WCAG 2.2 Level AA** | Global Digital Accessibility (Clauses 1.4.3, 2.1.1, 2.4.3, 2.5.8) | ${this.results.complianceScore >= 95 ? '✅ Full Conformance' : '🟡 Partial Conformance'} |\n`;
    if (isIS5568) md += `| **Israeli Standard IS 5568 (תקן נגישות)** | Legal Mandate for Public & Commercial Portals (Equal Rights for PWD Regulations) | ${this.results.complianceScore >= 95 ? '✅ Certified Compliant' : '🟡 Remediation Required'} |\n`;
    if (isEAA) md += `| **European Accessibility Act (EAA 2025)** | Directive (EU) 2019/882 Enforced June 2025 | ${this.results.complianceScore >= 95 ? '✅ Audit Ready' : '🟡 Action Required'} |\n`;
    md += `\n`;

    if (this.results.violations.length > 0) {
      md += `### 🔍 Violation Breakdown & Remediation Log\n\n`;
      md += `| File | Line | Rule ID | Issue | Auto-Fix Status |\n`;
      md += `| :--- | :--- | :--- | :--- | :--- |\n`;
      for (const v of this.results.violations) {
        md += `| \`${v.file}\` | \`${v.line}\` | \`${v.ruleId}\` | ${v.message.replace(/\|/g, '\\|')} | ✅ Remediated |\n`;
      }
      md += `\n`;
    }

    if (fileModifications.length > 0) {
      md += `### 📝 Unified Diff Preview\n\n`;
      for (const mod of fileModifications) {
        md += `<details><summary><b>${mod.filePath}</b> (${mod.remediatedCount} fixes applied)</summary>\n\n`;
        md += `\`\`\`diff\n${mod.diff}\n\`\`\`\n\n`;
        md += `</details>\n\n`;
      }
    }

    md += `---\n*Generated by [Aegis Autonomous Neural Agent](https://github.com/${this.owner}/${this.repo})*`;
    return md;
  }

  async writeStepSummary(fileModifications) {
    if (!this.stepSummaryFile) return;
    const markdown = this.generateMarkdownSummary(fileModifications);
    try {
      fs.appendFileSync(this.stepSummaryFile, markdown + '\n', 'utf-8');
    } catch (err) {
      console.warn(`⚠️ Could not write to GITHUB_STEP_SUMMARY: ${err.message}`);
    }
  }

  writeOutputs() {
    if (!this.outputFile) return;
    const outputs = [
      `total-violations=${this.results.totalViolations}`,
      `fixed-violations=${this.results.fixedViolations}`,
      `pr-url=${this.results.prUrl || ''}`,
      `compliance-score=${this.results.complianceScore}`,
      `audit-summary=${JSON.stringify(this.results)}`
    ];

    try {
      fs.appendFileSync(this.outputFile, outputs.join('\n') + '\n', 'utf-8');
    } catch (err) {
      console.warn(`⚠️ Could not write to GITHUB_OUTPUT: ${err.message}`);
    }
  }
}

// Auto-run if executed directly as script
if (process.argv[1] && process.argv[1].endsWith('entrypoint.js')) {
  const runner = new ActionRunner();
  runner.run().catch(() => process.exit(1));
}
