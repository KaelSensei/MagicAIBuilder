/** What version 0.1.0, the first one, let players do. */
import type { Release } from "@/lib/whats-new/release-note";

export const RELEASE_0_1_0: Release = {
  version: "0.1.0",
  // The date of `docs/project/changelog.md`; no release of that day is recorded.
  releasedOn: "2026-03-20",
  notes: [
    {
      kind: "new",
      text: {
        en: "Build a Commander deck by hand: search for a card, add it, and watch the mana curve take shape.",
        fr: "Construisez un deck Commander à la main : cherchez une carte, ajoutez-la et voyez la courbe de mana se dessiner.",
      },
    },
    {
      kind: "new",
      text: {
        en: "Your deck’s bracket is estimated while you build, and its Game Changers are counted.",
        fr: "Le bracket de votre deck est estimé pendant que vous le construisez, et ses Game Changers sont comptés.",
      },
    },
    {
      kind: "new",
      text: {
        en: "A warning names the banned cards and those outside your commander’s color identity.",
        fr: "Un avertissement nomme les cartes bannies et celles qui sortent de l’identité de couleur de votre commandant.",
      },
    },
  ],
};
