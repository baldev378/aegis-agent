import fs from 'fs';
import path from 'path';

/**
 * AEGIS Runtime-to-Source Mapping Engine (Week 3: Days 15–21)
 * Correlates runtime DOM accessibility violations directly to local JSX/TSX
 * source files and line coordinates with mathematical confidence scoring.
 */
export class SourceMapper {
  constructor(srcDir = './src') {
    this.srcDir = srcDir;
    this.componentIndex = new Map();
    this.buildComponentIndex();
  }

  buildComponentIndex() {
    if (!fs.existsSync(this.srcDir)) return;

    const files = this.getAllFiles(this.srcDir);
    for (const file of files) {
      if (/\.(jsx|tsx|js|ts)$/.test(file) && !/\.(test|spec)\./.test(file)) {
        const content = fs.readFileSync(file, 'utf-8');
        const signatures = this.extractComponentSignatures(content);
        this.componentIndex.set(file, signatures);
      }
    }
  }

  getAllFiles(dir) {
    let results = [];
    if (!fs.existsSync(dir)) return results;
    const list = fs.readdirSync(dir);
    for (const file of list) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (stat && stat.isDirectory()) {
        if (!['node_modules', '.git', 'dist', 'build', '.next'].includes(file)) {
          results = results.concat(this.getAllFiles(fullPath));
        }
      } else {
        results.push(fullPath);
      }
    }
    return results;
  }

  extractComponentSignatures(content) {
    const lines = content.split('\n');
    const signatures = [];

    lines.forEach((line, index) => {
      const classMatch = line.match(/className=["']([^"']+)["']/);
      const idMatch = line.match(/id=["']([^"']+)["']/);
      const testIdMatch = line.match(/data-testid=["']([^"']+)["']/);
      const textMatch = line.match(/>([^<>{]+)</);
      const tagMatch = line.match(/<([A-Za-z0-9_]+)/);

      if (classMatch || idMatch || testIdMatch || textMatch || tagMatch) {
        signatures.push({
          lineNumber: index + 1,
          tagName: tagMatch ? tagMatch[1].toLowerCase() : null,
          className: classMatch ? classMatch[1] : null,
          id: idMatch ? idMatch[1] : null,
          testId: testIdMatch ? testIdMatch[1] : null,
          textSnippet: textMatch ? textMatch[1].trim() : null,
          rawLine: line.trim()
        });
      }
    });

    return signatures;
  }

  /**
   * Resolves a runtime DOM element to its source code origin with a confidence score (0-100%).
   */
  resolveRuntimeElementToSource(runtimeElement) {
    let bestMatch = null;
    let highestConfidence = 0;

    for (const [filePath, signatures] of this.componentIndex.entries()) {
      for (const sig of signatures) {
        let confidence = 0;

        // Weight 1: Exact ID match (Highest reliability)
        if (runtimeElement.id && sig.id && runtimeElement.id === sig.id) {
          confidence += 80;
        }

        // Weight 2: data-testid match
        if (runtimeElement.testId && sig.testId && runtimeElement.testId === sig.testId) {
          confidence += 85;
        }

        // Weight 3: Class name / Tailwind token intersection
        if (runtimeElement.className && sig.className) {
          const rClasses = runtimeElement.className.split(/\s+/).filter(Boolean);
          const sClasses = sig.className.split(/\s+/).filter(Boolean);
          const common = rClasses.filter((c) => sClasses.includes(c));

          if (common.length > 0) {
            confidence += Math.min(45, (common.length / rClasses.length) * 45);
          }
        }

        // Weight 4: Text content snippet
        if (runtimeElement.innerText && sig.textSnippet) {
          const rText = runtimeElement.innerText.trim();
          if (rText === sig.textSnippet || sig.textSnippet.includes(rText) || rText.includes(sig.textSnippet)) {
            confidence += 40;
          }
        }

        // Tag matching bonus
        if (runtimeElement.tagName && sig.tagName && runtimeElement.tagName.toLowerCase() === sig.tagName) {
          confidence += 10;
        }

        if (confidence > highestConfidence && confidence >= 40) {
          highestConfidence = confidence;
          bestMatch = {
            filePath,
            lineNumber: sig.lineNumber,
            confidence: Math.min(100, Math.round(confidence)),
            matchedSignature: sig.rawLine
          };
        }
      }
    }

    return bestMatch;
  }
}
