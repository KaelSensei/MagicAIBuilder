"use client";
/**
 * The cards of a build, by zone, with a marker in words on each line that differs (I-55 3.2).
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/BuildLines
 */
import { useTranslations } from "next-intl";
import type { BuildView } from "@/lib/deck/builds/build-view";
import { BUILD_ZONES } from "@/lib/deck/builds/build-totals";
import type { DeckFormat } from "@/lib/deck/formats";
import { BuildLine } from "./BuildLine";
import type { BuildEdits } from "./use-build-edits";
import { FOCUS_PLACE } from "./use-focus-in-place";

/** Props of {@link BuildLines}. */
export interface BuildLinesProps {
  readonly view: BuildView;
  readonly format: DeckFormat;
  readonly isDifferencesOnly: boolean;
  readonly edits: BuildEdits;
}

/** The zones that hold a line to show; the main deck always, for the empty build. */
export function BuildLines({
  view,
  format,
  isDifferencesOnly,
  edits,
}: BuildLinesProps) {
  const t = useTranslations("builder.builds");
  const shown = isDifferencesOnly
    ? view.lines.filter(({ marker }) => marker !== null)
    : view.lines;
  const zones = BUILD_ZONES.map((zone) => ({
    zone,
    lines: shown.filter(({ card }) => card.zone === zone),
  })).filter((held) => held.zone === "main" || held.lines.length > 0);

  return zones.map(({ zone, lines: held }) => (
    <section key={zone} aria-labelledby={`build-zone-${zone}`}>
      <h2
        id={`build-zone-${zone}`}
        tabIndex={-1}
        className="mb-1 font-semibold"
        {...FOCUS_PLACE}
      >
        {t(`zones.${zone}`)} (
        {held.reduce((total, { card }) => total + card.quantity, 0)})
      </h2>
      {shown.length === 0 && (
        <p className="text-[var(--text-secondary)]">
          {t(
            isDifferencesOnly && view.differences === 0
              ? "screen.noDifferences"
              : "screen.noCards"
          )}
        </p>
      )}
      <ul className="gap-x-6 md:columns-2">
        {held.map((line) => (
          <BuildLine
            key={line.key}
            line={line}
            format={format}
            view={view}
            edits={edits}
          />
        ))}
      </ul>
    </section>
  ));
}
