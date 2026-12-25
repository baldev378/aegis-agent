/**
 * test/week7.test.js
 * ------------------------------------------------------------------
 * Unit & Integration Test Suite for Week 7 (GitHub Composite Action).
 * ------------------------------------------------------------------
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ActionRunner } from '../src/action/entrypoint.js';

describe('Week 7 - GitHub Composite Action Suite', () => {
  const testWorkspace = path.join(process.cwd(), 'test-action-sandbox');
  const testSrc = path.join(testWorkspace, 'src');
  const summaryFile = path.join(testWorkspace, 'step-summary.md');
  const outputFile = path.join(testWorkspace, 'action-output.txt');

  before(() => {
    fs.mkdirSync(testSrc, { recursive: true });

    // Seed test component with non-semantic click, low-contrast tokens, and skipped heading
    const sampleComponent = `
import React from 'react';

export function NavigationBar() {
  return (
    <div className="bg-slate-900">
      <h1 className="text-xl">Dashboard</h1>
      <h3 className="text-sm">Sub-section</h3>
      <div 
        className="text-gray-300 bg-gray-200 cursor-pointer"
        onClick={() => console.log('clicked')}
      >
        <svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z" /></svg>
        <span>Toggle Menu</span>
      </div>
      <input type="text" placeholder="Search components..." />
    </div>
  );
}
`;
    fs.writeFileSync(path.join(testSrc, 'NavigationBar.jsx'), sampleComponent, 'utf-8');
  });

  after(() => {
    if (fs.existsSync(testWorkspace)) {
      fs.rmSync(testWorkspace, { recursive: true, force: true });
    }
  });

  it('1. should accurately parse GitHub Action environment variables and inputs', () => {
    const mockEnv = {
      INPUT_GITHUB_TOKEN: 'ghp_mock_token_1234567890',
      INPUT_TARGET_URL: 'https://staging.clientportal.co.il',
      INPUT_SRC_DIR: 'src',
      INPUT_AUTO_FIX: 'true',
      INPUT_PR_MODE: 'branch',
      INPUT_CONTRAST_ENGINE: 'apca',
      INPUT_FAIL_ON_VIOLATION: 'false',
      INPUT_COMPLIANCE_STANDARDS: 'WCAG2.2-AA, IS-5568, EAA-2025',
      GITHUB_WORKSPACE: testWorkspace,
      GITHUB_REPOSITORY: 'aegis-org/client-webapp',
      GITHUB_STEP_SUMMARY: summaryFile,
      GITHUB_OUTPUT: outputFile
    };

    const runner = new ActionRunner(mockEnv);
    assert.equal(runner.inputs.githubToken, 'ghp_mock_token_1234567890');
    assert.equal(runner.inputs.targetUrl, 'https://staging.clientportal.co.il');
    assert.equal(runner.inputs.autoFix, true);
    assert.equal(runner.inputs.contrastEngine, 'apca');
    assert.deepEqual(runner.inputs.complianceStandards, ['WCAG2.2-AA', 'IS-5568', 'EAA-2025']);
    assert.equal(runner.owner, 'aegis-org');
    assert.equal(runner.repo, 'client-webapp');
  });

  it('2. should scan directory, detect accessibility violations, and stage self-healing fixes', async () => {
    const mockEnv = {
      INPUT_GITHUB_TOKEN: '', // Empty token to skip remote network PR dispatch in unit test
      INPUT_SRC_DIR: 'src',
      INPUT_AUTO_FIX: 'true',
      GITHUB_WORKSPACE: testWorkspace,
      GITHUB_REPOSITORY: 'test-org/test-repo',
      GITHUB_STEP_SUMMARY: summaryFile,
      GITHUB_OUTPUT: outputFile
    };

    const runner = new ActionRunner(mockEnv);
    const results = await runner.run();

    assert.ok(results.totalViolations > 0, 'Should detect violations in sample component');
    assert.ok(results.fixedViolations > 0, 'Should auto-fix violations');
    assert.equal(results.complianceScore, 100, 'Compliance score should be 100% after full fix');
  });

  it('3. should generate formatted GITHUB_STEP_SUMMARY Markdown with compliance matrix', () => {
    assert.ok(fs.existsSync(summaryFile), 'Step summary file must exist');
    const content = fs.readFileSync(summaryFile, 'utf-8');

    assert.ok(content.includes('## 🛡️ Aegis Autonomous Accessibility Audit'), 'Must contain header');
    assert.ok(content.includes('Israeli Standard IS 5568'), 'Must include IS 5568 compliance row');
    assert.ok(content.includes('European Accessibility Act (EAA 2025)'), 'Must include EAA 2025 compliance row');
    assert.ok(content.includes('Unified Diff Preview'), 'Must include collapsible diff preview');
  });

  it('4. should write output parameters to GITHUB_OUTPUT', () => {
    assert.ok(fs.existsSync(outputFile), 'Output file must exist');
    const content = fs.readFileSync(outputFile, 'utf-8');

    assert.ok(content.includes('total-violations='), 'Must include total-violations output');
    assert.ok(content.includes('fixed-violations='), 'Must include fixed-violations output');
    assert.ok(content.includes('compliance-score=100'), 'Must include compliance-score output');
  });

  it('5. should respect fail-on-violation flag when unresolved violations occur', async () => {
    const mockEnv = {
      INPUT_GITHUB_TOKEN: '',
      INPUT_SRC_DIR: 'src',
      INPUT_AUTO_FIX: 'false', // Disable auto-fix so violations remain unresolved
      INPUT_FAIL_ON_VIOLATION: 'true',
      GITHUB_WORKSPACE: testWorkspace,
      GITHUB_REPOSITORY: 'test-org/test-repo'
    };

    const runner = new ActionRunner(mockEnv);
    const results = await runner.run();

    assert.ok(results.unresolvedViolations > 0, 'Unresolved violations must exist when auto-fix is off');
    assert.equal(process.exitCode, 1, 'Process exit code should be set to 1 when failOnViolation is true');
    process.exitCode = 0; // Reset for remaining runner operations
  });
});
