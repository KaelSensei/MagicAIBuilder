"use client";
// Advanced search filters — color (OR/AND/EXACT), lands, colorless, CMC modes,
// price range, subtype, keyword, power/toughness, interaction type, Collection only, presets
import { useCallback, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { SelectedMark } from "@/components/ui/SelectedMark";
import { cn } from "@/components/ui/utils";
import { inputCls, NumInput, TabButton } from "./SearchFilterControls";
import { manaSymbolSvgUrl } from "@/lib/scryfall/constants";
import type {
  CmcMode,
  ColorMode,
  InteractionType,
  SearchFilters,
} from "@/lib/scryfall/search-types";

// These tables live at module scope, where useTranslations cannot run, so they
// carry catalog keys and are resolved at render time.
const WUBRG_COLORS = ["W", "U", "B", "R", "G"] as const;

const COLOR_MODE_OPTIONS: readonly {
  readonly value: ColorMode;
  readonly labelKey: string;
  readonly titleKey: string;
}[] = [
  { value: "or", labelKey: "colorMode.orLabel", titleKey: "colorMode.orTitle" },
  { value: "and", labelKey: "colorMode.andLabel", titleKey: "colorMode.andTitle" },
  {
    value: "exact",
    labelKey: "colorMode.exactLabel",
    titleKey: "colorMode.exactTitle",
  },
];

const CMC_MODES: readonly { readonly value: CmcMode; readonly labelKey: string }[] = [
  { value: "range", labelKey: "cmcMode.range" },
  { value: "exact", labelKey: "cmcMode.exact" },
  { value: "min", labelKey: "cmcMode.min" },
  { value: "max", labelKey: "cmcMode.max" },
];

const INTERACTION_OPTIONS: readonly {
  readonly value: InteractionType | "";
  readonly labelKey: string;
}[] = [
  { value: "", labelKey: "interaction.none" },
  { value: "removal", labelKey: "interaction.removal" },
  { value: "counterspell", labelKey: "interaction.counterspell" },
  { value: "wipe", labelKey: "interaction.wipe" },
  { value: "tutor", labelKey: "interaction.tutor" },
  { value: "draw", labelKey: "interaction.draw" },
  { value: "ramp", labelKey: "interaction.ramp" },
];

/** localStorage key for saved filter presets */
const PRESETS_STORAGE_KEY = "magicaibuilder:filter-presets";

interface FilterPreset {
  name: string;
  filters: SearchFilters;
}

function loadPresets(): FilterPreset[] {
  if (globalThis.window === undefined) return [];
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as FilterPreset[]) : [];
  } catch {
    return [];
  }
}

function persistPresets(presets: FilterPreset[]): void {
  localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
}

export interface SearchFiltersProps {
  readonly filters: SearchFilters;
  readonly onChange: (filters: SearchFilters) => void;
  readonly className?: string;
}

