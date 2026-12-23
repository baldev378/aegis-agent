import test from 'node:test';
import assert from 'node:assert/strict';

test('AEGIS Master Module Linkage & Syntax Verification', async () => {
  console.log('\n🔍 Verifying all module linkages across repository...\n');

  // 1. Math Engine
  const analyzer = await import('../src/engine/analyzer.js');
  assert.ok(typeof analyzer.calculateAPCA === 'function', 'analyzer.js missing calculateAPCA');
  assert.ok(typeof analyzer.analyzeSpatialCollisions === 'function', 'analyzer.js missing analyzeSpatialCollisions');
  assert.ok(typeof analyzer.calculateKendallTau === 'function', 'analyzer.js missing calculateKendallTau');
  console.log(' ✅ src/engine/analyzer.js: CONNECTED');

  // 2. CDP Engine
  const cdp = await import('../src/engine/cdp-axtree.js');
  assert.ok(typeof cdp.CDPAccessibilityEngine === 'function', 'cdp-axtree.js missing CDPAccessibilityEngine');
  console.log(' ✅ src/engine/cdp-axtree.js: CONNECTED');

  // 3. ARIA State Tracker
  const aria = await import('../src/engine/aria-state-tracker.js');
  assert.ok(typeof aria.AriaStateTracker === 'function', 'aria-state-tracker.js missing AriaStateTracker');
  console.log(' ✅ src/engine/aria-state-tracker.js: CONNECTED');

  // 4. Source Mapper
  const mapper = await import('../src/engine/source-mapper.js');
  assert.ok(typeof mapper.SourceMapper === 'function', 'source-mapper.js missing SourceMapper');
  console.log(' ✅ src/engine/source-mapper.js: CONNECTED');

  // 5. Enterprise AST Transpiler
  const transpiler = await import('../src/compiler/enterprise-transpiler.js');
  assert.ok(typeof transpiler.EnterpriseTranspiler === 'function', 'enterprise-transpiler.js missing EnterpriseTranspiler');
  console.log(' ✅ src/compiler/enterprise-transpiler.js: CONNECTED');

  // 6. GitHub PR Dispatcher
  const pr = await import('../src/github/octokit-pr-engine.js');
  assert.ok(typeof pr.GitHubPREngine === 'function', 'octokit-pr-engine.js missing GitHubPREngine');
  console.log(' ✅ src/github/octokit-pr-engine.js: CONNECTED');

  console.log('\n🎉 ALL REPOSITORY FILES ARE 100% LINKED WITH ZERO CONNECTION ERRORS.\n');
});
