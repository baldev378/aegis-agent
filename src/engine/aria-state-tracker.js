/**
 * AEGIS Dynamic ARIA State Machine & Mutation Tracker (WCAG 4.1.2 Name, Role, Value)
 * Monitors runtime DOM mutations to verify that dynamic UI states
 * (expand/collapse, modals, live announcements) update their ARIA attributes.
 */
export class AriaStateTracker {
  constructor(page) {
    this.page = page;
  }

  /**
   * Injects runtime mutation observers to record all ARIA attribute changes
   * during page lifecycle and user interaction simulations.
   */
  async attachMutationObserver() {
    await this.page.evaluate(() => {
      window.__aegis_aria_mutations = [];

      const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.type === 'attributes' && mutation.attributeName.startsWith('aria-')) {
            window.__aegis_aria_mutations.push({
              targetTag: mutation.target.tagName.toLowerCase(),
              targetId: mutation.target.id || null,
              attribute: mutation.attributeName,
              oldValue: mutation.oldValue,
              newValue: mutation.target.getAttribute(mutation.attributeName),
              timestamp: Date.now()
            });
          }
        }
      });

      observer.observe(document.body, {
        attributes: true,
        attributeOldValue: true,
        subtree: true,
        attributeFilter: [
          'aria-expanded',
          'aria-hidden',
          'aria-selected',
          'aria-checked',
          'aria-disabled',
          'aria-valuenow'
        ]
      });

      window.__aegis_observer = observer;
    });
  }

  /**
   * Tests all interactive toggle triggers (accordions, hamburger menus, dropdowns)
   * to verify whether clicking them causes `aria-expanded` to toggle properly.
   */
  async auditDynamicToggles() {
    return await this.page.evaluate(async () => {
      const issues = [];
      const toggles = document.querySelectorAll('[aria-expanded], [aria-haspopup], details summary');

      for (const toggle of toggles) {
        const initialExpanded = toggle.getAttribute('aria-expanded');
        const controlsId = toggle.getAttribute('aria-controls');

        // Check 1: Does aria-controls reference an existing DOM element?
        if (controlsId && !document.getElementById(controlsId)) {
          issues.push({
            type: 'BROKEN_ARIA_CONTROLS',
            element: toggle.tagName.toLowerCase(),
            controlsId,
            detail: `aria-controls="${controlsId}" points to a non-existent element ID.`
          });
        }

        // Check 2: If toggle has an initial aria-expanded, does clicking trigger a change?
        if (initialExpanded !== null) {
          const targetEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
          toggle.dispatchEvent(targetEvent);

          // Allow event loop to process state update
          await new Promise((r) => setTimeout(r, 80));

          const updatedExpanded = toggle.getAttribute('aria-expanded');
          if (initialExpanded === updatedExpanded) {
            issues.push({
              type: 'STATIC_ARIA_EXPANDED',
              element: toggle.tagName.toLowerCase(),
              id: toggle.id || null,
              detail: `Clicking trigger did not toggle aria-expanded (stuck on "${initialExpanded}").`
            });
          }

          // Revert click to restore initial state
          toggle.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        }
      }

      return issues;
    });
  }

  /**
   * Audits ARIA Live Regions (WCAG 4.1.3 Status Messages)
   * Verifies whether dynamic toasts, cart drawers, or error alerts are announced to screen readers.
   */
  async auditLiveRegions() {
    return await this.page.evaluate(() => {
      const liveRegions = document.querySelectorAll('[aria-live], [role="alert"], [role="status"]');
      const issues = [];

      if (liveRegions.length === 0) {
        issues.push({
          type: 'MISSING_LIVE_REGIONS',
          detail: 'No aria-live or status/alert regions detected on dynamic application surface.'
        });
      }

      for (const region of liveRegions) {
        const liveValue = region.getAttribute('aria-live');
        const role = region.getAttribute('role');

        if (liveValue && !['polite', 'assertive', 'off'].includes(liveValue)) {
          issues.push({
            type: 'INVALID_ARIA_LIVE_VALUE',
            detail: `Invalid aria-live value: "${liveValue}". Must be 'polite' or 'assertive'.`
          });
        }

        // Atomic check: atomic=true ensures full message is read when text updates
        const atomic = region.getAttribute('aria-atomic');
        if (!atomic && (role === 'alert' || liveValue === 'assertive')) {
          issues.push({
            type: 'RECOMMEND_ARIA_ATOMIC',
            detail: `Critical status alert <${region.tagName.toLowerCase()}> should specify aria-atomic="true".`
          });
        }
      }

      return issues;
    });
  }

  /**
   * Retrieves all recorded ARIA attribute mutations since observer was initialized.
   */
  async getRecordedMutations() {
    return await this.page.evaluate(() => {
      return window.__aegis_aria_mutations || [];
    });
  }
}
