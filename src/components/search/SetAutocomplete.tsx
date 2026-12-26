"use client";
// Set code autocomplete for "By Set" search mode
// Loads Scryfall's sets through the client, in their turn in the runtime's
// Scryfall queue: during a 429 block the request is refused unsent, and the
// field shows the same load failure as a network error.
import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Search, X, Loader2 } from "lucide-react";
import { getAllSets } from "@/lib/scryfall/client";
import type { ScryfallSet } from "@/lib/scryfall/types";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { focusWithinRingClassName } from "@/components/ui/focus";

// Set types that are relevant for Commander deck building
const COMMANDER_SET_TYPES = new Set([
  "core",
  "expansion",
  "masters",
  "commander",
  "draft_innovation",
  "funny",
  "starter",
  "box",
  "promo",
  "memorabilia",
  "reprint",
  "masterpiece",
]);

// Cache the sets in memory to avoid re-fetching
let setsCache: ScryfallSet[] | null = null;
let setsCacheTime = 0;
const CACHE_TTL = 1000 * 60 * 60; // 1 hour

async function fetchAllSets(): Promise<ScryfallSet[]> {
  const now = Date.now();
  if (setsCache && now - setsCacheTime < CACHE_TTL) {
    return setsCache;
  }

  // Filter to sets that have cards and are relevant for Commander
  const sets = (await getAllSets())
    .filter((s) => s.card_count > 0 && COMMANDER_SET_TYPES.has(s.set_type))
    .sort((a, b) => {
      // Sort by release date descending (newest first)
      const dateA = a.released_at ?? "";
      const dateB = b.released_at ?? "";
      return dateB.localeCompare(dateA);
    });

  setsCache = sets;
  setsCacheTime = now;
  return sets;
}

/** The set the search is limited to, and its changes. */
export interface SetAutocompleteProps {
  readonly value: string;
  readonly onChange: (code: string, name: string) => void;
  readonly onClear: () => void;
}

export function SetAutocomplete({
  value,
  onChange,
  onClear,
}: SetAutocompleteProps) {
  const t = useTranslations("search");
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [allSets, setAllSets] = useState<ScryfallSet[]>([]);
  const [loading, setLoading] = useState(false);
  // A flag rather than a message: the copy belongs in the catalog, not in state.
  const [hasError, setHasError] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Load sets on first open
  const loadSets = useCallback(async () => {
    if (allSets.length > 0) return;
    setLoading(true);
    setHasError(false);
    try {
      const sets = await fetchAllSets();
      setAllSets(sets);
    } catch {
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, [allSets.length]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered =
    input.length > 0
      ? allSets
          .filter(
            (s) =>
              s.name.toLowerCase().includes(input.toLowerCase()) ||
              s.code.toLowerCase().includes(input.toLowerCase())
          )
          .slice(0, 12)
      : allSets.slice(0, 12);

  const selectedSet = allSets.find((s) => s.code === value);

  if (value) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--accent)] bg-[var(--surface)]">
        <span className="text-xs font-mono text-[var(--accent-text)] uppercase">
          {value}
        </span>
        <span className="flex-1 text-sm text-[var(--text-primary)] truncate">
          {selectedSet?.name ?? value}
        </span>
        <button
          type="button"
          onClick={onClear}
          aria-label={t("clearSet")}
          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <div className={`flex items-center rounded-lg border border-[var(--line)] bg-[var(--surface)] focus-within:border-[var(--focus-ring)] transition-colors ${focusWithinRingClassName}`}>
        <span className="pl-3 text-[var(--text-secondary)]">
          <Search className="w-4 h-4" />
        </span>
        <input
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            void loadSets();
          }}
          // No room for a visible label, and a placeholder is not one
          // (WCAG 2.2 SC 1.3.1, 4.1.2): the field names itself.
          aria-label={t("setFieldLabel")}
          placeholder={t("setPlaceholder")}
          className="flex-1 bg-transparent px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none"
        />
        {loading && (
          <span className="pr-3 text-[var(--text-secondary)]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          </span>
        )}
      </div>
      {open && (
        <div className="absolute top-full mt-1 left-0 right-0 bg-[var(--surface)] border border-[var(--line)] rounded-lg shadow-lg z-20 overflow-hidden">
          {loading && (
            <div className="px-3 py-3 text-sm text-[var(--text-secondary)] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {t("loadingSets")}
            </div>
          )}
          {hasError && (
            <ErrorLine className="px-3 py-3 text-sm">
              {t("setsLoadFailed")}
            </ErrorLine>
          )}
          {!loading &&
            !hasError &&
            filtered.length === 0 &&
            input.length > 0 && (
              <div className="px-3 py-3 text-sm text-[var(--text-secondary)]">
                {t("noSetsFound", { query: input })}
              </div>
            )}
          {!loading && !hasError && filtered.length > 0 && (
            <div className="max-h-64 overflow-y-auto">
              {filtered.map((s) => (
                <button
                  type="button"
                  key={s.code}
                  onClick={() => {
                    onChange(s.code, s.name);
                    setInput("");
                    setOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-[var(--surface-hover)] text-left transition-colors"
                >
                  <span className="text-xs font-mono text-[var(--accent-text)] uppercase w-10 shrink-0">
                    {s.code}
                  </span>
                  <span className="flex-1 text-sm text-[var(--text-primary)] truncate">
                    {s.name}
                  </span>
                  {s.released_at && (
                    <span className="text-xs text-[var(--text-secondary)] shrink-0">
                      {s.released_at.slice(0, 4)}
                    </span>
                  )}
                </button>
              ))}
              {input.length === 0 && allSets.length > 12 && (
                <div className="px-3 py-2 text-xs text-[var(--text-secondary)] border-t border-[var(--line)]">
                  {t("setsAvailable", { count: allSets.length })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
