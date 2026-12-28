"use client";
// Fullscreen playtest — phases, life, and the hand / battlefield / graveyard zones
import { useCallback, useEffect, useMemo, useState } from "react";
import { X, RotateCcw, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Deck } from "@/lib/deck/types";
import type {
  BattlefieldCard,
  CardZone,
  LibraryFind,
} from "@/lib/playtest/engine";
import {
  isChoosingBottom,
  maxMulligans,
  mulliganBottomCount,
} from "@/lib/playtest/engine";
import { usePlaytestStore, type PlaytestOptions } from "@/lib/playtest/store";
import { isMultiplayerByDefault } from "@/lib/playtest/free-mulligan";
import { Button } from "@/components/ui/Button";
import { ModalTitle } from "@/components/ui/Modal";
import { MIN_TARGET_SIZE, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { PlaytestDialog } from "@/components/playtest/PlaytestDialog";
import { PhaseTracker } from "@/components/playtest/PhaseTracker";
import { LifeTracker } from "@/components/playtest/LifeTracker";
import { CommanderDamageTally } from "@/components/playtest/CommanderDamageTally";
import { DesignationsPanel } from "@/components/playtest/DesignationsPanel";
import { HandZone } from "@/components/playtest/HandZone";
import { LibraryPicker } from "@/components/playtest/LibraryPicker";
import { KeepDrill } from "@/components/playtest/KeepDrill";
import { BattlefieldZone } from "@/components/playtest/BattlefieldZone";
import { GraveyardZone } from "@/components/playtest/GraveyardZone";
import { CommandZone } from "@/components/playtest/CommandZone";
import { RecordResultBar } from "@/components/playtest/RecordResultBar";
import { PlaytestHistoryPanel } from "@/components/playtest/PlaytestHistoryPanel";
import { BuildRunsNote } from "@/components/playtest/BuildRunsNote";
import {
  PlayedBuildName,
  PlayedBuildNotice,
  type PlayedBuildShown,
} from "@/components/playtest/PlayedBuildName";
import { DrawProgressEvidence } from "@/components/playtest/DrawProgressEvidence";
import { OpeningHandEvidence } from "@/components/playtest/OpeningHandEvidence";
import { DiceRoller } from "@/components/playtest/DiceRoller";
import { PlaytestActionLog } from "@/components/playtest/PlaytestActionLog";
import { PlaytestKeys } from "@/components/playtest/PlaytestKeys";
import {
  SavedVersionName,
  SavedVersionNotice,
} from "@/components/playtest/SavedVersionName";
import { SavedGameOffer } from "@/components/playtest/SavedGameOffer";
import { SaveGameButton } from "@/components/playtest/SaveGame";
import {
  PlayedTableSize,
  TableSizeChoice,
} from "@/components/playtest/TableSize";
import { UndoBar } from "@/components/playtest/UndoBar";
import { TrialCardsPicker } from "@/components/playtest/TrialCardsPicker";
import { useBattlefieldSelection } from "@/components/playtest/useBattlefieldSelection";
import {
  usePlayedGame,
  useSavedGameSlot,
} from "@/components/playtest/usePlayedGame";
import { useCreateToken } from "@/components/playtest/useCreateToken";
import { useRecordBlockedReason } from "@/components/playtest/useRecordBlockedReason";
import { useRememberHandDealt } from "@/components/playtest/useRememberHandDealt";
import { LocalizedDeckTextProvider } from "@/components/card/LocalizedDeckTextContext";
import { analyzeEngineDrawProgress } from "@/lib/playtest/draw-progress-evidence";
import { buildTokenLibrary } from "@/lib/deck/token-library";
import { hasComputedKeepRules } from "@/lib/playtest/keep-rules";
import type { PlayedVersion, SavedGameSlot } from "@/lib/playtest/saved-game";

interface PlaytestModalProps {
  /** The deck to deal: the current one, or a saved version's cards (`savedVersionDeck`). */
  readonly deck: Deck;
  /** The saved version `deck` was built from; left out for the current deck. */
  readonly savedVersion?: PlayedVersion;
  /** The build `deck` is the list of (I-55 7.6); left out for the main build. */
  readonly build?: PlayedBuildShown;
  /** The deck as it is now, when `deck` is a saved version of it. */
  readonly currentDeck?: Deck;
  readonly onClose: () => void;
}

/** Fieldset reset: groups board controls so a pending choice can disable them at once. */
const BOARD_GROUP_CLASS = "m-0 min-w-0 space-y-4 border-0 p-0";

/** The battlefield before a game starts; one array, so the selection's memo holds. */
const NO_PERMANENTS: readonly BattlefieldCard[] = [];

interface PlaytestStartScreenProps {
  readonly deck: Deck;
  readonly savedVersion: PlayedVersion | undefined;
  readonly build: PlayedBuildShown | undefined;
  /** Where the player's saved game is; null for a guest, who has none. */
  readonly slot: SavedGameSlot | null;
  /** While the keep drill takes the place of the choices, which stay as they were. */
  readonly drilling: boolean;
  readonly onDrill: (drilling: boolean) => void;
  readonly onStart: (options: PlaytestOptions) => void;
}

function PlaytestStartScreen({
  deck,
  savedVersion,
  build,
  slot,
  drilling,
  onDrill,
  onStart,
}: PlaytestStartScreenProps) {
  const t = useTranslations("playtest");
  const { format } = deck;
  // Commander, Brawl and Oathbreaker are usually multiplayer. A one-on-one game
  // skips the turn-1 draw (CR 103.8a), gets no free first mulligan outside
  // Brawl (CR 103.5c) and starts Brawl at 25 life (CR 903.12f). The answer
  // lasts one session.
  const [multiplayer, setMultiplayer] = useState(() =>
    isMultiplayerByDefault(format)
  );
  // A new-card trial: main-deck copies to start in the opening hand.
  const [trialCardIds, setTrialCardIds] = useState<readonly string[]>([]);

  if (drilling)
    return (
      <KeepDrill
        deck={deck}
        multiplayer={multiplayer}
        onLeave={() => onDrill(false)}
      />
    );

  return (
    // Centred by its margins, not by its parent: taller than the screen, it then starts at the
    // top and scrolls, so the button that deals the hand stays in reach on a phone.
    <div className="m-auto flex flex-col items-center gap-6">
      {slot && (
        <SavedGameOffer
          key={slot.accountId}
          slot={slot}
          openedVersion={savedVersion}
        />
      )}
      <SavedVersionNotice version={savedVersion} />
      <PlayedBuildNotice build={build} />
      <div className="text-center">
        <p className="text-[var(--text-secondary)] text-sm mb-1">
          {t("start.prompt")}
        </p>
        <p className="text-[var(--text-secondary)] text-xs">
          {t("start.hint")}
        </p>
      </div>
      <TableSizeChoice
        format={format}
        multiplayer={multiplayer}
        onChange={setMultiplayer}
      />
      <TrialCardsPicker
        cards={deck.cards}
        selected={trialCardIds}
        onChange={setTrialCardIds}
      />
      <button
        type="button"
        onClick={() => onStart({ multiplayer, trialCardIds })}
        className="px-8 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium rounded-lg transition-colors text-sm"
      >
        {t("start.action")}
      </button>
      {hasComputedKeepRules(format) && (
        <div className="flex flex-col items-center gap-1 text-center">
          <Button variant="secondary" onClick={() => onDrill(true)}>
            {t("keepDrill.open")}
          </Button>
          <p className="text-xs text-[var(--text-secondary)]">
            {t("keepDrill.openHint")}
          </p>
        </div>
      )}
      {/* Past runs, so the deck's record is in front of you before the next one */}
      <PlaytestHistoryPanel deckId={deck.id} buildId={build?.id} />
      {!build && <BuildRunsNote deckId={deck.id} />}
    </div>
  );
}

export function PlaytestModal({
  deck,
  savedVersion,
  build,
  currentDeck = deck,
  onClose,
}: PlaytestModalProps) {
  const t = useTranslations("playtest");
  const tCommon = useTranslations("common");

  // Fine-grained selectors: the modal re-renders on engine changes only.
  const engine = usePlaytestStore((s) => s.engine);
  const startPlaytest = usePlaytestStore((s) => s.startPlaytest);
  const stopPlaytest = usePlaytestStore((s) => s.stopPlaytest);
  const resetPlaytest = usePlaytestStore((s) => s.resetPlaytest);
  const mulligan = usePlaytestStore((s) => s.mulligan);
  const bottomCards = usePlaytestStore((s) => s.bottomCards);
  const drawCard = usePlaytestStore((s) => s.drawCard);
  const previousPhase = usePlaytestStore((s) => s.previousPhase);
  const nextPhase = usePlaytestStore((s) => s.nextPhase);
  const nextTurn = usePlaytestStore((s) => s.nextTurn);
  const damage = usePlaytestStore((s) => s.damage);
  const heal = usePlaytestStore((s) => s.heal);
  const tap = usePlaytestStore((s) => s.tap);
  const moveToZone = usePlaytestStore((s) => s.moveToZone);
  const addCounter = usePlaytestStore((s) => s.addCounter);
  const createCardCopy = usePlaytestStore((s) => s.createCardCopy);
  const createToken = useCreateToken();
  const rollDie = usePlaytestStore((s) => s.rollDie);
  const addLogEntry = usePlaytestStore((s) => s.addLogEntry);
  const recordMana = usePlaytestStore((s) => s.recordMana);
  const editLogEntry = usePlaytestStore((s) => s.editLogEntry);
  const removeLogEntry = usePlaytestStore((s) => s.removeLogEntry);
  const undo = usePlaytestStore((s) => s.undo);
  const dispatch = usePlaytestStore((s) => s.dispatch);
  const forgetFinishedGame = usePlaytestStore((s) => s.forgetFinishedGame);

  const played = usePlayedGame(deck, savedVersion);
  const slot = useSavedGameSlot(deck.id, build?.id);
  useRememberHandDealt(deck, engine?.hand.length ?? 0);

  const selection = useBattlefieldSelection(
    engine?.battlefield ?? NO_PERMANENTS,
    dispatch
  );
  const { isSelecting, stop: stopSelecting } = selection;
  const [drilling, setDrilling] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const toggleRecord = useCallback(() => setRecordOpen((open) => !open), []);
  // Escape leaves the selection first, then the keep drill or the open result form, before it
  // closes the playtest.
  const leaveInnerStep = useCallback((): boolean => {
    if (isSelecting) {
      stopSelecting();
      return true;
    }
    setDrilling(false);
    setRecordOpen(false);
    return drilling || recordOpen;
  }, [isSelecting, stopSelecting, drilling, recordOpen]);
  const handleRestart = useCallback(() => {
    stopSelecting();
    resetPlaytest();
  }, [stopSelecting, resetPlaytest]);

  // The store outlives the modal, so a stale session would otherwise reappear
  // the next time it opens.
  useEffect(() => stopPlaytest, [stopPlaytest]);

  const handleClose = useCallback(() => {
    stopPlaytest();
    onClose();
  }, [stopPlaytest, onClose]);

  const handleRecorded = useCallback(() => {
    if (slot) forgetFinishedGame(slot);
    handleClose();
  }, [slot, forgetFinishedGame, handleClose]);

  const handleStart = useCallback(
    (options: PlaytestOptions) => startPlaytest(deck, options),
    [deck, startPlaytest]
  );

  const handleMoveFromHand = useCallback(
    (cardId: string, to: "battlefield" | "graveyard") =>
      moveToZone(cardId, "hand", to),
    [moveToZone]
  );

  const handleRemoveFromBattlefield = useCallback(
    (cardId: string) => moveToZone(cardId, "battlefield", "graveyard"),
    [moveToZone]
  );

  const handleRestore = useCallback(
    (cardId: string, from: CardZone, to: CardZone) =>
      moveToZone(cardId, from, to),
    [moveToZone]
  );

  const handleCast = useCallback(
    (cardId: string) => moveToZone(cardId, "command", "battlefield"),
    [moveToZone]
  );

  // While the library search is open the playtest's keys wait (`PlaytestKeys`).
  const [searchingLibrary, setSearchingLibrary] = useState(false);
  const openLibrary = useCallback(() => setSearchingLibrary(true), []);
  const closeLibrary = useCallback(() => setSearchingLibrary(false), []);
  const handlePutFromLibrary = useCallback(
    (find: LibraryFind) => {
      dispatch({ type: "putFromLibrary", ...find });
      closeLibrary();
    },
    [dispatch, closeLibrary]
  );

  // The engine's list is fixed for the game, so the set is rebuilt only on a new deal.
  const commanderIdList = engine?.commanderIds;
  const commanderIds = useMemo(
    () => new Set(commanderIdList ?? []),
    [commanderIdList]
  );

  // A counted mulligan is not finished until the player bottoms its cards
  // (CR 103.5); until then the rest of the board is disabled.
  const choosingBottom = engine !== null && isChoosingBottom(engine);
  const recordBlockedReason = useRecordBlockedReason(
    choosingBottom,
    currentDeck
  );

  // Mulliganing is only meaningful before the game is under way; once a turn has
  // passed or permanents exist, the opening hand is no longer in question.
  const canMulligan =
    engine !== null &&
    !choosingBottom &&
    engine.mulliganCount < maxMulligans(engine) &&
    engine.turn === 1 &&
    engine.battlefield.length === 0 &&
    engine.graveyard.length === 0 &&
    engine.exile.length === 0;

  const cardNames = useMemo(
    () => played.cards.map((card) => card.name),
    [played.cards]
  );

  const drawEvidence = useMemo(
    () => (engine === null ? null : analyzeEngineDrawProgress(engine)),
    [engine]
  );

  // The guide's keep rules model Commander decks only; other formats keep the
  // land-balance hint.
  const keepRules = useMemo(
    () =>
      engine !== null && hasComputedKeepRules(played.format)
        ? { mulligan: engine, bracket: deck.targetBracket }
        : undefined,
    [engine, played.format, deck.targetBracket]
  );

  const requiredTokens = useMemo(
    () => buildTokenLibrary(played.cards),
    [played.cards]
  );

  return (
    <LocalizedDeckTextProvider names={cardNames}>
      <PlaytestDialog onClose={handleClose} onEscape={leaveInnerStep}>
        {/* Header */}
        <div
          data-testid="playtest-header"
          className="flex shrink-0 flex-col gap-3 border-b border-[var(--line)] px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex min-w-0 items-center gap-3">
            <Layers
              className="w-5 h-5 text-[var(--accent-text)] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <ModalTitle className="truncate font-semibold text-[var(--text-primary)]">
                {tCommon("labelValue", { label: t("title"), value: deck.name })}
              </ModalTitle>
              <SavedVersionName version={played.savedVersion} />
              <PlayedBuildName build={build} />
              {engine && (
                <PlayedTableSize format={played.format} engine={engine} />
              )}
            </div>
            {engine && (
              <span className="text-xs px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] whitespace-nowrap">
                {t("turn", { turn: engine.turn })}
                {engine.mulliganCount > 0 &&
                  ` · ${t("mulliganCount", { count: engine.mulliganCount })}`}
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-3 lg:flex-nowrap">
            {engine && (
              <RecordResultBar
                deckId={deck.id}
                turns={engine.turn}
                mulliganCount={engine.mulliganCount}
                cardsSeen={drawEvidence?.cardsSeen ?? 0}
                additionalCardsSeen={drawEvidence?.additionalCardsSeen ?? 0}
                savedVersion={played.savedVersion}
                buildId={build?.id}
                onRecorded={handleRecorded}
                onSkip={handleClose}
                blockedReason={recordBlockedReason}
                open={recordOpen}
                onToggle={toggleRecord}
                away={isSelecting}
              />
            )}
            <PlaytestKeys paused={searchingLibrary} selection={selection} />
            <button
              type="button"
              onClick={handleClose}
              aria-label={t("close")}
              className={cn(
                MIN_TARGET_SIZE,
                TOUCH_MIN_WIDTH,
                "shrink-0 rounded p-1 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              )}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {engine === null ? (
          <div className="flex flex-1 overflow-y-auto p-6">
            <PlaytestStartScreen
              deck={deck}
              savedVersion={savedVersion}
              build={build}
              slot={slot}
              drilling={drilling}
              onDrill={setDrilling}
              onStart={handleStart}
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 md:p-6">
            {/* `grid-cols-1`: a phone's column with no width of its own grows past the window. */}
            <div className="mx-auto max-w-7xl grid grid-cols-1 gap-4 lg:grid-cols-[20rem_1fr]">
              {/* Left rail: turn structure and life */}
              <aside>
                <fieldset
                  disabled={choosingBottom}
                  className={BOARD_GROUP_CLASS}
                >
                  {engine.turn > 1 && <DrawProgressEvidence engine={engine} />}
                  {(canMulligan ||
                    (keepRules !== undefined && choosingBottom)) && (
                    <OpeningHandEvidence
                      hand={engine.hand}
                      keepRules={keepRules}
                    />
                  )}
                  <PhaseTracker
                    turn={engine.turn}
                    phase={engine.phase}
                    onPreviousPhase={previousPhase}
                    onNextPhase={nextPhase}
                    onNextTurn={nextTurn}
                  />
                  <LifeTracker
                    lifeTotal={engine.lifeTotal}
                    lifeHistory={engine.lifeHistory}
                    onDamage={damage}
                    onHeal={heal}
                  />
                  <CommanderDamageTally engine={engine} onDispatch={dispatch} />
                  <DesignationsPanel engine={engine} onDispatch={dispatch} />
                </fieldset>
              </aside>

              {/* Board */}
              <div className="space-y-4">
                <fieldset
                  disabled={choosingBottom}
                  className={BOARD_GROUP_CLASS}
                >
                  {commanderIds.size > 0 && (
                    <CommandZone
                      cards={engine.commandZone}
                      onCast={handleCast}
                    />
                  )}
                  <DiceRoller rolls={engine.diceRolls} onRoll={rollDie} />
                  <BattlefieldZone
                    battlefield={engine.battlefield}
                    selection={selection}
                    onTap={tap}
                    onAddCounter={addCounter}
                    onCreateCopy={createCardCopy}
                    requiredTokens={requiredTokens}
                    onCreateToken={createToken}
                    onRemove={handleRemoveFromBattlefield}
                  />
                </fieldset>
                <HandZone
                  hand={engine.hand}
                  libraryCount={engine.library.length}
                  onDrawCard={drawCard}
                  onSearchLibrary={openLibrary}
                  onMoveCard={handleMoveFromHand}
                  bottomChoice={
                    choosingBottom
                      ? {
                          count: engine.cardsToBottom,
                          onConfirm: bottomCards,
                          onUndo: engine.history.length > 0 ? undo : undefined,
                        }
                      : undefined
                  }
                />
                <fieldset
                  disabled={choosingBottom}
                  className={BOARD_GROUP_CLASS}
                >
                  <GraveyardZone
                    graveyard={engine.graveyard}
                    exile={engine.exile}
                    onRestore={handleRestore}
                    commanderIds={commanderIds}
                  />
                  <PlaytestActionLog
                    deckName={deck.name}
                    entries={engine.actionLog}
                    onAdd={addLogEntry}
                    onRecordMana={recordMana}
                    onEdit={editLogEntry}
                    onRemove={removeLogEntry}
                  />
                </fieldset>

                {/* Session controls */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={mulligan}
                    disabled={!canMulligan}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--line)] text-sm font-medium text-[var(--text-secondary)] transition-all hover:border-[var(--accent)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:border-[var(--line)] disabled:text-[var(--text-secondary)] disabled:cursor-not-allowed disabled:hover:bg-transparent"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    {t("mulligan")}
                    {canMulligan && (
                      <span className="text-xs opacity-60">
                        {t("mulliganHint", {
                          bottom: mulliganBottomCount({
                            mulliganCount: engine.mulliganCount + 1,
                            firstMulliganFree: engine.firstMulliganFree,
                          }),
                        })}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleRestart}
                    className="min-h-6 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                  >
                    {t("restart")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        <UndoBar
          isBuild={build !== undefined}
          saveButton={slot && <SaveGameButton slot={slot} played={played} />}
        />
        {engine !== null && searchingLibrary && (
          <LibraryPicker
            library={engine.library}
            onPut={handlePutFromLibrary}
            onClose={closeLibrary}
          />
        )}
      </PlaytestDialog>
    </LocalizedDeckTextProvider>
  );
}