export function SearchFilters({
  filters,
  onChange,
  className,
}: SearchFiltersProps) {
  const t = useTranslations("search");
  const tf = useTranslations("search.filters");

  const [presets, setPresets] = useState<FilterPreset[]>(loadPresets);
  const [presetName, setPresetName] = useState("");
  // Ids that tie the visible Type and Role words to their fields as labels.
  const subtypeId = useId();
  const roleId = useId();

  const showPowerToughness = filters.types.some(
    (t) => t.toLowerCase() === "creature"
  );

  const toggleColor = (code: string) => {
    const next = filters.colors.includes(code)
      ? filters.colors.filter((c) => c !== code)
      : [...filters.colors, code];
    onChange({ ...filters, colors: next, colorlessFilter: false });
  };

  const toggleColorless = () => {
    const next = !filters.colorlessFilter;
    onChange({
      ...filters,
      colorlessFilter: next,
      colors: next ? [] : filters.colors,
    });
  };

  const toggleLands = () =>
    onChange({ ...filters, landFilter: !filters.landFilter });

  const handleSavePreset = useCallback(() => {
    const name = presetName.trim();
    if (!name) return;
    const updated: FilterPreset[] = [
      ...presets.filter((p) => p.name !== name),
      { name, filters },
    ];
    setPresets(updated);
    persistPresets(updated);
    setPresetName("");
  }, [presetName, presets, filters]);

  const handleLoadPreset = useCallback(
    (name: string) => {
      const found = presets.find((p) => p.name === name);
      if (found) onChange(found.filters);
    },
    [presets, onChange]
  );

  return (
    <div className={cn("space-y-3 p-3", className)}>
      {/* ── Colors ──
          Each colour, Colorless and Land is a toggle button: the name stays the same and
          aria-pressed carries the state, as the WAI-ARIA APG toggle button asks:
          https://www.w3.org/WAI/ARIA/apg/patterns/button/ (read 2026-11-12). A check shows
          the same state to the eye, whatever colours it tells apart (I-49 requirement 2.6). */}
      <div>
        <p className="text-xs text-[var(--text-secondary)] mb-1.5">
          {tf("colors")}
        </p>
        <div className="flex gap-1.5 items-center flex-wrap">
          {WUBRG_COLORS.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={filters.colors.includes(code)}
              title={t(`colors.${code}`)}
              onClick={() => toggleColor(code)}
              className={cn(
                "relative w-8 h-8 rounded-full transition-all border-2 flex items-center justify-center",
                filters.colors.includes(code)
                  ? "border-[var(--accent)] scale-110"
                  : "border-transparent opacity-60 hover:opacity-100"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={manaSymbolSvgUrl(code)}
                alt={t(`colors.${code}`)}
                width={22}
                height={22}
                className="w-[22px] h-[22px]"
              />
              {filters.colors.includes(code) && <SelectedMark />}
            </button>
          ))}

          {/* Colorless (c:c) — truly colorless, mutually exclusive with WUBRG */}
          <button
            type="button"
            aria-pressed={filters.colorlessFilter}
            title={tf("colorless")}
            onClick={toggleColorless}
            className={cn(
              "relative w-8 h-8 rounded-full transition-all border-2 flex items-center justify-center",
              filters.colorlessFilter
                ? "border-[var(--accent)] scale-110"
                : "border-transparent opacity-60 hover:opacity-100"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={manaSymbolSvgUrl("C")}
              alt={tf("colorlessAlt")}
              width={22}
              height={22}
              className="w-[22px] h-[22px]"
            />
            {filters.colorlessFilter && <SelectedMark />}
          </button>

          {/* Lands toggle — t:land, composable with color filter */}
          <button
            type="button"
            aria-pressed={filters.landFilter}
            title={tf("landsTitle")}
            onClick={toggleLands}
            className={cn(
              "flex items-center gap-1 px-2 h-8 rounded transition-all border-2 text-xs font-medium",
              filters.landFilter
                ? "border-[var(--accent)] text-[var(--accent-text)]"
                : "border-[var(--line)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            {filters.landFilter && (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {tf("lands")}
          </button>
        </div>

        {/*
         * AND / OR / EXACT color-mode toggle.
         * Only shown when 2+ colors selected — single-color has no meaningful distinction.
         */}
        {filters.colors.length >= 2 && (
          <div className="mt-2 flex gap-1 items-center">
            <span className="text-xs text-[var(--text-secondary)] mr-1">
              {tf("match")}
            </span>
            {COLOR_MODE_OPTIONS.map((opt) => (
              <TabButton
                key={opt.value}
                active={filters.colorMode === opt.value}
                title={t(opt.titleKey)}
                onClick={() => onChange({ ...filters, colorMode: opt.value })}
              >
                {t(opt.labelKey)}
              </TabButton>
            ))}
          </div>
        )}
      </div>

      {/* ── CMC ── */}
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <p className="text-xs text-[var(--text-secondary)]">
            {tf("cmc")}
          </p>
          <div className="flex gap-0.5">
            {CMC_MODES.map((m) => (
              <TabButton
                key={m.value}
                active={filters.cmcMode === m.value}
                onClick={() =>
                  onChange({
                    ...filters,
                    cmcMode: m.value,
                    cmcMin: null,
                    cmcMax: null,
                    cmcExact: null,
                  })
                }
              >
                {t(m.labelKey)}
              </TabButton>
            ))}
          </div>
        </div>
        {filters.cmcMode === "exact" && (
          <NumInput
            label={tf("fieldLabels.cmcExact")}
            value={filters.cmcExact}
            onChange={(v) => onChange({ ...filters, cmcExact: v })}
            placeholder={tf("cmcExample")}
            max={20}
            className="w-20"
          />
        )}
        {filters.cmcMode === "min" && (
          <NumInput
            label={tf("fieldLabels.cmcMin")}
            value={filters.cmcMin}
            onChange={(v) => onChange({ ...filters, cmcMin: v })}
            placeholder={tf("atLeast")}
            max={20}
            className="w-20"
          />
        )}
        {filters.cmcMode === "max" && (
          <NumInput
            label={tf("fieldLabels.cmcMax")}
            value={filters.cmcMax}
            onChange={(v) => onChange({ ...filters, cmcMax: v })}
            placeholder={tf("atMost")}
            max={20}
            className="w-20"
          />
        )}
        {filters.cmcMode === "range" && (
          <div className="flex gap-2 items-center">
            <NumInput
              label={tf("fieldLabels.cmcMin")}
              value={filters.cmcMin}
              onChange={(v) => onChange({ ...filters, cmcMin: v })}
              placeholder={tf("min")}
              max={20}
              className="w-16"
            />
            <span className="text-[var(--text-secondary)] text-xs">—</span>
            <NumInput
              label={tf("fieldLabels.cmcMax")}
              value={filters.cmcMax}
              onChange={(v) => onChange({ ...filters, cmcMax: v })}
              placeholder={tf("max")}
              max={20}
              className="w-16"
            />
          </div>
        )}
      </div>

      {/* ── Price ── */}
      <div className="flex gap-2 items-center">
        <p className="text-xs text-[var(--text-secondary)] w-10 shrink-0">
          {tf("priceUsd")}
        </p>
        <NumInput
          label={tf("fieldLabels.priceMin")}
          value={filters.priceMin}
          onChange={(v) => onChange({ ...filters, priceMin: v })}
          placeholder={tf("minPrice")}
          className="w-20"
        />
        <span className="text-[var(--text-secondary)] text-xs">—</span>
        <NumInput
          label={tf("fieldLabels.priceMax")}
          value={filters.priceMax}
          onChange={(v) => onChange({ ...filters, priceMax: v })}
          placeholder={tf("maxPrice")}
          className="w-20"
        />
      </div>

      {/* ── Subtype ── */}
      <div className="flex gap-2 items-center">
        <label
          htmlFor={subtypeId}
          className="text-xs text-[var(--text-secondary)] w-10 shrink-0"
        >
          {tf("type")}
        </label>
        <input
          id={subtypeId}
          type="text"
          value={filters.subtype}
          onChange={(e) => onChange({ ...filters, subtype: e.target.value })}
          placeholder={tf("subtypeExample")}
          className={cn(inputCls, "flex-1")}
        />
      </div>

      {/* ── Keyword ability ── */}
      <div className="flex gap-2 items-center">
        <p className="text-xs text-[var(--text-secondary)] w-10 shrink-0">
          {tf("keyword")}
        </p>
        <input
          type="text"
          aria-label={tf("fieldLabels.keyword")}
          value={filters.keyword}
          onChange={(e) => onChange({ ...filters, keyword: e.target.value })}
          placeholder={tf("keywordExample")}
          className={cn(inputCls, "flex-1")}
        />
      </div>

      {/* ── Power / Toughness — only when Creature type is active ── */}
      {showPowerToughness && (
        <>
          <div className="flex gap-2 items-center">
            <p className="text-xs text-[var(--text-secondary)] w-10 shrink-0">
              {tf("power")}
            </p>
            <NumInput
              label={tf("fieldLabels.powerMin")}
              value={filters.powerMin}
              onChange={(v) => onChange({ ...filters, powerMin: v })}
              placeholder={tf("min")}
              className="w-16"
            />
            <span className="text-[var(--text-secondary)] text-xs">—</span>
            <NumInput
              label={tf("fieldLabels.powerMax")}
              value={filters.powerMax}
              onChange={(v) => onChange({ ...filters, powerMax: v })}
              placeholder={tf("max")}
              className="w-16"
            />
          </div>
          <div className="flex gap-2 items-center">
            <p className="text-xs text-[var(--text-secondary)] w-10 shrink-0">
              {tf("toughness")}
            </p>
            <NumInput
              label={tf("fieldLabels.toughnessMin")}
              value={filters.toughnessMin}
              onChange={(v) => onChange({ ...filters, toughnessMin: v })}
              placeholder={tf("min")}
              className="w-16"
            />
            <span className="text-[var(--text-secondary)] text-xs">—</span>
            <NumInput
              label={tf("fieldLabels.toughnessMax")}
              value={filters.toughnessMax}
              onChange={(v) => onChange({ ...filters, toughnessMax: v })}
              placeholder={tf("max")}
              className="w-16"
            />
          </div>
        </>
      )}

      {/* ── Interaction archetype ── */}
      <div className="flex gap-2 items-center">
        <label
          htmlFor={roleId}
          className="text-xs text-[var(--text-secondary)] w-10 shrink-0"
        >
          {tf("role")}
        </label>
        <select
          id={roleId}
          value={filters.interactionType ?? ""}
          onChange={(e) =>
            onChange({
              ...filters,
              interactionType: (e.target.value as InteractionType) || null,
            })
          }
          className={cn(inputCls, "flex-1")}
        >
          {INTERACTION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {t(opt.labelKey)}
            </option>
          ))}
        </select>
      </div>

      {/* ── Collection only ──
          Shown to every player, even a guest or an empty collection: a preset can turn it on,
          and the results then explain why nothing is listed. The name stays the same and
          aria-pressed carries the state, as the WAI-ARIA APG toggle button asks:
          https://www.w3.org/WAI/ARIA/apg/patterns/button/ */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          aria-pressed={filters.collectionOnly === true}
          onClick={() =>
            onChange({ ...filters, collectionOnly: !filters.collectionOnly })
          }
          className={cn(
            "flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border transition-colors",
            filters.collectionOnly
              ? "border-[var(--tone-success)] text-[var(--tone-success)] bg-[var(--tone-success-fill)]"
              : "border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--tone-success-border)]"
          )}
        >
          {filters.collectionOnly && (
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {tf("collectionOnly")}
        </button>
      </div>

      {/* ── Filter presets ── */}
      <div className="pt-1 space-y-2 border-t border-[var(--line)]">
        <p className="text-xs text-[var(--text-secondary)]">
          {tf("presets")}
        </p>
        <div className="flex gap-1.5">
          <input
            type="text"
            aria-label={tf("fieldLabels.presetName")}
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSavePreset();
            }}
            placeholder={tf("presetNamePlaceholder")}
            className={cn(inputCls, "flex-1")}
          />
          <button
            type="button"
            onClick={handleSavePreset}
            disabled={!presetName.trim()}
            className="text-xs px-2 py-1 rounded border border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--border)] hover:text-[var(--accent-text)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {tf("savePreset")}
          </button>
        </div>
        {presets.length > 0 && (
          <select
            aria-label={tf("fieldLabels.savedPresets")}
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                handleLoadPreset(e.target.value);
                e.target.value = "";
              }
            }}
            className={cn(inputCls, "w-full")}
          >
            <option value="" disabled>
              {tf("loadPreset")}
            </option>
            {presets.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}
SearchFilters.displayName = "SearchFilters";
