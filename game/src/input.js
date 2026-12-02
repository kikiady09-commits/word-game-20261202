// Keyboard and mouse input: letters type, Backspace deletes, Enter submits, Space or
// a click starts and restarts. Clicks are reported in the playfield's logical
// coordinates, so the same buttons work at any window size.
import { BUTTONS, FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_SUBMIT = 2;

/** True when the logical point (x, y) falls inside the button rect. */
export function hitButton(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function createInput(canvas, handlers) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function onKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (/^[a-zA-Z]$/.test(key)) {
      handlers.onType(key.toUpperCase());
      event.preventDefault();
    } else if (key === 'Backspace') {
      handlers.onBackspace();
      event.preventDefault();
    } else if (key === 'Enter') {
      handlers.onEnter();
      event.preventDefault();
    } else if (key === ' ') {
      handlers.onConfirm();
      event.preventDefault();
    } else if (key === 'Escape') {
      handlers.onEscape();
      event.preventDefault();
    }
  }

  function onClick(event) {
    const point = toLogical(event);
    const button = hitButton(BUTTONS.start, point.x, point.y) ? 'start' : null;
    handlers.onClick(point.x, point.y, button);
  }

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('click', onClick);
  return {
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('click', onClick);
    },
  };
}
