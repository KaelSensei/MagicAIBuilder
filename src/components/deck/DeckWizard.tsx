"use client";
/**
 * DeckWizard — 4-step AI-guided Commander deck builder.
 *
 * Step 1: Budget
 * Step 2: Colors
 * Step 3: Strategy / Archetype
 * Step 4: Commander (optional)
 * Step 5: Loading / streaming results
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  X,
  Loader2,
  Sparkles,
  Check,
  Target,
  ListChecks,
  ShieldCheck,
} from "lucide-react";
import {
  autocompleteCardName,
  getCardByNameFuzzy,
} from "@/lib/scryfall/client";
import { logger } from "@/lib/logger";
import { useAIDeckBuild, countCopies } from "@/hooks/useAIDeckBuild";
import { useAiDenialMessage } from "@/hooks/useAiDenialMessage";
import { useLocalizedCardText } from "@/hooks/useLocalizedCardText";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { getListedImageUri } from "@/lib/scryfall/images";
import type { BracketLevel } from "@/lib/deck/types";
import { createDeckPlan } from "@/lib/ai/deck-plan";
import { deckBuildFailureMessageKey } from "@/lib/ai/build-failure";
import { buildStepMessageKey, type BuildStep } from "@/lib/ai/build-step";
import type { BuildRequest } from "@/app/api/ai/build/types";
import type { ShownBuildVerdict } from "@/lib/ai/build-verdict";
import { BuildVerdictPanel } from "./BuildVerdictPanel";
import { CommanderOnlyDeckButton } from "./CommanderOnlyDeckButton";
import { OwnedCommanderPicker } from "./OwnedCommanderPicker";
import { ReproductionLine } from "./ReproductionLine";
import { UnfinishedDeckNotice } from "./UnfinishedDeckNotice";
import { useBuiltDeckSave } from "./use-built-deck-save";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
/** Whether the wizard is open, and what it reports to its page. */
export interface DeckWizardProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** The built deck is saved, under this id. */
  readonly onComplete: (deckId: string) => void;
}

type Budget = null | 50 | 200 | 500;
type ColorKey = "W" | "U" | "B" | "R" | "G" | "C";

const COLORS = [
  { key: "W", labelKey: "colorWhite" },
  { key: "U", labelKey: "colorBlue" },
  { key: "B", labelKey: "colorBlack" },
  { key: "R", labelKey: "colorRed" },
  { key: "G", labelKey: "colorGreen" },
  { key: "C", labelKey: "colorColorless" },
] as const;

const STRATEGIES = [
  { value: "Aggro", emoji: "⚡", labelKey: "stratAggro", subtitleKey: "stratAggroSub" },
  { value: "Control", emoji: "🧠", labelKey: "stratControl", subtitleKey: "stratControlSub" },
  { value: "Combo", emoji: "🔄", labelKey: "stratCombo", subtitleKey: "stratComboSub" },
  { value: "Midrange", emoji: "🤝", labelKey: "stratMidrange", subtitleKey: "stratMidrangeSub" },
  { value: "Tokens", emoji: "🔁", labelKey: "stratTokens", subtitleKey: "stratTokensSub" },
  { value: "Sacrifice", emoji: "💀", labelKey: "stratSacrifice", subtitleKey: "stratSacrificeSub" },
  { value: "Ramp", emoji: "🌿", labelKey: "stratRamp", subtitleKey: "stratRampSub" },
  { value: "Voltron", emoji: "🎯", labelKey: "stratVoltron", subtitleKey: "stratVoltronSub" },
] as const;

const BUDGET_OPTIONS = [
  { value: 50, labelKey: "budgetOption", subtitleKey: "budgetOptionSub" },
  { value: 200, labelKey: "moderateOption", subtitleKey: "moderateOptionSub" },
  { value: 500, labelKey: "competitiveOption", subtitleKey: "competitiveOptionSub" },
  { value: null, labelKey: "noLimitOption", subtitleKey: "noLimitOptionSub" },
] as const;

