/**
 * The animation library every page loads once it runs: entries and exits
 * (`MotionFeatures`, in the app's providers). Reach it through a dynamic
 * `import()` only; a static one puts about 17 kB back in every first load.
 *
 * @module ui/motion-features
 */
// eslint-disable-next-line no-restricted-imports -- the chunk the ban keeps the library in
export { domAnimation } from "framer-motion";
