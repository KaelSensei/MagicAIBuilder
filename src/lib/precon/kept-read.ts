/**
 * Keeps what a precon page read in Next's data cache for ten minutes, so a
 * visit costs neither a Scryfall request nor a read of the deck's cards.
 *
 * Only a complete answer is kept: one with a card or a signal that could not
 * be read is shown once and read again at the next visit.
 *
 * @module precon/kept-read
 */
import "server-only";
import { unstable_cache } from "next/cache";

const KEPT_SECONDS = 600;

/** Carries an incomplete answer past the cache, which keeps no rejected read. */
class IncompleteRead<T> extends Error {
  constructor(readonly answer: T) {
    super("A part of the precon could not be read");
    this.name = "IncompleteRead";
  }
}

/** One read and what identifies its answer. */
export interface KeptRead<T> {
  /** Names the answer: what is read, and the versions of the lists it shows. */
  readonly key: readonly string[];
  readonly read: () => Promise<T>;
  readonly isComplete: (answer: T) => boolean;
}

/** @returns the kept answer, else a fresh one. A read that rejects is let through */
export async function readKeptTenMinutes<T>({
  key,
  read,
  isComplete,
}: KeptRead<T>): Promise<T> {
  const kept = unstable_cache(
    async () => {
      const answer = await read();
      if (!isComplete(answer)) throw new IncompleteRead(answer);
      return answer;
    },
    [...key],
    { revalidate: KEPT_SECONDS }
  );
  try {
    return await kept();
  } catch (error) {
    if (error instanceof IncompleteRead) return error.answer;
    throw error;
  }
}
