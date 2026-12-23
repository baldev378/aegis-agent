/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Runtime-to-Source Mapping Heuristic Engine
 */

export function calculateMatchConfidence(domNode, sourceSnippet) {
  if (!domNode || !sourceSnippet) return 0.0;
  let score = 0.0;

  if (domNode.testId && sourceSnippet.includes(`data-testid="${domNode.testId}"`)) {
    score += 0.5;
  }
  if (domNode.id && (sourceSnippet.includes(`id="${domNode.id}"`) || sourceSnippet.includes(`id='${domNode.id}'`))) {
    score += 0.3;
  }
  if (domNode.className) {
    const classes = domNode.className.split(/\s+/).filter(Boolean);
    const matched = classes.filter(cls => sourceSnippet.includes(cls));
    if (classes.length > 0) {
      score += (matched.length / classes.length) * 0.2;
    }
  }

  return Math.min(1.0, score);
}

export function matchDomNodeToSource(domNode, sourceFiles = []) {
  let bestMatch = null;
  let highestScore = 0.0;

  for (const file of sourceFiles) {
    const lines = file.content.split('\n');

    lines.forEach((line, idx) => {
      const score = calculateMatchConfidence(domNode, line);
      if (score > highestScore) {
        highestScore = score;
        bestMatch = {
          filePath: file.filePath,
          line: idx + 1,
          snippet: line.trim(),
          confidence: score,
        };
      }
    });
  }

  return bestMatch || {
    filePath: 'unknown',
    line: 0,
    snippet: '',
    confidence: 0.0,
  };
}

export class SourceMapper {
  matchNode(domNode, sourceFiles) {
    return matchDomNodeToSource(domNode, sourceFiles);
  }
}
