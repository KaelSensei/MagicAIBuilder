/**
 * The seed of an opening simulation, as the player sees it: drawn at random, shown, copied and
 * typed back (I-21 requirement 1.3).
 *
 * Context: playtest, the opening simulation. Pure but for the random source, which comes in as a
 * port. Not responsible for: what the seed generates (`engine/seeded-rng.ts`).
 *
 * @module playtest/opening-simulation/seed
 */
import {
  defaultPlaytestDeps,
  type RandomSource,
} from "@/lib/playtest/engine/ports";

/**
 * The largest seed: the generator keeps the low 32 bits only (`mulberry32`), so a larger number
 * would silently run as another one.
 */
export const MAX_SEED = 2 ** 32 - 1;

/** New seeds stay below this, so that they are short enough to read out or type. */
const NEW_SEED_BELOW = 1_000_000;

/**
 * Reads the seed a player typed.
 *
 * @param text - the field's text; spaces around it are ignored
 * @returns the seed, or null for anything but a whole number from 0 to {@link MAX_SEED}
 */
export function parseSeed(text: string): number | null {
  const digits = text.trim();
  if (!/^\d+$/.test(digits)) return null;
  const seed = Number(digits);
  return seed <= MAX_SEED ? seed : null;
}

/**
 * Draws a new seed.
 *
 * @param random - where the draw comes from: Web Crypto unless a test passes its own
 */
export function newSeed(
  random: RandomSource = defaultPlaytestDeps.random
): number {
  return random.intBelow(NEW_SEED_BELOW);
}
