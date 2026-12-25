/**
 * A card drawn whole, with its artist and copyright lines, as Scryfall asks
 * (https://scryfall.com/docs/api/images, read 2026-12-18).
 *
 * Deck building (ui), shared by the commander's place and the card view of a
 * deck someone else reads.
 *
 * @module deck/WholeCard
 */
import Image from "next/image";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";

interface WholeCardProps {
  readonly name: string;
  /** The stored Scryfall image; empty when the row was saved without one. */
  readonly imageUri: string;
  /**
   * Whether the card is on screen as the page opens. Its image is then asked
   * for with the page's HTML; `next/image` otherwise waits for the layout.
   */
  readonly loadsFirst?: boolean;
}

/**
 * The card's image at the width of its container. A row saved without an image
 * shows the card's name on an empty card instead, so no card goes missing.
 */
export function WholeCard({
  name,
  imageUri,
  loadsFirst = false,
}: WholeCardProps) {
  if (!imageUri) {
    return (
      <p className="flex aspect-[488/680] items-center justify-center rounded-[var(--radius-card)] border border-[var(--line)] p-3 text-center text-[0.8125rem] text-[var(--text-primary)]">
        {name}
      </p>
    );
  }
  return (
    <Image
      src={normalizeScryfallImageUrl(imageUri)}
      alt={name}
      width={488}
      height={680}
      unoptimized
      loading={loadsFirst ? "eager" : "lazy"}
      fetchPriority={loadsFirst ? "high" : undefined}
      className="h-auto w-full rounded-[var(--radius-card)]"
    />
  );
}
