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
    assert.ok(analyzer.calculateAPCA, 'calculateAPCA must exist');
    assert.ok(analyzer.analyzeSpatialCollisions || analyzer.detectSpatialTouchCollisions, 'spatial collisions must exist');
    assert.ok(analyzer.calculateKendallTau || analyzer.calculateKendallsTau, 'kendall tau must exist');

    assert.ok(cdpAxTree.captureFullAXTree, 'captureFullAXTree must exist');
    assert.ok(cdpAxTree.simulateFocusTrap, 'simulateFocusTrap must exist');

    assert.ok(ariaStateTracker.injectAriaMutationObserver || ariaStateTracker.trackAriaMutations, 'aria mutation tracker must exist');
    assert.ok(sourceMapper.matchDomNodeToSource, 'matchDomNodeToSource must exist');

    assert.ok(enterpriseTranspiler.EnterpriseASTTranspiler, 'EnterpriseASTTranspiler must exist');
    assert.ok(selfHealingVerifier.SelfHealingVerifier, 'SelfHealingVerifier must exist');
    assert.ok(selfHealingVerifier.TransactionJournal, 'TransactionJournal must exist');

    assert.ok(gitDiffEngine.createUnifiedDiff, 'createUnifiedDiff must exist');
    assert.ok(gitDiffEngine.createMultiFilePatch, 'createMultiFilePatch must exist');
    assert.ok(octokitPrEngine.OctokitPREngine, 'OctokitPREngine must exist');
    assert.ok(prDispatcher.formatPullRequestBody, 'formatPullRequestBody must exist');
    assert.ok(prDispatcher.synthesizeReviewComments, 'synthesizeReviewComments must exist');
  });

});
