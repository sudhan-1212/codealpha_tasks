/**
 * @file        calculator.js
 * @description Calculator Pro — Vanilla JS (ES2020 module)
 * @author      Hariharasudhan Kumar
 *
 * Architecture (single-file MVC-lite):
 *   STATE  ──► pure object that holds all calculator data
 *   ENGINE ──► pure functions that compute the next state
 *   UI     ──► functions that read state and update the DOM
 *   EVENTS ──► wires buttons + keyboard to ENGINE + UI
 *
 * Zero external dependencies. No eval() — arithmetic uses a lookup table.
 */

'use strict';

/* ============================================================================
   CONSTANTS
============================================================================ */

/** Map of display symbols ➜ operator functions (avoids eval) */
const OPERATIONS = Object.freeze({
  '+': (a, b) => a + b,
  '−': (a, b) => a - b,
  '×': (a, b) => a * b,
  '÷': (a, b) => a / b,
});

/** Maximum characters in the display before auto-shrink kicks in */
const LONG_THRESHOLD  = 10;
const VLONG_THRESHOLD = 15;

/** Largest safe integer we'll ever display (avoids float weirdness) */
const MAX_DISPLAY_DIGITS = 15;

/* ============================================================================
   STATE
   All mutable data lives here — single source of truth.
============================================================================ */

/**
 * @typedef {Object} CalcState
 * @property {string}       currentValue    - What's shown in the main display
 * @property {string}       previousValue   - Left-hand operand (stored as string)
 * @property {string|null}  operator        - Pending operator symbol ('+'/'−'/'×'/'÷')
 * @property {string}       expression      - Text shown in the secondary (expression) line
 * @property {boolean}      shouldResetNext - Whether the next digit should start fresh
 * @property {boolean}      hasError        - True when the display shows an error
 * @property {boolean}      justEvaluated   - True right after '=' was pressed
 */

/** Factory: returns a fresh blank state */
const createState = () => ({
  currentValue:    '0',
  previousValue:   '',
  operator:        null,
  expression:      '',
  shouldResetNext: false,
  hasError:        false,
  justEvaluated:   false,
});

/** Global mutable state (single object — not scattered variables) */
let state = createState();

/* ============================================================================
   ENGINE — Pure-ish functions that derive the next state
   Each function takes the current state + an input and returns
   a *new* state object (immutable-style: spread + override).
============================================================================ */

/**
 * Handle a digit (0-9) being entered.
 * @param {CalcState} s
 * @param {string}    digit
 * @returns {CalcState}
 */
function handleDigit(s, digit) {
  // Guard: prevent insane-length numbers
  if (!s.shouldResetNext && s.currentValue.replace(/[^0-9]/g, '').length >= MAX_DISPLAY_DIGITS) {
    return s; // silently ignore
  }

  let newValue;

  if (s.shouldResetNext || s.hasError) {
    // Start fresh after an operator was chosen, an error, or '=' was pressed
    newValue = digit === '0' ? '0' : digit;
  } else {
    // Append: avoid leading zeros ("007" ➜ "7")
    newValue = s.currentValue === '0'
      ? digit
      : s.currentValue + digit;
  }

  return {
    ...s,
    currentValue:    newValue,
    shouldResetNext: false,
    hasError:        false,
    justEvaluated:   false,
  };
}

/**
 * Handle a decimal point.
 * @param {CalcState} s
 * @returns {CalcState}
 */
function handleDecimal(s) {
  let val = s.shouldResetNext ? '0' : s.currentValue;

  // Don't add a second dot
  if (val.includes('.')) return { ...s, shouldResetNext: false };

  return {
    ...s,
    currentValue:    val + '.',
    shouldResetNext: false,
    hasError:        false,
    justEvaluated:   false,
  };
}

/**
 * Handle an operator button (+ − × ÷).
 * If there's already a pending operator and a previous value,
 * we chain the operations (e.g. 5 + 3 × ➜ shows 8 ×).
 * @param {CalcState} s
 * @param {string}    op
 * @returns {CalcState}
 */
