import fs from 'fs';
import path from 'path';

/**
 * AEGIS Runtime-to-Source Mapping Engine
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
      if (/\.(jsx|tsx)$/.test(file)) {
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
      const textMatch = line.match(/>([^<>{]+)</);

      if (classMatch || idMatch || textMatch) {
        signatures.push({
          lineNumber: index + 1,
          className: classMatch ? classMatch[1] : null,
          id: idMatch ? idMatch[1] : null,
          textSnippet: textMatch ? textMatch[1].trim() : null
        });
      }
    });

    return signatures;
  }

  resolveRuntimeElementToSource(runtimeElement) {
    for (const [filePath, signatures] of this.componentIndex.entries()) {
      for (const sig of signatures) {
        if (runtimeElement.id && sig.id && runtimeElement.id === sig.id) {
          return { filePath, lineNumber: sig.lineNumber, confidence: 95 };
        }
        if (runtimeElement.className && sig.className && runtimeElement.className.includes(sig.className)) {
          return { filePath, lineNumber: sig.lineNumber, confidence: 80 };
        }
      }
    }
    return null;
  }
}
