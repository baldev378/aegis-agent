/**
 * AEGIS Chrome DevTools Protocol (CDP) & AXTree Deep Engine
 */
export class CDPAccessibilityEngine {
  constructor(page) {
    this.page = page;
    this.client = null;
  }

  async initCDPSession() {
    this.client = await this.page.context().newCDPSession(this.page);
    await this.client.send('Accessibility.enable');
    await this.client.send('DOM.enable');
  }

  async getFullAXTree() {
    if (!this.client) await this.initCDPSession();

    const { nodes } = await this.client.send('Accessibility.getFullAXTree');
    return nodes
      .filter((node) => !node.ignored && node.role && node.role.value !== 'none')
      .map((node) => ({
        nodeId: node.backendDOMNodeId,
        role: node.role ? node.role.value : 'unknown',
        name: node.name ? node.name.value : '',
        description: node.description ? node.description.value : '',
        value: node.value ? node.value.value : '',
        focused: node.focused ? node.focused.value : false,
        properties: node.properties
          ? node.properties.reduce((acc, p) => {
              acc[p.name] = p.value.value;
              return acc;
            }, {})
          : {}
      }));
  }

  async extractDeepDOMNodes() {
    return await this.page.evaluate(() => {
      const allElements = [];

      function traverse(root) {
        const treeWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
        let currentNode = treeWalker.nextNode();

        while (currentNode) {
          const rect = currentNode.getBoundingClientRect();
          const computedStyle = window.getComputedStyle(currentNode);

          if (rect.width > 0 && rect.height > 0 && computedStyle.visibility !== 'hidden') {
            allElements.push({
              tagName: currentNode.tagName.toLowerCase(),
              id: currentNode.id || null,
              className: typeof currentNode.className === 'string' ? currentNode.className : null,
              role: currentNode.getAttribute('role'),
              ariaLabel: currentNode.getAttribute('aria-label'),
              innerText: currentNode.innerText ? currentNode.innerText.substring(0, 80) : '',
              hasOnClick: typeof currentNode.onclick === 'function' || currentNode.getAttribute('onclick') !== null,
              tabIndex: currentNode.tabIndex
            });
          }

          if (currentNode.shadowRoot) {
            traverse(currentNode.shadowRoot);
          }

          currentNode = treeWalker.nextNode();
        }
      }

      traverse(document.body);
      return allElements;
    });
  }

  async verifyModalFocusTrap(modalSelector = '[role="dialog"], [aria-modal="true"], .modal') {
    const modalExists = await this.page.$(modalSelector);
    if (!modalExists) {
      return { tested: false, message: 'No modal active.' };
    }

    await this.page.focus(modalSelector);
    const focusCycle = [];

    for (let i = 0; i < 6; i++) {
      await this.page.keyboard.press('Tab');
      const activeInfo = await this.page.evaluate((sel) => {
        const active = document.activeElement;
        const modal = document.querySelector(sel);
        return {
          tagName: active ? active.tagName.toLowerCase() : null,
          id: active ? active.id : null,
          isContained: modal ? modal.contains(active) : false
        };
      }, modalSelector);

      focusCycle.push(activeInfo);

      if (!activeInfo.isContained) {
        return {
          tested: true,
          isFocusTrapped: false,
          violation: 'CRITICAL_FOCUS_LEAK',
          detail: `Focus escaped modal to <${activeInfo.tagName}>`
        };
      }
    }

    return {
      tested: true,
      isFocusTrapped: true,
      violation: null,
      message: 'Focus contained.'
    };
  }
}