function handleOperator(s, op) {
  if (s.hasError) return s; // ignore operators after error

  // Allow sign change: if user presses operator right after a previous operator
  if (s.operator && s.shouldResetNext) {
    // Just swap the operator — don't re-evaluate
    return {
      ...s,
      operator:   op,
      expression: `${formatDisplay(s.previousValue)} ${op}`,
    };
  }

  const current = parseFloat(s.currentValue);

  // Chain evaluation: previous op + stored prev-value + new current
  if (s.operator && s.previousValue !== '' && !s.shouldResetNext) {
    const result = evaluate(parseFloat(s.previousValue), s.operator, current);
    if (result.error) {
      return handleError(s, result.error);
    }
    const displayResult = formatNumber(result.value);
    return {
      ...s,
      previousValue:   String(result.value),
      currentValue:    displayResult,
      operator:        op,
      expression:      `${displayResult} ${op}`,
      shouldResetNext: true,
      justEvaluated:   false,
    };
  }

  // First operator press
  return {
    ...s,
    previousValue:   s.currentValue,
    operator:        op,
    expression:      `${formatDisplay(s.currentValue)} ${op}`,
    shouldResetNext: true,
    justEvaluated:   false,
  };
}

/**
 * Handle the equals button.
 * @param {CalcState} s
 * @returns {CalcState}
 */
function handleEquals(s) {
  if (s.hasError) return s;
  if (!s.operator || s.previousValue === '') return s; // nothing to evaluate

  const a = parseFloat(s.previousValue);
  const b = parseFloat(s.currentValue);
  const result = evaluate(a, s.operator, b);

  if (result.error) {
    return handleError(s, result.error);
  }

  const displayResult = formatNumber(result.value);
  const expr = `${formatDisplay(s.previousValue)} ${s.operator} ${formatDisplay(s.currentValue)} =`;

  return {
    ...s,
    currentValue:    displayResult,
    previousValue:   '',
    operator:        null,
    expression:      expr,
    shouldResetNext: true,
    hasError:        false,
    justEvaluated:   true,
  };
}

/**
 * Handle the percentage button.
 * Before an operator: convert currentValue to percentage of previousValue.
 * Without context: simply divide by 100.
 * @param {CalcState} s
 * @returns {CalcState}
 */
function handlePercent(s) {
  if (s.hasError) return s;

  const current = parseFloat(s.currentValue);
  if (isNaN(current)) return s;

  let newValue;
  if (s.operator && s.previousValue !== '') {
    // e.g. 200 + 10% ➜ 200 + 20 (10% of 200)
    newValue = (parseFloat(s.previousValue) * current) / 100;
  } else {
    newValue = current / 100;
  }

  const displayResult = formatNumber(newValue);
  return {
    ...s,
    currentValue:    displayResult,
    expression:      `${formatDisplay(s.currentValue)}%`,
    shouldResetNext: false,
    hasError:        false,
  };
}

/**
 * Delete the last character from currentValue.
 * @param {CalcState} s
 * @returns {CalcState}
 */
function handleDelete(s) {
  if (s.hasError || s.shouldResetNext) {
    // If we just pressed operator or '=', treat delete as a full clear
    return createState();
  }

  const val = s.currentValue;
  const newVal = val.length <= 1 ? '0' : val.slice(0, -1);

  return { ...s, currentValue: newVal };
}

/**
 * Reset to blank state (AC button).
 * @returns {CalcState}
 */
function handleClear() {
  return createState();
}

/**
 * Transition to an error state.
 * @param {CalcState} s
 * @param {string}    message
 * @returns {CalcState}
 */
function handleError(s, message) {
  return {
    ...s,
    currentValue:    message,
    expression:      `${formatDisplay(s.previousValue)} ${s.operator} ${formatDisplay(s.currentValue)} =`,
    operator:        null,
    previousValue:   '',
    shouldResetNext: true,
    hasError:        true,
    justEvaluated:   false,
  };
}

/* ============================================================================
   ARITHMETIC ENGINE
============================================================================ */

/**
 * Evaluate a ÷ op ÷ b and return { value } or { error }.
 * Handles Infinity, NaN, and division by zero explicitly.
 * @param {number} a
 * @param {string} op
 * @param {number} b
 * @returns {{ value?: number, error?: string }}
 */
function evaluate(a, op, b) {
  const fn = OPERATIONS[op];
  if (!fn) return { error: 'Unknown op' };

  // Division by zero
  if (op === '÷' && b === 0) {
    return { error: "Can't ÷ by 0" };
  }

  const result = fn(a, b);

  if (!isFinite(result) || isNaN(result)) {
    return { error: 'Math Error' };
  }

  // Guard against floating-point runaway (e.g. 0.1 + 0.2)
  const rounded = roundResult(result);
  return { value: rounded };
}

