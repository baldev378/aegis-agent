/**
 * AEGIS Architecture & Module Contract Integrity Test
 * Validates clean module linkages across Weeks 1 through 6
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

  test('All core modules load and export primary interfaces', () => {
    assert.equal(typeof analyzer.calculateAPCA, 'function', 'analyzer.calculateAPCA must exist');
    assert.equal(typeof analyzer.detectSpatialTouchCollisions, 'function', 'analyzer.detectSpatialTouchCollisions must exist');
    assert.equal(typeof analyzer.calculateKendallsTau, 'function', 'analyzer.calculateKendallsTau must exist');

    assert.equal(typeof cdpAxTree.captureFullAXTree, 'function', 'cdpAxTree.captureFullAXTree must exist');
    assert.equal(typeof cdpAxTree.simulateFocusTrap, 'function', 'cdpAxTree.simulateFocusTrap must exist');

    assert.equal(typeof ariaStateTracker.injectAriaMutationObserver, 'function', 'ariaStateTracker.injectAriaMutationObserver must exist');
    assert.equal(typeof sourceMapper.matchDomNodeToSource, 'function', 'sourceMapper.matchDomNodeToSource must exist');

    assert.equal(typeof enterpriseTranspiler.EnterpriseASTTranspiler, 'function', 'enterpriseTranspiler.EnterpriseASTTranspiler must exist');
    assert.equal(typeof selfHealingVerifier.SelfHealingVerifier, 'function', 'selfHealingVerifier.SelfHealingVerifier must exist');
    assert.equal(typeof selfHealingVerifier.TransactionJournal, 'function', 'selfHealingVerifier.TransactionJournal must exist');

    assert.equal(typeof gitDiffEngine.createUnifiedDiff, 'function', 'gitDiffEngine.createUnifiedDiff must exist');
    assert.equal(typeof gitDiffEngine.createMultiFilePatch, 'function', 'gitDiffEngine.createMultiFilePatch must exist');
    assert.equal(typeof octokitPrEngine.OctokitPREngine, 'function', 'octokitPrEngine.OctokitPREngine must exist');
    assert.equal(typeof prDispatcher.formatPullRequestBody, 'function', 'prDispatcher.formatPullRequestBody must exist');
  });

});
