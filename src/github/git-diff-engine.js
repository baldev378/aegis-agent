/**
 * src/github/git-diff-engine.js
 * ------------------------------------------------------------------
 * Enterprise Unified Git Diff & Patch Generation Engine.
 * Computes Myers / LCS diff matrix, hunk headers, and edit scripts.
 * ------------------------------------------------------------------
 */

export class GitDiffEngine {
  /**
   * Computes the Longest Common Subsequence (LCS) matrix between two token arrays.
   */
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

  /**
   * Backtracks through LCS matrix to extract linear edit operations.
   */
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

  /**
   * Generates a standard Unified Diff (POSIX patch) format with hunks.
   */
  static createUnifiedDiff(originalContent = '', modifiedContent = '', filePath = 'component.jsx', contextLines = 3) {
    if (originalContent === modifiedContent) {
      return '';
    }

    const linesA = originalContent.split(/\r?\n/);
    const linesB = modifiedContent.split(/\r?\n/);

    const matrix = this.computeLCSMatrix(linesA, linesB);
    const edits = this.backtrackLCS(matrix, linesA, linesB, linesA.length, linesB.length);

    const hunks = [];
    let currentHunk = null;

    for (let idx = 0; idx < edits.length; idx++) {
      const edit = edits[idx];
      const isChange = edit.type !== 'equal';

      if (isChange) {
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

    if (hunks.length === 0) {
      return '';
    }

    let diff = `--- a/${filePath}\n+++ b/${filePath}\n`;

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

      diff += `@@ -${hunk.oldStart},${oldCount} +${hunk.newStart},${newCount} @@\n`;

      for (const e of hunk.edits) {
        if (e.type === 'equal') {
          diff += ` ${e.value}\n`;
        } else if (e.type === 'remove') {
          diff += `-${e.value}\n`;
        } else if (e.type === 'add') {
          diff += `+${e.value}\n`;
        }
      }
    }

    return diff.trimEnd();
  }

  static generateUnifiedDiff(originalContent = '', modifiedContent = '', filePath = 'component.jsx', contextLines = 3) {
    return this.createUnifiedDiff(originalContent, modifiedContent, filePath, contextLines);
  }

  /**
   * Generates a multi-file unified patch.
   */
  static createMultiFilePatch(fileChanges = []) {
    return fileChanges
      .map(change => this.createUnifiedDiff(change.original || change.originalCode, change.modified || change.remediatedCode, change.filePath || change.file))
      .filter(Boolean)
      .join('\n\n');
  }

  static generateMultiFilePatch(fileChanges = []) {
    return this.createMultiFilePatch(fileChanges);
  }
}

// Named exports for backward compatibility across all test suites
export const createUnifiedDiff = GitDiffEngine.createUnifiedDiff.bind(GitDiffEngine);
export const generateUnifiedDiff = GitDiffEngine.createUnifiedDiff.bind(GitDiffEngine);
export const createMultiFilePatch = GitDiffEngine.createMultiFilePatch.bind(GitDiffEngine);
export const generateMultiFilePatch = GitDiffEngine.createMultiFilePatch.bind(GitDiffEngine);

export default GitDiffEngine;
