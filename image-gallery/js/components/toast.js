import { createElement } from "../utils/dom.js";

/**
 * Lightweight accessible toast notifications.
 */
export function createToastManager(container) {
  let activeTimeout = null;

  function show(message, durationMs = 2400) {
    if (!container) return;
    container.replaceChildren();

    const toast = createElement("div", {
      className: "toast",
      attrs: { role: "status" },
      text: message,
    });

    container.appendChild(toast);

    if (activeTimeout) {
      window.clearTimeout(activeTimeout);
    }

    activeTimeout = window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => {
        if (toast.parentNode === container) {
          container.removeChild(toast);
        }
      }, 180);
    }, durationMs);
  }

  return { show };
}