"use client";
/**
 * The keep drill on the playtest's start screen: a hand, the player's call, then the guide's
 * verdict (I-07, US-07-119 and US-07-120).
 *
 * Playtest (ui), in the playtest's own chunk. The hand is drawn without any advice until the
 * player has called it. Not responsible for the deal, the verdict or the score
 * (`lib/playtest/keep-drill.ts`).
 *
 * @module playtest/KeepDrill
 */
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useLocalizeDeckCard } from "@/components/card/LocalizedDeckTextContext";
import { KeepDrillResult } from "@/components/playtest/KeepDrillResult";
import { OpeningHandEvidence } from "@/components/playtest/OpeningHandEvidence";
import { PlaytestCardImage } from "@/components/playtest/PlaytestCardImage";
import { takeFocus } from "@/components/playtest/take-focus";
import { useRememberHandDealt } from "@/components/playtest/useRememberHandDealt";
import { Button } from "@/components/ui/Button";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { defaultPlaytestDeps } from "@/lib/playtest/engine";
import {
  answerDrillHand,
  drillMulligans,
  isNextMulliganFree,
  nextDrillHand,
  nextDrillStage,
  startKeepDrill,
  type DrillAnswer,
  type DrillCall,
  type KeepDrill as Drill,
} from "@/lib/playtest/keep-drill";

interface KeepDrillProps {
  /** The deck whose hands are dealt. */
  readonly deck: Deck;
  /** The table size chosen on the start screen: it decides what the first mulligan costs. */
  readonly multiplayer: boolean;
  /** Goes back to the start screen. */
  readonly onLeave: () => void;
}

/** One drill, from its first hand to its result. */
export function KeepDrill({ deck, multiplayer, onLeave }: KeepDrillProps) {
  const t = useTranslations("playtest.keepDrill");
  const start = () =>
    startKeepDrill(deck, defaultPlaytestDeps, { multiplayer });
  const [drill, setDrill] = useState(start);
  const [ended, setEnded] = useState(false);
  useRememberHandDealt(deck, drill?.hand.length ?? 0);

  if (drill === null) {
    return (
      <div className="m-auto max-w-md space-y-4 text-center">
        <p ref={takeFocus} tabIndex={-1}>
          {t("tooFewCards")}
        </p>
        <Button variant="secondary" onClick={onLeave}>
          {t("leave")}
        </Button>
      </div>
    );
  }
  if (ended) {
    return (
      <KeepDrillResult
        score={drill.score}
        onAgain={() => {
          setDrill(start());
          setEnded(false);
        }}
        onLeave={onLeave}
      />
    );
  }
  const isFirstCall = drill.number === 1 && drill.answer === null;
  return (
    <DrillTable drill={drill} onChange={setDrill}>
      <Button
        variant="ghost"
        onClick={isFirstCall ? onLeave : () => setEnded(true)}
      >
        {t(isFirstCall ? "leave" : "finish")}
      </Button>
    </DrillTable>
  );
}

/** The hand on the table, and what the player can do with it. */
function DrillTable({
  drill,
  onChange,
  children,
}: {
  readonly drill: Drill;
  readonly onChange: (drill: Drill) => void;
  /** The way out of the drill, after the hand's own buttons. */
  readonly children: ReactNode;
}) {
  const t = useTranslations("playtest.keepDrill");
  const { answer, number, stage } = drill;
  return (
    <div className="m-auto w-full max-w-3xl space-y-4">
      <h3 key={number} ref={takeFocus} tabIndex={-1} className="font-semibold">
        {t("heading", { number, stage })}
      </h3>
      <DrillHand hand={drill.hand} />
      {answer === null ? (
        <CallButtons
          isMulliganFree={isNextMulliganFree(drill)}
          onCall={(call) => onChange(answerDrillHand(drill, call))}
        />
      ) : (
        <Verdict drill={drill} answer={answer} />
      )}
      <div className="flex flex-wrap items-center gap-3">
        {answer !== null && (
          <Button
            onClick={() => onChange(nextDrillHand(drill, defaultPlaytestDeps))}
          >
            {t(
              nextDrillStage(drill) === "freeSeven" ? "takeFreeSeven" : "next"
            )}
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}

/** The seven cards, face up. */
function DrillHand({ hand }: { readonly hand: readonly DeckCard[] }) {
  const t = useTranslations("playtest.keepDrill");
  const localize = useLocalizeDeckCard();
  return (
    <ul
      aria-label={t("cards")}
      className="grid grid-cols-4 gap-2 sm:grid-cols-7"
    >
      {hand.map((card) => {
        const { name, imageUri } = localize(card);
        return (
          <li key={card.id} className="min-w-0">
            <PlaytestCardImage src={imageUri} alt="" className="rounded-md" />
            <p className="mt-1 line-clamp-2 text-center text-xs text-[var(--text-secondary)] [overflow-wrap:anywhere]">
              {name}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Keep or mulligan, side by side with the same weight: neither is the expected answer. */
function CallButtons({
  isMulliganFree,
  onCall,
}: {
  /** Whether a mulligan on this hand costs no card. */
  readonly isMulliganFree: boolean;
  readonly onCall: (call: DrillCall) => void;
}) {
  const t = useTranslations("playtest.keepDrill");
  return (
    <div className="space-y-3">
      <p>{t("question", { mulligan: isMulliganFree ? "free" : "counted" })}</p>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={() => onCall("keep")}>
          {t("keep")}
        </Button>
        <Button variant="secondary" onClick={() => onCall("mulligan")}>
          {t("mulligan")}
        </Button>
      </div>
    </div>
  );
}

/** How the call compares with the guide, then the guide's advice on this hand. */
function Verdict({
  drill,
  answer,
}: {
  readonly drill: Drill;
  readonly answer: DrillAnswer;
}) {
  const t = useTranslations("playtest.keepDrill");
  return (
    <div className="space-y-3">
      <p ref={takeFocus} tabIndex={-1} className="font-medium">
        {t(`outcome.${answer.outcome}`, { call: answer.call })}
      </p>
      <OpeningHandEvidence
        hand={drill.hand}
        keepRules={{
          mulligan: drillMulligans(drill),
          bracket: drill.bracket,
        }}
      />
    </div>
  );
}
