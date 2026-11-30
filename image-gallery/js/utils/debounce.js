/**
 * Creates a debounced version of a callback that delays execution until
 * `delayMs` milliseconds have elapsed since the last invocation.
 */
export function debounce(fn, delayMs = 200) {
  let timerId = null;

  const debounced = (...args) => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    timerId = window.setTimeout(() => {
      timerId = null;
      fn(...args);
    }, delayMs);
  };

  debounced.cancel = () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
  };

  return debounced;
}