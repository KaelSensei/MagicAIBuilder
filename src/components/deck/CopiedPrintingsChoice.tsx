"use client";
/**
 * The two printings a copy can take: those of the deck or package copied, or those of the player's
 * saved rule (I-57 requirement 3.3). Shown only to a player who saved one (D-46).
 *
 * Deck building (ui), in the fork dialog and in the card packages panel.
 *
 * @module deck/CopiedPrintingsChoice
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import {
  COPIED_PRINTINGS_CHOICES,
  type CopiedPrintingsChoice as Choice,
} from "@/lib/deck/copied-printings";

/** What is copied, which the words name. */
export type CopyOrigin = "deck" | "package";

interface CopiedPrintingsChoiceProps {
  readonly origin: CopyOrigin;
  readonly choice: Choice;
  readonly disabled: boolean;
  readonly onChange: (choice: Choice) => void;
}

/** Two radio buttons, and the way to the rule. */
export function CopiedPrintingsChoice({
  origin,
  choice: chosen,
  disabled,
  onChange,
}: CopiedPrintingsChoiceProps) {
  const t = useTranslations("deck.copiedPrintings");
  const name = useId();
  return (
    <div>
      <fieldset disabled={disabled} className="border-0 p-0">
        <legend className="mb-1 font-medium text-[var(--text-primary)]">
          {t("legend")}
        </legend>
        {COPIED_PRINTINGS_CHOICES.map((choice) => (
          <label
            key={choice}
            className={cn(TOUCH_MIN_HEIGHT, "flex items-center gap-2 py-1")}
          >
            <input
              type="radio"
              name={name}
              value={choice}
              checked={choice === chosen}
              onChange={() => onChange(choice)}
              className="shrink-0 accent-[var(--accent)]"
            />
            {choice === "source" ? t(`source.${origin}`) : t("rule")}
          </label>
        ))}
      </fieldset>
      <Link
        href="/settings/printings"
        className={cn(
          TOUCH_MIN_HEIGHT,
          "inline-flex items-center text-[var(--accent-text)] underline underline-offset-4 hover:no-underline"
        )}
      >
        {t("seeRule")}
      </Link>
    </div>
  );
}
