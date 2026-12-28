"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Download, RefreshCw } from "lucide-react";
import { z } from "zod";
import { formatAcquisitionCsv } from "@/lib/collection/acquisition-csv";
import { summarizeAcquisitionPlan } from "@/lib/collection/acquisition-plan-summary";
import { downloadTextFile } from "@/lib/download-text-file";
import { formatUsdPrice } from "@/i18n/number-format";
import { EmptyState } from "@/components/help/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { fieldShellClassName } from "@/components/ui/Input";
import { cn } from "@/components/ui/utils";
import { BuildReasons, buildReasonsSchema } from "./BuildReasons";
import { DeckBuilderLink } from "./DeckBuilderLink";
import { DeferredPlanGroup } from "./DeferredPlanGroup";

// The two deferred fields default to "nothing deferred" so a response from a server
// deployed before them still reads as the plan it was: every copy bought now.
const planSchema = z.object({
  deckCount: z.number().int().nonnegative(),
  decks: z.array(z.object({ id: z.string(), name: z.string() })),
  items: z.array(z.object({
    scryfallId: z.string(),
    name: z.string(),
    requiredQuantity: z.number().int().nonnegative(),
    ownedQuantity: z.number().int().nonnegative(),
    acquireQuantity: z.number().int().nonnegative(),
    deferredQuantity: z.number().int().nonnegative().default(0),
    price: z.number().nonnegative().nullable(),
    decks: z.array(z.object({
      id: z.string(),
      name: z.string(),
      quantity: z.number().int().positive(),
      builds: buildReasonsSchema,
    })),
    deferred: z.array(z.object({
      id: z.string(),
      name: z.string(),
      mode: z.enum(["proxy_now", "buy_later"]),
      quantity: z.number().int().positive(),
    })).default([]),
  })),
});

type Plan = z.infer<typeof planSchema>;
type PlanState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | { readonly status: "ready"; readonly plan: Plan };

