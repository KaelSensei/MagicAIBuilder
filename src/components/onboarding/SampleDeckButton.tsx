"use client";
/**
 * The button that opens one sample deck, dressed as the starts beside it.
 *
 * Identity (`components/onboarding`): the landing page and the empty My Decks
 * page draw it; the builder's start panel has rows of its own.
 *
 * @module onboarding/SampleDeckButton
 */
import { Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useOpenSampleDeck } from "@/hooks/useOpenSampleDeck";
import type { SampleDeck } from "@/lib/onboarding/sample-decks";

/** Props of {@link SampleDeckButton}. */
export interface SampleDeckButtonProps {
  readonly sample: SampleDeck;
  /** What the button says at rest. */
  readonly label: string;
  /** The id of the text that says what the sample is. */
  readonly describedBy: string;
}

/** Opens `sample` in one press; it keeps the focus while the deck is on its way. */
export function SampleDeckButton({
  sample,
  label,
  describedBy,
}: SampleDeckButtonProps) {
  const t = useTranslations("onboarding.sample");
  const { openingId, open } = useOpenSampleDeck();
  const isOpening = openingId !== null;
  return (
    <Button
      variant="secondary"
      size="lg"
      aria-describedby={describedBy}
      aria-disabled={isOpening}
      onClick={() => void open(sample)}
    >
      <Layers className="h-4 w-4" aria-hidden="true" />
      {isOpening ? t("opening") : label}
    </Button>
  );
}
