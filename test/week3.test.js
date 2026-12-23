import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { SourceMapper } from '../src/engine/source-mapper.js';

test('Week 3 Source Mapper: Resolve Runtime Node to Exact React Source File & Line', () => {
  // Ensure dummy component exists for testing resolution
  if (!fs.existsSync('./src/components')) {
    fs.mkdirSync('./src/components', { recursive: true });
  }

  const sampleComponentPath = './src/components/Navigation.tsx';
  const sampleComponentCode = `
export const Navigation = () => {
  return (
    <nav className="header-nav flex items-center">
      <div id="cart-drawer-trigger" className="cart-btn px-4 py-2" onClick={() => openCart()}>
        <span>Shopping Bag</span>
      </div>
    </nav>
  );
};
  `;

  fs.writeFileSync(sampleComponentPath, sampleComponentCode.trim());

  // Initialize SourceMapper
  const mapper = new SourceMapper('./src');

  // Simulate a runtime DOM failure found on the live website by Playwright
  const runtimeViolationNode = {
    tagName: 'div',
    id: 'cart-drawer-trigger',
    className: 'cart-btn px-4 py-2',
    innerText: 'Shopping Bag'
  };

  const resolution = mapper.resolveRuntimeElementToSource(runtimeViolationNode);

  assert.ok(resolution, 'Source mapper must find a matching source file');
  assert.ok(resolution.filePath.includes('Navigation.tsx'), `Expected Navigation.tsx, got ${resolution.filePath}`);
  assert.ok(resolution.lineNumber > 0, 'Line number must be a valid positive integer');
  assert.ok(resolution.confidence >= 80, `Expected high confidence >= 80%, got ${resolution.confidence}%`);

  // Cleanup test file
  fs.unlinkSync(sampleComponentPath);
});
