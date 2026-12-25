"use client";
/**
 * What the stacks of a deck are made of, whoever looks at them: the columns, a
 * stack that knows which of its cards is raised, a card's place in it, its title
 * and its image (I-37 requirements 2.4 and 2.8).
 *
 * Deck building (ui), loaded with the builder's `StacksView` and with the
 * `ReaderStacksView` of a deck someone else built. Nothing here changes a deck,
 * and nothing here may import what does: the public pages load it.
 *
 * @module deck/StackParts
 */
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  useReducer,
  useState,
  type ComponentProps,
  type Dispatch,
  type ReactNode,
} from "react";
import {
  NO_RAISED_CARD,
  raiseCard,
  raisedCardId,
  type RaiseEvent,
} from "@/components/deck/raised-card";
import { cn } from "@/components/ui/utils";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";

/** The height of a title band: 28 px, and a 44 px target under a finger. */
export const BAND_HEIGHT = "h-7 [@media(pointer:coarse)]:h-11";

/**
 * As many columns as fit, and the next groups under them. A narrow screen, whose
 * reader chose the view there, has them side by side in a box of their own that
 * scrolls, so that the page never does.
 */
const COLUMNS_CLASS =
  "grid items-start gap-x-2 md:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] max-md:auto-cols-[9.5rem] max-md:grid-flow-col max-md:overflow-x-auto max-md:overscroll-x-contain";

/** The columns, one per group. */
export function StackColumns({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("builder.viewMode");
  return (
    // `data-stacks` sets the builder's group headings for a narrow column.
    <section
      aria-label={t("stacksView")}
      data-stacks=""
      className={COLUMNS_CLASS}
    >
      {children}
    </section>
  );
}

/** Where a card stands in its stack, and how it tells the stack what is done on it. */
export interface StackPlace {
  /** Whether it is the lowest card of its stack, which none covers. */
  readonly isLast: boolean;
  readonly isRaised: boolean;
  /** Whether it stays up until it is closed. */
  readonly isOpen: boolean;
  readonly send: Dispatch<RaiseEvent>;
}

interface CardStackProps<Card> {
  readonly cards: readonly Card[];
  /** Draws one card; the stack gives it its key. */
  readonly renderCard: (card: Card, place: StackPlace) => ReactNode;
}

/** The cards of one group, each over the one before it. */
export function CardStack<Card extends { readonly id: string }>({
  cards,
  renderCard,
}: CardStackProps<Card>) {
  const [state, send] = useReducer(raiseCard, NO_RAISED_CARD);
  const raisedId = raisedCardId(state);
  const lastId = cards.at(-1)?.id;
  return (
    <ul className="isolate">
      {cards.map((card) =>
        renderCard(card, {
          isLast: card.id === lastId,
          isRaised: card.id === raisedId,
          isOpen: card.id === state.open,
          send,
        })
      )}
    </ul>
  );
}

interface StackSlotProps
  extends ComponentProps<"li">, Pick<StackPlace, "isLast" | "isRaised"> {
  /** Whether no card covers its image, which then takes the pointer. */
  readonly isUncovered: boolean;
  /** Classes of the card's own box, inside its slot. */
  readonly frameClassName?: string;
}

/**
 * A card's slot, as high as its band, and the box of the card, which lies over
 * the slots below it once raised.
 */
export function StackSlot({
  isLast,
  isRaised,
  isUncovered,
  className,
  frameClassName,
  children,
  ...slot
}: Readonly<StackSlotProps>) {
  return (
    <li
      {...slot}
      className={cn(
        "relative",
        !isLast && BAND_HEIGHT,
        isRaised && "z-10",
        className
      )}
    >
      <div
        className={cn(
          "rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)]",
          !isLast && "absolute inset-x-0 top-0",
          isRaised && "border-[var(--border)] shadow-[var(--lumen-shadow-md)]",
          // Its band takes the pointer back.
          !isUncovered && "pointer-events-none",
          frameClassName
        )}
      >
        {children}
      </div>
    </li>
  );
}

interface StackCardTitleProps extends Omit<
  ComponentProps<"button">,
  "children" | "className" | "type"
> {
  readonly quantity: number;
  /** The card's name in the reader's language. */
  readonly name: string;
  /** Whether no card covers the image, so that a press on it counts too. */
  readonly isImagePressable: boolean;
}

/** The copies and the name, as the button that opens the card. */
export function StackCardTitle({
  quantity,
  name,
  isImagePressable,
  ...button
}: Readonly<StackCardTitleProps>) {
  return (
    <button
      {...button}
      type="button"
      className={cn(
        "flex h-full min-w-0 flex-1 items-center gap-1.5 pl-1 text-left text-xs text-[var(--text-primary)] outline-offset-[-2px]",
        isImagePressable && "after:absolute after:inset-0 after:z-[1]"
      )}
    >
      <span className="min-w-5 shrink-0 rounded bg-[var(--surface-hover)] px-1 text-center font-medium tabular-nums">
        {quantity}
      </span>{" "}
      <span
        title={name}
        className="truncate [@media(pointer:coarse)]:line-clamp-2 [@media(pointer:coarse)]:leading-tight [@media(pointer:coarse)]:wrap-anywhere [@media(pointer:coarse)]:whitespace-normal"
      >
        {name}
      </span>
    </button>
  );
}

/**
 * The card's image at the width of its column. Until it is there, and when it is
 * missing or does not load, the card's name shows in its place.
 */
export function StackCardFace({
  name,
  imageUri,
  alt = "",
  children,
  ...box
}: ComponentProps<"div"> & {
  readonly name: string;
  readonly imageUri: string;
  /** The image's own name; none by default, as the band above names the card. */
  readonly alt?: string;
}) {
  const [failedUri, setFailedUri] = useState("");
  return (
    <div {...box} className="relative aspect-[488/680]">
      <p
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center p-3 text-center text-xs text-[var(--text-secondary)]"
      >
        {name}
      </p>
      {imageUri !== failedUri && (
        <Image
          src={normalizeScryfallImageUrl(imageUri)}
          alt={alt}
          width={488}
          height={680}
          unoptimized
          onError={() => setFailedUri(imageUri)}
          className="absolute inset-0 h-full w-full rounded-[var(--radius-card)]"
        />
      )}
      {children}
    </div>
  );
}
