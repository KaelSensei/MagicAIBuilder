"use client";
/**
 * The field that chooses a saved version of the deck to compare it with, or what stands in for it:
 * a deck without versions says how to make one (I-21 slice 5).
 *
 * Deck analysis (ui). Not responsible for: reading the versions (`use-saved-versions.ts`) or
 * making one (the History panel).
 *
 * @module components/deck/OpeningSimulationVersion
 */
import { useId, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { SnapshotMeta } from "@/lib/db/snapshot-api";
import { SIMULATION_FIELD_CLASS } from "./opening-simulation-styles";
import type { ChosenVersion, SavedVersions } from "./use-saved-versions";

/** The value of the option that compares with nothing; a snapshot's id is never empty. */
const NO_VERSION = "";

interface OpeningSimulationVersionProps {
  readonly versions: SavedVersions;
  /** The version chosen, as far as it is read; null while none is */
  readonly chosen: ChosenVersion | null;
  readonly chosenId: string | null;
  readonly onChoose: (versionId: string | null) => void;
}

/** The field, and under it what keeps the chosen version from being compared, if anything. */
export function OpeningSimulationVersion({
  versions,
  chosen,
  chosenId,
  onChoose,
}: OpeningSimulationVersionProps) {
  const t = useTranslations("deck.openingSimulation.compare");
  switch (versions.kind) {
    case "loading":
      return <Sentence>{t("loadingList")}</Sentence>;
    case "signed-out":
      return <Sentence>{t("signIn")}</Sentence>;
    case "failed":
      return <Failed text={t("listFailed")} onRetry={versions.retry} />;
    case "list":
      if (versions.versions.length === 0)
        return (
          <EmptyState className="text-xs leading-snug" help="glossary#snapshot">
            {t("noVersion")}
          </EmptyState>
        );
      return (
        <div className="space-y-2">
          <VersionSelect
            versions={versions.versions}
            chosenId={chosenId}
            onChoose={onChoose}
          />
          <ChosenProblem chosen={chosen} />
        </div>
      );
  }
  const exhaustive: never = versions;
  return exhaustive;
}

/** "No comparison", then each version by its name and its day, newest first. */
function VersionSelect({
  versions,
  chosenId,
  onChoose,
}: Pick<OpeningSimulationVersionProps, "chosenId" | "onChoose"> & {
  readonly versions: readonly SnapshotMeta[];
}) {
  const t = useTranslations("deck.openingSimulation.compare");
  const format = useFormatter();
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-2">
      <label
        htmlFor={id}
        className="text-xs leading-snug text-[var(--text-secondary)]"
      >
        {t("label")}
      </label>
      <select
        id={id}
        value={chosenId ?? NO_VERSION}
        onChange={({ target }) =>
          onChoose(target.value === NO_VERSION ? null : target.value)
        }
        className={`max-w-[60%] min-w-0 ${SIMULATION_FIELD_CLASS}`}
      >
        <option value={NO_VERSION}>{t("nothing")}</option>
        {versions.map(({ id: versionId, name, createdAt }) => (
          <option key={versionId} value={versionId}>
            {t("version", {
              name,
              date: format.dateTime(new Date(createdAt), {
                dateStyle: "medium",
              }),
            })}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Why the chosen version cannot be compared yet, or at all; nothing once it can. */
function ChosenProblem({ chosen }: { readonly chosen: ChosenVersion | null }) {
  const t = useTranslations("deck.openingSimulation.compare");
  if (chosen === null) return null;
  switch (chosen.kind) {
    case "ready":
      return null;
    case "loading":
      return <Sentence>{t("loadingVersion")}</Sentence>;
    case "signed-out":
      return <Sentence>{t("signIn")}</Sentence>;
    case "deleted":
      return <Sentence>{t("deleted")}</Sentence>;
    case "gap":
      return <Sentence>{t(`gap.${chosen.reason}`)}</Sentence>;
    case "failed":
      return <Failed text={t("versionFailed")} onRetry={chosen.retry} />;
  }
  const exhaustive: never = chosen;
  return exhaustive;
}

function Sentence({ children }: { readonly children: ReactNode }) {
  return (
    <p className="text-xs leading-snug text-[var(--text-secondary)]">
      {children}
    </p>
  );
}

/** A request that failed, and the button that makes it again. */
function Failed({
  text,
  onRetry,
}: {
  readonly text: string;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("deck.openingSimulation.compare");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ErrorLine>{text}</ErrorLine>
      <Button
        variant="secondary"
        className="px-2 py-1 text-xs [@media(pointer:coarse)]:min-h-11"
        onClick={onRetry}
      >
        {t("retry")}
      </Button>
    </div>
  );
}
