/**
 * What the link image of a precon says (I-17), from the catalogue alone: no
 * card is read, so the same version always draws the same image.
 *
 * In the default locale, as the deck image: nothing in the address may change
 * the picture. The alt text, in the page's language, is the metadata's.
 *
 * @module components/og/precon-social-image
 */
import { getFormatter, getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { FIVE_COLORS } from "@/lib/mana/colors";
import { summaryOf, type PreconVersion } from "@/lib/precon/catalogue";
import type { SocialImageProps } from "./SocialImage";

const locale = routing.defaultLocale;

/** CR 903.4: the colour identities of every commander, together, in WUBRG order. */
function coloursOf(
  precons: readonly PreconVersion[]
): SocialImageProps["colorIdentity"] {
  const present = new Set(
    precons.flatMap(({ commanders }) =>
      commanders.flatMap(({ colorIdentity }) => colorIdentity)
    )
  );
  return FIVE_COLORS.filter((colour) => present.has(colour));
}

/** "Released October 2, 2026", that calendar day in any time zone. */
async function releaseOf({ releaseDate }: PreconVersion): Promise<string> {
  const [t, format] = await Promise.all([
    getTranslations({ locale, namespace: "precon" }),
    getFormatter({ locale }),
  ]);
  return t("released", {
    date: format.dateTime(new Date(releaseDate), {
      dateStyle: "long",
      timeZone: "UTC",
    }),
  });
}

/**
 * @param precon - the version to show
 * @returns its name, its colours, its commanders, its set, its card count and
 *   its release day
 */
export async function preconSocialImage(
  precon: PreconVersion
): Promise<SocialImageProps> {
  const [t, released] = await Promise.all([
    getTranslations({ locale, namespace: "precon" }),
    releaseOf(precon),
  ]);
  return {
    name: precon.name,
    colorIdentity: coloursOf([precon]),
    details: [
      {
        text: precon.commanders.map(({ name }) => name).join(" + "),
        // Two long names do not fit one line, and the second must be read too.
        lines: 2,
      },
      { text: t("deck.productOf", { set: precon.setName }) },
      {
        text: `${t("cards", { count: summaryOf(precon).cardCount })} · ${released}`,
      },
    ],
  };
}

/**
 * @param line - the decks of one line at their latest version, at least one;
 *   a line is a set, so its decks share their set's name and release day
 * @returns the line's name, its decks' colours and names, their number and
 *   their release day
 */
export async function preconLineSocialImage(
  line: readonly PreconVersion[]
): Promise<SocialImageProps> {
  const [first] = line;
  const [t, released] = await Promise.all([
    getTranslations({ locale, namespace: "metadata.preconLine" }),
    releaseOf(first),
  ]);
  return {
    name: first.setName,
    colorIdentity: coloursOf(line),
    details: [
      { text: line.map(({ name }) => name).join(" · "), lines: 2 },
      { text: `${t("deckCount", { count: line.length })} · ${released}` },
    ],
  };
}
