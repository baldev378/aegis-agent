/**
 * AEGIS Enterprise Git Diff Engine
 * Generates unified diff patches with LCS hunk grouping, additions/deletions stats,
 * and multi-file patch aggregation.
 */

export class GitDiffEngine {
  /**
   * Computes the Longest Common Subsequence of two line arrays.
   * @param {string[]} origLines 
   * @param {string[]} modLines 
   * @returns {Array<{type: 'keep'|'delete'|'insert', line: string, oldIdx?: number, newIdx?: number}>}
   */
  static computeLineDiff(origLines, modLines) {
    const n = origLines.length;
    const m = modLines.length;
    
    // DP matrix for LCS
    const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        if (origLines[i] === modLines[j]) {
          dp[i + 1][j + 1] = dp[i][j] + 1;
        } else {
          dp[i + 1][j + 1] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }

    // Backtrack to create edit script
    const edits = [];
    let i = n;
    let j = m;

    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && origLines[i - 1] === modLines[j - 1]) {
        edits.push({ type: 'keep', line: origLines[i - 1], oldIdx: i, newIdx: j });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
        edits.push({ type: 'insert', line: modLines[j - 1], newIdx: j });
        j--;
      } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
        edits.push({ type: 'delete', line: origLines[i - 1], oldIdx: i });
        i--;
      }
    }

    return edits.reverse();
  }

  /**
   * Creates a standards-compliant unified diff patch for a single file.
   * @param {string} filePath 
   * @param {string} originalContent 
   * @param {string} modifiedContent 
   * @param {object} [options]
   * @returns {object}
   */
  static createUnifiedDiff(filePath, originalContent, modifiedContent, options = {}) {
    const cleanPath = (filePath || 'file.jsx').replace(/^\/+/, '');
    const contextLines = options.contextLines ?? 3;

    if (originalContent === modifiedContent) {
      return {
        filePath: cleanPath,
        oldPath: `a/${cleanPath}`,
        newPath: `b/${cleanPath}`,
        patch: '',
        diff: '',
        hasChanges: false,
        additions: 0,
        deletions: 0,
        changes: 0,
        hunks: [],
        hunkCount: 0
      };
    }

    const origLines = originalContent.length === 0 ? [] : originalContent.split('\n');
    const modLines = modifiedContent.length === 0 ? [] : modifiedContent.split('\n');
    const edits = this.computeLineDiff(origLines, modLines);

    // Identify changed indices
    let totalAdditions = 0;
    let totalDeletions = 0;
    const changeIndices = [];

    edits.forEach((edit, idx) => {
      if (edit.type === 'insert') {
        totalAdditions++;
        changeIndices.push(idx);
      } else if (edit.type === 'delete') {
        totalDeletions++;
        changeIndices.push(idx);
      }
    });

    if (changeIndices.length === 0) {
      return {
        filePath: cleanPath,
        oldPath: `a/${cleanPath}`,
        newPath: `b/${cleanPath}`,
        patch: '',
        diff: '',
        hasChanges: false,
        additions: 0,
        deletions: 0,
        changes: 0,
        hunks: [],
        hunkCount: 0
      };
    }

    // Group edits into hunks with context merging
    const hunkGroups = [];
    let currentGroup = [changeIndices[0]];

    for (let k = 1; k < changeIndices.length; k++) {
      const prevIdx = changeIndices[k - 1];
      const currIdx = changeIndices[k];

      if (currIdx - prevIdx <= contextLines * 2) {
        currentGroup.push(currIdx);
      } else {
        hunkGroups.push(currentGroup);
        currentGroup = [currIdx];
      }
    }
    hunkGroups.push(currentGroup);

    // Build hunks
    const hunks = hunkGroups.map(group => {
      const firstChange = group[0];
      const lastChange = group[group.length - 1];

      const start = Math.max(0, firstChange - contextLines);
      const end = Math.min(edits.length, lastChange + contextLines + 1);

      const hunkEdits = edits.slice(start, end);

      let oldStart = 1;
      let newStart = 1;
      let oldLines = 0;
      let newLines = 0;
      let foundOldStart = false;
      let foundNewStart = false;

      // Find line numbers
      for (let e = 0; e < start; e++) {
        if (edits[e].type === 'keep' || edits[e].type === 'delete') oldStart++;
        if (edits[e].type === 'keep' || edits[e].type === 'insert') newStart++;
      }

      const diffLines = [];
      hunkEdits.forEach(e => {
        if (e.type === 'keep') {
          diffLines.push(` ${e.line}`);
          oldLines++;
          newLines++;
        } else if (e.type === 'delete') {
          diffLines.push(`-${e.line}`);
          oldLines++;
        } else if (e.type === 'insert') {
          diffLines.push(`+${e.line}`);
          newLines++;
        }
      });

      const header = `@@ -${oldStart},${oldLines} +${newStart},${newLines} @@`;
      return {
        header,
        oldStart,
        oldLines,
        newStart,
        newLines,
        lines: diffLines,
        content: `${header}\n${diffLines.join('\n')}`
      };
    });

    const patchHeader = `--- a/${cleanPath}\n+++ b/${cleanPath}\n`;
    const patchBody = hunks.map(h => h.content).join('\n');
    const fullPatch = patchHeader + patchBody;

    return {
      filePath: cleanPath,
      oldPath: `a/${cleanPath}`,
      newPath: `b/${cleanPath}`,
      patch: fullPatch,
      diff: fullPatch,
      hasChanges: true,
      additions: totalAdditions,
      deletions: totalDeletions,
      changes: totalAdditions + totalDeletions,
      hunks,
      hunkCount: hunks.length
    };
  }

  /**
   * Generates a multi-file unified diff patch aggregating across files.
   * @param {Array<{filePath: string, original: string, modified: string}>} fileChanges 
   * @param {object} [options] 
   * @returns {object}
   */
  static createMultiFilePatch(fileChanges = [], options = {}) {
    const fileDiffs = [];
    let totalAdditions = 0;
    let totalDeletions = 0;
    let totalHunks = 0;

    for (const change of fileChanges) {
      const path = change.filePath || change.path || change.filename || 'component.jsx';
      const orig = change.original ?? change.originalContent ?? '';
      const mod = change.modified ?? change.modifiedContent ?? '';

      const diff = this.createUnifiedDiff(path, orig, mod, options);
      if (diff.hasChanges) {
        fileDiffs.push(diff);
        totalAdditions += diff.additions;
        totalDeletions += diff.deletions;
        totalHunks += diff.hunkCount;
      }
    }

    const fullPatch = fileDiffs.map(d => d.patch).join('\n\n');
    const changedCount = fileDiffs.length;

    return {
      patch: fullPatch,
      diff: fullPatch,
      hasChanges: changedCount > 0,
      fileCount: changedCount,
      changedFiles: changedCount,
      totalFiles: fileChanges.length,
      files: fileDiffs,
      additions: totalAdditions,
      deletions: totalDeletions,
      totalAdditions,
      totalDeletions,
      changes: totalAdditions + totalDeletions,
      hunkCount: totalHunks
    };
  }

  static generateUnifiedDiff(filePath, original, modified, options) {
    return this.createUnifiedDiff(filePath, original, modified, options);
  }

  static generateMultiFilePatch(fileChanges, options) {
    return this.createMultiFilePatch(fileChanges, options);
  }
}

export const createUnifiedDiff = GitDiffEngine.createUnifiedDiff.bind(GitDiffEngine);
export const generateUnifiedDiff = GitDiffEngine.createUnifiedDiff.bind(GitDiffEngine);
export const createMultiFilePatch = GitDiffEngine.createMultiFilePatch.bind(GitDiffEngine);
export const generateMultiFilePatch = GitDiffEngine.createMultiFilePatch.bind(GitDiffEngine);
