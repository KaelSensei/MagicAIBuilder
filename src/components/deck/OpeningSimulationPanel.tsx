"use client";
/**
 * The opening simulation's panel: the seed, the button that runs it, what came out, and the rules
 * it plays by (I-21 slices 2 and 3).
 *
 * Deck analysis (ui). Loaded on demand by `OpeningSimulationSlot`. The deck is read once per
 * change (`readLibrary`); a deck with nothing to simulate says what it lacks instead of showing
 * zeros. A result stays on screen while the next run is under way, and says so once the deck it
 * describes has changed.
 * Not responsible for: the games (`lib/playtest/opening-simulation/`), the run's life
 * (`use-opening-simulation.ts`), the tables (`OpeningSimulationReport`) or the rules' sentences
 * (`OpeningSimulationRules`).
 *
 * @module components/deck/OpeningSimulationPanel
 */
import { useId, useMemo, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { usualTable } from "@/lib/deck/cards-drawn";
import type { Deck } from "@/lib/deck/types";
import { SIMULATED_GAMES } from "@/lib/playtest/opening-simulation/run-openings";
import {
  MAX_SEED,
  newSeed,
  parseSeed,
} from "@/lib/playtest/opening-simulation/seed";
import {
  fewestCardsFor,
  isSameLibrary,
  LAST_SIMULATED_TURN,
  readLibrary,
  type SimulatedLibrary,
} from "@/lib/playtest/opening-simulation/simulated-library";
import { OpeningSimulationReport } from "./OpeningSimulationReport";
import { OpeningSimulationRules } from "./OpeningSimulationRules";
import {
  useOpeningSimulation,
  type SimulationResult,
} from "./use-opening-simulation";

const TEXT_CLASS = "text-xs leading-snug text-[var(--text-secondary)]";

/** What the panel reads. */
export interface OpeningSimulationPanelProps {
  /** The deck to simulate: its cards, its commanders' colours and its format's usual table. */
  readonly deck: Pick<Deck, "cards" | "format" | "commander" | "partner">;
}

/** The panel, or what the deck lacks for a simulation. */
export function OpeningSimulationPanel({ deck }: OpeningSimulationPanelProps) {
  const t = useTranslations("deck.openingSimulation");
  const { cards, format, commander, partner } = deck;
  const reading = useMemo(
    () => readLibrary({ cards, format, commander, partner }),
    [cards, format, commander, partner]
  );
  if (reading.kind === "unknown") {
    return (
      <p className={`mt-2 ${TEXT_CLASS}`}>
        {t(`gap.${reading.reason}`, {
          cards: fewestCardsFor(usualTable(format)),
        })}
      </p>
    );
  }
  return <Simulation deck={deck} library={reading.library} />;
}

/** The form, the result and the rules of a deck that can be simulated. */
function Simulation({
  deck,
  library,
}: OpeningSimulationPanelProps & { readonly library: SimulatedLibrary }) {
  const t = useTranslations("deck.openingSimulation");
  const { isRunning, result, run } = useOpeningSimulation();
  return (
    <div className="mt-2 space-y-3">
      <p className={TEXT_CLASS}>
        {t("intro", { games: SIMULATED_GAMES, turns: LAST_SIMULATED_TURN })}
      </p>
      <SeedForm onRun={(seed) => void run(library, seed)} />
      <output className="block text-xs text-[var(--text-primary)]">
        {statusSentence(isRunning, result, t)}
      </output>
      {result !== null && (
        <>
          {!isSameLibrary(result.library, library) && (
            <p className="text-xs text-amber-400">{t("stale")}</p>
          )}
          <OpeningSimulationReport report={result.report} />
        </>
      )}
      <OpeningSimulationRules library={library} deck={deck} />
    </div>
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
  return t("done", {
    games: result.report.games,
    // As text: a seed is copied digit by digit, so it takes no thousands separator.
    seed: String(result.seed),
  });
}

/** The seed, drawn when the panel opens, and the buttons that change it or run with it. */
function SeedForm({ onRun }: { readonly onRun: (seed: number) => void }) {
  const t = useTranslations("deck.openingSimulation");
  const fieldId = useId();
  const hintId = useId();
  const errorId = useId();
  const [text, setText] = useState(() => String(newSeed()));
  const seed = parseSeed(text);
  const isInvalid = seed === null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (seed !== null) onRun(seed);
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={fieldId} className={TEXT_CLASS}>
          {t("seed")}
        </label>
        <input
          id={fieldId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? `${errorId} ${hintId}` : hintId}
          className="w-28 rounded border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
        />
        <Button
          variant="secondary"
          className="px-2 py-1 text-xs [@media(pointer:coarse)]:min-h-11"
          onClick={() => setText(String(newSeed()))}
        >
          {t("newSeed")}
        </Button>
      </div>
      {isInvalid && (
        <p id={errorId} role="alert" className="text-xs text-red-400">
          {t("seedError", { max: MAX_SEED })}
        </p>
      )}
      <p id={hintId} className={TEXT_CLASS}>
        {t("seedHint")}
      </p>
      <Button
        type="submit"
        className="w-full text-xs [@media(pointer:coarse)]:min-h-11"
      >
        {t("run")}
      </Button>
    </form>
  );
}
