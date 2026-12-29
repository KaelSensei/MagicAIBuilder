"use client";
/**
 * The main build and the deck's others, each with its bracket and its legality (I-55 3.1).
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/BuildList
 */
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type {
  DeckBuildsAnswer,
  DeckBuildSummary,
} from "@/lib/db/deck-build-api";
import { isDeckFormat } from "@/lib/deck/formats";
import { BuildListFigures } from "./BuildListFigures";
import { BuildRow } from "./BuildRow";
import { useBuildsFigures } from "./use-builds-figures";

/** Props of {@link BuildList}. */
export interface BuildListProps {
  readonly deckId: string;
  readonly list: DeckBuildsAnswer;
  /** The build on screen, null for the main build. */
  readonly shownSlug: string | null;
  /** Whether the dialog is on screen. */
  readonly isOpen: boolean;
  /** Opens a build, or the main build for null. */
  readonly onOpen: (slug: string | null) => void;
  readonly onRenamed: (build: DeckBuildSummary, name: string) => void;
  readonly onDeleted: (build: DeckBuildSummary) => void;
  /** A build is assembled separately from now on, or no more. */
  readonly onMarked: () => void;
}

/** The list. When the figures cannot be read, it says so and every build still opens. */
export function BuildList({
  deckId,
  list,
  shownSlug,
  isOpen,
  onOpen,
  onRenamed,
  onDeleted,
  onMarked,
}: BuildListProps) {
  const t = useTranslations("builder.builds");
  // As the main build's editor reads a deck whose format it does not know.
  const format = isDeckFormat(list.format) ? list.format : "commander";
  const separateHintId = useId();
  const shownHintId = useId();
  const figures = useBuildsFigures(deckId, format, isOpen);
  return (
    <>
      <ul aria-label={t("dialog.list")} className="space-y-2">
        <MainBuildRow
          isShown={shownSlug === null}
          onOpen={() => onOpen(null)}
          figures={
            <BuildListFigures
              brackets={list.main}
              format={format}
              figures={figures.main}
            />
          }
        />
        {list.builds.map((build) => (
          <BuildRow
            key={build.id}
            deckId={deckId}
            build={build}
            isShown={build.slug === shownSlug}
            figures={
              <BuildListFigures
                brackets={build}
                format={format}
                figures={figures.of(build.id)}
              />
            }
            separateHintId={separateHintId}
            shownHintId={shownHintId}
            onOpen={() => onOpen(build.slug)}
            onRenamed={(name) => onRenamed(build, name)}
            onDeleted={() => onDeleted(build)}
            onMarked={onMarked}
          />
        ))}
      </ul>
      {list.builds.length > 0 && (
        <div className="space-y-2 text-xs text-[var(--text-secondary)]">
          <p id={separateHintId}>{t("dialog.assembledHint")}</p>
          <p id={shownHintId}>{t("dialog.shownHint")}</p>
        </div>
      )}
      {figures.isFailed && (
        <div className="space-y-2">
          <ErrorLine className="text-sm">{t("figures.loadFailed")}</ErrorLine>
          <Button variant="secondary" onClick={figures.retry}>
            {t("dialog.retry")}
          </Button>
        </div>
      )}
    </>
  );
}

/** The main build: it always exists, and is renamed and deleted with the deck. */
function MainBuildRow({
  isShown,
  figures,
  onOpen,
}: {
  readonly isShown: boolean;
  readonly figures: ReactNode;
  readonly onOpen: () => void;
}) {
  const t = useTranslations("builder.builds");
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{t("main")}</p>
        <p className="text-xs text-[var(--text-secondary)]">
          {t("dialog.mainHint")}
        </p>
      </div>
      {isShown ? (
        <span className="text-xs font-medium">{t("dialog.openNow")}</span>
      ) : (
        <Button
          variant="secondary"
          onClick={onOpen}
          aria-label={t("dialog.openNamed", { name: t("main") })}
        >
          {t("dialog.open")}
        </Button>
      )}
      {figures}
    </li>
  );
}
