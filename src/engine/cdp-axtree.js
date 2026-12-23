/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Low-Level CDP AXTree & Shadow DOM Engine
 */

export async function captureFullAXTree(page) {
  const client = await page.context().newCDPSession(page);
  await client.send('Accessibility.enable');
  await client.send('DOM.enable');

  const axTree = await client.send('Accessibility.getFullAXTree');
  await client.detach();

  return axTree;
}

export async function traverseShadowDOM(page) {
  return page.evaluate(() => {
    const collectedNodes = [];

    function walk(node) {
      if (!node) return;
      collectedNodes.push(node.nodeName);

      if (node.shadowRoot) {
        walk(node.shadowRoot);
      }

      if (node.nodeName === 'IFRAME') {
        try {
          const iframeDoc = node.contentDocument || node.contentWindow?.document;
          if (iframeDoc) walk(iframeDoc);
        } catch {
          // Cross-origin boundary
        }
      }

      let child = node.firstChild;
      while (child) {
        walk(child);
        child = child.nextSibling;
      }
    }

    walk(document.body);
    return collectedNodes;
  });
}

export const traverseShadowAndIframeDOM = traverseShadowDOM;

export async function simulateFocusTrap(page, containerSelector) {
  return page.evaluate((selector) => {
    const container = document.querySelector(selector);
    if (!container) return { trapEnforced: false, reason: 'Container not found' };

    const focusables = Array.from(
      container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    );

    if (focusables.length === 0) return { trapEnforced: false, reason: 'No focusable elements' };

    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    first.focus();
    const isFirstFocused = document.activeElement === first;

    last.focus();
    const isLastFocused = document.activeElement === last;

    return {
      trapEnforced: isFirstFocused && isLastFocused,
      focusableCount: focusables.length,
    };
  }, containerSelector);
}
