"use client";
/**
 * The way on from a Moxfield refusal: one press to the import dialog's paste
 * tab (I-39 functional requirement 2.2). Deck building (ui). A refused deck
 * address and a refused profile both end in it.
 *
 * @module deck/PasteInsteadButton
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

interface PasteInsteadButtonProps {
  /** Opens the paste tab. Left out where the host has none, and then nothing shows. */
  readonly onPress: (() => void) | undefined;
}

/** "Paste the list instead", or nothing when there is no paste tab to open. */
export function PasteInsteadButton({ onPress }: PasteInsteadButtonProps) {
  const t = useTranslations("deck.import");
  if (onPress === undefined) return null;
  return (
    <Button
      variant="secondary"
      onClick={onPress}
      className="self-start [@media(pointer:coarse)]:min-h-11"
    >
      {t("pasteInstead")}
    </Button>
  );
}
