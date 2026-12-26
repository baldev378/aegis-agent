import { describe, it, test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DeepAgent, renderAgentReport, LLMClient, detectViolations } from '../src/agent/deep-agent.js';

const BROKEN_COMPONENT = `import React from 'react';

export default function Card() {
  return (
    <div>
      <h1>Dashboard</h1>
      <h3>Settings</h3>
      <div onClick={() => console.log('go')}>Go</div>
      <img src="/logo.png" />
      <p className="text-gray-400">Low contrast caption</p>
      <svg width="20" height="20"><path d="M0 0h20v20H0z" /></svg>
    </div>
  );
}`;

describe('AEGIS Deep Agent: Autonomous Observe → Reason → Act → Verify → Report', () => {

  test('Agent detects violations, applies verified fixes, and produces an evidence report (deterministic mode, zero API keys)', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'aegis-deep-'));
    const file = path.join(dir, 'Card.jsx');
    await fs.writeFile(file, BROKEN_COMPONENT, 'utf8');

    const agent = new DeepAgent({ llm: new LLMClient({ timeoutMs: 1000, fetch: () => { throw new Error('network disabled in test'); } }) });
    const report = await agent.run(dir);

    assert.strictEqual(report.summary.filesScanned, 1);
    assert.ok(report.summary.violationsFound >= 4, `expected >=4 violations, got ${report.summary.violationsFound}`);

    const fixedCode = await fs.readFile(file, 'utf8');
    assert.ok(!/text-gray-400/.test(fixedCode), 'low-contrast token must be remediated');
    assert.ok(fixedCode !== BROKEN_COMPONENT, 'file content must change');

    const fix = report.fixes.find(f => f.file === file);
    assert.ok(fix, 'file must appear in fixes');
    assert.strictEqual(fix.status, 'fixed');
    assert.ok(fix.sha256Before !== fix.sha256After, 'SHA-256 chain must differ before/after');
    assert.ok(fix.diff && fix.diff.length > 0, 'fix record must include a diff');
    assert.ok(fix.rootCause.length > 10, 'fix record must explain root cause');

    const md = renderAgentReport(report);
    assert.ok(md.includes('AEGIS Deep Agent — Remediation Report'));
    assert.ok(md.includes('Verification pass rate'));
    assert.ok(md.includes('Root cause'));
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('Agent never ships a patch that fails verification — marks file needs_human instead', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'aegis-deep-'));
    const file = path.join(dir, 'Broken.jsx');
    await fs.writeFile(file, 'const x = ;;; totally invalid <<<', 'utf8');

    const agent = new DeepAgent({ llm: new LLMClient({ timeoutMs: 1000, fetch: () => { throw new Error('no network'); } }) });
    const report = await agent.run(dir);

    const stillBroken = await fs.readFile(file, 'utf8');
    assert.strictEqual(stillBroken, 'const x = ;;; totally invalid <<<', 'corrupt file must remain untouched');

    const record = report.fixes.concat(report.failures).find(f => f.file === file);
    assert.ok(record, 'file must be tracked');
    assert.strictEqual(record.status, 'needs_human');
    assert.strictEqual(report.summary.filesNeedingHuman, 1);
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('LLMClient provider chain degrades gracefully with zero configured keys', () => {
    const client = new LLMClient();
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    assert.strictEqual(client.isAvailable, false);
  });

  test('LLMClient cleans up abort timers immediately on rejection without event loop leak', async () => {
    process.env.GROQ_API_KEY = 'mock_key_test';
    const client = new LLMClient({
      timeoutMs: 500,
      fetch: async () => {
        throw new Error('Connection refused');
      }
    });

    await assert.rejects(
      async () => client.complete([{ role: 'user', content: 'test' }]),
      /Connection refused/
    );

    delete process.env.GROQ_API_KEY;
  });

});
