"use client";
/**
 * The main build's cards that a build leaves out: folded, never hidden (I-55 3.2).
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/OutOfThisBuild
 */
import { useTranslations } from "next-intl";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import type { BuildViewLine } from "@/lib/deck/builds/build-view";
import { FOCUS_PLACE } from "./use-focus-in-place";

/** Props of {@link OutOfThisBuild}. */
export interface OutOfThisBuildProps {
  readonly lines: readonly BuildViewLine[];
  /** Puts a card back as the main build has it. */
  readonly onPutBack: (card: BuildCard) => void;
}

/** Nothing while the build leaves no card out. */
export function OutOfThisBuild({ lines, onPutBack }: OutOfThisBuildProps) {
  const t = useTranslations("builder.builds");
  const lookUp = useLocalizedDeckLookup();
  if (lines.length === 0) return null;
  return (
    <section>
      <details>
        <summary
          className={cn("cursor-pointer py-1 font-semibold", TOUCH_MIN_HEIGHT)}
          {...FOCUS_PLACE}
        >
          {t("out.title", { count: lines.length })}
        </summary>
        <p className="mb-1 text-xs text-[var(--text-secondary)]">
          {t("out.explanation")}
        </p>
        <ul>
          {lines.map(({ key, card }) => {
            const name = lookUp(card.name)?.name ?? card.name;
            const zone = t(`zones.${card.zone}`);
            return (
              <li
                key={key}
                className="flex items-center gap-2 border-b border-[var(--line)] py-1"
              >
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {card.quantity} {name}
                  {card.zone !== "main" && ` (${zone})`}
                </span>
                <Button
                  variant="secondary"
                  className="shrink-0 py-1"
                  aria-label={t("out.putBackNamed", { name })}
                  onClick={() => onPutBack(card)}
                >
                  {t("out.putBack")}
                </Button>
              </li>
            );
          })}
        </ul>
      </details>
    </section>
  );
}
