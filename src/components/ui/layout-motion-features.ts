/**
 * The whole animation library, for the deck list, whose rows slide to their new
 * place when a card is added or removed (`layout`). The builder loads it once
 * it runs. Reach it through a dynamic `import()` only, like `motion-features`.
 *
 * @module ui/layout-motion-features
 */
// eslint-disable-next-line no-restricted-imports -- the chunk the ban keeps the library in
export { domMax } from "framer-motion";
