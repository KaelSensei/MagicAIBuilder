/**
 * The providers of every page leave the animation library out of its first load
 * (I-71 slice 7): they reach `motion-features` through a dynamic `import()`
 * only. ESLint keeps framer-motion's own elements out of shipped code; this
 * holds the one module allowed to bring its features.
 */
import { expect, it } from "vitest";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

const FEATURES = "src/components/ui/motion-features.ts";

it("loads the animation library on demand, never with the page", () => {
  const firstLoad = staticGraphOf("src/app/[locale]/providers.tsx");

  expect([...firstLoad.keys()]).not.toContain(FEATURES);
  expect([...dynamicTargetsOf(firstLoad)]).toContain(FEATURES);
});
