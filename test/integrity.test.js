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

describe('AEGIS System Integrity', () => {

  test('All core modules load and export primary interfaces', () => {
    assert.ok(analyzer.calculateAPCA, 'analyzer.calculateAPCA must exist');
    assert.ok(analyzer.detectSpatialTouchCollisions || analyzer.analyzeSpatialCollisions, 'spatial collision detection must exist');
    assert.ok(analyzer.calculateKendallsTau || analyzer.calculateKendallTau, 'kendall tau must exist');

    assert.ok(cdpAxTree.captureFullAXTree, 'cdpAxTree.captureFullAXTree must exist');
    assert.ok(cdpAxTree.simulateFocusTrap, 'cdpAxTree.simulateFocusTrap must exist');

    assert.ok(ariaStateTracker.injectAriaMutationObserver || ariaStateTracker.trackAriaMutations, 'mutation observer must exist');
    assert.ok(sourceMapper.matchDomNodeToSource, 'sourceMapper.matchDomNodeToSource must exist');

    assert.ok(enterpriseTranspiler.EnterpriseASTTranspiler, 'enterpriseTranspiler.EnterpriseASTTranspiler must exist');
    assert.ok(selfHealingVerifier.SelfHealingVerifier, 'selfHealingVerifier.SelfHealingVerifier must exist');
    assert.ok(selfHealingVerifier.TransactionJournal, 'selfHealingVerifier.TransactionJournal must exist');

    assert.ok(gitDiffEngine.createUnifiedDiff, 'gitDiffEngine.createUnifiedDiff must exist');
    assert.ok(gitDiffEngine.createMultiFilePatch, 'gitDiffEngine.createMultiFilePatch must exist');
    assert.ok(octokitPrEngine.OctokitPREngine, 'octokitPrEngine.OctokitPREngine must exist');
    assert.ok(prDispatcher.formatPullRequestBody, 'prDispatcher.formatPullRequestBody must exist');
    assert.ok(prDispatcher.synthesizeReviewComments, 'prDispatcher.synthesizeReviewComments must exist');
  });

});
