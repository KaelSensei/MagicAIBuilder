"use client";
// AI-powered deck suggestions panel — with archetype selector, budget filter, timestamps, ignore
import {
  Sparkles,
  Loader2,
  AlertCircle,
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
  Clock,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import { ROW_ICON_BUTTON_SIZE_CLASS } from "@/components/card/row-icon-button";
import type { AISuggestionResult } from "@/hooks/useAISuggestions";
import type { AiCallRefusal } from "@/lib/ai/usage/refusal";
import { AiRefusalNotice } from "./AiRefusalNotice";
import { ARCHETYPES } from "@/lib/ai/archetypes";
import type { Archetype } from "@/lib/ai/archetypes";
import type { DeckBrief } from "@/lib/ai/deck-brief";
import { AIDeckBriefFields } from "./AIDeckBriefFields";
import { SuggestionEvidenceDetails } from "./SuggestionEvidenceDetails";
import { ModelReasoning } from "./ModelReasoning";
import { RecommendationProvenance } from "@/modules/meta-insights/ui/RecommendationProvenance";
import { SuggestionAlternatives } from "./SuggestionAlternatives";
import { ExternalRecommendationFreshness } from "@/modules/meta-insights/ui/ExternalRecommendationFreshness";
import { DeckQuestionControls } from "./DeckQuestionControls";
import type { DeckQuestion } from "@/lib/ai/deck-question";
import type { DeckCard } from "@/lib/deck/types";
import { SuggestionImpactPreview } from "./SuggestionImpactPreview";
import { BlockedSuggestions } from "./BlockedSuggestions";
import { ReproductionLine } from "./ReproductionLine";
import {
  reproductionStatement,
  type ReproductionStatement,
} from "@/lib/ai/reproduction-statement";
import {
  buildSuggestionDiff,
  filterSuggestionsByPriority,
  getSuggestionLegality,
  toggleSuggestionSelection,
  type SuggestionPriorityFilter,
} from "@/lib/ai/suggestion-review";

const UNSTATED_REPRODUCTION: ReproductionStatement = {
  kind: "unstated",
  missing: "model",
};

const BUDGET_OPTIONS: readonly (number | null)[] = [null, 1, 5, 10, 25];

/**
 * The round button at the end of a suggestion or removal row (Ignore, Add,
 * Cut): the deck editor's row icon-button box, 24 px and 32 px on a touch
 * screen (I-04 accessibility bundle 5, WCAG 2.2 SC 2.5.8), drawn round.
 */
const ROW_BUTTON_CLASS = cn(
  ROW_ICON_BUTTON_SIZE_CLASS,
  "rounded-full transition-all"
);

/** A suggestion's Ignore button: quiet until hovered. */
const IGNORE_BUTTON_CLASS = cn(
  ROW_BUTTON_CLASS,
  "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
);

/** A row's Add or Cut button: filled, its background telling whether the card is picked. */
const PICK_BUTTON_CLASS = cn(ROW_BUTTON_CLASS, "text-white");

interface AISuggestionsPanelProps {
  readonly result: AISuggestionResult | null;
  readonly isLoading: boolean;
  /**
   * Why the last request failed, for diagnostics only. It may hold a raw HTTP
   * status or a browser message, so the player reads the localized
   * `ai.loadFailed` instead (I-39).
   */
  readonly error: string | null;
  /** Why the analysis was refused before a model ran; shown instead of `error`. */
  readonly denial?: AiCallRefusal | null;
  readonly onAnalyze: () => void;
  readonly onAddCard: (cardName: string) => void;
  readonly onRemoveCard: (cardName: string) => void;
  readonly disabled?: boolean;
  // Enhanced props
  readonly detectedArchetype?: Archetype | null;
  readonly archetypeOverride?: Archetype | null;
  readonly onArchetypeChange?: (archetype: Archetype | null) => void;
  readonly budgetPerCard?: number | null;
  readonly onBudgetPerCardChange?: (budget: number | null) => void;
  readonly analysedAt?: Date | null;
  readonly ignoredSuggestions?: ReadonlySet<string>;
  readonly onIgnoreSuggestion?: (name: string) => void;
  readonly onClearIgnored?: () => void;
  readonly currentCardNames?: readonly string[];
  readonly currentCards?: readonly DeckCard[];
  readonly brief?: DeckBrief;
  readonly onBriefChange?: (brief: DeckBrief) => void;
  readonly onAskQuestion?: (question: DeckQuestion) => void;
}

const PRIORITY_COLORS = {
  high: "text-red-400",
  medium: "text-amber-400",
  low: "text-[var(--text-secondary)]",
};

function providerLabel(provider: AISuggestionResult["provider"]): string {
  if (provider === "openai") return "OpenAI";
  if (provider === "anthropic") return "Anthropic";
  return "MagicAIBuilder demo";
}

export function AISuggestionsPanel({
  result,
  isLoading,
  error,
  denial = null,
  onAnalyze,
  onAddCard,
  onRemoveCard,
  disabled = false,
  detectedArchetype,
  archetypeOverride,
  onArchetypeChange,
  budgetPerCard,
  onBudgetPerCardChange,
  analysedAt,
  ignoredSuggestions,
  onIgnoreSuggestion,
  onClearIgnored,
  currentCardNames = [],
  currentCards = [],
  brief,
  onBriefChange,
  onAskQuestion,
}: AISuggestionsPanelProps) {
  const t = useTranslations("deck");
  const format = useFormatter();
  const [expanded, setExpanded] = useState(true);
  const [addedCards, setAddedCards] = useState<Set<string>>(new Set());
  const [removedCards, setRemovedCards] = useState<Set<string>>(new Set());
  const [priorityFilter, setPriorityFilter] =
    useState<SuggestionPriorityFilter>("all");
  const [showIgnored, setShowIgnored] = useState(false);

  const handleAdd = (name: string) => {
    setAddedCards((current) => toggleSuggestionSelection(current, name));
  };
  const handleRemove = (name: string) => {
    setRemovedCards((current) => toggleSuggestionSelection(current, name));
  };
  const handleIgnore = (name: string) => {
    onIgnoreSuggestion?.(name);
  };

  const ignoredCount = ignoredSuggestions?.size ?? 0;
  const effectiveArchetype = archetypeOverride ?? detectedArchetype;

  const filteredSuggestions = useMemo(
    () =>
      filterSuggestionsByPriority(
        (result?.suggestions ?? []).filter(
          (suggestion) =>
            showIgnored || !ignoredSuggestions?.has(suggestion.name)
        ),
        priorityFilter
      ),
    [ignoredSuggestions, priorityFilter, result?.suggestions, showIgnored]
  );
  const blockedSuggestions = useMemo(
    () =>
      filteredSuggestions.filter(
        (suggestion) =>
          getSuggestionLegality(suggestion.evidence).status === "blocked"
      ),
    [filteredSuggestions]
  );
  const visibleSuggestions = useMemo(
    () =>
      filteredSuggestions.filter(
        (suggestion) =>
          getSuggestionLegality(suggestion.evidence).status !== "blocked"
      ),
    [filteredSuggestions]
  );
  const pendingDiff = useMemo(
    () =>
      buildSuggestionDiff(
        currentCardNames,
        [...addedCards],
        (result?.removals ?? []).filter((removal) =>
          removedCards.has(removal.name)
        )
      ),
    [addedCards, currentCardNames, removedCards, result?.removals]
  );
  const selectedAdditions = useMemo(() => {
    const selectedNames = new Set(pendingDiff.additions);
    return (result?.suggestions ?? []).filter((suggestion) =>
      selectedNames.has(suggestion.name)
    );
  }, [pendingDiff.additions, result?.suggestions]);
  const applyPendingChanges = () => {
    for (const name of pendingDiff.additions) onAddCard(name);
    for (const name of pendingDiff.removals) onRemoveCard(name);
    setAddedCards(new Set());
    setRemovedCards(new Set());
  };
  const hasSuggestions = visibleSuggestions.length > 0;
  const hasRemovals = (result?.removals?.length ?? 0) > 0;

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-[var(--surface-hover)] transition-colors"
      >
        <Sparkles className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
        <span className="text-sm font-medium text-[var(--text-primary)] flex-1 text-left">
          {t("ai.title")}
        </span>
        {effectiveArchetype && !isLoading && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent)]/15 text-[var(--accent-text)] font-medium">
            {effectiveArchetype}
          </span>
        )}
        {result && !isLoading && (
          <span className="text-xs text-[var(--text-secondary)]">
            {result.suggestions.length > 0 && `+${result.suggestions.length}`}
            {result.removals.length > 0 && ` −${result.removals.length}`}
          </span>
        )}
        {isLoading && (
          <Loader2 className="w-3.5 h-3.5 text-[var(--accent-text)] animate-spin" />
        )}
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-3">
              {/* Archetype selector */}
              {onArchetypeChange && (
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-semibold">
                    {t("ai.archetype")}{" "}
                    {detectedArchetype && archetypeOverride === null && (
                      <span className="normal-case font-normal opacity-70">
                        {t("ai.detected", { archetype: detectedArchetype })}
                      </span>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {ARCHETYPES.map((arch) => (
                      <button
                        type="button"
                        key={arch}
                        onClick={() =>
                          onArchetypeChange(
                            archetypeOverride === arch ? null : arch
                          )
                        }
                        className={cn(
                          "text-[10px] px-2 py-0.5 rounded-full border transition-colors",
                          archetypeOverride === arch ||
                            (!archetypeOverride && detectedArchetype === arch)
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent-text)]"
                            : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                        )}
                      >
                        {arch}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Budget per card selector */}
              {onBudgetPerCardChange && (
                <div className="flex items-center gap-2">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-semibold shrink-0">
                    {t("ai.budgetPerCard")}
                  </p>
                  <div className="flex gap-1 flex-wrap">
                    {BUDGET_OPTIONS.map((value) => (
                      <button
                        type="button"
                        key={value ?? "no-limit"}
                        onClick={() => onBudgetPerCardChange(value)}
                        className={cn(
                          "text-[10px] px-2 py-0.5 rounded-full border transition-colors",
                          budgetPerCard === value
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent-text)]"
                            : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                        )}
                      >
                        {value === null
                          ? t("ai.noLimit")
                          : `< ${format.number(value, { style: "currency", currency: "USD" })}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {brief && onBriefChange && (
                <AIDeckBriefFields value={brief} onChange={onBriefChange} />
              )}

              {/* Analyze button + timestamp */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={onAnalyze}
                  disabled={isLoading || disabled}
                  className={cn(
                    "w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all",
                    isLoading || disabled
                      ? "bg-[var(--border)] text-[var(--text-secondary)] cursor-not-allowed"
                      : "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white"
                  )}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {t("ai.analyzing")}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      {result ? t("ai.reAnalyze") : t("ai.analyzeDeck")}
                    </>
                  )}
                </button>
                {analysedAt && !isLoading && (
                  <>
                    <p className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)] justify-center">
                      <Clock className="w-2.5 h-2.5" />
                      {t("ai.analysedAgo", {
                        time: (() => {
                          const secs = Math.floor(
                            (Date.now() - analysedAt.getTime()) / 1000
                          );
                          if (secs < 60) return t("ai.timeJustNow");
                          return t("ai.timeMinAgo", {
                            mins: Math.floor(secs / 60),
                          });
                        })(),
                      })}
                    </p>
                    {result && (
                      <ExternalRecommendationFreshness
                        source={providerLabel(result.provider)}
                        observedAt={analysedAt}
                        sampleSize={currentCardNames.length}
                      />
                    )}
                  </>
                )}
              </div>

              {onAskQuestion && (
                <DeckQuestionControls
                  cardNames={currentCardNames}
                  cards={currentCards}
                  disabled={isLoading || disabled}
                  onAsk={onAskQuestion}
                />
              )}

              {disabled && !result && (
                <p className="text-xs text-[var(--text-secondary)] text-center">
                  {t("ai.addCommanderHint")}
                </p>
              )}

              {denial && <AiRefusalNotice refusal={denial} />}

              {error && !denial && (
                <div className="flex items-start gap-2 text-red-400 text-xs p-2 bg-red-500/10 rounded-lg">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{t("ai.loadFailed")}</span>
                  <button
                    type="button"
                    onClick={onAnalyze}
                    className="ml-auto shrink-0 underline hover:no-underline"
                  >
                    {t("ai.retry")}
                  </button>
                </div>
              )}

              {result?.analysis && (
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed border-l-2 border-[var(--accent)] pl-2">
                  {result.analysis}
                </p>
              )}

              {isLoading && !hasSuggestions && !result?.analysis && (
                <div className="space-y-1.5">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-12 rounded-lg bg-[var(--border)] animate-pulse"
                      style={{ opacity: 1 - i * 0.2 }}
                    />
                  ))}
                </div>
              )}

              {/* Suggestions */}
              <BlockedSuggestions suggestions={blockedSuggestions} />
              {hasSuggestions && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-semibold">
                      {t("ai.cardsToAdd")}
                    </p>
                    {ignoredCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowIgnored((v) => !v);
                        }}
                        className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
                      >
                        {showIgnored
                          ? t("ai.hideIgnored")
                          : t("ai.ignored", { count: ignoredCount })}
                      </button>
                    )}
                  </div>
                  <fieldset
                    className="flex gap-1"
                    aria-label="Suggestion priority"
                  >
                    {(["all", "high", "medium", "low"] as const).map(
                      (priority) => (
                        <button
                          key={priority}
                          type="button"
                          onClick={() => setPriorityFilter(priority)}
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] transition-colors",
                            priorityFilter === priority
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent-text)]"
                              : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                          )}
                        >
                          {priority === "all"
                            ? t("ai.priorityAll")
                            : t(
                                `ai.priority${priority.charAt(0).toUpperCase()}${priority.slice(1)}`
                              )}
                        </button>
                      )
                    )}
                  </fieldset>
                  <div className="space-y-1.5">
                    <AnimatePresence initial={false}>
                      {visibleSuggestions.map((s) => {
                        const isIgnored = ignoredSuggestions?.has(s.name);
                        return (
                          <motion.div
                            key={s.name}
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: isIgnored ? 0.4 : 1, y: 0 }}
                            transition={{ duration: 0.15 }}
                            className="flex items-start gap-2 p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                                  {s.name}
                                </span>
                                <span
                                  className={cn(
                                    "text-[10px] font-medium shrink-0",
                                    PRIORITY_COLORS[s.priority]
                                  )}
                                >
                                  {t(
                                    `ai.priority${s.priority.charAt(0).toUpperCase()}${s.priority.slice(1)}`
                                  )}
                                </span>
                              </div>
                              <RecommendationProvenance kind="ai" />
                              <ModelReasoning
                                text={s.reason}
                                className="text-[11px] text-[var(--text-secondary)] leading-tight"
                              />
                              {s.evidence && (
                                <SuggestionEvidenceDetails
                                  evidence={s.evidence}
                                />
                              )}
                              {s.alternatives && (
                                <SuggestionAlternatives
                                  alternatives={s.alternatives}
                                  addedCards={addedCards}
                                  onAdd={handleAdd}
                                />
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {!isIgnored && onIgnoreSuggestion && (
                                <button
                                  type="button"
                                  onClick={() => handleIgnore(s.name)}
                                  className={IGNORE_BUTTON_CLASS}
                                  title={t("ai.ignoreSuggestion")}
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleAdd(s.name)}
                                className={cn(
                                  PICK_BUTTON_CLASS,
                                  addedCards.has(s.name)
                                    ? "bg-green-600 cursor-default"
                                    : "bg-[var(--accent)] hover:bg-[var(--accent-hover)]"
                                )}
                                title={
                                  addedCards.has(s.name)
                                    ? t("ai.deselectCard", { name: s.name })
                                    : t("ai.addCard", { name: s.name })
                                }
                              >
                                {addedCards.has(s.name) ? (
                                  <span className="text-xs">✓</span>
                                ) : (
                                  <Plus className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                  {ignoredCount > 0 && !showIgnored && onClearIgnored && (
                    <button
                      type="button"
                      onClick={onClearIgnored}
                      className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
                    >
                      {t("ai.clearIgnored", { count: ignoredCount })}
                    </button>
                  )}
                </div>
              )}

              {(pendingDiff.additions.length > 0 ||
                pendingDiff.removals.length > 0) && (
                <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-2 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                    {t("ai.changePreview")}: {t("ai.cardsToAdd")} +
                    {pendingDiff.additions.length} · {t("ai.cardsToCut")} -
                    {pendingDiff.removals.length}
                  </p>
                  <div className="flex flex-wrap gap-1 text-[11px] text-[var(--text-secondary)]">
                    {pendingDiff.additions.map((name) => (
                      <span
                        key={`add-${name}`}
                        className="rounded bg-green-500/15 px-1.5 py-0.5"
                      >
                        + {name}
                      </span>
                    ))}
                    {pendingDiff.removals.map((name) => (
                      <span
                        key={`remove-${name}`}
                        className="rounded bg-red-500/15 px-1.5 py-0.5"
                      >
                        − {name}
                      </span>
                    ))}
                  </div>
                  <SuggestionImpactPreview
                    currentCards={currentCards}
                    additions={selectedAdditions}
                    removals={pendingDiff.removals}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={applyPendingChanges}
                      className="rounded bg-[var(--accent)] px-2 py-1 text-xs text-white hover:bg-[var(--accent-hover)]"
                    >
                      {t("ai.applyChanges")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddedCards(new Set());
                        setRemovedCards(new Set());
                      }}
                      className="rounded px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                    >
                      {t("ai.clearSelection")}
                    </button>
                  </div>
                </div>
              )}

              {/* Removals */}
              {hasRemovals && (
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-semibold">
                    {t("ai.cardsToCut")}
                  </p>
                  <div className="space-y-1.5">
                    <AnimatePresence initial={false}>
                      {result!.removals.map((r) => (
                        <motion.div
                          key={r.name}
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.15 }}
                          className="flex items-start gap-2 p-2 rounded-lg bg-[var(--background)] border border-red-500/20"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {r.name}
                              </span>
                            </div>
                            <ModelReasoning
                              text={r.reason}
                              className="text-[11px] text-[var(--text-secondary)] leading-tight"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemove(r.name)}
                            className={cn(
                              PICK_BUTTON_CLASS,
                              removedCards.has(r.name)
                                ? "bg-[var(--border)] cursor-default"
                                : "bg-red-500 hover:bg-red-600"
                            )}
                            title={
                              removedCards.has(r.name)
                                ? t("ai.deselectCard", { name: r.name })
                                : t("ai.removeCard", { name: r.name })
                            }
                          >
                            {removedCards.has(r.name) ? (
                              <span className="text-xs">✓</span>
                            ) : (
                              <Minus className="w-3 h-3" />
                            )}
                          </button>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* The done event names the call: until it arrives, there is nothing to state. */}
              {result && !isLoading && (
                <ReproductionLine
                  statement={
                    result.reproduction
                      ? reproductionStatement(result.reproduction)
                      : UNSTATED_REPRODUCTION
                  }
                />
              )}
              {result && (
                <p className="text-[10px] text-[var(--text-secondary)] text-center">
                  {result.provider === "mock"
                    ? t("ai.poweredByMock")
                    : t("ai.poweredBy", { provider: result.provider })}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
