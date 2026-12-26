import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  ActionRunner,
  parseActionInputs,
  findReactComponents,
  formatStepSummary,
  writeOutputs,
  writeSummary
} from '../src/action/entrypoint.js';

describe('Week 7 - GitHub Composite Action Suite', () => {
  const tmpDir = path.join(os.tmpdir(), `aegis-action-test-${Date.now()}`);
  const summaryFile = path.join(tmpDir, 'step_summary.md');
  const outputFile = path.join(tmpDir, 'github_output.txt');

  const sampleComponent = `import React from 'react';

export function BrokenBanner() {
  return (
    <div onClick={() => alert("clicked")} className="text-gray-400">
      <h1>Main Header</h1>
      <h4>Skipped Header</h4>
      <svg><path d="M0 0" /></svg>
      <input type="text" />
      <img src="banner.png" />
    </div>
  );
}
`;

  let runner;
  let auditResult;

  before(() => {
    fs.mkdirSync(tmpDir, { recursive: true });
  });

  after(() => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  });

  beforeEach(() => {
    // Write fresh sample React component with accessibility issues
    fs.writeFileSync(path.join(tmpDir, 'BrokenBanner.jsx'), sampleComponent, 'utf8');

    process.env['INPUT_GITHUB-TOKEN'] = 'ghp_mock_token_1234567890';
    process.env['INPUT_SOURCE-PATH'] = tmpDir;
    process.env['INPUT_CONTRAST-ENGINE'] = 'APCA';
    process.env['INPUT_AUTO-FIX'] = 'true';
    process.env['INPUT_FAIL-ON-VIOLATION'] = 'false';
    process.env['INPUT_STANDARDS'] = 'WCAG2.2-AA,IS-5568,EAA-2025';
    process.env['INPUT_CREATE-PR'] = 'false';
    process.env['GITHUB_STEP_SUMMARY'] = summaryFile;
    process.env['GITHUB_OUTPUT'] = outputFile;
    process.env['GITHUB_REPOSITORY'] = 'baldev378/aegis-agent';

    runner = new ActionRunner();
  });

  it('1. should accurately parse GitHub Action environment variables and inputs', () => {
    const inputs = parseActionInputs();
    assert.strictEqual(inputs.githubToken, 'ghp_mock_token_1234567890');
    assert.strictEqual(inputs.sourcePath, tmpDir);
    assert.strictEqual(inputs.contrastEngine, 'APCA');
    assert.strictEqual(inputs.autoFix, true);
    assert.strictEqual(inputs.failOnViolation, false);
    assert.strictEqual(inputs.createPr, false);
    assert.strictEqual(inputs.repoOwner, 'baldev378');
    assert.strictEqual(inputs.repoName, 'aegis-agent');
    assert.deepStrictEqual(inputs.standards, ['WCAG2.2-AA', 'IS-5568', 'EAA-2025']);
  });

  it('2. should scan directory, detect accessibility violations, and stage self-healing fixes', async () => {
    auditResult = await runner.run();
    assert.strictEqual(auditResult.violationsCount > 0, true, 'Should detect violations in sample component');
    assert.strictEqual(auditResult.remediatedCount > 0, true, 'Should remediate detected violations');
    assert.strictEqual(auditResult.unresolvedCount, 0, 'All violations should be remediated');
  });

  it('3. should generate formatted GITHUB_STEP_SUMMARY Markdown with compliance matrix', async () => {
    if (!auditResult) auditResult = await runner.run();
    assert.strictEqual(fs.existsSync(summaryFile), true, 'Step summary file must exist');
    const summary = fs.readFileSync(summaryFile, 'utf8');
    assert.strictEqual(summary.includes('AEGIS Autonomous Accessibility Compliance Report'), true);
    assert.strictEqual(summary.includes('WCAG 2.2 Level AA'), true);
    assert.strictEqual(summary.includes('IS 5568'), true);
  });

  it('4. should write output parameters to GITHUB_OUTPUT', async () => {
    if (!auditResult) auditResult = await runner.run();
    assert.strictEqual(fs.existsSync(outputFile), true, 'Output file must exist');
    const outputs = fs.readFileSync(outputFile, 'utf8');
    assert.strictEqual(outputs.includes('violations-count='), true);
    assert.strictEqual(outputs.includes('remediated-count='), true);
    assert.strictEqual(outputs.includes('unresolved-violations='), true);
  });

  it('5. should respect fail-on-violation flag when unresolved violations occur', async () => {
    const strictRunner = new ActionRunner({
      sourcePath: tmpDir,
      autoFix: false,
      failOnViolation: true
    });
    const result = await strictRunner.run();
    assert.strictEqual(result.unresolvedCount > 0, true, 'Unresolved violations must exist when auto-fix is off');
    assert.strictEqual(result.success, false, 'Action must fail when unresolved violations exist and failOnViolation is true');
  });
});
