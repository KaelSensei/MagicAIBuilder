"use client";
/**
 * One card of the saved deck, in the table view's dialog (I-19 slice 3): its
 * picture and its text, each of which a press makes larger, and the other side
 * of a double-faced card (CR 712.1).
 *
 * @module components/offline/OfflineCardParts
 */
import { useTranslations } from "next-intl";
import { WholeCard } from "@/components/deck/WholeCard";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { OfflineCard, OfflineCardFace } from "@/lib/offline/offline-deck";

/**
 * The face's picture, or its name when it was not saved. Large, it is twice as
 * wide and scrolls inside its frame, so the page never scrolls sideways.
 */
export function CardPicture({
  face,
  isLarge,
}: {
  readonly face: OfflineCardFace;
  readonly isLarge: boolean;
}) {
  return (
    <div className="max-h-[70dvh] overflow-auto">
      <div className={isLarge ? "w-[200%]" : "w-full"}>
        <WholeCard name={face.name} imageUri={face.picture} />
      </div>
    </div>
  );
}

/** The controls of the open card. */
interface CardReading {
  readonly isPictureLarge: boolean;
  readonly isTextLarge: boolean;
  readonly togglePicture: () => void;
  readonly toggleText: () => void;
  readonly turn: (id: string) => void;
}

interface CardTextProps {
  readonly card: OfflineCard;
  readonly face: OfflineCardFace;
  readonly reading: CardReading;
}

/** The buttons under the card. */
function CardControls({ card, face, reading }: CardTextProps) {
  const t = useTranslations("offline.card");
  return (
    <div className="flex flex-wrap gap-2">
      {face.picture === "" ? null : (
        <Button
          variant="secondary"
          aria-pressed={reading.isPictureLarge}
          onClick={reading.togglePicture}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("enlarge")}
        </Button>
      )}
      <Button
        variant="secondary"
        aria-pressed={reading.isTextLarge}
        onClick={reading.toggleText}
        className={TOUCH_MIN_HEIGHT}
      >
        {t("biggerText")}
      </Button>
      {card.faces.length > 1 ? (
        <Button
          variant="secondary"
          onClick={() => reading.turn(card.id)}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("otherSide")}
        </Button>
      ) : null}
    </div>
  );
}

/** The card's controls, then the text of the face on top. */
export function CardText({ card, face, reading }: CardTextProps) {
  const t = useTranslations("offline.card");
  return (
    <div className="space-y-3 border-t border-[var(--line)] px-4 py-4">
      <CardControls card={card} face={face} reading={reading} />
      <div
        className={cn(
          "space-y-2 break-words text-[var(--text-primary)]",
          reading.isTextLarge ? "text-2xl" : "text-base"
        )}
      >
        {face.picture === "" ? (
          <p className="text-[var(--text-secondary)]">{t("noImage")}</p>
        ) : null}
        {card.faces.length > 1 ? (
          <p className="font-semibold">{face.name}</p>
        ) : null}
        {face.manaCost ? <p>{face.manaCost}</p> : null}
        <p>{face.typeLine}</p>
        {face.oracleText ? (
          <p className="whitespace-pre-line">{face.oracleText}</p>
        ) : null}
        {card.size ? <p>{t("size", { size: card.size })}</p> : null}
      </div>
    </div>
  );
}
