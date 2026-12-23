import test from 'node:test';
import assert from 'node:assert/strict';

import { calculateAPCA, analyzeSpatialCollisions, calculateKendallTau } from '../src/engine/analyzer.js';
import { CDPAccessibilityEngine } from '../src/engine/cdp-axtree.js';
import { AriaStateTracker } from '../src/engine/aria-state-tracker.js';
import { SourceMapper } from '../src/engine/source-mapper.js';
import { EnterpriseTranspiler } from '../src/compiler/enterprise-transpiler.js';
import { GitHubPREngine } from '../src/github/octokit-pr-engine.js';

test('AEGIS Master Module Linkage & Syntax Verification', () => {
  assert.ok(typeof calculateAPCA === 'function', 'analyzer.js missing calculateAPCA');
  assert.ok(typeof analyzeSpatialCollisions === 'function', 'analyzer.js missing analyzeSpatialCollisions');
  assert.ok(typeof calculateKendallTau === 'function', 'analyzer.js missing calculateKendallTau');
  assert.ok(typeof CDPAccessibilityEngine === 'function', 'cdp-axtree.js missing CDPAccessibilityEngine');
  assert.ok(typeof AriaStateTracker === 'function', 'aria-state-tracker.js missing AriaStateTracker');
  assert.ok(typeof SourceMapper === 'function', 'source-mapper.js missing SourceMapper');
  assert.ok(typeof EnterpriseTranspiler === 'function', 'enterprise-transpiler.js missing EnterpriseTranspiler');
  assert.ok(typeof GitHubPREngine === 'function', 'octokit-pr-engine.js missing GitHubPREngine');
});