// ---------------------------------------------------------------------------
// Animation variants
// ---------------------------------------------------------------------------
const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 80 : -80, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -80 : 80, opacity: 0 }),
};

const transition = { duration: 0.28, ease: [0.4, 0, 0.2, 1] as number[] };

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ProgressBar({
  step,
  total,
}: {
  readonly step: number;
  readonly total: number;
}) {
  return (
    <div className="flex gap-1.5 w-full">
      {Array.from({ length: total }, (_, i) => i).map((stepIdx) => (
        <div
          key={`progress-${stepIdx}`}
          className="h-1 flex-1 rounded-full overflow-hidden bg-white/10"
        >
          <motion.div
            className="h-full rounded-full bg-[var(--accent)]"
            initial={false}
            animate={{ width: stepIdx < step ? "100%" : "0%" }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          />
        </div>
      ))}
    </div>
  );
}

// Color symbol button using Scryfall SVG
function ColorButton({
  colorKey,
  label,
  selected,
  onToggle,
}: {
  readonly colorKey: ColorKey;
  readonly label: string;
  readonly selected: boolean;
  readonly onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      className={`
        w-14 h-14 rounded-full flex items-center justify-center transition-all border-2
        ${
          selected
            ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/30 scale-110"
            : "border-white/10 hover:border-white/30 opacity-60 hover:opacity-100"
        }
      `}
      title={label}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://svgs.scryfall.io/card-symbols/${colorKey}.svg`}
        alt=""
        className="w-9 h-9"
        draggable={false}
      />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Step screens
// ---------------------------------------------------------------------------

function StepBudget({
  value,
  onChange,
}: {
  readonly value: Budget | "unset";
  readonly onChange: (v: Budget) => void;
}) {
  const t = useTranslations("deck.wizard");
  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-md mx-auto">
      {BUDGET_OPTIONS.map((opt) => (
        <button
          type="button"
          key={String(opt.value)}
          onClick={() => onChange(opt.value)}
          className={`
            w-full flex items-center justify-between px-5 py-4 rounded-xl border transition-all
            ${
              value === opt.value
                ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--text-primary)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--accent)]/50 hover:bg-[var(--surface-hover)]"
            }
          `}
        >
          <div className="text-left">
            <div className="font-semibold text-base">{t(opt.labelKey)}</div>
            <div className="text-sm opacity-70 mt-0.5">{t(opt.subtitleKey)}</div>
          </div>
          {value === opt.value && (
            <Check className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
          )}
        </button>
      ))}
    </div>
  );
}

function StepColors({
  selected,
  onToggle,
}: {
  readonly selected: ColorKey[];
  readonly onToggle: (c: ColorKey) => void;
}) {
  const t = useTranslations("deck.wizard");
  return (
    <div className="flex flex-wrap justify-center gap-4 max-w-xs mx-auto">
      {COLORS.map((c) => (
        <ColorButton
          key={c.key}
          colorKey={c.key}
          label={t(c.labelKey)}
          selected={selected.includes(c.key)}
          onToggle={() => onToggle(c.key)}
        />
      ))}
    </div>
  );
}

function StepStrategy({
  value,
  onChange,
}: {
  readonly value: string | null;
  readonly onChange: (v: string) => void;
}) {
  const t = useTranslations("deck.wizard");
  return (
    <div className="grid grid-cols-2 gap-3 w-full max-w-md mx-auto">
      {STRATEGIES.map((s) => (
        <button
          type="button"
          key={s.value}
          onClick={() => onChange(s.value)}
          className={`
            flex flex-col items-start px-4 py-3 rounded-xl border transition-all text-left
            ${
              value === s.value
                ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--text-primary)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--accent)]/50 hover:bg-[var(--surface-hover)]"
            }
          `}
        >
          <span className="text-xl mb-1">{s.emoji}</span>
          <span className="font-semibold text-sm">{t(s.labelKey)}</span>
          <span className="text-xs opacity-60 mt-0.5">{t(s.subtitleKey)}</span>
        </button>
      ))}
    </div>
  );
}

// Bracket options — consistent with BracketIndicator colors
const BRACKET_OPTIONS = [
  {
    value: 1 as const,
    labelKey: "bracket1",
    subtitleKey: "bracket1Sub",
    descriptionKey: "bracket1Desc",
    color: "text-green-400",
    border: "border-green-500/40",
    bg: "bg-green-500/10",
  },
  {
    value: 2 as const,
    labelKey: "bracket2",
    subtitleKey: "bracket2Sub",
    descriptionKey: "bracket2Desc",
    color: "text-blue-400",
    border: "border-blue-500/40",
    bg: "bg-blue-500/10",
  },
  {
    value: 3 as const,
    labelKey: "bracket3",
    subtitleKey: "bracket3Sub",
    descriptionKey: "bracket3Desc",
    color: "text-amber-400",
    border: "border-amber-500/40",
    bg: "bg-amber-500/10",
  },
  {
    value: 4 as const,
    labelKey: "bracket4",
    subtitleKey: "bracket4Sub",
    descriptionKey: "bracket4Desc",
    color: "text-red-400",
    border: "border-red-500/40",
    bg: "bg-red-500/10",
  },
  {
    value: 5 as const,
    labelKey: "bracket5",
    subtitleKey: "bracket5Sub",
    descriptionKey: "bracket5Desc",
    color: "text-fuchsia-400",
    border: "border-fuchsia-500/40",
    bg: "bg-fuchsia-500/10",
  },
] as const;

function StepBracket({
  value,
  onChange,
}: {
  readonly value: BracketLevel | null;
  readonly onChange: (v: BracketLevel) => void;
}) {
  const t = useTranslations("deck.wizard");
  return (
    <div className="flex flex-col gap-3 w-full max-w-md mx-auto">
      {BRACKET_OPTIONS.map((opt) => (
        <button
          type="button"
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`
            w-full flex items-center gap-4 px-4 py-3.5 rounded-xl border transition-all text-left
            ${
              value === opt.value
                ? `${opt.border} ${opt.bg}`
                : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border)] hover:bg-[var(--surface-hover)]"
            }
          `}
        >
          <span
            className={`text-2xl font-bold w-8 shrink-0 ${value === opt.value ? opt.color : "text-[var(--text-secondary)]"}`}
          >
            {opt.value}
          </span>
          <div className="flex-1 min-w-0">
            <div
              className={`font-semibold text-sm ${value === opt.value ? opt.color : "text-[var(--text-primary)]"}`}
            >
              {t(opt.labelKey)} — {t(opt.subtitleKey)}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              {t(opt.descriptionKey)}
            </div>
          </div>
          {value === opt.value && (
            <Check className="w-4 h-4 shrink-0 text-[var(--accent-text)]" />
          )}
        </button>
      ))}
    </div>
  );
}

function StepCommander({
  colors,
  commanderName,
  commanderCard,
  onSelect,
  onSkip,
  onComplete,
}: {
  readonly colors: readonly ColorKey[];
  readonly commanderName: string;
  readonly commanderCard: ScryfallCard | null;
  readonly onSelect: (name: string, card: ScryfallCard | null) => void;
  readonly onSkip: () => void;
  readonly onComplete: DeckWizardProps["onComplete"];
}) {
  const t = useTranslations("deck");
  // Display only — the deck is always built from the English commanderName.
  const localizedCommander = useLocalizedCardText(commanderCard);
  const commanderArt = getListedImageUri(commanderCard?.image_uris, "art");
  const [query, setQuery] = useState(commanderName);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync query if parent name changes
  useEffect(() => {
    setQuery(commanderName);
  }, [commanderName]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (val.length < 2) {
      setSuggestions([]);
      return;
    }

    setIsSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const results = await autocompleteCardName(val);
        setSuggestions(results.slice(0, 8));
      } catch {
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);
  };

  const handleSelect = async (name: string) => {
    setQuery(name);
    setSuggestions([]);
    try {
      const card = await getCardByNameFuzzy(name);
      onSelect(name, card);
    } catch {
      onSelect(name, null);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-md mx-auto">
      {/* Search input */}
      <div className="relative w-full">
        <input
          type="text"
          value={query}
          onChange={handleChange}
          // The step's heading asks a question and is not tied to the field,
          // and a placeholder is no name (WCAG 2.2 SC 1.3.1 and 4.1.2).
          aria-label={t("wizard.commanderSearchLabel")}
          placeholder={t("wizard.searchCommander")}
          className="
            w-full px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]
            text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/50
            transition-all
          "
        />
        {isSearching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[var(--text-secondary)]" />
        )}

        {/* Dropdown suggestions */}
        {suggestions.length > 0 && (
          <div className="absolute z-10 mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl overflow-hidden">
            {suggestions.map((name) => (
              <button
                type="button"
                key={name}
                onClick={() => handleSelect(name)}
                className="w-full text-left px-4 py-2.5 text-sm text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      <OwnedCommanderPicker
        colors={colors}
        selectedName={commanderName}
        onSelect={onSelect}
      />

      {/* Selected commander preview */}
      {commanderCard && (
        <div className="flex items-center gap-3 w-full px-4 py-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/5">
          {commanderArt && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={commanderArt}
              alt={localizedCommander?.name ?? commanderCard.name}
              className="w-12 h-12 rounded-lg object-cover"
            />
          )}
          <div>
            <div className="font-semibold text-sm text-[var(--text-primary)]">
              {localizedCommander?.name ?? commanderCard.name}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              {localizedCommander?.typeLine ?? commanderCard.type_line}
            </div>
          </div>
          <Check className="w-4 h-4 text-[var(--accent-text)] ml-auto" />
        </div>
      )}

      {commanderCard && (
        <CommanderOnlyDeckButton
          key={commanderCard.id}
          commander={commanderCard}
          onComplete={onComplete}
        />
      )}

      {/* Skip button */}
      <button
        type="button"
        onClick={onSkip}
        className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2 transition-colors"
      >
        {t("wizard.skipLetAI")}
      </button>
    </div>
  );
}

function StepPlan({ request }: { readonly request: BuildRequest }) {
  const t = useTranslations("deck");
  const plan = createDeckPlan(request);

  return (
    <div className="grid gap-3 w-full max-w-lg mx-auto sm:grid-cols-2">
      <section className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/5 p-4 sm:col-span-2">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
          <Target className="h-4 w-4" />
          {t("wizard.planGameplan")}
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-primary)]">
          {plan.gameplan}
        </p>
      </section>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <Sparkles className="h-4 w-4" />
          {t("wizard.planWinConditions")}
        </div>
        <ul className="space-y-2 text-sm text-[var(--text-primary)]">
          {plan.winConditions.map((condition) => (
            <li key={condition} className="flex gap-2">
              <span className="text-[var(--accent-text)]">•</span>
              <span>{condition}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <ListChecks className="h-4 w-4" />
          {t("wizard.planRoles")}
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
          {plan.roles.map(({ role, target }) => (
            <div
              key={role}
              className="flex justify-between gap-2 text-[var(--text-secondary)]"
            >
              <span>{role}</span>
              <span className="font-medium text-[var(--text-primary)]">
                {target}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:col-span-2">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <ShieldCheck className="h-4 w-4" />
          {t("wizard.planConstraints")}
        </div>
        <div className="flex flex-wrap gap-2">
          {plan.constraints.map((constraint) => (
            <span
              key={constraint}
              className="rounded-full border border-[var(--border)] bg-[var(--bg-primary)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
            >
              {constraint}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loading step (step 5)
// ---------------------------------------------------------------------------
function StepLoading({
  step,
  commander,
  cardCount,
  totalCards,
  isDemoDeck,
  importedCount,
  importTotal,
  error,
}: {
  readonly step: BuildStep | null;
  readonly commander: string | null;
  readonly cardCount: number;
  readonly totalCards: number | null;
  readonly isDemoDeck: boolean;
  readonly importedCount: number;
  readonly importTotal: number;
  readonly error: string | null;
}) {
  const t = useTranslations("deck");
  const isImporting = importTotal > 0;
  const lastMsg = isImporting
    ? t("wizard.addingCards")
    : t(buildStepMessageKey(step));

  // While streaming, measure against what the server said it would send; while
  // importing, against the copies actually being written to the deck.
  const done = isImporting ? importedCount : cardCount;
  const target = isImporting ? importTotal : (totalCards ?? 99);
  const percent = target > 0 ? Math.min((done / target) * 100, 100) : 0;

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-md mx-auto text-center">
      {error ? (
        <>
          <div className="text-4xl">⚠️</div>
          <p className="text-red-400 text-sm">{error}</p>
        </>
      ) : (
        <>
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
          >
            <Sparkles className="w-12 h-12 text-[var(--accent-text)]" />
          </motion.div>

          <div>
            <p className="text-[var(--text-secondary)] text-sm">{lastMsg}</p>
            {commander && (
              <p className="text-[var(--text-primary)] font-semibold mt-1">
                {t("wizard.commanderLabel", { name: commander })}
              </p>
            )}
          </div>

          {isDemoDeck && (
            <p className="text-xs text-amber-400 px-3 py-2 rounded-lg border border-amber-500/30 bg-amber-500/10">
              {t("wizard.demoDeckNotice")}
            </p>
          )}

          {/* Progress bar */}
          <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
            <motion.div
              className="h-full bg-[var(--accent)] rounded-full"
              animate={{ width: `${percent}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            {done > 0
              ? t("wizard.cardProgress", { count: done, total: target })
              : t("wizard.generatingDeck")}
          </p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main wizard
// ---------------------------------------------------------------------------

/**
 * The actions under a failed build or save. "Try saving again" stores the deck already built;
 * "Try again" returns to the plan for a fresh build.
 */
function BuildFailureActions({
  saveFailed,
  onRetrySave,
  onStartOver,
}: {
  readonly saveFailed: boolean;
  readonly onRetrySave: () => void;
  readonly onStartOver: () => void;
}) {
  const t = useTranslations("deck");
  return (
    <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
      {saveFailed && (
        <button
          type="button"
          onClick={onRetrySave}
          className="px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors"
        >
          {t("wizard.trySavingAgain")}
        </button>
      )}
      <button
        type="button"
        onClick={onStartOver}
        className="text-sm text-[var(--accent-text)] hover:underline"
      >
        {t("wizard.tryAgain")}
      </button>
    </div>
  );
}

const TOTAL_WIZARD_STEPS = 6;

export function DeckWizard({ open, onClose, onComplete }: DeckWizardProps) {
  const t = useTranslations("deck");
  const [step, setStep] = useState(1);
  const [dir, setDir] = useState(1); // animation direction

  // Step 1 — Budget
  const [budget, setBudget] = useState<Budget | "unset">("unset");

  // Step 2 — Colors
  const [colors, setColors] = useState<ColorKey[]>([]);

  // Step 3 — Strategy
  const [strategy, setStrategy] = useState<string | null>(null);

  // Step 4 — Bracket (power level)
  const [bracket, setBracket] = useState<BracketLevel | null>(null);

  // Step 5 — Commander
  const [commanderName, setCommanderName] = useState("");
  const [commanderCard, setCommanderCard] = useState<ScryfallCard | null>(null);
  const [commanderSkipped, setCommanderSkipped] = useState(false);

  // Build state
  const [isBuilding, setIsBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [isDemoDeck, setIsDemoDeck] = useState(false);

  const { state: buildState, build, reset: resetBuild } = useAIDeckBuild();
  const describeDenial = useAiDenialMessage();
  const builtDeck = useBuiltDeckSave();
  const {
    correctedDeck,
    passedDeck,
    unfinishedDeck,
    reset: resetSave,
  } = builtDeck;
  const [rejectedVerdict, setRejectedVerdict] =
    useState<Extract<ShownBuildVerdict, { status: "rejected" }> | null>(null);

  // Reset wizard on open
  useEffect(() => {
    if (open) {
      setStep(1);
      setDir(1);
      setBudget("unset");
      setColors([]);
      setStrategy(null);
      setBracket(null);
      setCommanderName("");
      setCommanderCard(null);
      setCommanderSkipped(false);
      setIsBuilding(false);
      setBuildError(null);
      setIsDemoDeck(false);
      resetSave();
      resetBuild();
      setRejectedVerdict(null);
    }
  }, [open, resetBuild, resetSave]);

  const navigate = (next: number) => {
    setDir(next > step ? 1 : -1);
    setStep(next);
  };

  // Can the user proceed from current step?
  const canContinue = useCallback((): boolean => {
    switch (step) {
      case 1:
        return budget !== "unset";
      case 2:
        return colors.length > 0;
      case 3:
        return strategy !== null;
      case 4:
        return bracket !== null;
      case 5:
        return true; // commander is optional
      case 6:
        return true;
      default:
        return false;
    }
  }, [step, budget, colors, strategy, bracket]);

  const toggleColor = (c: ColorKey) => {
    setColors((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  };

  const handleSkipCommander = () => {
    setCommanderName("");
    setCommanderCard(null);
    setCommanderSkipped(true);
    navigate(6);
  };

  const buildRequest = (skipCommander = false): BuildRequest => ({
    budget: budget === "unset" ? null : budget,
    colors,
    strategy: strategy ?? "Midrange",
    bracket: bracket ?? 2,
    commanderName:
      skipCommander || commanderSkipped || !commanderName
        ? null
        : commanderName,
  });

  // A build that threw, or `onComplete` itself. The save step catches its own
  // failures: it holds a deck it could not create and stops on a deck it
  // could not fill (`unfinishedDeck`).
  const reportFailure = (err: unknown) => {
    const message = err instanceof Error ? err.message : "Deck build failed";
    logger.error("Generate error", "DeckWizard", err);
    setBuildError(message);
    setIsBuilding(false);
  };

  const handleGenerateWith = async (skipCommander = false) => {
    if (!strategy) return;
    setIsBuilding(true);
    setBuildError(null);

    try {
      const result = await build(buildRequest(skipCommander));

      // No deck. A refusal or a failure is in the build state, and
      // `loadingError` shows it first; otherwise the build was cancelled.
      if (!result) {
        setBuildError(t("wizard.buildCancelled"));
        return;
      }

      if (result.verdict.status === "rejected") {
        setRejectedVerdict(result.verdict);
        return;
      }

      setIsDemoDeck(result.source === "demo");

      // Stored once, in the creator's locale, with the strategy's label
      // rather than its English id.
      const strategyOption = STRATEGIES.find((s) => s.value === strategy);
      const strategyLabel = strategyOption
        ? t(`wizard.${strategyOption.labelKey}`)
        : strategy;
      // The build result, not `buildState`: this closure captured the
      // render-time snapshot, where the streamed deck is still empty.
      await builtDeck.save({
        name: t("wizard.aiDeckName", { strategy: strategyLabel }),
        result,
      });
    } catch (err) {
      reportFailure(err);
    }
  };

  const retrySave = () => builtDeck.retry().catch(reportFailure);

  const startOver = () => {
    setIsBuilding(false);
    setBuildError(null);
    resetSave();
    resetBuild();
    setRejectedVerdict(null);
  };

  // The server's own text never reaches the player: a failed build gets the
  // sentence of its kind, and a deck the server could not create gets the
  // wizard's message.
  const loadingError = (): string | null => {
    if (buildState.denial) return describeDenial(buildState.denial);
    if (buildState.failure) {
      return t(deckBuildFailureMessageKey(buildState.failure));
    }
    if (builtDeck.saveFailed) return t("wizard.deckNotSaved");
    return buildError;
  };

  // ---------------------------------------------------------------------------
  // Step content
  // ---------------------------------------------------------------------------
  const stepTitles = [
    { title: t("wizard.budgetTitle"), subtitle: t("wizard.budgetSubtitle") },
    { title: t("wizard.colorsTitle"), subtitle: t("wizard.colorsSubtitle") },
    {
      title: t("wizard.strategyTitle"),
      subtitle: t("wizard.strategySubtitle"),
    },
    { title: t("wizard.bracketTitle"), subtitle: t("wizard.bracketSubtitle") },
    {
      title: t("wizard.commanderTitle"),
      subtitle: t("wizard.commanderSubtitle"),
    },
    { title: t("wizard.planTitle"), subtitle: t("wizard.planSubtitle") },
  ];

  const currentTitle = stepTitles[step - 1];

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50" />

        <Dialog.Content
          className="
            fixed inset-0 z-50 flex items-center justify-center p-4
            focus:outline-none
          "
          aria-describedby={undefined}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.2 }}
            className="
              relative w-full max-w-xl bg-[var(--bg-secondary,#1a1a2e)] border border-[var(--border)]
              rounded-2xl shadow-2xl overflow-hidden max-h-[calc(100vh-2rem)]
            "
            style={{ minHeight: 520 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[var(--accent-text)]" />
                <Dialog.Title className="text-sm font-semibold text-[var(--text-secondary)]">
                  {t("wizard.title")}
                </Dialog.Title>
              </div>
              <Dialog.Close
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                aria-label={t("wizard.closeWizard")}
              >
                <X className="w-4 h-4" />
              </Dialog.Close>
            </div>

            {/* Progress bar */}
            {!isBuilding && (
              <div className="px-6 pb-5">
                <ProgressBar step={step} total={TOTAL_WIZARD_STEPS} />
              </div>
            )}

            {/* Body */}
            <div
              className="px-6 pb-8 flex flex-col gap-6 overflow-y-auto"
              style={{ minHeight: 360 }}
            >
              {isBuilding ? (
                /* Loading / streaming step, then an unfinished deck or the card-data corrections */
                <div className="flex flex-col items-center justify-center flex-1 py-8">
                  {unfinishedDeck && (
                    <UnfinishedDeckNotice
                      deck={unfinishedDeck}
                      onOpenDeck={onComplete}
                    />
                  )}
                  {/* A rejected build saved no deck: "Try again" goes back to the plan, answers kept.
                      It names its provider and model as a built deck does (I-02 3.1). */}
                  {rejectedVerdict && (
                    <>
                      <BuildVerdictPanel verdict={rejectedVerdict} />
                      {buildState.reproduction && (
                        <ReproductionLine statement={buildState.reproduction} />
                      )}
                      <BuildFailureActions
                        saveFailed={false}
                        onRetrySave={retrySave}
                        onStartOver={startOver}
                      />
                    </>
                  )}
                  {passedDeck && !rejectedVerdict && (
                    <>
                      <BuildVerdictPanel
                        verdict={{ status: "passed", correctionCount: 0 }}
                        onOpenDeck={() => onComplete(passedDeck.deckId)}
                      />
                      {isDemoDeck && (
                        <p className="text-sm text-center text-[var(--text-secondary)] max-w-md">
                          {t("wizard.demoDeckNotice")}
                        </p>
                      )}
                    </>
                  )}
                  {correctedDeck && (
                    <BuildVerdictPanel
                      verdict={{
                        status: "corrected",
                        correctionCount: correctedDeck.corrections.length,
                        corrections: correctedDeck.corrections,
                      }}
                      onOpenDeck={() => onComplete(correctedDeck.deckId)}
                    />
                  )}
                  {buildState.reproduction && !rejectedVerdict && (
                    <ReproductionLine statement={buildState.reproduction} />
                  )}
                  {!unfinishedDeck &&
                    !correctedDeck &&
                    !passedDeck &&
                    !rejectedVerdict && (
                    <>
                      <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-8">
                        {t("wizard.aiBuilding")}
                      </h2>
                      <StepLoading
                        step={buildState.step}
                        commander={buildState.commander}
                        cardCount={countCopies(buildState.cards)}
                        totalCards={buildState.totalCards}
                        isDemoDeck={isDemoDeck}
                        importedCount={builtDeck.importedCount}
                        importTotal={builtDeck.importTotal}
                        error={loadingError()}
                      />
                      {(buildError || builtDeck.saveFailed) && (
                        <BuildFailureActions
                          saveFailed={builtDeck.saveFailed}
                          onRetrySave={retrySave}
                          onStartOver={startOver}
                        />
                      )}
                    </>
                  )}
                </div>
              ) : (
                /* Step content */
                <AnimatePresence custom={dir} mode="wait">
                  <motion.div
                    key={step}
                    custom={dir}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={transition}
                    className="flex flex-col gap-6"
                  >
                    {/* Step heading */}
                    <div className="text-center">
                      <h2 className="text-2xl font-bold text-[var(--text-primary)]">
                        {currentTitle?.title}
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)] mt-1.5">
                        {currentTitle?.subtitle}
                      </p>
                    </div>

                    {/* Step body */}
                    {step === 1 && (
                      <StepBudget
                        value={budget}
                        onChange={(v) => setBudget(v)}
                      />
                    )}
                    {step === 2 && (
                      <StepColors selected={colors} onToggle={toggleColor} />
                    )}
                    {step === 3 && (
                      <StepStrategy value={strategy} onChange={setStrategy} />
                    )}
                    {step === 4 && (
                      <StepBracket value={bracket} onChange={setBracket} />
                    )}
                    {step === 5 && (
                      <StepCommander
                        colors={colors}
                        commanderName={commanderName}
                        commanderCard={commanderCard}
                        onSelect={(name, card) => {
                          setCommanderName(name);
                          setCommanderCard(card);
                          setCommanderSkipped(false);
                        }}
                        onSkip={handleSkipCommander}
                        onComplete={onComplete}
                      />
                    )}
                    {step === 6 && <StepPlan request={buildRequest()} />}
                  </motion.div>
                </AnimatePresence>
              )}
            </div>

            {/* Footer — navigation */}
            {!isBuilding && (
              <div className="flex items-center justify-between px-6 pb-6">
                {/* Back */}
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => navigate(step - 1)}
                    className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    {t("wizard.back")}
                  </button>
                ) : (
                  <div />
                )}

                {/* Continue / Generate */}
                {step < TOTAL_WIZARD_STEPS ? (
                  <button
                    type="button"
                    onClick={() => navigate(step + 1)}
                    disabled={!canContinue()}
                    className="
                      px-5 py-2.5 rounded-xl text-sm font-semibold transition-all
                      bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white
                      disabled:opacity-40 disabled:cursor-not-allowed
                    "
                  >
                    {t("wizard.continue")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleGenerateWith(false)}
                    disabled={!canContinue()}
                    className="
                      flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all
                      bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white
                      disabled:opacity-40 disabled:cursor-not-allowed
                    "
                  >
                    <Sparkles className="w-4 h-4" />
                    {t("wizard.generateDeck")}
                  </button>
                )}
                {/* Hidden — handleGenerate wired to button above */}
              </div>
            )}
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
