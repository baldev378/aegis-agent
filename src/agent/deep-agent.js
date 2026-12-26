/**
 * AEGIS Deep Agent Core — LLM-Driven Autonomous Remediation Loop
 * Architecture: OBSERVE → REASON → ACT → VERIFY → HEAL → REPORT
 *
 * LLM Provider Chain (free tiers): Groq → Gemini → OpenRouter
 * Safety: Every patch is verified by the deterministic engine BEFORE shipping.
 *         Failed patches are fed back to the LLM (max N retries), then rolled back.
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { EnterpriseASTTranspiler } from '../compiler/enterprise-transpiler.js';
import { EnterpriseSelfHealingVerifier } from '../compiler/self-healing-verifier.js';

/* ============================================================
   LLM PROVIDER CHAIN (FREE TIERS ONLY)
   ============================================================ */

const LLM_PROVIDERS = [
  {
    name: 'groq',
    envKey: 'GROQ_API_KEY',
    model: 'llama-3.3-70b-versatile',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    buildBody(messages, maxTokens) {
      return JSON.stringify({ model: this.model, messages, temperature: 0.1, max_tokens: maxTokens });
    },
    headers(apiKey) {
      return { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
    },
    extract(data) {
      return data.choices?.[0]?.message?.content ?? null;
    }
  },
  {
    name: 'gemini',
    envKey: 'GEMINI_API_KEY',
    model: 'gemini-2.0-flash',
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
    buildBody(messages) {
      const contents = messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
      return JSON.stringify({ contents, generationConfig: { temperature: 0.1 } });
    },
    headers(apiKey) {
      return { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey };
    },
    extract(data) {
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
    }
  },
  {
    name: 'openrouter',
    envKey: 'OPENROUTER_API_KEY',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    buildBody(messages, maxTokens) {
      return JSON.stringify({ model: this.model, messages, temperature: 0.1, max_tokens: maxTokens });
    },
    headers(apiKey) {
      return { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
    },
    extract(data) {
      return data.choices?.[0]?.message?.content ?? null;
    }
  }
];

export class LLMClient {
  constructor(opts = {}) {
    this.fetch = opts.fetch || globalThis.fetch.bind(globalThis);
    this.timeoutMs = opts.timeoutMs || 15000;
    this.maxTokens = opts.maxTokens || 4000;
    this.calls = 0;
    this.tokensUsed = 0;
    this.providerUsed = null;
  }

  get availableProviders() {
    return LLM_PROVIDERS.filter(p => {
      const key = process.env[p.envKey];
      return typeof key === 'string' && key.trim().length > 0;
    });
  }

  get isAvailable() {
    return this.availableProviders.length > 0;
  }

  async complete(messages) {
    const providers = this.availableProviders;
    if (providers.length === 0) {
      throw new Error('No LLM provider API key configured (GROQ_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY)');
    }

    let lastError = null;
    for (const provider of providers) {
      let timer = null;
      try {
        const controller = new AbortController();
        timer = setTimeout(() => controller.abort(), this.timeoutMs);
        if (typeof timer.unref === 'function') timer.unref();

        const res = await this.fetch(provider.url, {
          method: 'POST',
          headers: provider.headers(process.env[provider.envKey]),
          body: provider.buildBody(messages, this.maxTokens),
          signal: controller.signal
        });

        if (!res.ok) {
          lastError = new Error(`${provider.name} HTTP ${res.status}`);
          continue;
        }
        const data = await res.json();
        const content = provider.extract(data);
        if (!content) {
          lastError = new Error(`${provider.name} returned empty completion`);
          continue;
        }
        this.calls += 1;
        this.tokensUsed += Math.round(messages.reduce((n, m) => n + m.content.length, 0) / 4) + Math.round(content.length / 4);
        this.providerUsed = provider.name;
        return content;
      } catch (err) {
        lastError = err;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    throw lastError || new Error('All LLM providers failed');
  }

  async completeJSON(messages) {
    const raw = await this.complete(messages);
    const stripped = raw.replace(/```(?:json)?/gi, '').trim();
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start === -1 || end === -1) throw new Error('LLM response contained no JSON object');
    return JSON.parse(stripped.slice(start, end + 1));
  }
}

/* ============================================================
   PHASE 1: OBSERVE — Syntax Verifier & Violation Detectors
   ============================================================ */

const DETECTORS = [
  {
    id: 'interactive-div-no-keyboard',
    wcag: '2.1.1 Keyboard (Level A)',
    detect: (code) => /<div[^>]*onClick\s*=/g.test(code) && !/onKeyDown/.test(code),
    hint: 'A <div> has onClick but no keyboard handler. Screen-reader and keyboard users cannot activate it.'
  },
  {
    id: 'image-missing-alt',
    wcag: '1.1.1 Non-text Content (Level A)',
    detect: (code) => /<img(?![^>]*\balt=)[^>]*>/g.test(code),
    hint: 'An <img> element is missing an alt attribute.'
  },
  {
    id: 'input-missing-label',
    wcag: '3.3.2 Labels or Instructions (Level A)',
    detect: (code) => /<input(?![^>]*(?:aria-label|id=))[^>]*>/g.test(code),
    hint: 'An <input> has no associated label, aria-label, or id for label linking.'
  },
  {
    id: 'low-contrast-tailwind',
    wcag: '1.4.3 Contrast Minimum (Level AA) — APCA 3.0',
    detect: (code) => /text-(gray|slate|zinc|neutral)-(300|400)\b/.test(code),
    hint: 'Low-contrast Tailwind text token fails APCA Lc threshold against light backgrounds.'
  },
  {
    id: 'heading-level-skip',
    wcag: '1.3.1 Info and Relationships (Level A)',
    detect: (code) => {
      const levels = [...code.matchAll(/<h([1-6])/g)].map(m => Number(m[1]));
      for (let i = 1; i < levels.length; i++) {
        if (levels[i] - levels[i - 1] > 1) return true;
      }
      return false;
    },
    hint: 'Heading hierarchy skips a level (e.g., h1 → h3), breaking document outline.'
  },
  {
    id: 'decorative-svg-exposed',
    wcag: '1.1.1 Non-text Content (Level A)',
    detect: (code) => /<svg(?![^>]*(?:aria-hidden|role=))[^>]*>/g.test(code),
    hint: 'Decorative <svg> is exposed to assistive tech without aria-hidden="true".'
  }
];

export function detectViolations(code) {
  const violations = [];

  // 1. Structural / Syntax verification check
  try {
    const verifier = new EnterpriseSelfHealingVerifier();
    const result = verifier.verifyComponent(code);
    const isValid = result.valid ?? result.passed ?? result.ok;
    if (isValid === false) {
      const errors = result.errors || result.issues || [];
      if (errors.length > 0) {
        for (const err of errors) {
          violations.push({
            id: err.rule || err.id || 'syntax-error',
            wcag: '4.1.1 Parsing / Robust',
            hint: err.message || String(err),
            status: 'detected'
          });
        }
      } else {
        violations.push({
          id: 'syntax-error',
          wcag: '4.1.1 Parsing / Robust',
          hint: 'Syntax or invariant corruption detected in component structure',
          status: 'detected'
        });
      }
    }
  } catch (err) {
    violations.push({
      id: 'syntax-error',
      wcag: '4.1.1 Parsing / Robust',
      hint: `Syntax parsing failure: ${err.message}`,
      status: 'detected'
    });
  }

  // 2. WCAG / ARIA rule detectors
  for (const d of DETECTORS) {
    if (d.detect(code)) {
      violations.push({ id: d.id, wcag: d.wcag, hint: d.hint, status: 'detected' });
    }
  }

  return violations;
}

/* ============================================================
   PHASE 2: REASON — LLM Prompt Engineering
   ============================================================ */

const SYSTEM_PROMPT = `You are the reasoning core of an enterprise accessibility remediation agent (WCAG 2.2 AA / WAI-ARIA 1.2 / APCA 3.0).
You receive a React/TSX source file and a list of accessibility violations.
You must return ONLY a valid JSON object with exactly these keys:
{
  "rootCause": "one-paragraph technical explanation of WHY the code fails each criterion",
  "fixStrategy": "one-paragraph description of the remediation approach",
  "patchedCode": "the COMPLETE corrected file source, valid JSX/TSX, preserving all original logic and styling",
  "wcagReferences": ["2.1.1", "1.4.3"],
  "confidence": 0.0
}
Rules:
- Never remove functionality, props, handlers, or classNames.
- Preserve the file's existing export structure exactly.
- Interactive non-semantic elements need role="button", tabIndex={0}, and onKeyDown handling Enter and Space with preventDefault.
- Decorative SVGs need aria-hidden="true" focusable="false".
- Images need meaningful alt; inputs need aria-label or linked <label htmlFor>.
- Replace low-contrast tokens (gray-300/400) with gray-700.
- Fix heading skips by renumbering to sequential levels.
- If a violation list is empty, return the original code unchanged with confidence 1.0.`;

function buildReasonMessages(filePath, code, violations, previousError = null) {
  const user = {
    role: 'user',
    content: `File: ${filePath}

Violations detected:
${violations.map(v => `- [${v.id}] ${v.wcag}: ${v.hint}`).join('\n')}

Source code:
\`\`\`jsx
${code}
\`\`\`${previousError ? `

IMPORTANT: Your previous patch FAILED verification with these errors:
${previousError}
Produce a corrected complete file that resolves every error while keeping the accessibility fixes.` : ''}`
  };
  return [{ role: 'system', content: SYSTEM_PROMPT }, user];
}

/* ============================================================
   PHASE 4: VERIFY — Deterministic Safety Gate
   ============================================================ */

function verifyPatch(originalCode, patchedCode, violations) {
  const issues = [];
  if (typeof patchedCode !== 'string' || patchedCode.length < 10) {
    issues.push('Patched code is empty or too short');
    return { ok: false, issues };
  }
  if (patchedCode === originalCode && violations.length > 0) {
    issues.push('Patch is identical to original — violations remain unfixed');
  }
  try {
    const verifier = new EnterpriseSelfHealingVerifier();
    const result = verifier.verifyComponent(patchedCode);
    const ok = result.valid ?? result.passed ?? result.ok;
    if (ok === false) {
      const errs = (result.errors || result.issues || []).map(e => e.message || String(e));
      issues.push(...errs, 'Deterministic verifier rejected the patched component');
    }
  } catch (err) {
    issues.push(`Verification threw: ${err.message}`);
  }

  const remaining = detectViolations(patchedCode);
  for (const v of remaining) {
    issues.push(`Violation still present after patch: ${v.id} (${v.wcag})`);
  }
  return { ok: issues.length === 0, issues };
}

/* ============================================================
   THE DEEP AGENT
   ============================================================ */

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function simpleDiff(before, after) {
  const a = before.split('\n');
  const b = after.split('\n');
  const lines = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    if (a[i] !== b[i]) {
      if (a[i] !== undefined) lines.push(`- L${i + 1}: ${a[i]}`);
      if (b[i] !== undefined) lines.push(`+ L${i + 1}: ${b[i]}`);
    }
  }
  return lines.join('\n');
}

async function findComponentFiles(dir) {
  const results = [];
  async function walk(current) {
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch { return; }
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (/\.(jsx|tsx)$/.test(entry.name)) results.push(full);
    }
  }
  await walk(dir);
  return results;
}

export class DeepAgent {
  constructor(opts = {}) {
    this.llm = opts.llm || new LLMClient();
    this.maxHealAttempts = opts.maxHealAttempts ?? 3;
    this.dryRun = opts.dryRun ?? false;
    this.memory = [];
  }

  deterministicPatch(code) {
    try {
      const result = EnterpriseASTTranspiler.transpileComponent(code);
      return result.code ?? result.output ?? code;
    } catch {
      return code;
    }
  }

  async remediateFile(filePath) {
    const originalCode = await fs.readFile(filePath, 'utf8');
    const violations = detectViolations(originalCode);
    const record = {
      file: filePath,
      sha256Before: sha256(originalCode),
      violations,
      engine: null,
      rootCause: null,
      fixStrategy: null,
      attempts: 0,
      status: 'clean',
      diff: null,
      sha256After: sha256(originalCode),
      originalCode
    };

    if (violations.length === 0) {
      this.memory.push(record);
      return record;
    }

    let patchedCode = null;
    let previousError = null;

    // ── 1. LLM Reasoning Strategy ──
    if (this.llm.isAvailable) {
      record.engine = `llm:${this.llm.availableProviders[0].name}`;
      for (let attempt = 1; attempt <= this.maxHealAttempts; attempt++) {
        record.attempts = attempt;
        try {
          const decision = await this.llm.completeJSON(buildReasonMessages(filePath, originalCode, violations, previousError));
          record.rootCause = decision.rootCause;
          record.fixStrategy = decision.fixStrategy;
          patchedCode = decision.patchedCode;
          const verification = verifyPatch(originalCode, patchedCode, violations);
          if (verification.ok) break;
          previousError = verification.issues.join('; ');
          patchedCode = null;
        } catch (err) {
          previousError = err.message;
          patchedCode = null;
        }
      }
    }

    // ── 2. Deterministic AST Fallback ──
    if (patchedCode === null) {
      record.engine = 'deterministic';
      patchedCode = this.deterministicPatch(originalCode);
      record.rootCause = record.rootCause || 'Resolved by rule-based AST engine (WCAG heuristics).';
      record.fixStrategy = 'Deterministic AST transpilation.';
      const verification = verifyPatch(originalCode, patchedCode, violations);
      if (!verification.ok) {
        previousError = verification.issues.join('; ');
        patchedCode = null;
      }
    }

    // ── 3. Final Safety Gate & Action ──
    if (patchedCode === null) {
      record.status = 'needs_human';
      record.error = previousError || 'All remediation strategies failed verification';
    } else {
      record.sha256After = sha256(patchedCode);
      record.diff = simpleDiff(originalCode, patchedCode);
      if (!this.dryRun) {
        await fs.writeFile(filePath, patchedCode, 'utf8');
      }
      record.status = 'fixed';
    }

    this.memory.push(record);
    return record;
  }

  async run(targetDir, opts = {}) {
    const startedAt = Date.now();
    const files = opts.files || await findComponentFiles(targetDir);
    for (const file of files) {
      await this.remediateFile(file);
    }

    const fixed = this.memory.filter(r => r.status === 'fixed');
    const needsHuman = this.memory.filter(r => r.status === 'needs_human');
    const clean = this.memory.filter(r => r.status === 'clean');

    const totalActive = fixed.length + needsHuman.length;
    const verificationPassRate = totalActive === 0 ? 100 : Math.round((fixed.length / totalActive) * 100);

    const report = {
      agent: 'AEGIS Deep Agent v1.0',
      mode: this.llm.isAvailable ? `llm+verifier (${this.llm.providerUsed || this.llm.availableProviders[0].name})` : 'deterministic+verifier',
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      summary: {
        filesScanned: this.memory.length,
        violationsFound: this.memory.reduce((n, r) => n + r.violations.length, 0),
        filesFixed: fixed.length,
        filesNeedingHuman: needsHuman.length,
        cleanFiles: clean.length,
        llmCalls: this.llm.calls,
        tokensUsed: this.llm.tokensUsed,
        verificationPassRate
      },
      fixes: fixed,
      failures: needsHuman,
      clean,
      all: this.memory,
      records: this.memory
    };
    return report;
  }

  async rollbackAll() {
    let restored = 0;
    for (const record of this.memory) {
      if (record.status === 'fixed' && !this.dryRun) {
        const current = await fs.readFile(record.file, 'utf8');
        if (sha256(current) === record.sha256After && record.originalCode) {
          await fs.writeFile(record.file, record.originalCode, 'utf8');
          restored += 1;
        }
      }
    }
    return restored;
  }
}

/* ============================================================
   PHASE 5: REPORT — Human-Readable Evidence
   ============================================================ */

export function renderAgentReport(report) {
  const s = report.summary;
  let md = `# 🛡️ AEGIS Deep Agent — Remediation Report\n\n`;
  md += `**Mode:** ${report.mode}  \n**Generated:** ${report.generatedAt}  \n**Duration:** ${report.durationMs}ms\n\n`;
  md += `## Summary\n\n| Metric | Value |\n| :--- | :--- |\n`;
  md += `| Files scanned | ${s.filesScanned} |\n| Violations found | ${s.violationsFound} |\n`;
  md += `| Files fixed | ✅ ${s.filesFixed} |\n| Need human review | ⚠️ ${s.filesNeedingHuman} |\n`;
  md += `| Verification pass rate | ${s.verificationPassRate}% |\n| LLM calls / tokens | ${s.llmCalls} / ${s.tokensUsed} |\n\n`;

  if (report.fixes.length > 0) {
    md += `## ✅ Fixed (${report.fixes.length})\n\n`;
    for (const f of report.fixes) {
      md += `### \`${f.file}\`\n\n`;
      md += `**Engine:** ${f.engine} · **Attempts:** ${f.attempts} · **SHA-256:** \`${f.sha256Before.slice(0, 12)}…\` → \`${f.sha256After.slice(0, 12)}…\`\n\n`;
      md += `**Violations fixed:** ${f.violations.map(v => v.id).join(', ')}\n\n`;
      md += `**Root cause:** ${f.rootCause}\n\n**Fix:** ${f.fixStrategy}\n\n`;
      if (f.diff) md += `<details><summary>Diff</summary>\n\n\`\`\`diff\n${f.diff}\n\`\`\`\n\n</details>\n\n`;
    }
  }

  if (report.failures.length > 0) {
    md += `## ⚠️ Needs Human Review (${report.failures.length})\n\n`;
    for (const f of report.failures) {
      md += `- \`${f.file}\` — ${f.error || 'failed verification after max retries (auto-rolled-back)'}\n`;
    }
  }
  return md;
}

export async function runDeepAgent(targetDir, opts = {}) {
  const agent = new DeepAgent(opts);
  const report = await agent.run(targetDir, opts);
  return { agent, report, markdown: renderAgentReport(report) };
}

export default DeepAgent;
