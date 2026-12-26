import parser from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default || _traverse;

export class AssistiveTechSimulator {
  simulateScreenReader(code) {
    let ast;
    try {
      ast = parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });
    } catch (err) {
      return { spokenItems: [], accessiblePercent: 0, error: err.message };
    }

    const spokenItems = [];
    let interactiveCount = 0;
    let accessibleInteractiveCount = 0;

    traverse(ast, {
      JSXElement(path) {
        const opening = path.node.openingElement;
        const tagName = opening.name.name;
        const attrs = opening.attributes;

        const roleAttr = attrs.find(a => a.name?.name === 'role')?.value?.value;
        const ariaLabelAttr = attrs.find(a => a.name?.name === 'aria-label')?.value?.value;
        const hasOnClick = attrs.some(a => a.name?.name === 'onClick');
        const tabIndexAttr = attrs.find(a => a.name?.name === 'tabIndex');

        const effectiveRole = roleAttr || (['button', 'a', 'input', 'h1', 'h2', 'h3'].includes(tagName) ? tagName : null);
        const isClickable = hasOnClick || effectiveRole === 'button' || tagName === 'button';

        if (isClickable) {
          interactiveCount++;
          const isKeyboardAccessible = tagName === 'button' || (tabIndexAttr !== undefined && attrs.some(a => a.name?.name === 'onKeyDown'));
          const hasAccessibleName = Boolean(ariaLabelAttr || path.node.children.some(c => c.type === 'JSXText' && c.value.trim().length > 0));

          if (isKeyboardAccessible && hasAccessibleName) {
            accessibleInteractiveCount++;
            spokenItems.push({
              announcement: `${ariaLabelAttr || 'Button'}, button`,
              role: 'button',
              status: 'ACCESSIBLE',
              keyboardFocusable: true
            });
          } else {
            spokenItems.push({
              announcement: 'Unlabeled interactive item',
              role: effectiveRole || 'generic',
              status: 'INACCESSIBLE_TRAP',
              keyboardFocusable: isKeyboardAccessible
            });
          }
        }
      }
    });

    const accessiblePercent = interactiveCount === 0 ? 100 : Math.round((accessibleInteractiveCount / interactiveCount) * 100);

    return {
      spokenItems,
      interactiveCount,
      accessibleInteractiveCount,
      accessiblePercent,
      isFullyAccessibleToPwD: accessiblePercent === 100
    };
  }
}
