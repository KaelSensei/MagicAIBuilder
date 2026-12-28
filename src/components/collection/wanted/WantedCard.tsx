"use client";
/**
 * One wanted card of the page: its picture, what the player asks for in words, what one costs, and
 * the buttons that move it, change it and remove it.
 *
 * Collection context (ui). The order is changed by buttons alone, so by keyboard and touch alike.
 *
 * @module components/collection/wanted/WantedCard
 */
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { WholeCard } from "@/components/deck/WholeCard";
import { Button } from "@/components/ui/Button";
import { formPrintingOf } from "@/lib/collection/wanted/wanted-form";
import type { WantedRow } from "@/lib/collection/wanted/wanted-list";
import type { Direction } from "@/lib/collection/wanted/wanted-list-view";
import { useWantedWords } from "./use-wanted-words";

interface WantedCardProps {
  readonly row: WantedRow;
  /** The id of its Edit button, which takes the focus back once the form closes. */
  readonly editButtonId: string;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onMove: (direction: Direction) => void;
  readonly onEdit: () => void;
  readonly onRemove: () => void;
}

/** What the catalogue has against the printing, if anything. */
function PrintingNotice({ item, facts }: WantedRow) {
  const t = useTranslations("collection.wanted");
  if (facts.state !== "served") return <p>{t(`state.${facts.state}`)}</p>;
  const { finish, strictness } = item;
  const { finishes } = facts;
  // An empty list is Scryfall saying nothing, not that no copy exists.
  const isMade =
    finish === "any" || finishes.length === 0 || finishes.includes(finish);
  // Another printing may have the finish when any will do.
  return strictness === "exact" && !isMade ? <p>{t("finishNotMade")}</p> : null;
}

export function WantedCard({
  row,
  editButtonId,
  isFirst,
  isLast,
  onMove,
  onEdit,
  onRemove,
}: WantedCardProps) {
  const t = useTranslations("collection.wanted");
  const words = useWantedWords();
  const { item, facts } = row;
  const name = item.cardName;
  const printing = formPrintingOf(row);
  const price = words.price(facts, item.finish);
  return (
    <div className="flex flex-wrap items-start gap-3 sm:flex-nowrap">
      {/* The name beside it says the card. */}
      <div className="w-16 shrink-0" aria-hidden="true">
        <WholeCard
          name=""
          imageUri={facts.state === "served" ? facts.imageUri : ""}
        />
      </div>
      <div className="min-w-0 flex-1 space-y-1 text-sm break-words text-[var(--text-secondary)]">
        <h2 className="font-medium text-[var(--text-primary)]">{name}</h2>
        <p>{words.summary(item, printing).join(" · ")}</p>
        {item.strictness !== "exact" && (
          <p>{t("pictured", { printing: words.printing(printing) })}</p>
        )}
        {price && <p>{price}</p>}
        <PrintingNotice {...row} />
      </div>
      <div className="grid w-full grid-cols-2 gap-2 sm:w-56 sm:shrink-0">
        {/* Not `disabled` at an end: the button just pressed would lose the focus. */}
        <Button
          variant="secondary"
          aria-label={t("upNamed", { name })}
          aria-disabled={isFirst}
          className="aria-disabled:opacity-50"
          onClick={() => onMove("up")}
        >
          <ArrowUp className="size-4 shrink-0" aria-hidden="true" />
          {t("up")}
        </Button>
        <Button
          variant="secondary"
          aria-label={t("downNamed", { name })}
          aria-disabled={isLast}
          className="aria-disabled:opacity-50"
          onClick={() => onMove("down")}
        >
          <ArrowDown className="size-4 shrink-0" aria-hidden="true" />
          {t("down")}
        </Button>
        <Button
          id={editButtonId}
          variant="secondary"
          aria-label={t("editNamed", { name })}
          onClick={onEdit}
        >
          <Pencil className="size-4 shrink-0" aria-hidden="true" />
          {t("edit")}
        </Button>
        <Button
          variant="secondary"
          aria-label={t("removeNamed", { name })}
          onClick={onRemove}
        >
          <Trash2 className="size-4 shrink-0" aria-hidden="true" />
          {t("remove")}
        </Button>
      </div>
    </div>
  );
}
