import { describe, it } from 'node:test';
import assert from 'node:assert';
import { GitDiffEngine, createUnifiedDiff, createMultiFilePatch } from '../src/github/git-diff-engine.js';
import { PRDispatcher, formatPRBody, synthesizeReviewComments } from '../src/github/pr-dispatcher.js';
import { OctokitPREngine } from '../src/github/octokit-pr-engine.js';

describe('AEGIS Week 6: Git Diff Engine & PR Dispatcher', () => {

  it('Unified Diff: generates standards-compliant unified diff patch with hunks', () => {
    const original = `import React from 'react';
export function ActionCard() {
  return (
    <div onClick={() => console.log('clicked')}>
      <h3>Card Title</h3>
      <span className="text-gray-400">Subtitle</span>
    </div>
  );
}`;

    const modified = `import React from 'react';
export function ActionCard() {
  return (
    <div onClick={() => console.log('clicked')} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}>
      <h2>Card Title</h2>
      <span className="text-gray-700">Subtitle</span>
    </div>
  );
}`;

    const diff = createUnifiedDiff('src/ActionCard.jsx', original, modified);

    assert.strictEqual(diff.hasChanges, true);
    assert.ok(diff.additions > 0, 'Should have positive additions');
    assert.ok(diff.deletions > 0, 'Should have positive deletions');
    assert.strictEqual(diff.hunkCount, 1, 'Should consolidate contiguous edits into 1 hunk');
    assert.ok(diff.patch.includes('--- a/src/ActionCard.jsx'));
    assert.ok(diff.patch.includes('+++ b/src/ActionCard.jsx'));
    assert.ok(diff.patch.includes('@@ -'));
  });

  it('Unified Diff: returns empty patch and zero stats when no changes exist', () => {
    const content = `export const CleanComponent = () => <button>Click</button>;`;
    const diff = createUnifiedDiff('src/Clean.jsx', content, content);

    assert.strictEqual(diff.hasChanges, false);
    assert.strictEqual(diff.additions, 0);
    assert.strictEqual(diff.deletions, 0);
    assert.strictEqual(diff.hunkCount, 0);
    assert.strictEqual(diff.patch, '');
  });

  it('Multi-File Patch: aggregates multiple file changes and global stats', () => {
    const fileChanges = [
      {
        filePath: 'src/Button.jsx',
        original: '<div onClick={fn}>Save</div>',
        modified: '<button onClick={fn}>Save</button>'
      },
      {
        filePath: 'src/Header.jsx',
        original: '<h3>Title</h3>',
        modified: '<h2>Title</h2>'
      }
    ];

    const multiPatch = createMultiFilePatch(fileChanges);

    assert.strictEqual(multiPatch.hasChanges, true);
    assert.strictEqual(multiPatch.fileCount, 2);
    assert.strictEqual(multiPatch.changedFiles, 2);
    assert.ok(multiPatch.additions >= 2);
    assert.ok(multiPatch.deletions >= 2);
    assert.ok(multiPatch.patch.includes('--- a/src/Button.jsx'));
    assert.ok(multiPatch.patch.includes('--- a/src/Header.jsx'));
  });

  it('PR Dispatcher: formats enterprise PR markdown with APCA and regulatory compliance', () => {
    const payload = {
      additions: 12,
      deletions: 4,
      targetStandards: 'WCAG2.2-AA, IS-5568, EAA-2025',
      files: [{ filePath: 'src/Navigation.jsx', violationsCount: 3 }],
      violations: [
        {
          filePath: 'src/Navigation.jsx',
          line: 12,
          ruleId: 'NON_SEMANTIC_CLICKABLE',
          description: 'Injected role="button", tabIndex={0} and keyboard handler.'
        }
      ]
    };

    const body = formatPRBody(payload);

    assert.match(body, /## 🛡️ AEGIS Autonomous Accessibility Remediation Summary/);
    assert.match(body, /`\+12 \/ -4`/);
    assert.match(body, /WCAG2\.2-AA/);
    assert.match(body, /IS-5568/);
    assert.match(body, /EAA-2025/);
    assert.match(body, /W3C APCA 3\.0/);
    assert.match(body, /src\/Navigation\.jsx/);
  });

  it('PR Dispatcher: synthesizes line-level inline review comments', () => {
    const violations = [
      {
        filePath: 'src/Modal.tsx',
        line: 45,
        ruleId: 'HEADING_HIERARCHY_SKIP',
        description: 'Normalized <h4> to <h2> to maintain sequential document heading outline.',
        suggestion: '<h2>Section Title</h2>'
      }
    ];

    const comments = synthesizeReviewComments(violations);

    assert.strictEqual(comments.length, 1);
    assert.strictEqual(comments[0].path, 'src/Modal.tsx');
    assert.strictEqual(comments[0].line, 45);
    assert.strictEqual(comments[0].side, 'RIGHT');
    assert.ok(comments[0].body.includes('```suggestion'));
  });

  it('Octokit PR Engine: creates commits, trees, and pull requests via GitHub REST API', async () => {
    const mockResponses = {
      'GET /repos/acme/project/git/ref/heads/main': { object: { sha: 'base_commit_sha' } },
      'GET /repos/acme/project/git/commits/base_commit_sha': { tree: { sha: 'base_tree_sha' } },
      'POST /repos/acme/project/git/blobs': { sha: 'blob_sha_123' },
      'POST /repos/acme/project/git/trees': { sha: 'new_tree_sha' },
      'POST /repos/acme/project/git/commits': { sha: 'new_commit_sha' },
      'POST /repos/acme/project/git/refs': { ref: 'refs/heads/aegis/remediation', object: { sha: 'new_commit_sha' } },
      'POST /repos/acme/project/pulls': { number: 42, html_url: 'https://github.com/acme/project/pull/42' },
      'POST /repos/acme/project/pulls/42/reviews': { id: 999, state: 'COMMENTED' }
    };

    const mockFetch = async (url, options = {}) => {
      const method = options.method || 'GET';
      const endpoint = url.replace('https://api.github.com', '');
      const key = `${method} ${endpoint}`;

      const res = mockResponses[key] || { ok: true };
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: {
          get: (header) => (header.toLowerCase() === 'content-type' ? 'application/json' : null)
        },
        json: async () => res,
        text: async () => JSON.stringify(res)
      };
    };

    const client = new OctokitPREngine('fake_token', {
      owner: 'acme',
      repo: 'project',
      customFetch: mockFetch
    });

    const pr = await client.createPullRequest({
      title: '🛡️ Accessibility Remediation',
      body: 'Automated PR',
      head: 'aegis/remediation',
      base: 'main'
    });

    assert.strictEqual(pr.number, 42);
    assert.strictEqual(pr.html_url, 'https://github.com/acme/project/pull/42');
  });
});
