/**
 * Moves the focus to the title of a step that replaces the one the player just left.
 *
 * Playtest (ui). The button pressed goes away with its step, so the focus would fall back to the
 * dialog's frame and a screen reader would not say what changed.
 *
 * @module playtest/take-focus
 */

/**
 * A `ref` for an element that takes the focus when it arrives. The element needs
 * `tabIndex={-1}`, and a `key` when the same element serves several steps.
 */
export function takeFocus(element: HTMLElement | null): void {
  element?.focus();
}
