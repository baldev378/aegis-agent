/**
 * AEGIS Architecture & Module Contract Integrity Test
 * Validates module exports across Weeks 1 through 6
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import * as analyzer from '../src/engine/analyzer.js';
import * as cdpAxTree from '../src/engine/cdp-axtree.js';
import * as ariaStateTracker from '../src/engine/aria-state-tracker.js';
import * as sourceMapper from '../src/engine/source-mapper.js';
import * as enterpriseTranspiler from '../src/compiler/enterprise-transpiler.js';
import * as selfHealingVerifier from '../src/compiler/self-healing-verifier.js';
import * as gitDiffEngine from '../src/github/git-diff-engine.js';
import * as octokitPrEngine from '../src/github/octokit-pr-engine.js';
import * as prDispatcher from '../src/github/pr-dispatcher.js';

describe('AEGIS System Integrity (Weeks 1 - 6)', () => {

  test('Week 1 Analyzer Contract', () => {
    assert.equal(typeof analyzer.calculateAPCA, 'function');
    assert.equal(typeof analyzer.detectSpatialTouchCollisions, 'function');
    assert.equal(typeof analyzer.calculateKendallsTauReadingOrder, 'function');
    assert.equal(typeof analyzer.runAxeAudit, 'function');
  });

  test('Week 2 CDP & ARIA State Engine Contract', () => {
    assert.equal(typeof cdpAxTree.captureFullAXTree, 'function');
    assert.equal(typeof cdpAxTree.traverseShadowAndIframeDOM, 'function');
    assert.equal(typeof cdpAxTree.simulateFocusTrap, 'function');
    assert.equal(typeof ariaStateTracker.injectAriaMutationObserver, 'function');
    assert.equal(typeof ariaStateTracker.inspectAriaLiveRegions, 'function');
  });

  test('Week 3 Source Mapper Contract', () => {
    assert.equal(typeof sourceMapper.matchDomNodeToSource, 'function');
    assert.equal(typeof sourceMapper.calculateMatchConfidence, 'function');
  });

  test('Week 4 Enterprise AST Transpiler Contract', () => {
    assert.equal(typeof enterpriseTranspiler.EnterpriseASTTranspiler, 'function');
    assert.equal(typeof enterpriseTranspiler.generateASTFromSource, 'function');
    assert.equal(typeof enterpriseTranspiler.generateSourceFromAST, 'function');
  });

  test('Week 5 Self-Healing Verifier Contract', () => {
    assert.equal(typeof selfHealingVerifier.SelfHealingVerifier, 'function');
    assert.equal(typeof selfHealingVerifier.TransactionJournal, 'function');
    assert.equal(typeof selfHealingVerifier.runHighThroughputStressTest, 'function');
  });

  test('Week 6 Git Diff & PR Dispatcher Contract', () => {
    assert.equal(typeof gitDiffEngine.createUnifiedDiff, 'function');
    assert.equal(typeof gitDiffEngine.createMultiFilePatch, 'function');
    assert.equal(typeof octokitPrEngine.OctokitPREngine, 'function');
    assert.equal(typeof prDispatcher.formatPullRequestBody, 'function');
    assert.equal(typeof prDispatcher.synthesizeReviewComments, 'function');
  });

});
