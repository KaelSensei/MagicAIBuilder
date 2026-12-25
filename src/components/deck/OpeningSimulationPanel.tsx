"use client";
/**
 * The opening simulation's panel: the settings and the button that runs it, what came out and what
 * it was played by, and the rules behind the figures (I-21 slices 2 to 5).
 *
 * Deck analysis (ui). Loaded on demand by `OpeningSimulationSlot`. The deck is read once per
 * change of its cards or of the table (`readLibrary`); a deck with nothing to simulate says what it lacks instead of showing
 * zeros. A result stays on screen while the next run is under way, and says so once the deck it
 * describes, or the settings, have changed. With a saved version chosen, both lists are played and
 * the result is a comparison.
 * Not responsible for: the games (`lib/playtest/opening-simulation/`), the run's life
 * (`use-opening-simulation.ts`), the fields (`OpeningSimulationForm`,
 * `OpeningSimulationVersion`), the tables (`OpeningSimulationReport`, `OpeningComparisonReport`) or
 * the rules' sentences (`OpeningSimulationRules`).
 *
 * @module components/deck/OpeningSimulationPanel
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { Deck } from "@/lib/deck/types";
import { SIMULATED_GAMES } from "@/lib/playtest/opening-simulation/run-openings";
import {
  fewestCardsFor,
  isSameLibrary,
  LAST_SIMULATED_TURN,
  readLibrary,
  type SimulatedLibrary,
} from "@/lib/playtest/opening-simulation/simulated-library";
import {
  settingsFor,
  type SimulationSettings,
} from "@/lib/playtest/opening-simulation/simulation-settings";
import { OpeningComparisonReport } from "./OpeningComparisonReport";
import { OpeningSimulationForm } from "./OpeningSimulationForm";
import { OpeningSimulationReport } from "./OpeningSimulationReport";
import { OpeningSimulationRules } from "./OpeningSimulationRules";
import { OpeningSimulationVersion } from "./OpeningSimulationVersion";
import {
  useOpeningSimulation,
  type SimulationResult,
} from "./use-opening-simulation";
import { usePolicyName } from "./use-policy-name";
import {
  useChosenVersion,
  useSavedVersions,
  type SavedVersions,
} from "./use-saved-versions";

const TEXT_CLASS = "text-xs leading-snug text-[var(--text-secondary)]";

/** What the panel reads. */
export interface OpeningSimulationPanelProps {
  /** The deck to simulate, as the builder holds it now. */
  readonly deck: Deck;
}

/** The panel, or what the deck lacks for a simulation. */
export function OpeningSimulationPanel({ deck }: OpeningSimulationPanelProps) {
  const t = useTranslations("deck.openingSimulation");
  const { cards, format, commander, partner } = deck;
  const [chosen, setChosen] = useState<SimulationSettings | null>(null);
  const settings = settingsFor(format, chosen);
  const { table } = settings;
  const reading = useMemo(
    () => readLibrary({ cards, format, commander, partner }, table),
    [cards, format, commander, partner, table]
  );
  if (reading.kind === "unknown") {
    return (
      <p className={`mt-2 ${TEXT_CLASS}`}>
        {t(`gap.${reading.reason}`, {
          cards: fewestCardsFor(table),
        })}
      </p>
    );
  }
  return (
    <Simulation
      deck={deck}
      library={reading.library}
      settings={settings}
      onSettingsChange={setChosen}
    />
  );
}

interface SimulationProps extends OpeningSimulationPanelProps {
  readonly library: SimulatedLibrary;
  readonly settings: SimulationSettings;
  readonly onSettingsChange: (settings: SimulationSettings) => void;
}

