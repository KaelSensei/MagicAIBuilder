"use client";
/**
 * The frame of a deck someone else reads: its commander whole on the left,
 * the deck's title and cards on the right.
 *
 * Deck building (ui), shared by the public deck page and the share link's
 * page. Pointing at a line of the list shows that card in the commander's
 * place, so the reader never leaves the list.
 *
 * @module deck/DeckShowcase
 */
import { useState, type ReactNode } from "react";
import { cn } from "@/components/ui/utils";
import type { DeckWithShownBuilds } from "@/lib/deck/builds/shown-build-head";
import type { ReadOnlyCard, ReadOnlyDeck } from "./ReadOnlyCardGroups";
import { ReadOnlyDeckList } from "./ReadOnlyDeckList";
import { WholeCard } from "./WholeCard";
import {
  SHOWCASE_ASIDE_CLASS,
  SHOWCASE_CARDS_CLASS,
  SHOWCASE_GRID_CLASS,
} from "./deck-showcase-layout";

interface DeckShowcaseProps {
  /** The deck's name and format, and the build it is read on. */
  readonly deck: ReadOnlyDeck & Pick<DeckWithShownBuilds, "shownBuild">;
  /** The commander, then its partner and its companion when the deck has them. */
  readonly commandZone: readonly ReadOnlyCard[];
  /** Every other card of the deck. */
  readonly cards: readonly ReadOnlyCard[];
  /** The deck's title and facts. */
  readonly header: ReactNode;
  /** What a reader may do with the deck, under the commander. */
  readonly actions: ReactNode;
  /** What follows the list: stats, primer, discussion. */
  readonly children?: ReactNode;
}

/**
 * The two-column frame; on a phone the commander sits under the title.
 *
 * A deck without a command zone has no card to replace, so the card pointed at
 * appears after the actions and nothing above it moves. On a phone it does not
 * appear: there the left column is above the list, and a tap would push the
 * list away.
 */
export function DeckShowcase({
  deck,
  commandZone,
  cards,
  header,
  actions,
  children,
}: DeckShowcaseProps) {
  const [preview, setPreview] = useState<ReadOnlyCard | null>(null);
  const [first, ...others] = commandZone;
  const pointed = preview?.imageUri ? preview : null;
  const lead = first && (pointed ?? first);

  return (
    <div className={SHOWCASE_GRID_CLASS}>
      <div className="lg:col-start-2">{header}</div>
      <aside className={SHOWCASE_ASIDE_CLASS}>
        <div className="flex gap-5 lg:sticky lg:top-8 lg:block">
          {lead ? (
            <div className={SHOWCASE_CARDS_CLASS}>
              <WholeCard name={lead.name} imageUri={lead.imageUri} loadsFirst />
              {others.map(({ id, name, imageUri }) => (
                <WholeCard
                  key={id}
                  name={name}
                  imageUri={imageUri}
                  loadsFirst
                />
              ))}
            </div>
          ) : null}
          <div className={cn("min-w-0 flex-1", lead && "lg:mt-5")}>
            {actions}
          </div>
          {!lead && pointed ? (
            <div className="hidden pt-5 lg:block">
              <WholeCard name={pointed.name} imageUri={pointed.imageUri} />
            </div>
          ) : null}
        </div>
      </aside>
      <div className="min-w-0 lg:col-start-2">
        <ReadOnlyDeckList
          // Another build may not have the category the reader chose.
          key={deck.shownBuild?.slug}
          deck={deck}
          commandZone={commandZone}
          cards={cards}
          onPreview={setPreview}
        />
        {children}
      </div>
    </div>
  );
}
