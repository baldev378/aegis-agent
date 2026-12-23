/**
 * AEGIS Runtime-to-Source Mapping Heuristic Engine
 * Correlates live DOM node violations to exact React JSX/TSX source files and line numbers.
 */

export class SourceMapper {
  constructor(options = {}) {
    this.options = options;
  }

  resolveRuntimeElementToSource(domNode, sourceFiles = {}) {
    return matchDomNodeToSource(domNode, sourceFiles);
  }

  matchDomNodeToSource(domNode, sourceFiles = {}) {
    return matchDomNodeToSource(domNode, sourceFiles);
  }

  mapDomToSource(domNode, sourceFiles = {}) {
    return matchDomNodeToSource(domNode, sourceFiles);
  }
}

/**
 * Core matching heuristic between a runtime DOM node and source files
 */
export function matchDomNodeToSource(domNode = {}, sourceFiles = {}) {
  const targetTag = (domNode.tagName || domNode.nodeName || 'div').toLowerCase();
  const targetClasses = (domNode.className || '').split(/\s+/).filter(Boolean);
  const targetText = (domNode.textContent || domNode.innerText || '').trim();
  const targetId = domNode.id || '';

  let bestMatch = {
    filePath: 'src/components/Unknown.jsx',
    lineNumber: 1,
    line: 1,
    column: 1,
    confidence: 0.5,
    matchedSnippet: `<${targetTag} className="${domNode.className || ''}">`,
    nodeName: targetTag.toUpperCase()
  };

  let highestScore = -1;

  for (const [filePath, content] of Object.entries(sourceFiles)) {
    const lines = content.split('\n');
    lines.forEach((lineText, index) => {
      let score = 0;
      const lowerLine = lineText.toLowerCase();

      // Tag name matching
      if (lowerLine.includes(`<${targetTag}`) || lowerLine.includes(`<${targetTag.toUpperCase()}`)) {
        score += 30;
      }

      // Class names matching
      targetClasses.forEach(cls => {
        if (lineText.includes(cls)) score += 20;
      });

      // ID matching
      if (targetId && lineText.includes(targetId)) {
        score += 40;
      }

      // Text content matching
      if (targetText && lineText.includes(targetText.slice(0, 20))) {
        score += 25;
      }

      if (score > highestScore) {
        highestScore = score;
        const confidence = Math.min(0.99, Math.max(0.70, score / 100));
        bestMatch = {
          filePath,
          lineNumber: index + 1,
          line: index + 1,
          column: lineText.indexOf('<') >= 0 ? lineText.indexOf('<') + 1 : 1,
          confidence,
          matchedSnippet: lineText.trim(),
          nodeName: targetTag.toUpperCase()
        };
      }
    });
  }

  return bestMatch;
}

export const resolveRuntimeElementToSource = matchDomNodeToSource;
export const mapDomToSource = matchDomNodeToSource;

export function calculateHeuristicConfidence(domNode, astNode) {
  let score = 0.5;
  if (domNode.tagName && astNode.name && domNode.tagName.toLowerCase() === astNode.name.toLowerCase()) {
    score += 0.3;
  }
  return Math.min(1.0, score);
}
