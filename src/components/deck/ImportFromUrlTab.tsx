"use client";
// Import deck from supported URL sources (Moxfield, Archidekt, MTGTop8, MTGDecks, EDHRec)
import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Link2 } from "lucide-react";
import { CardLookupError } from "@/lib/deck/card-lookup-error";
import { siteCardsAsTheirFormatReadsThem } from "@/lib/deck/decklist-command-zone";
import type { DeckFormat } from "@/lib/deck/formats";
import { lookUpDecklist, type DecklistLookup } from "@/lib/deck/import-lookup";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import type { FormatNotice, UrlImportResult } from "@/lib/import/url-import";
import { detectSource } from "@/lib/import/url-import";
import { buildImportPreview } from "@/lib/import/import-preview";
import {
  readUrlImportFailure,
  type UrlImportFailure,
} from "@/lib/import/url-import-failure";
import { logger } from "@/lib/logger";
import {
  importIntoDeck,
  NOTHING_TO_REPORT,
  planUrlImport,
  type NewImportDeck,
} from "@/components/deck/deck-import";
import { ImportFormatOffer } from "@/components/deck/ImportFormatOffer";
import { ImportHeldBasics } from "@/components/deck/ImportHeldBasics";
import { ImportIntoHeldDeck } from "@/components/deck/ImportIntoHeldDeck";
import { ImportLeftOutTags } from "@/components/deck/ImportLeftOutTags";
import { ImportNote } from "@/components/deck/ImportNote";
import { AddedPrintingsNote } from "@/components/deck/AddedPrintingsNote";
import { ImportPrintingFallbacks } from "@/components/deck/ImportPrintingFallbacks";
import { ImportRefusedCards } from "@/components/deck/ImportRefusedCards";
import { ImportRuleForAll } from "@/components/deck/ImportRuleForAll";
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
import {
  STATUS_TEXT_CLASS,
  StatusIcon,
  type Status,
} from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";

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
 * roadmap already records MTGGoldfish as blocked. Detection stays on purpose:
 * a pasted TappedOut URL is told at once that the site blocks the app, and how
 * to paste the list instead, rather than dismissed as "Source not recognised".
 */
const BLOCKED_SOURCES: ReadonlySet<string> = new Set(["tappedout"]);

// Brand names, deliberately not translated
const SOURCES_LIST = Object.entries(SOURCE_LABELS)
  .filter(([source]) => !BLOCKED_SOURCES.has(source))
  .map(([, label]) => label)
  .join(", ");

/** The tinted box of a note that stands on its own, outside the preview. */
const NOTE_BOX_CLASS =
  "rounded border border-[var(--tone-warning-border)] bg-[var(--tone-warning-fill)] text-xs";

type ImportStatus = "idle" | "loading" | "preview" | "done" | "error";

interface ImportFromUrlTabProps {
  /** The format of the deck that takes the cards: one without a commander seats none of the site's. */
  readonly format: DeckFormat;
  /** The deck to create as the player confirms; left out when the cards join the open deck. */
  readonly newDeck?: NewImportDeck;
  readonly onSuccess?: () => void;
  /** Opens the paste tab, the one way on from a Moxfield refusal (I-39 requirement 2.2). */
  readonly onPasteInstead?: () => void;
}

/** Whether a deck holds no card yet, so no card was chosen for its present format. */
function isEmptyDeck(deck: Deck | null): boolean {
  if (deck === null) return false;
  const { cards, commander, partner, companion } = deck;
  return cards.length === 0 && !commander && !partner && !companion;
}

/** How the import went, as its icon and its colour say it; nothing to judge before it ends. */
const OUTCOME_STATUS: Readonly<Record<ImportStatus, Status | null>> = {
  idle: null,
  loading: null,
  preview: null,
  done: "ok",
  error: "error",
};

/** A verdict on what the player typed or fetched: its icon, and its words in the same colour. */
function Verdict({
  status,
  children,
}: {
  readonly status: Status;
  readonly children: ReactNode;
}) {
  return (
    <p className={cn("flex items-start gap-1.5 text-xs", STATUS_TEXT_CLASS[status])}>
      <StatusIcon status={status} className="mt-0.5" />
      <span>{children}</span>
    </p>
  );
}

