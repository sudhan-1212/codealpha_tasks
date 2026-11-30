/**
 * Safe DOM element creation helper to prevent XSS when rendering dynamic data.
 * Never injects raw HTML strings for user-searchable or external text.
 */
export function createElement(tag, options = {}, children = []) {
  const el = document.createElement(tag);

  if (options.className) {
    el.className = options.className;
  }

  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      if (value !== undefined && value !== null) {
        el.setAttribute(key, String(value));
      }
    }
  }

  if (options.dataset) {
    for (const [key, value] of Object.entries(options.dataset)) {
      if (value !== undefined && value !== null) {
        el.dataset[key] = String(value);
      }
    }
  }

  if (options.text !== undefined) {
    el.textContent = String(options.text);
  }

  for (const child of children) {
    if (child === null || child === undefined) continue;
    if (typeof child === "string") {
      el.appendChild(document.createTextNode(child));
    } else {
      el.appendChild(child);
    }
  }

  return el;
}

/**
 * Returns all keyboard-focusable elements inside a container.
 */
export function getFocusableElements(container) {
  if (!container) return [];
  const selector = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(",");

  return Array.from(container.querySelectorAll(selector)).filter((el) => {
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
}

/**
 * Copies text to clipboard with a graceful legacy fallback.
 */
export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let success = false;
  try {
    success = document.execCommand("copy");
  } finally {
    document.body.removeChild(textarea);
  }
  return success;
}