/**
 * Round a floating-point result to remove binary float artifacts.
 * Uses the "multiply-round-divide" trick up to 12 decimal places.
 * @param {number} n
 * @returns {number}
 */
function roundResult(n) {
  // If the number is an integer, skip rounding
  if (Number.isInteger(n)) return n;

  const factor = 1e12;
  return Math.round(n * factor) / factor;
}

/* ============================================================================
   FORMATTING HELPERS
============================================================================ */

/**
 * Format a numeric value for the main display.
 * - Adds thousands separators for large integers
 * - Caps decimal places to avoid display overflow
 * - Falls back to exponential notation for extreme values
 * @param {number} n
 * @returns {string}
 */
function formatNumber(n) {
  if (!isFinite(n) || isNaN(n)) return 'Error';

  // Use exponential for numbers with too many digits
  if (Math.abs(n) >= 1e15 || (Math.abs(n) > 0 && Math.abs(n) < 1e-9)) {
    return n.toExponential(6);
  }

  // toLocaleString with controlled decimal places
  const decimals = getDecimalCount(n);
  return n.toLocaleString('en-US', {
    maximumFractionDigits: Math.min(decimals, 10),
    useGrouping: false,         // no thousands commas in the display
  });
}

/**
 * How many decimal digits does this number have?
 * @param {number} n
 * @returns {number}
 */
function getDecimalCount(n) {
  const str = n.toString();
  const dot = str.indexOf('.');
  return dot === -1 ? 0 : str.length - dot - 1;
}

/**
 * Format a string value for the expression line.
 * Just ensures we don't show ugly raw strings.
 * @param {string} str
 * @returns {string}
 */
function formatDisplay(str) {
  return str || '0';
}

/* ============================================================================
   UI — DOM RENDERING
   All DOM writes are centralised here; the ENGINE never touches the DOM.
============================================================================ */

/** Cached DOM references — queried once on startup */
const DOM = (() => {
  const $ = id => document.getElementById(id);
  const $$ = sel => document.querySelectorAll(sel);
  return {
    display:      $('display'),
    expression:   $('expression'),
    operatorBtns: $$('.btn--operator'),
  };
})();

/**
 * Render the current state to the DOM.
 * Called after every state transition.
 * @param {CalcState} s
 */
function render(s) {
  // --- Main display ---
  DOM.display.textContent = s.currentValue;

  // Apply size modifier classes based on character count
  const len = s.currentValue.length;
  DOM.display.classList.toggle('is-error', s.hasError);
  DOM.display.classList.toggle('is-long',  !s.hasError && len > LONG_THRESHOLD);
  DOM.display.classList.toggle('is-vlong', !s.hasError && len > VLONG_THRESHOLD);

  // --- Expression line ---
  DOM.expression.textContent = s.expression;

  // --- Operator highlight (active state) ---
  DOM.operatorBtns.forEach(btn => {
    btn.classList.toggle(
      'is-active',
      btn.dataset.value === s.operator && !s.justEvaluated && s.shouldResetNext
    );
  });
}

/* ============================================================================
   RIPPLE EFFECT
   Tracks mouse position so the CSS radial-gradient ripple follows the click.
============================================================================ */

/**
 * Attach a pointer-event listener to a button to track where the click landed,
 * then set CSS custom properties so the pseudo-element ::after ripple is accurate.
 * @param {HTMLElement} btn
 */
function attachRipple(btn) {
  btn.addEventListener('pointerdown', (e) => {
    const rect = btn.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top)  / rect.height) * 100;
    btn.style.setProperty('--ripple-x', `${x}%`);
    btn.style.setProperty('--ripple-y', `${y}%`);
  });
}

/* ============================================================================
   ACTION DISPATCHER
   Single entry point: takes an action name + optional value,
   calls the right ENGINE function, saves the new state, re-renders.
============================================================================ */

/**
 * Dispatch an action, update state, re-render.
 * @param {string} action  - 'digit' | 'decimal' | 'operator' | 'equals' | 'percent' | 'delete' | 'clear'
 * @param {string} [value] - Used for 'digit' and 'operator' actions
 */
