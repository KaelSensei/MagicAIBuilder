/**
 * How the site's figures are computed, at `/methods` (I-34 requirement 6).
 *
 * To add or change a method:
 *
 * 1. Read the code that computes the figure, and any published source it
 *    follows. Leave out what neither says.
 * 2. Write each part in plain sentences, in both languages. French says
 *    "vous", with a no-break space before ; : ! ? % and inside « ».
 * 3. Quote a limit or a setting of the code as a `{fact}` of
 *    `src/lib/methods/method-facts.ts`, never as a number.
 * 4. When a figure would now come out differently, or a method joins or
 *    leaves the page, add a version at the top of `VERSIONS`: citations name it.
 * 5. Run `npx vitest run src/content/methods`.
 *
 * @module content/methods/methods
 */
import type { MethodsContent, MethodsVersion } from "@/lib/methods/method";
import { CORPUS } from "./corpus";
import { DECK_METHODS } from "./deck-methods";
import { HAND_METHODS } from "./hand-methods";
import { PLAYER_METHODS } from "./player-methods";

/** Newest first. The date is the day the version was written. */
const VERSIONS: readonly [MethodsVersion, ...MethodsVersion[]] = [
  {
    version: 1,
    date: "2026-12-26",
    changes: {
      en: "First version of this page. The figures themselves did not change.",
      fr: "Première version de cette page. Les chiffres eux-mêmes n’ont pas changé.",
    },
  },
];

/** Everything the page says, the figures in the order it shows them. */
export const METHODS_CONTENT: MethodsContent = {
  methods: [...DECK_METHODS, ...HAND_METHODS, ...PLAYER_METHODS],
  evidence: {
    computed: {
      en: "We work it out, from your deck or by simulation.",
      fr: "Nous l’établissons, à partir de votre deck ou par simulation.",
    },
    data: {
      en: "Someone else measured or collected it, and we name them.",
      fr: "Quelqu’un d’autre l’a mesuré ou recueilli, et nous le nommons.",
    },
    community: {
      en: "It comes from what the players of this site say.",
      fr: "Il vient de l’avis des joueurs de ce site.",
    },
  },
  corpus: CORPUS,
  versions: VERSIONS,
};
