"use client";

/**
 * The card-package library: lists public or owned packages, previews one
 * against the open deck, and applies the cards the player keeps, then says
 * how many were added.
 *
 * @module components/deck/CardPackageLibrary
 */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  offersPrintingRule,
  parseApplyAnswer,
  parsePreviewAnswer,
  type ApplyAnswer,
  type PreviewCardAnswer,
} from "@/lib/community/card-package-answers";
import {
  copiedPrintingsOf,
  copiedPrintingsRefusalOf,
  type CopiedPrintingsChoice as PrintingsChoice,
  type CopiedPrintingsRefusal,
  type CopiedPrintingsSummary,
} from "@/lib/deck/copied-printings";
import { STATUS_TEXT_CLASS, StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { HiddenNotice } from "@/components/community/HiddenNotice";
import { ReportButton } from "@/components/community/ReportButton";
import { CardPackagePreviewRow } from "./CardPackagePreviewRow";
import { CopiedPrintingsNote } from "./CopiedPrintingsNote";
import { PackagePrintings } from "./PackagePrintings";

interface PackageSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: string;
  readonly isPublic?: boolean;
  /** A moderator hid it; only its author's own list holds one. */
  readonly isHidden?: boolean;
  readonly author: { readonly username: string | null; readonly name: string | null };
  readonly cards: readonly unknown[];
}

interface CardPackageLibraryProps {
  readonly deckId: string;
  readonly refreshKey: number;
  readonly scope: "library" | "mine";
  readonly onApplied?: () => void | Promise<void>;
}

/**
 * The apply's outcome line: how many were added and, when the deck changed, how many were not. A
 * partial apply is a warning, by its icon and its colour, not the success of a full one.
 */
function ApplyOutcomeLine({ outcome }: { readonly outcome: ApplyAnswer | null }) {
  const t = useTranslations("deck.cardPackages");
  const added = outcome?.addedCount ?? 0;
  const blocked = outcome?.blockedCount ?? 0;
  const message = blocked > 0 ? t("appliedPartly", { added, blocked }) : t("applied", { added });
  const status = blocked > 0 ? "warn" : "ok";
  // A native <output> is a polite status (Sonar S6819); it stays mounted so the
  // screen reader announces the line when it fills.
  return (
    <output aria-live="polite" aria-atomic="true" className="block text-xs">
      {outcome !== null && (
        <span className={cn("flex items-start gap-1.5", STATUS_TEXT_CLASS[status])}>
          <StatusIcon status={status} className="mt-0.5" />
          <span>{message}</span>
        </span>
      )}
    </output>
  );
}

