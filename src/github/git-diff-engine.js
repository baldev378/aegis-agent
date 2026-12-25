/**
 * src/github/git-diff-engine.js
 * ------------------------------------------------------------------
 * Enterprise Unified Git Diff & Patch Generation Engine.
 * Computes Myers / LCS diff matrix, hunk headers, stats, and edit scripts.
 * ------------------------------------------------------------------
 */

export class GitDiffEngine {
  static computeLCSMatrix(tokensA, tokensB) {
    const m = tokensA.length;
    const n = tokensB.length;
    const matrix = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (tokensA[i - 1] === tokensB[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1] + 1;
        } else {
          matrix[i][j] = Math.max(matrix[i - 1][j], matrix[i][j - 1]);
        }
      }
    }
    return matrix;
  }

  static backtrackLCS(matrix, tokensA, tokensB, i, j) {
    const edits = [];
    let currI = i;
    let currJ = j;

    while (currI > 0 || currJ > 0) {
      if (currI > 0 && currJ > 0 && tokensA[currI - 1] === tokensB[currJ - 1]) {
        edits.unshift({ type: 'equal', value: tokensA[currI - 1], oldIndex: currI, newIndex: currJ });
        currI--;
        currJ--;
      } else if (currJ > 0 && (currI === 0 || matrix[currI][currJ - 1] >= matrix[currI - 1][currJ])) {
        edits.unshift({ type: 'add', value: tokensB[currJ - 1], oldIndex: currI, newIndex: currJ });
        currJ--;
      } else if (currI > 0 && (currJ === 0 || matrix[currI][currJ - 1] < matrix[currI - 1][currJ])) {
        edits.unshift({ type: 'remove', value: tokensA[currI - 1], oldIndex: currI, newIndex: currJ });
        currI--;
      }
    }
    return edits;
  }

  static createUnifiedDiff(originalContent = '', modifiedContent = '', filePath = 'component.jsx', contextLines = 3) {
    const orig = String(originalContent || '').replace(/\r\n/g, '\n');
    const mod = String(modifiedContent || '').replace(/\r\n/g, '\n');

    if (orig === mod) {
      return {
        patch: '',
        hasChanges: false,
        filePath,
        hunks: [],
        hunkCount: 0,
        additions: 0,
        deletions: 0,
        changes: 0,
        fileCount: 0,
        stats: { additions: 0, deletions: 0, changes: 0, hunks: 0 },
        toString() { return ''; }
      };
    }

    const linesA = orig.split('\n');
    const linesB = mod.split('\n');

    const matrix = this.computeLCSMatrix(linesA, linesB);
    const edits = this.backtrackLCS(matrix, linesA, linesB, linesA.length, linesB.length);

    const hunks = [];
    let currentHunk = null;
    let additions = 0;
    let deletions = 0;

    for (let idx = 0; idx < edits.length; idx++) {
      const edit = edits[idx];
      const isChange = edit.type !== 'equal';

      if (isChange) {
        if (edit.type === 'add') additions++;
        if (edit.type === 'remove') deletions++;

        if (!currentHunk) {
          const startContext = Math.max(0, idx - contextLines);
          currentHunk = {
            edits: edits.slice(startContext, idx),
            oldStart: edits[startContext]?.oldIndex || 1,
            newStart: edits[startContext]?.newIndex || 1,
            lastChangeIndex: idx
          };
        }
        currentHunk.edits.push(edit);
        currentHunk.lastChangeIndex = currentHunk.edits.length - 1;
      } else if (currentHunk) {
        currentHunk.edits.push(edit);
        if (currentHunk.edits.length - 1 - currentHunk.lastChangeIndex >= contextLines) {
          hunks.push(currentHunk);
          currentHunk = null;
        }
      }
    }

    if (currentHunk) {
      hunks.push(currentHunk);
    }

    const hasChanges = (additions > 0 || deletions > 0) && hunks.length > 0;

    if (!hasChanges) {
      return {
        patch: '',
        hasChanges: false,
        filePath,
        hunks: [],
        hunkCount: 0,
        additions: 0,
        deletions: 0,
        changes: 0,
        fileCount: 0,
        stats: { additions: 0, deletions: 0, changes: 0, hunks: 0 },
        toString() { return ''; }
      };
    }

    let patch = `--- a/${filePath}\n+++ b/${filePath}\n`;

    for (const hunk of hunks) {
      let oldCount = 0;
      let newCount = 0;

      for (const e of hunk.edits) {
        if (e.type === 'equal') {
          oldCount++;
          newCount++;
        } else if (e.type === 'remove') {
          oldCount++;
        } else if (e.type === 'add') {
          newCount++;
        }
      }

      patch += `@@ -${hunk.oldStart},${oldCount} +${hunk.newStart},${newCount} @@\n`;

      for (const e of hunk.edits) {
        if (e.type === 'equal') {
          patch += ` ${e.value}\n`;
        } else if (e.type === 'remove') {
          patch += `-${e.value}\n`;
        } else if (e.type === 'add') {
          patch += `+${e.value}\n`;
        }
      }
    }

    const trimmedPatch = patch.trimEnd();

    return {
      patch: trimmedPatch,
      hasChanges: true,
      filePath,
      hunks,
      hunkCount: hunks.length,
      additions,
      deletions,
      changes: additions + deletions,
      fileCount: 1,
      stats: { additions, deletions, changes: additions + deletions, hunks: hunks.length },
      toString() { return trimmedPatch; }
    };
  }

  static generateUnifiedDiff(originalContent, modifiedContent, filePath, contextLines) {
    return GitDiffEngine.createUnifiedDiff(originalContent, modifiedContent, filePath, contextLines);
  }

  static createMultiFilePatch(fileChanges = []) {
    const fileResults = fileChanges.map(change => {
      const orig = change.original || change.originalCode || '';
      const mod = change.modified || change.remediatedCode || '';
      const fp = change.filePath || change.file || 'file.jsx';
      return GitDiffEngine.createUnifiedDiff(orig, mod, fp);
    });

    const activePatches = fileResults.filter(r => r.hasChanges);
    const combinedPatch = activePatches.map(r => r.patch).join('\n\n');

    let totalAdditions = 0;
    let totalDeletions = 0;
    let totalHunks = 0;
    const allHunks = [];

    for (const r of fileResults) {
      totalAdditions += r.stats.additions;
      totalDeletions += r.stats.deletions;
      totalHunks += r.stats.hunks || 0;
      if (Array.isArray(r.hunks)) allHunks.push(...r.hunks);
    }

    return {
      patch: combinedPatch,
      hasChanges: activePatches.length > 0,
      fileCount: fileChanges.length,
      totalFiles: fileChanges.length,
      changedFiles: activePatches.length,
      patchCount: activePatches.length,
      files: fileResults,
      patches: activePatches,
      hunkCount: totalHunks,
      hunks: allHunks,
      additions: totalAdditions,
      deletions: totalDeletions,
      changes: totalAdditions + totalDeletions,
      stats: {
        additions: totalAdditions,
        deletions: totalDeletions,
        changes: totalAdditions + totalDeletions,
        files: fileChanges.length,
        fileCount: fileChanges.length,
        changedFiles: activePatches.length
      },
      toString() { return combinedPatch; }
    };
  }

  static generateMultiFilePatch(fileChanges) {
    return GitDiffEngine.createMultiFilePatch(fileChanges);
  }
}

export const createUnifiedDiff = (orig, mod, fp, ctx) => GitDiffEngine.createUnifiedDiff(orig, mod, fp, ctx);
export const generateUnifiedDiff = (orig, mod, fp, ctx) => GitDiffEngine.createUnifiedDiff(orig, mod, fp, ctx);
export const createMultiFilePatch = (changes) => GitDiffEngine.createMultiFilePatch(changes);
export const generateMultiFilePatch = (changes) => GitDiffEngine.createMultiFilePatch(changes);

export default GitDiffEngine;