function dispatch(action, value) {
  let next;

  switch (action) {
    case 'digit':    next = handleDigit(state, value);    break;
    case 'decimal':  next = handleDecimal(state);         break;
    case 'operator': next = handleOperator(state, value); break;
    case 'equals':   next = handleEquals(state);          break;
    case 'percent':  next = handlePercent(state);         break;
    case 'delete':   next = handleDelete(state);          break;
    case 'clear':    next = handleClear();                break;
    default:
      console.warn(`[CalcPro] Unknown action: "${action}"`);
      return;
  }

  state = next;    // commit new state
  render(state);   // update the DOM
}

/* ============================================================================
   EVENT WIRING
============================================================================ */

/**
 * Attach a single delegated click listener to the button grid.
 * This is more performant than 20 individual listeners.
 */
function initButtonListeners() {
  const grid = document.querySelector('.calc-buttons');

  grid.addEventListener('click', (e) => {
    // Walk up the DOM in case the click landed on a child element
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const { action, value } = btn.dataset;

    // Visual feedback: briefly add a pressed class
    btn.classList.add('is-pressed');
    setTimeout(() => btn.classList.remove('is-pressed'), 150);

    dispatch(action, value);
  });

  // Attach ripple to every button
  document.querySelectorAll('.btn').forEach(attachRipple);
}

/**
 * Map keyboard keys to calculator actions.
 * Uses a lookup table (not a giant if-else chain).
 */
const KEY_MAP = Object.freeze({
  '0': { action: 'digit',    value: '0' },
  '1': { action: 'digit',    value: '1' },
  '2': { action: 'digit',    value: '2' },
  '3': { action: 'digit',    value: '3' },
  '4': { action: 'digit',    value: '4' },
  '5': { action: 'digit',    value: '5' },
  '6': { action: 'digit',    value: '6' },
  '7': { action: 'digit',    value: '7' },
  '8': { action: 'digit',    value: '8' },
  '9': { action: 'digit',    value: '9' },
  '.': { action: 'decimal'              },
  '+': { action: 'operator', value: '+' },
  '-': { action: 'operator', value: '−' },
  '*': { action: 'operator', value: '×' },
  '/': { action: 'operator', value: '÷' },
  '%': { action: 'percent'              },
  'Enter':     { action: 'equals'  },
  '=':         { action: 'equals'  },
  'Backspace': { action: 'delete'  },
  'Escape':    { action: 'clear'   },
  'Delete':    { action: 'clear'   },
});

/**
 * Attach keyboard event listener to the document.
 * Visually flashes the corresponding button on key press.
 */
function initKeyboardListeners() {
  document.addEventListener('keydown', (e) => {
    // Ignore modifier combos (Ctrl+C, Alt+something, etc.)
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    const mapping = KEY_MAP[e.key];
    if (!mapping) return;

    // Prevent the browser default for '/' (quick-find in Firefox, etc.)
    e.preventDefault();

    dispatch(mapping.action, mapping.value);
    flashKeyboardButton(mapping);
  });
}

/**
 * Visually highlight a button that was triggered via keyboard.
 * Finds the button by matching data-action and data-value.
 * @param {{ action: string, value?: string }} mapping
 */
function flashKeyboardButton({ action, value }) {
  let selector = `[data-action="${action}"]`;
  if (value !== undefined) selector += `[data-value="${value}"]`;

  const btn = document.querySelector(selector);
  if (!btn) return;

  btn.classList.add('is-pressed');
  // Also trigger the ripple at center
  btn.style.setProperty('--ripple-x', '50%');
  btn.style.setProperty('--ripple-y', '50%');

  setTimeout(() => btn.classList.remove('is-pressed'), 150);
}

/* ============================================================================
   BOOTSTRAP — entry point
============================================================================ */

/**
 * Initialise the calculator when the DOM is ready.
 * Because this file is loaded as type="module", it's deferred by default —
 * so DOMContentLoaded has already fired by the time this code executes.
 */
function init() {
  initButtonListeners();
  initKeyboardListeners();
  render(state);   // paint the initial blank state

  console.info(
    '%c[Calc Pro] Initialised successfully. Try the keyboard! ⌨️',
    'color: #7c6bf7; font-weight: bold;'
  );
}

// Kick off
init();