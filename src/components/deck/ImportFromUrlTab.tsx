"use client";
// Import deck from supported URL sources (Moxfield, Archidekt, MTGTop8, MTGDecks, EDHRec)
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  Link2,
  CheckCheck,
  AlertTriangle,
} from "lucide-react";
import { CardLookupError } from "@/lib/deck/card-lookup-error";
import { siteCardsAsTheirFormatReadsThem } from "@/lib/deck/decklist-command-zone";
import type { DeckFormat } from "@/lib/deck/formats";
import { lookUpDecklist, type DecklistLookup } from "@/lib/deck/import-lookup";
import { useDeckStore } from "@/lib/deck/store";
import type { FormatNotice, UrlImportResult } from "@/lib/import/url-import";
import { detectSource } from "@/lib/import/url-import";
import type { ImportPreview } from "@/lib/import/import-preview";
import { buildImportPreview } from "@/lib/import/import-preview";
import {
  readUrlImportFailure,
  type UrlImportFailure,
} from "@/lib/import/url-import-failure";
import { logger } from "@/lib/logger";
import {
  importIntoDeck,
  NO_SHORTFALL,
  planUrlImport,
} from "@/components/deck/deck-import";
import { ImportLeftOutTags } from "@/components/deck/ImportLeftOutTags";
import { ImportPrintingFallbacks } from "@/components/deck/ImportPrintingFallbacks";
import { ImportRefusedCards } from "@/components/deck/ImportRefusedCards";
import { ImportShortenedCards } from "@/components/deck/ImportShortenedCards";
import { MoxfieldProfileImport } from "@/components/deck/MoxfieldProfileImport";
import { PasteInsteadButton } from "@/components/deck/PasteInsteadButton";
import {
  formatNoticeMessage,
  urlImportFailureMessage,
} from "@/components/deck/url-import-message";
import { useDeckImportActions } from "@/components/deck/use-deck-import-actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const SOURCE_LABELS: Record<string, string> = {
  moxfield: "Moxfield",
  archidekt: "Archidekt",
  tappedout: "TappedOut",
  mtgtop8: "MTGTop8",
  mtgdecks: "MTGDecks",
  edhrec: "EDHRec",
};

/**
 * Sources this panel advertises.
 *
 * TappedOut is deliberately absent while staying in SOURCE_LABELS. It sits
 * behind a Cloudflare managed challenge: a public deck's text export answers
 * 403 with `cf-mitigated: challenge` to the app's User-Agent, every time. So
 * listing it promises an import that cannot happen — the same reason the
 * roadmap already records MTGGoldfish as blocked. Detection stays on purpose,
 * so a pasted TappedOut URL is named and explained rather than dismissed as
 * "Source not recognised".
 */
const BLOCKED_SOURCES: ReadonlySet<string> = new Set(["tappedout"]);

// Brand names, deliberately not translated
const SOURCES_LIST = Object.entries(SOURCE_LABELS)
  .filter(([source]) => !BLOCKED_SOURCES.has(source))
  .map(([, label]) => label)
  .join(", ");

type ImportStatus = "idle" | "loading" | "preview" | "done" | "error";

interface ImportFromUrlTabProps {
  /** The open deck's format: one without a commander seats none of the site's. */
  readonly format: DeckFormat;
  readonly onSuccess?: () => void;
  /** Opens the paste tab, the one way on from a Moxfield refusal (I-39 requirement 2.2). */
  readonly onPasteInstead?: () => void;
}

function statusTextClass(status: ImportStatus): string {
  if (status === "error") return "text-red-400";
  if (status === "done") return "text-green-400";
  return "text-[var(--text-secondary)]";
}

