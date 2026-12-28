"use client";
/**
 * Asks a player who saved a printing rule which printings their copy of a deck takes, makes the copy,
 * and says how the rule chose (I-57 requirements 3.3 and 3.5).
 *
 * Deck building (ui), loaded on demand by `ForkPrintingsSlot`. The source's printings are chosen at
 * first, and a copy made with them opens at once, as for a player without a rule.
 *
 * @module deck/ForkPrintingsDialog
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Modal } from "@/components/ui/Modal";
import { useRouter } from "@/i18n/navigation";
import { forkPublicDeck } from "@/lib/db/deck-api";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import {
  copiedPrintingsOf,
  copiedPrintingsRefusalOf,
  type CopiedPrintingsChoice as Choice,
  type CopiedPrintingsRefusal,
  type CopiedPrintingsSummary,
} from "@/lib/deck/copied-printings";
import {
  forkFailureOf,
  type ForkFailure as ForkRefusal,
} from "@/lib/deck/deck-request-failure";
import { logger } from "@/lib/logger";
import { CopiedPrintingsChoice } from "./CopiedPrintingsChoice";
import { CopiedPrintingsNote } from "./CopiedPrintingsNote";
import { ForkRefusalNotice } from "./DeckActionRefusal";

type Failure =
  | { readonly kind: "rule"; readonly why: CopiedPrintingsRefusal }
  | { readonly kind: "deck"; readonly why: ForkRefusal };

/** Where the copy stands. */
type Step =
  | { readonly kind: "choosing"; readonly failure: Failure | null }
  | { readonly kind: "copying" }
  | {
      readonly kind: "copied";
      readonly deckId: string;
      readonly summary: CopiedPrintingsSummary;
    };

/** The button's words at each step. */
const BUTTON = {
  choosing: "confirm",
  copying: "copying",
  copied: "open",
} as const satisfies Record<Step["kind"], string>;

function failureOf(error: unknown): Failure {
  const refusal =
    error instanceof DeckApiError
      ? copiedPrintingsRefusalOf(error.status)
      : null;
  if (refusal) return { kind: "rule", why: refusal };
  const why = forkFailureOf(error);
  if (why === "failed")
    logger.error("Fork failed", "ForkPrintingsDialog", error);
  return { kind: "deck", why };
}

/** The copy of one deck, from the choice to the page it opens. */
function useForkInPrintings(deckId: string, buildSlug?: string) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "choosing", failure: null });
  const open = (copyId: string) => router.push(`/builder/${copyId}`);
  const copy = async (choice: Choice) => {
    setStep({ kind: "copying" });
    try {
      const fork = await forkPublicDeck(deckId, choice, buildSlug);
      const summary = copiedPrintingsOf(fork);
      if (summary) setStep({ kind: "copied", deckId: fork.id, summary });
      else open(fork.id);
    } catch (error) {
      setStep({ kind: "choosing", failure: failureOf(error) });
    }
  };
  return { step, copy, open };
}

interface ForkPrintingsDialogProps {
  readonly deckId: string;
  /** The build being read, which is the one copied; left out for the main build. */
  readonly buildSlug?: string;
  readonly onClose: () => void;
}

/** Open for as long as it is mounted. Once the deck is copied, closing it opens the copy. */
export function ForkPrintingsDialog({
  deckId,
  buildSlug,
  onClose,
}: ForkPrintingsDialogProps) {
  const t = useTranslations("deck.copiedPrintings");
  const { step, copy, open } = useForkInPrintings(deckId, buildSlug);
  const [choice, setChoice] = useState<Choice>("source");
  const isCopying = step.kind === "copying";

  const press = async () => {
    if (step.kind === "copied") open(step.deckId);
    else if (!isCopying) await copy(choice);
  };
  const close = () => {
    if (step.kind === "copied") open(step.deckId);
    // A copy under way cannot be taken back: its outcome is said here.
    else if (!isCopying) onClose();
  };

  return (
    <Modal
      open
      onClose={close}
      title={t("fork.title")}
      maxWidth="max-w-md"
      className={MODAL_PHONE_SHEET}
    >
      <div className="space-y-4 px-5 py-4 text-sm text-[var(--text-secondary)]">
        {/* Always there, even empty, so that a screen reader hears what the copy does. */}
        <output className="block font-medium text-[var(--text-primary)] empty:sr-only">
          {step.kind === "copied" && t("fork.done")}
          {isCopying && choice === "rule" && <RuleWait />}
        </output>
        {step.kind !== "copied" && (
          <CopiedPrintingsChoice
            origin="deck"
            choice={choice}
            disabled={isCopying}
            onChange={setChoice}
          />
        )}
        <CopiedPrintingsNote
          origin="deck"
          summary={step.kind === "copied" ? step.summary : null}
        />
        {step.kind === "choosing" && step.failure && (
          <ForkFailure failure={step.failure} />
        )}
        {/* One button from the choice to the copy, never `disabled`: it keeps the keyboard focus. */}
        <Button
          aria-disabled={isCopying}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          onClick={() => void press()}
        >
          {t(`fork.${BUTTON[step.kind]}`)}
        </Button>
      </div>
    </Modal>
  );
}

/** Scryfall may take a few seconds. */
function RuleWait() {
  const t = useTranslations("deck.printingRule");
  return t("loading");
}

function ForkFailure({ failure }: { readonly failure: Failure }) {
  const t = useTranslations("deck.copiedPrintings");
  switch (failure.kind) {
    case "rule":
      return (
        <ErrorLine className="text-sm">{t(`${failure.why}.deck`)}</ErrorLine>
      );
    case "deck":
      return <ForkRefusalNotice reason={failure.why} className="text-sm" />;
    default: {
      const unknownFailure: never = failure;
      return unknownFailure;
    }
  }
}
