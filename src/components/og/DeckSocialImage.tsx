import type { DeckImage } from "@/lib/deck/social-image";
import type { DeckSocialImageLabels } from "./deck-social-image-labels";
import { SocialImage } from "./SocialImage";

/**
 * The image of one public deck.
 *
 * @param props.deck - stored data of a public deck, from `loadPublicDeckImage`
 * @param props.labels - localised text around that data
 */
export function DeckSocialImage({
  deck,
  labels,
}: {
  readonly deck: DeckImage;
  readonly labels: DeckSocialImageLabels;
}) {
  // One line each, so a long name is cut on its own line and never pushes the
  // card count, the bracket or another name out of the image.
  const details = [
    deck.commanders.join(" + "),
    labels.byAuthor,
    labels.facts.join(" · "),
    labels.forkedFrom,
  ]
    .filter((line): line is string => Boolean(line))
    .map((text) => ({ text }));

  return (
    <SocialImage
      name={deck.name}
      colorIdentity={deck.colorIdentity}
      details={details}
    />
  );
}
