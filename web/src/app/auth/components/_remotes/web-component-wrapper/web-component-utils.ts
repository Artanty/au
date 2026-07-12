export type FormHTMLElement = HTMLElement & { type: string }

export function buildCustomElName(el: FormHTMLElement): string {
  const tagName = el.tagName.toUpperCase();
  const type = (el.type || el.getAttribute('type'))?.toUpperCase().replace(/-/g, '_') || '';
  const id = el.getAttribute('id')?.toUpperCase() || '';

  if (id) {
    return `DIV__${id}`;
  }
  if (tagName === 'SELECT') return `SELECT__${type || 'SELECT_ONE'}`;
  if (tagName === 'BUTTON') return `BUTTON__${type || 'BUTTON'}`;
  if (tagName === 'DIV') return `DIV__${type}`;
  return `INPUT__${type || 'TEXT'}`;
}

export async function waitForWebComponent(tagName: string, timeout = 5000): Promise<void> {
  return new Promise((resolve, reject) => {
    if (customElements.get(tagName)) {
      resolve();
      return;
    }

    const interval = setInterval(() => {
      if (customElements.get(tagName)) {
        clearInterval(interval);
        resolve();
      }
    }, 100);

    setTimeout(() => {
      clearInterval(interval);
      reject(new Error(`Web component ${tagName} not found`));
    }, timeout);
  });
}