export function ImportFromUrlTab({
  format,
  onSuccess,
  onPasteInstead,
}: ImportFromUrlTabProps) {
  const t = useTranslations("deck");
  const tImport = useTranslations("deck.import");
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<ImportStatus>("idle");
  const [message, setMessage] = useState("");
  const [refused, setRefused] = useState(false);
  const [ignored, setIgnored] = useState<readonly string[]>([]);
  const [shortfall, setShortfall] = useState(NO_SHORTFALL);
  const [formatNotice, setFormatNotice] = useState<FormatNotice | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [pendingResult, setPendingResult] = useState<UrlImportResult | null>(null);
  // Kept once imported, since the lines that fell back stay listed under the result.
  const [lookup, setLookup] = useState<DecklistLookup | null>(null);

  // Detect source from URL for live badge
  const detected = url.trim() ? detectSource(url.trim()) : null;

  const handleProfileDeckSelected = (selectedUrl: string) => {
    setUrl(selectedUrl);
    setStatus("idle");
    setMessage("");
    setRefused(false);
    setIgnored([]);
    setShortfall(NO_SHORTFALL);
    setFormatNotice(null);
    setPreview(null);
    setPendingResult(null);
    setLookup(null);
  };

  const importActions = useDeckImportActions();
  const activeDeckId = useDeckStore((s) => s.activeDeckId);

  /** Explains why the deck could not be fetched; only a Moxfield refusal offers the paste tab. */
  const showFailure = (failure: UrlImportFailure) => {
    setStatus("error");
    setFormatNotice(null);
    setMessage(urlImportFailureMessage(tImport, failure, SOURCES_LIST));
    setRefused(failure === "moxfield_refused");
  };

  const handleImport = async () => {
    if (!url.trim()) return;
    if (!activeDeckId) {
      setStatus("error");
      setMessage(t("import.noDeckSelected"));
      return;
    }

    setStatus("loading");
    setMessage(t("import.url.fetching"));
    setRefused(false);
    setIgnored([]);
    setShortfall(NO_SHORTFALL);
    setLookup(null);

    try {
      const res = await fetch("/api/import/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });

      if (!res.ok) {
        const body: unknown = await res.json().catch(() => undefined);
        showFailure(readUrlImportFailure(res.status, body));
        return;
      }

      const fetched = (await res.json()) as UrlImportResult;
      const cards = siteCardsAsTheirFormatReadsThem(fetched.cards, format);
      const result = { ...fetched, cards };
      setFormatNotice(result.formatNotice ?? null);
      const names = new Set(result.cards.map((card) => card.name));

      setMessage(t("import.validating", { count: names.size }));
      const found = await lookUpDecklist(result.cards);
      const nextPreview = buildImportPreview(result, found.cards);
      setPendingResult(result);
      setLookup(found);
      setPreview(nextPreview);
      setIgnored(nextPreview.ignoredNames);
      setStatus("preview");
      setMessage(t("import.url.previewReady"));
    } catch (err) {
      // The thrown text is diagnostic: it goes to the log, never on screen (I-01).
      logger.error("Unexpected error", "ImportFromUrlTab.preview", err);
      showFailure("no_answer");
      if (err instanceof CardLookupError) setMessage(t("import.lookupFailed"));
    }
  };

  const confirmImport = async () => {
    if (!pendingResult || !lookup || status === "loading") return;
    setStatus("loading");
    try {
      const outcome = await importIntoDeck(
        planUrlImport(pendingResult.cards, lookup.cards, lookup.printings),
        importActions
      );
      if (outcome.kind === "no-open-deck") {
        setStatus("error");
        setMessage(t("import.noDeckSelected"));
        return;
      }
      setShortfall(outcome);
      setStatus("done");
      setMessage(
        t("import.url.success", {
          name: pendingResult.name,
          added: outcome.added,
          ignored: ignored.length,
        })
      );
      setPreview(null);
      setPendingResult(null);
      // The dialog stays open while there is a missing card, copy or printing to read about.
      const missing =
        ignored.length +
        lookup.fallbacks.length +
        outcome.shortened.length +
        outcome.refused.length;
      if (missing === 0) onSuccess?.();
    } catch (err) {
      logger.error("Unexpected error", "ImportFromUrlTab.import", err);
      setStatus("error");
      setMessage(t("import.url.importFailed"));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <MoxfieldProfileImport
        onDeckSelected={handleProfileDeckSelected}
        onPasteInstead={onPasteInstead}
      />
      <p className="text-sm text-[var(--text-secondary)]">
        {t("import.url.intro", { sources: SOURCES_LIST })}
      </p>

      {/* URL input */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <Input
            type="text"
            placeholder={t("import.url.placeholder")}
            aria-label={t("import.url.placeholder")}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleImport()}
            disabled={status === "loading"}
            className="w-full pl-10"
          />
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleImport}
          disabled={!url.trim() || status === "loading" || status === "preview"}
          className="shrink-0"
        >
          {status === "loading" && (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          )}
          {t("import.import")}
        </Button>
      </div>

      {/* Source badge */}
      {detected && (
        <div className="flex items-center gap-1.5 text-xs text-green-400">
          <CheckCheck className="w-3.5 h-3.5" />
          <span>
            {t("import.url.detected", {
              source: SOURCE_LABELS[detected.source] ?? detected.source,
            })}
          </span>
        </div>
      )}
      {url.trim() && !detected && (
        <p className="text-xs text-amber-400">
          {t("import.url.notRecognised", { sources: SOURCES_LIST })}
        </p>
      )}

      {/* What the source says of the deck's format */}
      {formatNotice && (
        <div className="flex items-start gap-2 text-xs text-amber-300 rounded border border-amber-500/30 bg-amber-500/10 p-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{formatNoticeMessage(tImport, formatNotice)}</span>
        </div>
      )}

      {preview && (
        <div className="rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-3 text-xs text-[var(--text-primary)] space-y-2">
          <p className="font-medium">{t("import.url.previewSummary", { name: preview.name, source: SOURCE_LABELS[preview.source] ?? preview.source, cards: preview.totalQuantity, zones: Object.values(preview.zoneCounts).filter((count) => count > 0).length })}</p>
          <p>{t("import.url.zones", preview.zoneCounts)}</p>
          <p>{t("import.url.commanders", { names: [...preview.commanderNames, ...preview.partnerNames].join(", ") || "—" })}</p>
          <p className={preview.duplicateNames.length > 0 ? "text-amber-300" : "text-green-300"}>
            {preview.duplicateNames.length > 0
              ? t("import.url.duplicates", { names: preview.duplicateNames.join(", ") })
              : t("import.url.noDuplicates")}
          </p>
          <ImportLeftOutTags lines={preview.taggedLines} />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" size="sm" onClick={() => { setPreview(null); setPendingResult(null); setLookup(null); setStatus("idle"); setMessage(""); }}>{t("import.url.cancelPreview")}</Button>
            <Button type="button" variant="primary" size="sm" onClick={confirmImport}>{t("import.url.confirmImport")}</Button>
          </div>
        </div>
      )}

      {/* Status message */}
      {message && (
        <div
          className={`flex items-start gap-2 text-sm ${statusTextClass(status)}`}
        >
          {status === "loading" && (
            <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5" />
          )}
          {status === "done" && (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          {status === "error" && (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{message}</span>
        </div>
      )}

      {refused && <PasteInsteadButton onPress={onPasteInstead} />}

      {/* Ignored cards list */}
      {ignored.length > 0 && (
        <div className="rounded border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
          <p className="font-medium mb-1">
            {t("import.url.notFound", { count: ignored.length })}
          </p>
          <ul className="space-y-0.5 max-h-24 overflow-y-auto">
            {ignored.map((name) => (
              <li key={name}>• {name}</li>
            ))}
          </ul>
        </div>
      )}

      <ImportPrintingFallbacks lines={lookup?.fallbacks ?? []} />
      <ImportShortenedCards shortened={shortfall.shortened} />
      <ImportRefusedCards refused={shortfall.refused} />

      {/* Supported sources note — same list as the intro, deck must be public */}
      <p className="text-xs text-[var(--text-secondary)]">
        {t("import.url.footer", { sources: SOURCES_LIST })}
      </p>
    </div>
  );
}
