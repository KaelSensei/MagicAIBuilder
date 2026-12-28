"use client";
/**
 * The printing a wanted card's form speaks of, and the way to choose another in the printing selector.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/PrintingChoice
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { PrintingSelectorModalSlot } from "@/components/card/PrintingSelectorModalSlot";
import { WholeCard } from "@/components/deck/WholeCard";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import {
  formPrintingOfCard,
  type FormPrinting,
} from "@/lib/collection/wanted/wanted-form";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { useWantedWords } from "./use-wanted-words";

interface PrintingChoiceProps {
  readonly printing: FormPrinting;
  readonly onChoose: (printing: FormPrinting) => void;
}

/** The picture, the printing in words and the button that opens the selector. */
export function PrintingChoice({ printing, onChoose }: PrintingChoiceProps) {
  const t = useTranslations("collection.wanted");
  const words = useWantedWords();
  const [card, setCard] = useState<ScryfallCard | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const { facts, scryfallId } = printing;

  const open = async () => {
    setHasFailed(false);
    try {
      const { getCardById } = await import("@/lib/scryfall/client");
      setCard(await getCardById(scryfallId));
    } catch {
      setHasFailed(true);
    }
  };

  return (
    <div className="flex items-start gap-3">
      {/* The words beside it say the printing. */}
      <div className="w-16 shrink-0" aria-hidden="true">
        <WholeCard
          name=""
          imageUri={facts.state === "served" ? facts.imageUri : ""}
        />
      </div>
      <div className="min-w-0 flex-1 space-y-2 text-sm break-words text-[var(--text-secondary)]">
        <p>{t("pictured", { printing: words.printing(printing) })}</p>
        <Button variant="secondary" onClick={() => void open()}>
          {t("form.choosePrinting")}
        </Button>
        {hasFailed && <ErrorLine>{t("form.printingsFailed")}</ErrorLine>}
      </div>
      <PrintingSelectorModalSlot
        card={card}
        isForDeck={false}
        canWant={false}
        onSelect={(chosen) => onChoose(formPrintingOfCard(chosen))}
        onClose={() => setCard(null)}
      />
    </div>
  );
}
