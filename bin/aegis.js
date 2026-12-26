#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { AegisMasterEngine } from '../src/index.js';

async function main() {
  const args = process.argv.slice(2);
  const dirIdx = args.indexOf('--dir');
  const targetDir = dirIdx !== -1 ? args[dirIdx + 1] : process.cwd();
  const reportIdx = args.indexOf('--report');
  const reportFile = reportIdx !== -1 ? args[reportIdx + 1] : null;

  console.log(`🛡️  Aegis Unified Master Engine starting scan in: ${targetDir}`);

  const engine = new AegisMasterEngine({ siteUrl: 'https://example.com' });
  const results = [];

  function scanDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else if (/\.(jsx|tsx|js|ts)$/.test(entry.name)) {
        const code = fs.readFileSync(fullPath, 'utf8');
        results.push({ fullPath, fileName: entry.name, code });
      }
    }
  }

  if (fs.existsSync(targetDir)) {
    scanDir(targetDir);
  }

  console.log(`📊 Discovered ${results.length} files. Commencing 4-pillar neural pass...`);

  let modifiedCount = 0;
  const pillarLogs = [];

  for (const item of results) {
    const outcome = await engine.auditAndHeal(item.code, { fileName: item.fileName });
    if (outcome.hasModifications) {
      fs.writeFileSync(item.fullPath, outcome.finalCode, 'utf8');
      modifiedCount++;
      console.log(`  ⚡ [HEALED] ${item.fileName} | Composite Score: ${outcome.compositeScore}/100`);
    } else {
      console.log(`  ✅ [CLEAN] ${item.fileName} | Composite Score: ${outcome.compositeScore}/100`);
    }
    pillarLogs.push({ file: item.fileName, outcome });
  }

  const executivePkg = engine.generateExecutiveReport({ violations: [] });

  console.log('\n======================================================');
  console.log(`🎉 Aegis 4-Pillar Neural Audit & Healing Complete!`);
  console.log(`Total Files: ${results.length} | Remediated: ${modifiedCount}`);
  console.log(`Standards Conformance: ${executivePkg.standards.join(', ')}`);
  console.log('======================================================\n');

  if (reportFile) {
    const reportMd = `# Aegis Master Engine Executive Audit Report
- **Scan Date**: ${executivePkg.timestamp}
- **Total Files Scanned**: ${results.length}
- **Files Remediated**: ${modifiedCount}
- **Conformance**: ${executivePkg.standards.join(' | ')}

## Pillar Health Status
${pillarLogs.map(p => `- **${p.file}**: Score ${p.outcome.compositeScore}/100 (A11y: ${p.outcome.pillars.accessibility.status}, SEO: ${p.outcome.pillars.seo.score}%, Perf: ${p.outcome.pillars.performance.score}%)`).join('\n')}
`;
    fs.writeFileSync(path.resolve(process.cwd(), reportFile), reportMd, 'utf8');
    console.log(`📄 Executive Report written to: ${reportFile}`);
  }
}

main().catch(err => {
  console.error('Fatal Aegis Master Error:', err);
  process.exit(1);
});
