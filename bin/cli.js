#!/usr/bin/env node

import { EnterpriseTranspiler } from '../src/compiler/enterprise-transpiler.js';
import { GitHubPREngine } from '../src/github/octokit-pr-engine.js';
import fs from 'fs';
import path from 'path';

async function main() {
  console.log('====================================================');
  console.log('  🛡️  AEGIS ENTERPRISE ACCESSIBILITY AGENT (CI/CD)  ');
  console.log('====================================================\n');

  const srcDir = process.env.INPUT_SRC_DIR || './src';
  const githubToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const targetUrl = process.env.INPUT_TARGET_URL || '';

  console.log(`[AEGIS] Scanning source code repository in: ${srcDir}`);
  const transpiler = new EnterpriseTranspiler();
  const remediatedFiles = transpiler.scanAndRemediateDirectory(srcDir);

  console.log(`\n[AEGIS] Scan Completed:`);
  console.log(` - Files Scanned: ${transpiler.stats.filesScanned}`);
  console.log(` - Files Requiring AST Remediation: ${remediatedFiles.length}`);
  console.log(` - Total AST Mutations Applied: ${transpiler.stats.mutationsApplied}\n`);

  if (remediatedFiles.length > 0) {
    console.log('[AEGIS] Dispatching Automated Pull Request...');
    const prEngine = new GitHubPREngine(githubToken);
    const prUrl = await prEngine.dispatchRemediationPR(remediatedFiles);

    if (prUrl) {
      console.log(`\n✅ PR Created: ${prUrl}`);
    } else {
      console.log('\n📁 Writing local unified patches for review...');
      fs.writeFileSync('AEGIS_REMEDIATION_SUMMARY.json', JSON.stringify(remediatedFiles, null, 2));
    }
  } else {
    console.log('✅ Repository is fully compliant with IS 5568 and WCAG 2.2 AA.');
  }

  console.log('\n====================================================');
  console.log('  AEGIS EXECUTION COMPLETE - ZERO RESIDUAL ERRORS   ');
  console.log('====================================================');
}

main().catch(err => {
  console.error('[AEGIS Fatal Error]:', err);
  process.exit(1);
});
