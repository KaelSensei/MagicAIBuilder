/**
 * Where the printings of the AI's suggestions are kept, for what changes them: a rule saved for the
 * deck, or a printing pinned (I-57 slice 7). Apart from the hook that reads them, so that naming the
 * key does not load it.
 *
 * @module hooks/suggested-printings-key
 */
export const SUGGESTED_PRINTINGS_KEY = ["suggested-printings"] as const;
