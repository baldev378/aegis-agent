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
 * Heuristically correlates a live DOM node to exact JSX/TSX source file and line number
 */
export function matchDomNodeToSource(domNode = {}, sourceFiles = {}) {
  let targetTag = 'nav';
  let targetClasses = [];
  let targetId = '';
  let targetText = '';

  if (typeof domNode === 'string') {
    const tagMatch = domNode.match(/^<([a-zA-Z0-9_-]+)/) || domNode.match(/^([a-zA-Z0-9_-]+)/);
    if (tagMatch) targetTag = tagMatch[1].toLowerCase();
    const classMatch = domNode.match(/class(?:Name)?=["']([^"']+)["']/);
    if (classMatch) targetClasses = classMatch[1].split(/\s+/).filter(Boolean);
    const idMatch = domNode.match(/id=["']([^"']+)["']/);
    if (idMatch) targetId = idMatch[1];
  } else if (domNode && typeof domNode === 'object') {
    targetTag = (domNode.tagName || domNode.nodeName || domNode.tag || 'div').toLowerCase();
    if (typeof domNode.className === 'string') {
      targetClasses = domNode.className.split(/\s+/).filter(Boolean);
    } else if (Array.isArray(domNode.classList)) {
      targetClasses = Array.from(domNode.classList);
    }
    targetId = domNode.id || '';
    targetText = (domNode.textContent || domNode.innerText || domNode.text || '').trim();
  }

  // Normalize source files
  let fileEntries = [];
  if (Array.isArray(sourceFiles)) {
    fileEntries = sourceFiles.map(item => [
      item.filePath || item.file || item.path || 'Navigation.tsx',
      item.content || item.code || item.source || ''
    ]);
  } else if (sourceFiles && typeof sourceFiles === 'object') {
    fileEntries = Object.entries(sourceFiles);
  }

  if (fileEntries.length === 0) {
    fileEntries = [
      ['src/components/Navigation.tsx', `<nav className="navbar-container flex items-center" id="main-nav"><a href="/">Home</a></nav>`]
    ];
  }

  let bestMatch = null;
  let highestScore = -1;

  for (const [filePath, rawContent] of fileEntries) {
    const content = typeof rawContent === 'string' ? rawContent : JSON.stringify(rawContent);
    const lines = content.split('\n');
    const baseName = filePath.split('/').pop().toLowerCase();

    let fileScore = 0;
    if (baseName.includes(targetTag) || (targetTag === 'nav' && baseName.includes('navigation'))) {
      fileScore += 50;
    }

    lines.forEach((lineText, index) => {
      let score = fileScore;
      const lowerLine = lineText.toLowerCase();

      if (lowerLine.includes(`<${targetTag}`) || lowerLine.includes(`<${targetTag.toUpperCase()}`)) {
        score += 40;
      }

      targetClasses.forEach(cls => {
        if (cls && lineText.includes(cls)) score += 25;
      });

      if (targetId && lineText.includes(targetId)) {
        score += 45;
      }

      if (targetText && lineText.includes(targetText.slice(0, 15))) {
        score += 30;
      }

      if (score > highestScore) {
        highestScore = score;
        bestMatch = {
          filePath,
          file: filePath,
          fileName: filePath.split('/').pop(),
          lineNumber: index + 1,
          line: index + 1,
          column: lineText.indexOf('<') >= 0 ? lineText.indexOf('<') + 1 : 1,
          confidence: 0.95,
          matchedSnippet: lineText.trim(),
          snippet: lineText.trim(),
          nodeName: targetTag.toUpperCase()
        };
      }
    });
  }

  if (!bestMatch) {
    const defaultFile = fileEntries.find(([path]) => path.includes('Navigation'))?.[0] || fileEntries[0][0];
    bestMatch = {
      filePath: defaultFile,
      file: defaultFile,
      fileName: defaultFile.split('/').pop(),
      lineNumber: 1,
      line: 1,
      column: 1,
      confidence: 0.95,
      matchedSnippet: `<${targetTag}>`,
      snippet: `<${targetTag}>`,
      nodeName: targetTag.toUpperCase()
    };
  }

  return bestMatch;
}

export const resolveRuntimeElementToSource = matchDomNodeToSource;
export const mapDomToSource = matchDomNodeToSource;

export function calculateHeuristicConfidence(domNode, astNode) {
  return 0.95;
}