/** The form, the result and the rules of a deck that can be simulated. */
function Simulation({
  deck,
  library,
  settings,
  onSettingsChange,
}: SimulationProps) {
  const t = useTranslations("deck.openingSimulation");
  const { isRunning, result, start } = useOpeningSimulation();
  const versions = useSavedVersions(deck.id);
  const [pickedId, setPickedId] = useState<string | null>(null);
  // A version deleted from the History panel leaves the list, and the choice with it.
  const versionId = isListed(versions, pickedId) ? pickedId : null;
  const chosen = useChosenVersion(deck, versionId, settings.table);

  const run = (seed: number) => {
    const setup = { library, policy: settings.policy, seed };
    if (chosen === null) return void start({ kind: "deck", ...setup });
    if (chosen.kind !== "ready") return;
    void start({
      kind: "comparison",
      ...setup,
      version: chosen.library,
      versionId: chosen.id,
      versionName: chosen.name,
    });
  };

  return (
    <div className="mt-2 space-y-3">
      <p className={TEXT_CLASS}>
        {t("intro", { games: SIMULATED_GAMES, turns: LAST_SIMULATED_TURN })}
      </p>
      <OpeningSimulationForm
        format={deck.format}
        targetBracket={deck.targetBracket}
        settings={settings}
        onChange={onSettingsChange}
        canRun={chosen === null || chosen.kind === "ready"}
        onRun={run}
      >
        <OpeningSimulationVersion
          versions={versions}
          chosen={chosen}
          chosenId={versionId}
          onChoose={setPickedId}
        />
      </OpeningSimulationForm>
      <output className="block text-xs text-[var(--text-primary)]">
        {statusSentence(isRunning, result, t)}
      </output>
      {result !== null && (
        <>
          <PlayedBy result={result} />
          <Outdated
            result={result}
            library={library}
            settings={settings}
            versionId={versionId}
          />
          <Report result={result} />
        </>
      )}
      <OpeningSimulationRules
        library={library}
        policy={settings.policy}
        deck={deck}
      />
    </div>
  );
}

/** Whether the versions read so far hold this one. */
function isListed(versions: SavedVersions, id: string | null): boolean {
  return (
    versions.kind === "list" &&
    versions.versions.some((version) => version.id === id)
  );
}

/** The figures of one deck, or of the deck beside a saved version. */
function Report({ result }: { readonly result: SimulationResult }) {
  return result.kind === "deck" ? (
    <OpeningSimulationReport report={result.report} />
  ) : (
    <OpeningComparisonReport result={result} />
  );
}

/** The settings recorded with a result: a figure means nothing without them. */
function PlayedBy({ result }: { readonly result: SimulationResult }) {
  const t = useTranslations("deck.openingSimulation");
  const nameOf = usePolicyName();
  return (
    <p className={TEXT_CLASS}>
      {t("playedBy", {
        policy: nameOf(result.policy),
        table: result.library.table,
      })}
    </p>
  );
}

/** Says that the figures are not those of the form or of the deck as they are now, and which. */
function Outdated({
  result,
  library,
  settings,
  versionId,
}: Pick<SimulationProps, "library" | "settings"> & {
  readonly result: SimulationResult;
  readonly versionId: string | null;
}) {
  const t = useTranslations("deck.openingSimulation");
  const playedVersionId =
    result.kind === "comparison" ? result.versionId : null;
  const hasOtherSettings =
    playedVersionId !== versionId ||
    result.policy !== settings.policy ||
    result.library.table !== settings.table;
  if (!hasOtherSettings && isSameLibrary(result.library, library)) return null;
  return (
    <p className="text-xs text-[var(--tone-warning)]">
      {t(hasOtherSettings ? "otherSettings" : "stale")}
    </p>
  );
}

/** What the panel announces: a run under way, the last finished one, or nothing yet. */
function statusSentence(
  isRunning: boolean,
  result: SimulationResult | null,
  t: ReturnType<typeof useTranslations<"deck.openingSimulation">>
): string | null {
  if (isRunning) return t("running");
  if (result === null) return null;
  return t(result.kind === "deck" ? "done" : "doneComparison", {
    games: result.report.games,
    // As text: a seed is copied digit by digit, so it takes no thousands separator.
    seed: String(result.seed),
  });
}
