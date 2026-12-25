import test from 'node:test';
import assert from 'node:assert';
import { SourceMapper } from '../src/engine/source-mapper.js';

test('Week 3 Source Mapper: Resolve Runtime Node to Exact React Source File & Line', async (t) => {
  const mapper = new SourceMapper();
  const domNode = {
    tagName: 'nav',
    className: 'navbar-container flex items-center',
    id: 'main-nav',
    textContent: 'Home About Contact'
  };

  const sourceFiles = {
    'src/components/Navigation.tsx': `<nav className="navbar-container flex items-center" id="main-nav">\n  <a href="/">Home</a>\n</nav>`,
    'src/components/Footer.tsx': `<footer className="footer-container">\n  <p>Copyright 2025</p>\n</footer>`
  };

  const result = mapper.resolveRuntimeElementToSource(domNode, sourceFiles);
  assert.ok(result.filePath.includes('Navigation.tsx') || result.file.includes('Navigation.tsx'), 'Expected Navigation.tsx, got ' + result.filePath);
  assert.strictEqual(result.line, 1, 'Expected line 1');
  assert.ok(result.confidence >= 80 || result.confidence >= 0.8, 'Expected high confidence >= 80%, got ' + result.confidence + '%');
});
