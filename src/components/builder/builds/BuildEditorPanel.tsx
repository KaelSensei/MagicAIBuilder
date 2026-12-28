"use client";
/**
 * A build being edited: the banner that names it, the saving state, what to review, its figures and
 * its cards (I-55 3.2, 3.3, 4.3, 6.1).
 *
 * Deck building (ui), loaded with `BuildScreen`. This module composes them; every edit goes through
 * `useBuildEdits`, to this build's address.
 *
 * @module builder/builds/BuildEditorPanel
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { LocalizedDeckTextProvider } from "@/components/card/LocalizedDeckTextContext";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  shownBuild,
  type BuildAddress,
  type OpenBuild,
} from "@/lib/deck/builds/build-editor";
import { buildView } from "@/lib/deck/builds/build-view";
import { isDeckFormat } from "@/lib/deck/formats";
import { AbsorbedChanges } from "./AbsorbedChanges";
import { BuildAddBar } from "./BuildAddBar";
import { BuildBanner } from "./BuildBanner";
import { BuildCommandZone } from "./BuildCommandZone";
import { BuildFigures } from "./BuildFigures";
import { BuildLines } from "./BuildLines";
import { BuildSaving } from "./BuildSaving";
import { HeldChanges } from "./HeldChanges";
import { MoveMainButtons } from "./MoveMainButtons";
import { MainSinceReview } from "./MainSinceReview";
import { OutOfThisBuild } from "./OutOfThisBuild";
import { useBuildEdits } from "./use-build-edits";
import { useFocusInPlace } from "./use-focus-in-place";

/** Props of {@link BuildEditorPanel}. */
export interface BuildEditorPanelProps {
  readonly address: BuildAddress;
  readonly build: OpenBuild;
}

/** The build's editor. */
export function BuildEditorPanel({ address, build }: BuildEditorPanelProps) {
  const t = useTranslations("builder.builds.screen");
  const [shows, setShows] = useState<"all" | "differences">("all");
  const cards = useMemo(() => shownBuild(build), [build]);
  const view = useMemo(() => buildView(cards), [cards]);
  const hasHeld = view.held.length > 0;
  const edits = useBuildEdits(address);
  // As the main build's editor reads a deck whose format it does not know.
  const format = isDeckFormat(build.format) ? build.format : "commander";
  const names = useMemo(
    () => [
      ...new Set(
        [...view.lines, ...view.out].map(({ card: { name } }) => name)
      ),
      ...view.slots.flatMap(({ name }) => name ?? []),
    ],
    [view]
  );
  const place = useFocusInPlace(view);

  return (
    <LocalizedDeckTextProvider names={names}>
      <BuildBanner address={address} build={build} />
      <BuildSaving address={address} build={build} hasHeld={hasHeld} />
      <div
        {...place}
        className="mx-auto w-full max-w-6xl space-y-5 px-3 py-4 text-sm text-[var(--text-primary)] md:px-6"
      >
        <HeldChanges address={address} build={build} held={view.held} />
        <BuildAddBar
          address={address}
          build={build}
          cards={cards}
          view={view}
          edits={edits}
        />
        <MoveMainButtons address={address} build={build} />
        <BuildFigures
          address={address}
          build={build.build}
          format={format}
          main={cards.main}
          view={view}
        />
        <SegmentedControl
          options={[
            { value: "all", label: t("showAll") },
            { value: "differences", label: t("showDifferences") },
          ]}
          value={shows}
          onChange={setShows}
          aria-label={t("show")}
          size="touch"
        />
        <BuildCommandZone
          cards={cards}
          format={format}
          view={view}
          edits={edits}
        />
        <BuildLines
          view={view}
          format={format}
          isDifferencesOnly={shows === "differences"}
          edits={edits}
        />
        <OutOfThisBuild lines={view.out} onPutBack={edits.follow} />
        <AbsorbedChanges build={build} />
        <MainSinceReview
          address={address}
          build={build}
          cards={cards}
          hasHeld={hasHeld}
        />
        <p className="border-t border-[var(--line)] pt-3 text-xs text-[var(--text-secondary)]">
          {t("mainOnly")}
        </p>
      </div>
    </LocalizedDeckTextProvider>
  );
}
