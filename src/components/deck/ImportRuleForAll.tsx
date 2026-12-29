"use client";
/**
 * The box of the import preview that puts the player's printing rule before the printings the list
 * names (I-57 requirement 3.2). A list that names none does not show it, since the rule already
 * chooses; nor does anybody see it for a deck that follows
 * no rule, its own or its player's (D-46).
 *
 * Deck building (ui), in the import dialog's chunk. Not responsible for applying the choice
 * (`deck-import.ts`).
 *
 * @module components/deck/ImportRuleForAll
 */
import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  keepsNamedPrinting,
  type DeckImportPlan,
} from "@/components/deck/deck-import";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import {
  deckFollowsPrintingRule,
  hasSavedPrintingRule,
} from "@/lib/printing/has-saved-rule";

/** The player's choice, held by the tab that imports. */
export interface RuleForAllChoice {
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly onChange: (checked: boolean) => void;
}

interface ImportRuleForAllProps extends RuleForAllChoice {
  readonly plan: DeckImportPlan;
}

/** The box, for a list that names a printing. A guest has no rule. */
export function ImportRuleForAll({ plan, ...choice }: ImportRuleForAllProps) {
  const deckId = useDeckStore(({ activeDeckId }) => activeDeckId);
  const isGuest = deckId !== null && isGuestDeckId(deckId);
  return !isGuest && keepsNamedPrinting(plan) ? (
    <RuleBox {...choice} deckId={deckId} />
  ) : null;
}

/** The box and what it does; nothing until the server says that the deck follows a rule. */
function RuleBox({
  deckId,
  checked,
  disabled,
  onChange,
}: RuleForAllChoice & { readonly deckId: string | null }) {
  const t = useTranslations("deck.import.ruleForAll");
  const hintId = useId();
  const { data: hasRule } = useQuery({
    queryKey: ["printing-rule-saved", deckId],
    queryFn: () =>
      deckId === null
        ? hasSavedPrintingRule()
        : deckFollowsPrintingRule(deckId),
    // Asked at each preview: the player may have saved a rule since.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  if (!hasRule) return null;
  return (
    <div className="mt-1">
      <label
        className={cn(TOUCH_MIN_HEIGHT, "flex items-center gap-2 font-medium")}
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={hintId}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        {t("label")}
      </label>
      <p id={hintId} className="text-xs text-[var(--text-secondary)]">
        {t("hint")}
      </p>
    </div>
  );
}
