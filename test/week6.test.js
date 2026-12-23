/**
 * AEGIS Week 6 Test Suite: Automated Git Diff Engine & GitHub PR Dispatcher
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createUnifiedDiff, createMultiFilePatch } from '../src/github/git-diff-engine.js';
import { formatPullRequestBody, synthesizeReviewComments } from '../src/github/pr-dispatcher.js';
import { OctokitPREngine } from '../src/github/octokit-pr-engine.js';

describe('AEGIS Week 6: Git Diff Engine & PR Dispatcher', () => {

  test('Unified Diff: generates standards-compliant unified diff patch with hunks', () => {
    const oldCode = [
      `function Header() {`,
      `  return <div onClick={toggle}>Menu</div>;`,
      `}`,
    ].join('\n');

    const newCode = [
      `function Header() {`,
      `  return <button type="button" onClick={toggle} onKeyDown={handleKey}>Menu</button>;`,
      `}`,
    ].join('\n');

    const diff = createUnifiedDiff('src/Header.tsx', oldCode, newCode);

    assert.equal(diff.hasChanges, true);
    assert.equal(diff.additions, 1);
    assert.equal(diff.deletions, 1);
    assert.match(diff.patch, /^--- a\/src\/Header\.tsx/m);
    assert.match(diff.patch, /^\+\+\+ b\/src\/Header\.tsx/m);
    assert.match(diff.patch, /^@@ -1,3 \+1,3 @@/m);
    assert.match(diff.patch, /^-  return <div onClick={toggle}>Menu<\/div>;/m);
    assert.match(diff.patch, /^\+  return <button type="button" onClick={toggle} onKeyDown={handleKey}>Menu<\/button>;/m);
  });

  test('Unified Diff: returns empty patch and zero stats when no changes exist', () => {
    const code = `const a = 10;\nexport default a;`;
    const diff = createUnifiedDiff('src/Const.ts', code, code);

    assert.equal(diff.hasChanges, false);
    assert.equal(diff.patch, '');
    assert.equal(diff.additions, 0);
    assert.equal(diff.deletions, 0);
  });

  test('Multi-File Patch: aggregates multiple file changes and global stats', () => {
    const files = [
      {
        filePath: 'src/Button.tsx',
        oldContent: `<div onClick={fn}>Click</div>`,
        newContent: `<button type="button" onClick={fn}>Click</button>`,
      },
      {
        filePath: 'src/Card.tsx',
        oldContent: `<h3>Title</h3>`,
        newContent: `<h2>Title</h2>`,
      },
      {
        filePath: 'src/Unchanged.tsx',
        oldContent: `<span>Safe</span>`,
        newContent: `<span>Safe</span>`,
      },
    ];

    const multiPatch = createMultiFilePatch(files);

    assert.equal(multiPatch.filesChanged, 2);
    assert.equal(multiPatch.totalAdditions, 2);
    assert.equal(multiPatch.totalDeletions, 2);
    assert.equal(multiPatch.fileSummaries.length, 2);
    assert.match(multiPatch.fullPatch, /--- a\/src\/Button\.tsx/);
    assert.match(multiPatch.fullPatch, /--- a\/src\/Card\.tsx/);
  });

  test('PR Dispatcher: formats enterprise PR markdown with APCA and regulatory compliance', () => {
    const markdown = formatPullRequestBody({
      stats: { filesChanged: 2, totalAdditions: 12, totalDeletions: 4 },
      violations: [
        { id: 'button-name', impact: 'critical', description: 'Missing accessible label', nodesCount: 1, wcag: 'WCAG 2.1.1' },
      ],
      apcaDeltas: [
        { selector: 'p.caption', beforeLc: 32.1, afterLc: 75.4, requiredLc: 60, status: 'PASS' },
      ],
      fileSummaries: [
        { filePath: 'src/Header.tsx', additions: 8, deletions: 2 },
        { filePath: 'src/Footer.tsx', additions: 4, deletions: 2 },
      ],
      journalHash: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      executionTimeMs: 142.5,
    });

    assert.match(markdown, /AEGIS Autonomous Accessibility Remediation Summary/);
    assert.match(markdown, /Israeli Standard IS 5568/);
    assert.match(markdown, /EAA Directive 2019\/882/);
    assert.match(markdown, /W3C APCA 3\.0 Photopic Ocular Contrast/);
    assert.match(markdown, /`\+12 \/ -4`/);
    assert.match(markdown, /`src\/Header\.tsx`/);
  });

  test('PR Dispatcher: synthesizes line-level inline review comments', () => {
    const remediations = [
      {
        file: 'src/Modal.tsx',
        line: 14,
        rule: 'WCAG_2_1_1_KEYBOARD',
        fix: 'Synthesized onKeyDown Enter/Space handler',
        standard: 'WCAG 2.2 AA / IS 5568',
      },
    ];

    const comments = synthesizeReviewComments(remediations);
    assert.equal(comments.length, 1);
    assert.equal(comments[0].path, 'src/Modal.tsx');
    assert.equal(comments[0].line, 14);
    assert.match(comments[0].body, /AEGIS Autonomous Compiler Remediation/);
    assert.match(comments[0].body, /WCAG_2_1_1_KEYBOARD/);
  });

  test('Octokit PREngine: enforces token authentication on private API requests', async () => {
    const engine = new OctokitPREngine(''); // Empty token
    await assert.rejects(
      async () => {
        await engine.getDefaultBranchRef('test-owner', 'test-repo');
      },
      /OCTOKIT_AUTH_ERROR/
    );
  });

});
