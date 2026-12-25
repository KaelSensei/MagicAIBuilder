"use client";
/**
 * The rules the opening simulation plays by, and why the panels beside it show other figures
 * (I-21 requirements 2.4 and 3.2).
 *
 * Deck analysis (ui). Two lists of plain sentences, with the deck's own numbers and cards in them;
 * every constant comes from the module that applies it, so the text cannot drift from the games.
 * Not responsible for: the rules themselves (`lib/playtest/opening-simulation/`), or the keep
 * rule's sentences (`OpeningSimulationKeepRule`).
 *
 * @module components/deck/OpeningSimulationRules
 */
import { useId, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  countLibrary,
  type DrawOddsTarget,
} from "@/lib/deck/draw-odds-library";
import type { Deck } from "@/lib/deck/types";
import {
  LANDS_KEPT_FIRST,
  type KeepPolicy,
} from "@/lib/playtest/opening-simulation/keep-policy";
import type { SimulatedLibrary } from "@/lib/playtest/opening-simulation/simulated-library";
import { OpeningSimulationKeepRule } from "./OpeningSimulationKeepRule";

/** The question whose land count Draw odds shows. */
const LANDS: DrawOddsTarget = { kind: "lands" };

interface OpeningSimulationRulesProps {
  readonly library: SimulatedLibrary;
  /** The keep rule chosen */
  readonly policy: KeepPolicy;
  /** The deck the panels beside this one read */
  readonly deck: Pick<Deck, "cards" | "format">;
}

/** The two lists, shown before the first run as well as after it. */
export function OpeningSimulationRules({
  library,
  policy,
  deck,
}: OpeningSimulationRulesProps) {
  return (
    <>
      <Assumptions library={library} policy={policy} />
      <Differences library={library} deck={deck} />
    </>
  );
}

/** A titled list of sentences. */
function Notes({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="border-t border-[var(--line)] pt-3"
    >
      <h4
        id={headingId}
        className="mb-1 text-xs font-medium text-[var(--text-primary)]"
      >
        {title}
      </h4>
      <ul className="list-disc space-y-1 pl-4 text-xs leading-snug text-[var(--text-secondary)]">
        {children}
      </ul>
    </section>
  );
}

/** What the games assume: the mulligan rule, the draws, the lands and what is left out. */
function Assumptions({
  library,
  policy,
}: Pick<OpeningSimulationRulesProps, "library" | "policy">) {
  const t = useTranslations("deck");
  const format = useFormatter();
  const { spellsThatCanBeLands, landsWithoutKnownColour } = library;
  const listed = (names: readonly string[]) =>
    format.list(names, { type: "conjunction" });
  return (
    <Notes title={t("openingSimulation.assumptions.title")}>
      <OpeningSimulationKeepRule
        policy={policy}
        firstMulliganFree={library.firstMulliganFree}
      />
      <li>
        {t("openingSimulation.assumptions.mulligan", {
          free: String(library.firstMulliganFree),
        })}
      </li>
      <li>
        {t("openingSimulation.assumptions.bottom", { lands: LANDS_KEPT_FIRST })}
      </li>
      <li>{t("drawOdds.drawRule", { table: library.table })}</li>
      <li>
        {t("openingSimulation.assumptions.lands", {
          lands: library.lands,
          cards: library.cards.length,
        })}
      </li>
      <li>{t("openingSimulation.assumptions.colours")}</li>
      {spellsThatCanBeLands.length > 0 && (
        <li>
          {t("openingSimulation.assumptions.spellLands", {
            names: listed(spellsThatCanBeLands),
          })}
        </li>
      )}
      {landsWithoutKnownColour.length > 0 && (
        <li>
          {t("openingSimulation.assumptions.opponentLands", {
            names: listed(landsWithoutKnownColour),
          })}
        </li>
      )}
      <li>{t("openingSimulation.assumptions.opponent")}</li>
    </Notes>
  );
}

/** Why Draw odds, Turn 1 Playability and the Mana base check show other figures. */
function Differences({
  library,
  deck,
}: Pick<OpeningSimulationRulesProps, "library" | "deck">) {
  const t = useTranslations("deck.openingSimulation.differences");
  const drawOdds = countLibrary(deck, LANDS).matching;
  return (
    <Notes title={t("title")}>
      <li>{t("exact")}</li>
      {drawOdds !== library.lands && (
        <li>{t("landCount", { drawOdds, lands: library.lands })}</li>
      )}
      {/* Karsten's tables cover 99-card decks: the check has no targets elsewhere (I-58, 1.1). */}
      {deck.format === "commander" && <li>{t("manaBase")}</li>}
    </Notes>
  );
}