/** Read-only, on-demand view of copies still needed across the player's decks. */
export function AcquisitionPlanPanel() {
  const t = useTranslations("collection.acquisitionPlan");
  const tHelp = useTranslations("help");
  const usage = useTranslations("collection.usage");
  const quickAdd = useTranslations("collection.quickAdd");
  const actions = useTranslations("collection.actions");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedDeckId, setSelectedDeckId] = useState("");
  const [deckOptions, setDeckOptions] = useState<Plan["decks"]>([]);
  const [state, setState] = useState<PlanState>({ status: "loading" });

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    setState({ status: "loading" });

    async function loadPlan() {
      try {
        const url = selectedDeckId
          ? `/api/collection/acquisition-plan?deckId=${encodeURIComponent(selectedDeckId)}`
          : "/api/collection/acquisition-plan";
        const response = await fetch(url, {
          signal,
        });
        if (!response.ok) throw new Error("Acquisition plan request failed");
        const parsed = planSchema.safeParse(await response.json());
        if (!parsed.success) throw new Error("Invalid acquisition plan response");
        if (!controller.signal.aborted) {
          setDeckOptions(parsed.data.decks);
          setState({ status: "ready", plan: parsed.data });
        }
      } catch {
        if (!controller.signal.aborted) setState({ status: "error" });
      }
    }

    void loadPlan();
    return () => controller.abort();
  }, [open, refreshKey, selectedDeckId]);

  const allItems = state.status === "ready" ? state.plan.items : [];
  // Totals, the list and the CSV read the buy-now copies only; deferred copies are listed apart.
  const {
    buyNow: items,
    deferred,
    missingCount,
    unpricedCount,
    knownCost,
    deferredCount,
  } = summarizeAcquisitionPlan(allItems);

  const exportCsv = () => {
    const csv = formatAcquisitionCsv(items.map((item) => ({
      scryfallId: item.scryfallId,
      name: item.name,
      quantity: item.acquireQuantity,
      price: item.price,
      deckAllocations: item.decks.map((deck) => ({
        name: deck.name,
        quantity: deck.quantity,
      })),
    })));
    downloadTextFile(csv, "acquisition-plan.csv", "text/csv;charset=utf-8;");
  };

  return (
    <section className="border-t border-[var(--line)]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="collection-acquisition-plan"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full [@media(pointer:coarse)]:min-h-11 items-center gap-2 py-3 text-left text-sm font-semibold text-[var(--text-primary)] underline-offset-4 hover:underline"
      >
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        {t("title")}
      </button>
      {open && (
        <div id="collection-acquisition-plan" className="pb-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <p className="max-w-2xl text-xs text-[var(--text-secondary)]">{t("description")}</p>
            <div className="flex shrink-0 items-center gap-4">
              {state.status === "ready" && items.length > 0 && (
                <button
                  type="button"
                  onClick={exportCsv}
                  aria-label={`${t("title")} CSV`}
                  className="inline-flex [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 text-xs text-[var(--accent-text)] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  {actions("csv")}
                </button>
              )}
              <button
                type="button"
                onClick={() => setRefreshKey((value) => value + 1)}
                className="inline-flex [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 text-xs text-[var(--accent-text)] hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {state.status === "error" ? t("retry") : t("refresh")}
              </button>
            </div>
          </div>
          {deckOptions.length > 1 && (
            <label className="mb-3 inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              {t("deckFilterLabel")}
              <select
                value={selectedDeckId}
                onChange={(event) => setSelectedDeckId(event.target.value)}
                className={cn(fieldShellClassName, "min-w-36 [@media(pointer:coarse)]:min-h-11 px-3 py-1.5 text-xs")}
              >
                <option value="">{t("allDecks")}</option>
                {deckOptions.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
              </select>
            </label>
          )}
          {state.status === "loading" && <output className="block text-sm text-[var(--text-secondary)]">{t("loading")}</output>}
          {state.status === "error" && <ErrorLine className="text-sm">{t("error")}</ErrorLine>}
          {state.status === "ready" && state.plan.deckCount === 0 && (
            <EmptyState
              action={
                <ButtonLink href="/decks" variant="secondary">
                  {tHelp("myDecks")}
                </ButtonLink>
              }
              help="cards-you-own"
            >
              {t("noDecks")}
            </EmptyState>
          )}
          {state.status === "ready" && state.plan.deckCount > 0 && allItems.length === 0 && (
            <p className="text-sm text-[var(--text-secondary)]">{t("complete")}</p>
          )}
          {/* Copies are missing but every one is deferred: say so, or only the Deferred group shows. */}
          {state.status === "ready" && items.length === 0 && deferred.length > 0 && (
            <p className="mb-3 text-sm text-[var(--text-secondary)]">{t("nothingToBuyNow")}</p>
          )}
          {state.status === "ready" && items.length > 0 && (
            <>
              <p className="mb-3 text-sm font-medium text-[var(--text-primary)]">
                {t("summary", { count: missingCount, decks: state.plan.deckCount, cost: knownCost === null ? "—" : formatUsdPrice(locale, knownCost) })}
              </p>
              {unpricedCount > 0 && items.length > 1 && (
                <p className="mb-3 text-xs text-[var(--text-secondary)]">{t("unpriced", { count: unpricedCount })}</p>
              )}
              <ul className="max-h-80 divide-y divide-[var(--line)] overflow-y-auto">
                {items.map((item) => (
                  <li key={item.scryfallId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-primary)]">{item.name}</p>
                      {item.ownedQuantity > 0 && (
                        <p className="text-xs text-[var(--text-secondary)]">
                          {quickAdd("owned", { count: item.ownedQuantity })}
                        </p>
                      )}
                      {item.decks.length > 1 && (
                        <p className="text-xs text-[var(--text-secondary)]">
                          {t("requiredAcrossDecks", {
                            count: item.requiredQuantity,
                            decks: item.decks.length,
                          })}
                        </p>
                      )}
                      <p className="text-xs text-[var(--text-secondary)]">
                        {item.decks.map((deck, index) => (
                          <span key={deck.id}>
                            {index > 0 && " · "}
                            <DeckBuilderLink deckId={deck.id}>{deck.name}</DeckBuilderLink>
                            <span className="ml-1">{usage("copies", { count: deck.quantity })}</span>
                            <BuildReasons builds={deck.builds} />
                          </span>
                        ))}
                      </p>
                    </div>
                    <div className="ml-auto shrink-0 text-right">
                      <p className="text-[var(--accent-text)]">{t("toAcquire", { count: item.acquireQuantity })}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {item.price === null
                          ? t("unpriced", { count: item.acquireQuantity })
                          : formatUsdPrice(locale, item.price * item.acquireQuantity)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          <DeferredPlanGroup items={deferred} copyCount={deferredCount} />
        </div>
      )}
    </section>
  );
}
