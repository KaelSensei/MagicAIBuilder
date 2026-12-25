"use client";
/**
 * The app's animated elements: framer-motion's, without the animation library
 * in the page's first load (I-71 slice 7,
 * docs/product/specs/i71-speed-uptime-and-recovery.md 2.1 and 2.2).
 *
 * `import { motion } from "framer-motion"` brings every feature of the library
 * to every route. Its `m` elements bring none: {@link MotionFeatures} loads the
 * ones a part of the page needs, in a chunk of their own, once the page runs.
 *
 * An `m` element stays at its `initial` values, often opacity 0, until that
 * chunk is there: in the server's HTML, on a slow phone, and for good when the
 * chunk does not load. {@link motion} draws such an element where its entry
 * ends. What is on the page is readable from the first frame, and an entry
 * plays only for an element that appears once the library is here.
 *
 * Entries, exits and `layout` moves only. A change of state that says something
 * (a bar's width, a dimmed row) is CSS: until the library is here, an element
 * does not follow its `animate`.
 *
 * ESLint keeps framer-motion's own elements out of shipped code (`IMPORT_BANS`
 * in `eslint.config.mjs`).
 *
 * @module ui/motion
 */
// eslint-disable-next-line no-restricted-imports -- the module the ban sends every other one to
import { LazyMotion, m, type domAnimation } from "framer-motion";
import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { whenPageIsShown } from "@/lib/ui/when-page-is-shown";

/** What the library can do: `domAnimation`, or `domMax` with `layout` moves. */
type FeatureBundle = typeof domAnimation;

/** Whether the nearest {@link MotionFeatures} has its library. */
const LibraryIsHere = createContext(false);

/** `LazyMotion`'s features until ours are here. {@link MotionFeatures} loads them itself. */
function notYet(): Promise<FeatureBundle> {
  return new Promise(() => undefined);
}

interface MotionFeaturesProps {
  /** Brings the features, through a dynamic `import()`. Asked once, on mount. */
  readonly load: () => Promise<FeatureBundle>;
  readonly children: ReactNode;
}

/**
 * Loads the animation library for the {@link motion} elements inside it.
 *
 * One stands at the root of every page. A part that needs more features nests
 * its own: its elements then wait for that library, not for the root's.
 *
 * It holds the features itself instead of handing `load` to `LazyMotion`, for
 * two reasons. `LazyMotion` leaves a chunk that fails to load as an unhandled
 * rejection; here the page goes on without animations. And its update is
 * urgent, which makes React drop the server's HTML of a part that has not
 * hydrated yet; a transition lets that part hydrate first, once the part is on
 * screen (`whenPageIsShown`).
 */
export function MotionFeatures({ load, children }: MotionFeaturesProps) {
  const [features, setFeatures] = useState<FeatureBundle>();

  useEffect(() => {
    let cancel = (): void => undefined;
    let isMounted = true;
    load().then(
      (bundle) => {
        if (!isMounted) return;
        cancel = whenPageIsShown(() =>
          startTransition(() => setFeatures(bundle))
        );
      },
      () => undefined
    );
    return () => {
      isMounted = false;
      cancel();
    };
  }, [load]);

  return (
    <LazyMotion features={features ?? notYet}>
      <LibraryIsHere.Provider value={features !== undefined}>
        {children}
      </LibraryIsHere.Provider>
    </LazyMotion>
  );
}

/** `element`, drawn where its entry ends when it appears before the library. */
function readableBeforeTheLibrary<Props extends { readonly initial?: unknown }>(
  element: ComponentType<Props>
): ComponentType<Props> {
  const Element = element;
  return function MotionElement(props: Props) {
    const isLibraryHere = useContext(LibraryIsHere);
    // A part that hydrates late has its HTML on screen already: an entry would hide it.
    const hasHydrated = useHasHydrated();
    // Decided once, as the element appears: the library's arrival replays nothing.
    const [playsEntry] = useState(isLibraryHere && hasHydrated);
    if (playsEntry || props.initial === undefined)
      return <Element {...props} />;
    return <Element {...props} initial={false} />;
  };
}

/** framer-motion's `motion`, for the elements the app animates. */
export const motion = {
  button: readableBeforeTheLibrary(m.button),
  div: readableBeforeTheLibrary(m.div),
  section: readableBeforeTheLibrary(m.section),
  span: readableBeforeTheLibrary(m.span),
} as const;
