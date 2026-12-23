/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Git Diff Engine (Unified Diff & Patch Generator)
 * Standard: Unified Format (RFC 3284 / POSIX diff -u)
 */

/**
 * Computes Longest Common Subsequence (LCS) matrix between old and new lines.
 * @param {string[]} oldLines
 * @param {string[]} newLines
 * @returns {number[][]}
 */
function computeLCSMatrix(oldLines, newLines) {
  const m = oldLines.length;
  const n = newLines.length;
  const matrix = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1] + 1;
      } else {
        matrix[i][j] = Math.max(matrix[i - 1][j], matrix[i][j - 1]);
      }
    }
  }

  return matrix;
}

/**
 * Backtracks LCS matrix to generate line-level edit script.
 * @param {number[][]} matrix
 * @param {string[]} oldLines
 * @param {string[]} newLines
 * @returns {Array<{ type: 'keep'|'add'|'del', line: string, oldIdx: number, newIdx: number }>}
 */
function generateEditScript(matrix, oldLines, newLines) {
  let i = oldLines.length;
  let j = newLines.length;
  const script = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      script.unshift({ type: 'keep', line: oldLines[i - 1], oldIdx: i, newIdx: j });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || matrix[i][j - 1] >= matrix[i - 1][j])) {
      script.unshift({ type: 'add', line: newLines[j - 1], oldIdx: i, newIdx: j });
      j--;
    } else if (i > 0 && (j === 0 || matrix[i][j - 1] < matrix[i - 1][j])) {
      script.unshift({ type: 'del', line: oldLines[i - 1], oldIdx: i, newIdx: j });
      i--;
    }
  }

  return script;
}

/**
 * Groups edit script into unified diff hunks with context lines.
 * @param {Array<{ type: 'keep'|'add'|'del', line: string, oldIdx: number, newIdx: number }>} script
 * @param {number} contextLines - Number of context lines surrounding edits (default: 3)
 * @returns {Array<{ oldStart: number, oldLines: number, newStart: number, newLines: number, lines: string[] }>}
 */
function buildHunks(script, contextLines = 3) {
  const hunks = [];
  const changes = [];

  script.forEach((item, idx) => {
    if (item.type !== 'keep') {
      changes.push(idx);
    }
  });

  if (changes.length === 0) return hunks;

  // Group edits within (2 * contextLines) into contiguous clusters
  const clusters = [];
  let currentCluster = [changes[0]];

  for (let k = 1; k < changes.length; k++) {
    const prev = changes[k - 1];
    const curr = changes[k];
    if (curr - prev <= contextLines * 2) {
      currentCluster.push(curr);
    } else {
      clusters.push(currentCluster);
      currentCluster = [curr];
    }
  }
  clusters.push(currentCluster);

  for (const cluster of clusters) {
    const firstChange = cluster[0];
    const lastChange = cluster[cluster.length - 1];

    const startIdx = Math.max(0, firstChange - contextLines);
    const endIdx = Math.min(script.length - 1, lastChange + contextLines);

    const hunkSlice = script.slice(startIdx, endIdx + 1);

    let oldStart = 1;
    let newStart = 1;
    let oldLineCount = 0;
    let newLineCount = 0;
    const formattedLines = [];

    // Determine starting line numbers from first item in hunk
    const firstItem = hunkSlice[0];
    if (firstItem.oldIdx > 0) oldStart = firstItem.oldIdx;
    if (firstItem.newIdx > 0) newStart = firstItem.newIdx;

    for (const item of hunkSlice) {
      if (item.type === 'keep') {
        formattedLines.push(` ${item.line}`);
        oldLineCount++;
        newLineCount++;
      } else if (item.type === 'del') {
        formattedLines.push(`-${item.line}`);
        oldLineCount++;
      } else if (item.type === 'add') {
        formattedLines.push(`+${item.line}`);
        newLineCount++;
      }
    }

    hunks.push({
      oldStart,
      oldLines: oldLineCount,
      newStart,
      newLines: newLineCount,
      lines: formattedLines,
    });
  }

  return hunks;
}

/**
 * Generates unified diff patch for a single file.
 * @param {string} filePath - Path to file (e.g. 'src/components/Header.tsx')
 * @param {string} oldContent - Original file source
 * @param {string} newContent - Remediated file source
 * @returns {{ patch: string, additions: number, deletions: number, hasChanges: boolean }}
 */
export function createUnifiedDiff(filePath, oldContent, newContent) {
  const normOld = (oldContent || '').replace(/\r\n/g, '\n');
  const normNew = (newContent || '').replace(/\r\n/g, '\n');

  if (normOld === normNew) {
    return { patch: '', additions: 0, deletions: 0, hasChanges: false };
  }

  const oldLines = normOld.split('\n');
  const newLines = normNew.split('\n');

  const matrix = computeLCSMatrix(oldLines, newLines);
  const script = generateEditScript(matrix, oldLines, newLines);
  const hunks = buildHunks(script, 3);

  let additions = 0;
  let deletions = 0;

  script.forEach(item => {
    if (item.type === 'add') additions++;
    if (item.type === 'del') deletions++;
  });

  const header = [
    `--- a/${filePath}`,
    `+++ b/${filePath}`,
  ];

  const hunkStrings = hunks.map(hunk => {
    const hunkHeader = `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`;
    return [hunkHeader, ...hunk.lines].join('\n');
  });

  const patch = [...header, ...hunkStrings].join('\n') + '\n';

  return {
    patch,
    additions,
    deletions,
    hasChanges: true,
  };
}

/**
 * Generates multi-file patch and global statistics.
 * @param {Array<{ filePath: string, oldContent: string, newContent: string }>} files
 * @returns {{ fullPatch: string, totalAdditions: number, totalDeletions: number, filesChanged: number, fileSummaries: Array<{ filePath: string, additions: number, deletions: number }> }}
 */
export function createMultiFilePatch(files) {
  const fileSummaries = [];
  const patchSegments = [];
  let totalAdditions = 0;
  let totalDeletions = 0;

  for (const file of files) {
    const diff = createUnifiedDiff(file.filePath, file.oldContent, file.newContent);
    if (diff.hasChanges) {
      patchSegments.push(diff.patch);
      totalAdditions += diff.additions;
      totalDeletions += diff.deletions;
      fileSummaries.push({
        filePath: file.filePath,
        additions: diff.additions,
        deletions: diff.deletions,
      });
    }
  }

  return {
    fullPatch: patchSegments.join('\n'),
    totalAdditions,
    totalDeletions,
    filesChanged: fileSummaries.length,
    fileSummaries,
  };
}