export function ImportFromUrlTab({
  format,
  newDeck,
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
  const [report, setReport] = useState(NOTHING_TO_REPORT);
  const [formatNotice, setFormatNotice] = useState<FormatNotice | null>(null);
  // The deck as its site gave it, until the player imports it or cancels.
  const [fetchedDeck, setFetchedDeck] = useState<UrlImportResult | null>(null);
  const [takesSiteFormat, setTakesSiteFormat] = useState(false);
  // As of the preview: the new deck is the open one by the time the import runs.
  const [joinsOpenDeck, setJoinsOpenDeck] = useState(true);
  const [usesRuleForAll, setUsesRuleForAll] = useState(false);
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
    setReport(NOTHING_TO_REPORT);
    setFormatNotice(null);
    setFetchedDeck(null);
    setLookup(null);
  };

  const importActions = useDeckImportActions();
  const activeDeckId = useDeckStore((s) => s.activeDeckId);
  const setFormat = useDeckStore((s) => s.setFormat);

  // The site's format, while it is not the open deck's; the deck is read in it once accepted.
  const offeredFormat =
    fetchedDeck?.format === format ? undefined : fetchedDeck?.format;
  const targetFormat = (takesSiteFormat && offeredFormat) || format;
  const pendingResult = useMemo(
    () =>
      fetchedDeck && {
        ...fetchedDeck,
        cards: siteCardsAsTheirFormatReadsThem(fetchedDeck.cards, targetFormat),
      },
    [fetchedDeck, targetFormat]
  );
  const preview = useMemo(
    () =>
      pendingResult && lookup
        ? buildImportPreview(pendingResult, lookup.cards)
        : null,
    [pendingResult, lookup]
  );

  const plan = useMemo(
    () =>
      pendingResult && lookup
        ? planUrlImport(pendingResult.cards, lookup.cards, lookup.printings)
        : null,
    [pendingResult, lookup]
  );

  /** Explains why the deck could not be fetched; only a Moxfield refusal offers the paste tab. */
  const showFailure = (failure: UrlImportFailure) => {
    setStatus("error");
    setFormatNotice(null);
    setMessage(urlImportFailureMessage(tImport, failure, SOURCES_LIST));
    setRefused(failure === "moxfield_refused");
  };

  const handleImport = async () => {
    if (!url.trim()) return;
    if (!newDeck && !activeDeckId) {
      setStatus("error");
      setMessage(t("import.noDeckSelected"));
      return;
    }

    setStatus("loading");
    setUsesRuleForAll(false);
    setMessage(t("import.url.fetching"));
    setRefused(false);
    setIgnored([]);
    setReport(NOTHING_TO_REPORT);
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
      setFormatNotice(fetched.formatNotice ?? null);
      const names = new Set(fetched.cards.map((card) => card.name));

      setMessage(t("import.validating", { count: names.size }));
      const found = await lookUpDecklist(
        siteCardsAsTheirFormatReadsThem(fetched.cards, format)
      );
      setFetchedDeck(fetched);
      // A deck with cards was built for its own format, so there the player asks for the change.
      setTakesSiteFormat(
        Boolean(newDeck) || isEmptyDeck(useDeckStore.getState().getActiveDeck())
      );
      setJoinsOpenDeck(!newDeck);
      setLookup(found);
      setIgnored(buildImportPreview(fetched, found.cards).ignoredNames);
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
    if (!pendingResult || !lookup || !plan || status === "loading") return;
    setStatus("loading");
    try {
      // First, so that the deck takes the cards by the rules of the format it ends in.
      if (newDeck) {
        if (!(await newDeck.create(targetFormat))) {
          setStatus("preview");
          return;
        }
      } else if (targetFormat !== format && !(await setFormat(targetFormat))) {
        setStatus("error");
        setMessage(t("import.url.sourceFormat.notSaved"));
        return;
      }
      const outcome = await importIntoDeck(
        plan,
        importActions,
        usesRuleForAll
      );
      if (outcome.kind === "no-open-deck") {
        setStatus("error");
        setMessage(t("import.noDeckSelected"));
        return;
      }
      setReport(outcome);
      setStatus("done");
      setMessage(
        t("import.url.success", {
          name: pendingResult.name,
          added: outcome.added,
          ignored: ignored.length,
        })
      );
      setFetchedDeck(null);
      // The dialog stays open while there is a missing card, copy or printing, or how the player's
      // rule chose the printings, to read about.
      const toRead =
        ignored.length +
        lookup.fallbacks.length +
        outcome.shortened.length +
        outcome.refused.length +
        (outcome.printings?.size ?? 0);
      if (toRead === 0) onSuccess?.();
    } catch (err) {
      logger.error("Unexpected error", "ImportFromUrlTab.import", err);
      setStatus("error");
      setMessage(t("import.url.importFailed"));
    }
  };

  const verdict = OUTCOME_STATUS[status];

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
      {detected && BLOCKED_SOURCES.has(detected.source) && (
        <Verdict status="warn">
          {urlImportFailureMessage(tImport, "source_blocked", SOURCES_LIST)}
        </Verdict>
      )}
      {detected && !BLOCKED_SOURCES.has(detected.source) && (
        <Verdict status="ok">
          {t("import.url.detected", {
            source: SOURCE_LABELS[detected.source] ?? detected.source,
          })}
        </Verdict>
      )}
      {url.trim() && !detected && (
        <Verdict status="warn">
          {t("import.url.notRecognised", { sources: SOURCES_LIST })}
        </Verdict>
      )}

      {/* What the source says of the deck's format */}
      {formatNotice && (
        <ImportNote className={cn(NOTE_BOX_CLASS, "p-2")}>
          {formatNoticeMessage(tImport, formatNotice)}
        </ImportNote>
      )}

      {preview && (
        <div className="rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-3 text-xs text-[var(--text-primary)] space-y-2">
          <p className="font-medium">{t("import.url.previewSummary", { name: preview.name, source: SOURCE_LABELS[preview.source] ?? preview.source, cards: preview.totalQuantity, zones: Object.values(preview.zoneCounts).filter((count) => count > 0).length })}</p>
          <p>{t("import.url.zones", preview.zoneCounts)}</p>
          <p>{t("import.url.commanders", { names: [...preview.commanderNames, ...preview.partnerNames].join(", ") || "—" })}</p>
          <Verdict status={preview.duplicateNames.length > 0 ? "warn" : "ok"}>
            {preview.duplicateNames.length > 0
              ? t("import.url.duplicates", { names: preview.duplicateNames.join(", ") })
              : t("import.url.noDuplicates")}
          </Verdict>
          {plan && joinsOpenDeck && <ImportIntoHeldDeck plan={plan} />}
          {plan && joinsOpenDeck && <ImportHeldBasics plan={plan} />}
          {plan && (
            <ImportRuleForAll
              plan={plan}
              checked={usesRuleForAll}
              disabled={status === "loading"}
              onChange={setUsesRuleForAll}
            />
          )}
          <ImportLeftOutTags lines={preview.taggedLines} />
          {offeredFormat && (
            <ImportFormatOffer
              source={SOURCE_LABELS[preview.source] ?? preview.source}
              listed={offeredFormat}
              current={format}
              accepted={takesSiteFormat}
              disabled={status === "loading"}
              onChange={setTakesSiteFormat}
            />
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" size="sm" onClick={() => { setFetchedDeck(null); setLookup(null); setStatus("idle"); setMessage(""); }}>{t("import.url.cancelPreview")}</Button>
            <Button type="button" variant="primary" size="sm" onClick={confirmImport}>{t("import.url.confirmImport")}</Button>
          </div>
        </div>
      )}

      {/* Status message */}
      {message && (
        <div
          className={cn(
            "flex items-start gap-2 text-sm",
            verdict ? STATUS_TEXT_CLASS[verdict] : "text-[var(--text-secondary)]"
          )}
        >
          {status === "loading" && (
            <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5" />
          )}
          {verdict && (
            <StatusIcon status={verdict} className="mt-0.5 h-4 w-4" />
          )}
          <span>{message}</span>
        </div>
      )}

      {refused && <PasteInsteadButton onPress={onPasteInstead} />}

      {/* Ignored cards list */}
      {ignored.length > 0 && (
        <ImportNote className={cn(NOTE_BOX_CLASS, "p-3")}>
          <p className="font-medium mb-1">
            {t("import.url.notFound", { count: ignored.length })}
          </p>
          <ul className="space-y-0.5 max-h-24 overflow-y-auto">
            {ignored.map((name) => (
              <li key={name}>• {name}</li>
            ))}
          </ul>
        </ImportNote>
      )}

      <ImportPrintingFallbacks lines={lookup?.fallbacks ?? []} />
      <AddedPrintingsNote printings={report.printings} />
      <ImportShortenedCards shortened={report.shortened} />
      <ImportRefusedCards refused={report.refused} />

      {/* Supported sources note — same list as the intro, deck must be public */}
      <p className="text-xs text-[var(--text-secondary)]">
        {t("import.url.footer", { sources: SOURCES_LIST })}
      </p>
    </div>
  );
}
