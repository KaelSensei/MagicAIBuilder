/**
 * Draws framer-motion's elements where their entry ends, for every test file.
 *
 * `vitest.setup.ts` swaps this in for the package. In the app a dialog, a panel
 * or a toast fades in from opacity 0. Under jsdom the first step of that fade
 * needs an animation frame, so `toBeVisible()` read the dialog as hidden
 * whenever the read came first, which a loaded machine decided. Here the
 * element is rendered at the values its `animate` ends on, in the same tick.
 *
 * `MotionGlobalConfig.skipAnimations` does not do this: framer-motion 11 still
 * renders `initial`, and applies the final values on the next animation frame
 * (`animateMotionValue`, `frame.update`).
 *
 * Only the entry is settled:
 *
 * - a value `initial` sets and `animate` never changes stays as it is, so an
 *   element left at opacity 0 by mistake still reads as hidden;
 * - a later change of `animate`, an `exit` and a `layout` move run as in the app.
 *
 * A test about an entry itself takes the real package back with
 * `vi.unmock(import("framer-motion"))`.
 *
 * @module test/settled-motion
 */
import { createElement, type ComponentType, type ReactElement } from "react";
import type * as FramerMotion from "framer-motion";

/**
 * The props that describe an element's entry. Their values are read, never
 * typed: framer-motion's own types cover every CSS and SVG property, and
 * merging two of them is more than TypeScript can spell out.
 */
interface EntryProps {
  readonly initial?: unknown;
  readonly animate?: unknown;
}

/** Whether `value` names variants, one or several, instead of giving values. */
function isVariantLabels(value: unknown): value is string | readonly string[] {
  return typeof value === "string" || Array.isArray(value);
}

/** Whether `value` gives the values themselves, not variants, a flag or animation controls. */
function isTarget(value: unknown): value is object {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !("start" in value)
  );
}

/**
 * The `initial` that already stands where `animate` ends. framer-motion applies
 * a list of variants in order, so the last one named wins, as in the merge.
 */
function settledInitial({ initial, animate }: EntryProps): unknown {
  if (isTarget(initial) && isTarget(animate)) {
    return { ...initial, ...animate };
  }
  if (isVariantLabels(initial) && isVariantLabels(animate)) {
    return [initial, animate].flat();
  }
  return initial;
}

/** Whether `value` is one of framer-motion's components, such as `motion.div`. */
function isMotionComponent(value: unknown): value is ComponentType<EntryProps> {
  return typeof value === "object" && value !== null && "$$typeof" in value;
}

/** `component`, drawn at the end of its entry from its first render. */
function settled(
  component: ComponentType<EntryProps>
): ComponentType<EntryProps> {
  return function SettledMotion(props: EntryProps): ReactElement {
    return createElement(component, {
      ...props,
      initial: settledInitial(props),
    });
  };
}

/**
 * framer-motion with every `motion.<tag>` drawn at the end of its entry.
 *
 * @param library - the real package, as `importOriginal` gives it
 * @returns the same exports, `motion` aside
 */
export function withSettledEntries(
  library: typeof FramerMotion
): typeof FramerMotion {
  // One wrapper per component: a new one on each read would remount the element on every render.
  const wrappers = new Map<unknown, ComponentType<EntryProps>>();

  const motion = new Proxy(library.motion, {
    get(target, tag): unknown {
      const component: unknown = Reflect.get(target, tag);
      if (!isMotionComponent(component)) return component;
      const wrapper = wrappers.get(component) ?? settled(component);
      wrappers.set(component, wrapper);
      return wrapper;
    },
  });

  return { ...library, motion };
}
