/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Dynamic ARIA State Machine & Mutation Tracker
 */

export async function injectAriaMutationObserver(page) {
  return page.evaluate(() => {
    window.__aegisAriaMutations = [];
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes' && m.attributeName && m.attributeName.startsWith('aria-')) {
          window.__aegisAriaMutations.push({
            attribute: m.attributeName,
            oldValue: m.oldValue,
            newValue: m.target.getAttribute(m.attributeName),
            targetId: m.target.id || m.target.tagName,
          });
        }
      }
    });

    observer.observe(document.body, {
      attributes: true,
      attributeOldValue: true,
      subtree: true,
    });

    return true;
  });
}

export const trackAriaMutations = injectAriaMutationObserver;
export const initAriaStateTracker = injectAriaMutationObserver;

export async function inspectAriaLiveRegions(page) {
  return page.evaluate(() => {
    const liveNodes = Array.from(document.querySelectorAll('[aria-live], [role="alert"], [role="status"]'));
    return liveNodes.map(el => ({
      tagName: el.tagName,
      id: el.id,
      ariaLive: el.getAttribute('aria-live') || (el.getAttribute('role') === 'alert' ? 'assertive' : 'polite'),
      ariaAtomic: el.getAttribute('aria-atomic') === 'true',
    }));
  });
}

export const trackAriaLiveRegions = inspectAriaLiveRegions;

export async function auditAriaControls(page) {
  return page.evaluate(() => {
    const controllers = Array.from(document.querySelectorAll('[aria-controls]'));
    const broken = [];
    for (const el of controllers) {
      const targetId = el.getAttribute('aria-controls');
      if (!document.getElementById(targetId)) {
        broken.push({ id: el.id, targetId });
      }
    }
    return { brokenControls: broken, total: controllers.length };
  });
}

export class AriaStateTracker {
  constructor(page) {
    this.page = page;
  }

  async start() {
    return injectAriaMutationObserver(this.page);
  }

  async getMutations() {
    return this.page.evaluate(() => window.__aegisAriaMutations || []);
  }

  async inspectLiveRegions() {
    return inspectAriaLiveRegions(this.page);
  }

  async auditControls() {
    return auditAriaControls(this.page);
  }
}
