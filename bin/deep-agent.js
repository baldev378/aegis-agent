#!/usr/bin/env node

/**
 * AEGIS Deep Agent CLI Runner
 * Usage:
 *   node bin/deep-agent.js --dir src/components --report aegis-report.md
 *   node bin/deep-agent.js --dir . --dry-run
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { runDeepAgent } from '../src/agent/deep-agent.js';

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    dir: process.cwd(),
    report: null,
    dryRun: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--dir' || arg === '-d') {
      opts.dir = path.resolve(process.cwd(), args[++i]);
    } else if (arg === '--report' || arg === '-r') {
      opts.report = path.resolve(process.cwd(), args[++i]);
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(`
🛡️  AEGIS Deep AI Accessibility Agent CLI

Options:
  --dir, -d <path>      Target directory containing React/TSX components (default: .)
  --report, -r <path>   Output path for Markdown remediation report
  --dry-run             Analyze and verify fixes without modifying files on disk
  --help, -h            Show this help message
`);
      process.exit(0);
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs();

  console.log('======================================================');
  console.log('🛡️  AEGIS DEEP AUTONOMOUS ACCESSIBILITY AGENT');
  console.log('======================================================');
  console.log(`📁 Target Directory: ${opts.dir}`);
  console.log(`⚙️  Dry-Run Mode:     ${opts.dryRun}`);
  console.log('======================================================\n');

  try {
    const { report, markdown } = await runDeepAgent(opts.dir, { dryRun: opts.dryRun });

    console.log(`✅ Scan Complete!`);
    console.log(`   Files Scanned:       ${report.summary.filesScanned}`);
    console.log(`   Violations Detected: ${report.summary.violationsFound}`);
    console.log(`   Files Remediated:    ${report.summary.filesFixed}`);
    console.log(`   Pass Rate:           ${report.summary.verificationPassRate}%`);
    console.log(`   Mode / Engine:       ${report.mode}\n`);

    if (opts.report) {
      await fs.writeFile(opts.report, markdown, 'utf8');
      console.log(`📄 Detailed remediation report saved to: ${opts.report}`);
    } else {
      console.log(markdown);
    }

    process.exit(0);
  } catch (err) {
    console.error(`🚨 Deep Agent Fatal Error:`, err);
    process.exit(1);
  }
}

main();
