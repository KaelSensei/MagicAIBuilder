"use client";
/**
 * The builder's Theme panel: a disclosure, closed at first, and the lazy entry
 * to the theme's editor and its count (`OpenedTheme`).
 *
 * Deck analysis (ui), I-102 slices 2 and 3
 * (`docs/product/specs/i102-a-theme-you-can-measure.md`). What it opens
 * arrives in a chunk of its own on the first opening, so the builder's first
 * load holds the button only (`perf-budgets.json`, I-71 slice 7). Once opened
 * it stays mounted, hidden while the panel is closed, so that changes the
 * player has not saved are still there.
 *
 * @module components/deck/ThemePanel
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { Deck } from "@/lib/deck/types";

/** The code of the opened panel, in a chunk of its own. */
const openedThemeCode = onDemandPart("OpenedTheme", () =>
  import("./OpenedTheme").then((module) => module.OpenedTheme)
);

interface ThemePanelProps {
  /** The deck the builder holds, open in the deck store */
  readonly deck: Deck;
}

/**
 * A disclosure that opens the theme editor and the deck's coverage of it.
 *
 * @param props.deck - the deck measured, whose theme the player edits
 */
export function ThemePanel({ deck }: ThemePanelProps) {
  const t = useTranslations("builder.theme");
  const contentId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpened, setWasOpened] = useState(false);

  return (
    <section className="border-t border-[var(--line)]">
      <button
        type="button"
        className={`w-full px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`}
        aria-expanded={isOpen}
        aria-controls={wasOpened ? contentId : undefined}
        onClick={() => {
          setIsOpen(!isOpen);
          setWasOpened(true);
        }}
      >
        {t("title")}
      </button>
      {wasOpened ? (
        <div id={contentId} hidden={!isOpen} className="px-3 pb-3">
          <OpenedPanel deck={deck} />
        </div>
      ) : null}
    </section>
  );
}

/** The editor and the count once their code is there; until then, a loading line. */
function OpenedPanel({ deck }: ThemePanelProps) {
  const t = useTranslations("common.onDemand");
  const part = useOnDemandPart(openedThemeCode, true);
  if (part.status === "ready") {
    const OpenedTheme = part.value;
    // One editor per deck: changes made to one deck's theme are not another's.
    return <OpenedTheme key={deck.id} deck={deck} />;
  }
  if (part.status === "failed") {
    return <OnDemandFailure onRetry={() => void openedThemeCode.load()} />;
  }
  return (
    <output className="block text-xs text-[var(--text-secondary)]">
      {t("loading")}
    </output>
  );
}