/** The package list of one scope, with the preview and apply of the open package. */
export function CardPackageLibrary({ deckId, refreshKey, scope, onApplied }: CardPackageLibraryProps) {
  const t = useTranslations("deck.cardPackages");
  const [packages, setPackages] = useState<readonly PackageSummary[]>([]);
  const [preview, setPreview] = useState<readonly PreviewCardAnswer[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [outcome, setOutcome] = useState<ApplyAnswer | null>(null);
  // Null for a player who saved no printing rule: nothing to choose, and nothing said of it (D-46).
  const [printings, setPrintings] = useState<PrintingsChoice | null>(null);
  const [printingsSummary, setPrintingsSummary] = useState<CopiedPrintingsSummary | null>(null);
  const [refusal, setRefusal] = useState<CopiedPrintingsRefusal | null>(null);
  const [status, setStatus] = useState<"loading" | "idle" | "previewing" | "applying" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    fetch(scope === "mine" ? "/api/community/card-packages?scope=mine" : "/api/community/card-packages")
      .then((response) => {
        if (!response.ok) throw new Error("load failed");
        return response.json() as Promise<PackageSummary[]>;
      })
      .then((data) => {
        if (!cancelled) {
          setPackages(data);
          setStatus("idle");
        }
      })
      .catch(() => { if (!cancelled) setStatus("error"); });
    return () => { cancelled = true; };
  }, [refreshKey, scope]);

  const loadPreview = async (packageId: string) => {
    setStatus("previewing");
    setOutcome(null);
    setPrintingsSummary(null);
    setRefusal(null);
    try {
      const response = await fetch(`/api/community/card-packages/${packageId}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deckId }),
      });
      if (!response.ok) throw new Error("preview failed");
      const answer: unknown = await response.json();
      const cards = parsePreviewAnswer(answer);
      if (cards === null) throw new Error("malformed preview");
      setPrintings(offersPrintingRule(answer) ? "rule" : null);
      setActiveId(packageId);
      setPreview(cards);
      setSelectedIds(new Set(cards.filter((card) => card.status === "ready").map((card) => card.scryfallId)));
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  };

  const toggle = (scryfallId: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(scryfallId)) next.delete(scryfallId); else next.add(scryfallId);
    return next;
  });

  const apply = async () => {
    if (!activeId || selectedIds.size === 0) return;
    setStatus("applying");
    setOutcome(null);
    setRefusal(null);
    try {
      const response = await fetch(`/api/community/card-packages/${activeId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deckId, acceptedScryfallIds: [...selectedIds], ...(printings && { printings }) }),
      });
      const refused = copiedPrintingsRefusalOf(response.status);
      if (refused) {
        setRefusal(refused);
        setStatus("idle");
        return;
      }
      if (!response.ok) throw new Error("apply failed");
      const body: unknown = await response.json();
      const answer = parseApplyAnswer(body);
      if (answer === null) throw new Error("malformed apply answer");
      setOutcome(answer);
      setPrintingsSummary(copiedPrintingsOf(body));
      setPreview([]);
      setActiveId(null);
      setStatus("idle");
      await onApplied?.();
    } catch {
      setStatus("error");
    }
  };

  if (status === "loading") return <p className="text-xs text-[var(--text-secondary)]">{t("loading")}</p>;
  if (packages.length === 0 && status !== "error") return <p className="text-xs text-[var(--text-secondary)]">{t(scope === "mine" ? "emptyMine" : "empty")}</p>;

  return (
    <div className="space-y-2">
      {packages.map((cardPackage) => (
        <article key={cardPackage.id} className="rounded-md border border-[var(--line)] p-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{cardPackage.name}</p>
              <p className="text-[0.6875rem] text-[var(--text-secondary)]">
                {t(`categories.${cardPackage.category}`)} · {cardPackage.author.username ?? cardPackage.author.name ?? t("anonymous")}
                {scope === "mine" && !cardPackage.isPublic ? ` · ${t("private")}` : ""}
              </p>
            </div>
            <button type="button" onClick={() => void loadPreview(cardPackage.id)} className="rounded border border-[var(--line)] px-2 py-1 text-[0.6875rem] hover:bg-[var(--surface-hover)]">
              {status === "previewing" ? t("previewing") : t("preview")}
            </button>
          </div>
          {/* The library lists other players' packages; "mine" lists the player's own. */}
          {scope === "library" && <ReportButton target={{ type: "package", id: cardPackage.id }} className="mt-1" />}
          {cardPackage.isHidden && <HiddenNotice target={{ type: "package", id: cardPackage.id }} />}
          {activeId === cardPackage.id && preview.length > 0 && (
            <div className="mt-2 space-y-1 border-t border-[var(--line)] pt-2">
              {preview.map((card) => (
                <CardPackagePreviewRow
                  key={card.scryfallId}
                  card={card}
                  selected={selectedIds.has(card.scryfallId)}
                  onToggle={toggle}
                />
              ))}
              <PackagePrintings choice={printings} refusal={refusal} isApplying={status === "applying"} onChange={setPrintings} />
              <button type="button" disabled={selectedIds.size === 0 || status === "applying"} onClick={() => void apply()} className="mt-2 w-full rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-3 py-2 text-xs font-semibold text-[var(--on-accent)] disabled:opacity-40">
                {status === "applying" ? t("applying") : t("apply", { count: selectedIds.size })}
              </button>
            </div>
          )}
        </article>
      ))}
      <ApplyOutcomeLine outcome={outcome} />
      <CopiedPrintingsNote origin="package" summary={printingsSummary} />
      {status === "error" && <p className="text-xs text-[var(--tone-danger)]">{t("loadError")}</p>}
    </div>
  );
}
