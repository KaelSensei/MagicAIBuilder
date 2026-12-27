"use client";
// Import deck from plain text or URL — Radix Dialog, controlled by its host.
// Pages render it through `ImportDialogSlot`, which loads this module on demand.
import { useCallback, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Loader2 } from "lucide-react";
import { decklistAsItsFormatReadsIt } from "@/lib/deck/decklist-command-zone";
import { decklistExample } from "@/lib/deck/decklist-example";
import { getFormatConfig } from "@/lib/deck/formats";
import { parseTextDecklist } from "@/lib/deck/import";
import { foundCopiesByZone } from "@/lib/deck/import-corrections";
import type { DecklistLookup } from "@/lib/deck/import-lookup";
import {
  lookUpPastedList,
  type PrintedNamesReading,
} from "@/lib/deck/import-printed-names";
import { decklistLines } from "@/lib/deck/import-printings";
import { useDeckStore } from "@/lib/deck/store";
import { logger } from "@/lib/logger";
import { AddedPrintingsNote } from "@/components/deck/AddedPrintingsNote";
import { ImportCardOffers } from "@/components/deck/ImportCardOffers";
import { ImportFromUrlTab } from "@/components/deck/ImportFromUrlTab";
import { ImportFileButton } from "@/components/deck/ImportFileButton";
import { ImportHeldBasics } from "@/components/deck/ImportHeldBasics";
import { ImportIntoHeldDeck } from "@/components/deck/ImportIntoHeldDeck";
import { ImportLeftOutTags } from "@/components/deck/ImportLeftOutTags";
import { ImportNote } from "@/components/deck/ImportNote";
import { ImportPrintingFallbacks } from "@/components/deck/ImportPrintingFallbacks";
import { ImportReadNames } from "@/components/deck/ImportReadNames";
import { ImportRefusedCards } from "@/components/deck/ImportRefusedCards";
import {
  ImportRuleForAll,
  type RuleForAllChoice,
} from "@/components/deck/ImportRuleForAll";
import { ImportShortenedCards } from "@/components/deck/ImportShortenedCards";
import { ImportZeroCopyLines } from "@/components/deck/ImportZeroCopyLines";
import {
  importIntoDeck,
  NOTHING_TO_REPORT,
  planTextImport,
  type DeckImportOutcome,
  type ImportReport,
  type NewImportDeck,
} from "@/components/deck/deck-import";
import { useDeckImportActions } from "@/components/deck/use-deck-import-actions";
import {
  useImportCorrections,
  type ImportPreviewState,
} from "@/components/deck/use-import-corrections";
import { Button } from "@/components/ui/Button";
import { textAreaShellClassName } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  STATUS_TEXT_CLASS,
  StatusIcon,
  type Status,
} from "@/components/ui/StatusIcon";
import { TOUCH_BUTTONS_INSIDE } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_FOOTER_IN_PADDING,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { useDialogFocusReturn } from "@/hooks/useDialogFocusReturn";
import { useResetAfterClose } from "@/hooks/useResetAfterClose";
import { getDuplicateImportedNames } from "@/lib/import/import-preview";
import { toScryfallLang } from "@/lib/scryfall/localized";
import {
  buildScryfallNameIndex,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";

type ImportTab = "text" | "url";

/** Whether the import dialog is open, and who hears that it should close. */
export interface ImportDialogProps {
  readonly open: boolean;
  /** Left out when the list joins the open deck. */
  readonly newDeck?: NewImportDeck;
  readonly onOpenChange: (open: boolean) => void;
  /**
   * Where focus goes on close when nothing had it as the dialog opened, or when the opener has
   * left the page. Keep it stable across renders (a `useCallback`).
   */
  readonly returnFocusFallback?: () => HTMLElement | null;
}

type ImportStatus = "idle" | "validating" | "done" | "warning" | "error";

const DESCRIPTION_RICH_TAGS = {
  code: (chunks: ReactNode) => (
    <code className="text-xs bg-[var(--surface-hover)] px-1 rounded">
      {chunks}
    </code>
  ),
};

/** How an import went, as its icon and its colour say it; nothing to judge before it ends. */
const OUTCOME_STATUS: Readonly<Record<ImportStatus, Status | null>> = {
  idle: null,
  validating: null,
  done: "ok",
  warning: "warn",
  error: "error",
};

type ParsedImport = ReturnType<typeof parseTextDecklist>;

/** What the pasted list named in the player's language; null before its preview. */
type Reading = PrintedNamesReading<ParsedImport> | null;

/**
 * The dialog's state after an import: a warning when a name went unfound, a line fell back from
 * its printing to its name, the deck refused a card or some of its copies, or nothing was added.
 */
function importedStatus(
  outcome: Extract<DeckImportOutcome, { kind: "imported" }>,
  { missingNames, fallbacks }: DecklistLookup
): ImportStatus {
  const complete =
    missingNames.length === 0 &&
    fallbacks.length === 0 &&
    outcome.shortened.length === 0 &&
    outcome.refused.length === 0 &&
    outcome.added > 0;
  return complete ? "done" : "warning";
}

/** The list as the import will add it: a card taken for a misspelt line stands in its line. */
function TextImportPreview({
  preview: { list: preview, lookup },
  reading,
  joinsOpenDeck,
  ruleForAll,
}: {
  readonly preview: ImportPreviewState<ParsedImport>;
  readonly reading: Reading;
  readonly joinsOpenDeck: boolean;
  readonly ruleForAll: RuleForAllChoice;
}) {
  const t = useTranslations("deck");
  const duplicateNames = getDuplicateImportedNames(
    decklistLines(preview),
    buildScryfallNameIndex(lookup.cards)
  );
  const plan = planTextImport(preview, lookup.cards, lookup.printings);
  return (
    <div className="rounded-lg border border-[var(--line)] bg-[var(--background)] p-3 text-sm text-[var(--text-primary)]">
      <p className="font-semibold">{t("import.url.previewReady")}</p>
      {(preview.commander || preview.partner) && (
        <p>
          {t("import.url.commanders", {
            names: [preview.commander, preview.partner]
              .filter(Boolean)
              .join(", "),
          })}
        </p>
      )}
      <p>{t("import.url.zones", foundCopiesByZone(preview, lookup))}</p>
      <ImportReadNames names={reading?.readNames ?? []} />
      {duplicateNames.length > 0 && (
        <ImportNote>
          {t("import.url.duplicates", { names: duplicateNames.join(", ") })}
        </ImportNote>
      )}
      {joinsOpenDeck && <ImportIntoHeldDeck plan={plan} />}
      {joinsOpenDeck && <ImportHeldBasics plan={plan} />}
      <ImportRuleForAll plan={plan} {...ruleForAll} />
      <ImportLeftOutTags lines={preview.taggedLines ?? []} />
      <ImportZeroCopyLines names={preview.zeroCopyNames ?? []} />
      <ul className="mt-2 max-h-32 overflow-y-auto text-[var(--text-secondary)]">
        {preview.cards.map((card, index) => (
          <li
            key={`${index}-${card.name}`}
            className="flex items-baseline justify-between gap-3"
          >
            <span className="min-w-0 truncate" title={card.name}>
              {card.quantity} × {card.name}
            </span>
            <span className="shrink-0 text-xs text-[var(--text-secondary)]">
              {t(`import.previewZone.${card.zone ?? "main"}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TextImportFeedback({
  status,
  message,
  lookup,
  reading,
  report,
}: {
  readonly status: ImportStatus;
  readonly message: string;
  readonly lookup: DecklistLookup | null;
  readonly reading: Reading;
  readonly report: ImportReport;
}) {
  const t = useTranslations("deck");
  const unresolved = lookup?.missingNames ?? [];
  // Several cards bear the name: it waits for the player's choice rather than being unknown.
  const isShared = (name: string) =>
    reading?.sharedNames.has(normalizeImportedName(name));
  const sharedNames = unresolved.filter(isShared);
  const missingNames = unresolved.filter((name) => !isShared(name));
  const outcome = OUTCOME_STATUS[status];
  return (
    <>
      {message && (
        <div
          className={cn(
            "flex items-center gap-2 text-sm",
            outcome
              ? STATUS_TEXT_CLASS[outcome]
              : "text-[var(--text-secondary)]"
          )}
        >
          {status === "validating" && (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          )}
          {outcome && <StatusIcon status={outcome} className="h-4 w-4" />}
          {message}
        </div>
      )}
      {missingNames.length > 0 && (
        <ImportNote role="alert" className="text-sm">
          <p>{t("import.url.notFound", { count: missingNames.length })}</p>
          <ul className="max-h-24 overflow-y-auto list-disc list-inside break-words">
            {missingNames.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </ImportNote>
      )}
      {sharedNames.length > 0 && (
        <ImportNote role="alert" className="text-sm">
          <p className="break-words">
            {t("import.sharedNames", {
              count: sharedNames.length,
              names: sharedNames.join(", "),
            })}
          </p>
        </ImportNote>
      )}
      <ImportPrintingFallbacks lines={lookup?.fallbacks ?? []} />
      <AddedPrintingsNote printings={report.printings} />
      <ImportShortenedCards shortened={report.shortened} />
      <ImportRefusedCards refused={report.refused} />
    </>
  );
}

function TextImportActions({
  status,
  text,
  previewed,
  lookup,
  onClose,
  onPreview,
  onImport,
}: {
  readonly status: ImportStatus;
  readonly text: string;
  readonly previewed: boolean;
  readonly lookup: DecklistLookup | null;
  readonly onClose: () => void;
  readonly onPreview: () => void;
  readonly onImport: () => void;
}) {
  const t = useTranslations("deck");
  return (
    <div
      className={cn(
        DIALOG_FOOTER_IN_PADDING,
        "flex items-center justify-end gap-2"
      )}
    >
      <Button type="button" variant="secondary" size="sm" onClick={onClose}>
        {status === "done" || status === "warning"
          ? t("import.close")
          : t("import.cancel")}
      </Button>
      {status !== "done" && status !== "warning" && (
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={previewed ? onImport : onPreview}
          disabled={
            !text.trim() ||
            status === "validating" ||
            (previewed && lookup?.cards.length === 0)
          }
        >
          {status === "validating" && (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          )}
          {previewed
            ? t("import.url.confirmImport")
            : t("import.previewDecklist")}
        </Button>
      )}
    </div>
  );
}

/**
 * The import dialog: a decklist pasted, read from files or fetched from a URL, into the open deck,
 * or into `newDeck`, created as the player confirms.
 */
export function ImportDialog({
  open,
  onOpenChange,
  newDeck,
  returnFocusFallback,
}: ImportDialogProps) {
  const t = useTranslations("deck");
  const lang = toScryfallLang(useLocale());
  const focusReturn = useDialogFocusReturn(returnFocusFallback);
  const [activeTab, setActiveTab] = useState<ImportTab>("text");
  const [text, setText] = useState("");
  const [status, setStatus] = useState<ImportStatus>("idle");
  const [message, setMessage] = useState("");
  const [report, setReport] = useState(NOTHING_TO_REPORT);
  const [preview, setPreview] = useState<Reading>(null);
  // As of the preview: the new deck is the open one by the time the import runs.
  const [joinsOpenDeck, setJoinsOpenDeck] = useState(true);
  const [usesRuleForAll, setUsesRuleForAll] = useState(false);
  const previewRequest = useRef(0);
  const decklistRef = useRef<HTMLTextAreaElement>(null);

  const importActions = useDeckImportActions();
  const activeDeckId = useDeckStore((s) => s.activeDeckId);
  const openFormat = useDeckStore((s) =>
    activeDeckId ? s.decks[activeDeckId]?.format : undefined
  );
  const format = newDeck?.format ?? openFormat ?? "commander";
  const imported = status === "done" || status === "warning";
  const { offers, answered, corrected, toggle } = useImportCorrections(
    preview,
    open && !imported && status !== "validating"
  );
  const lookup = corrected?.lookup ?? null;

  const handleImport = async () => {
    if (!corrected?.lookup.cards.length) return;
    const { list, lookup: matched } = corrected;
    if (!newDeck && !activeDeckId) {
      setStatus("error");
      setMessage(t("import.noDeckSelected"));
      return;
    }

    setStatus("validating");
    setMessage(t("import.parsing"));
    try {
      if (newDeck && !(await newDeck.create(newDeck.format))) {
        setStatus("idle");
        setMessage("");
        return;
      }
      const outcome = await importIntoDeck(
        planTextImport(list, matched.cards, matched.printings),
        importActions,
        usesRuleForAll
      );
      if (outcome.kind === "no-open-deck") {
        setStatus("error");
        setMessage(t("import.noDeckSelected"));
        return;
      }
      setReport(outcome);
      setStatus(importedStatus(outcome, matched));
      setMessage(
        outcome.added > 0
          ? t("import.importSuccess", { count: outcome.added })
          : t("import.nothingAdded")
      );
    } catch (err) {
      // Unreachable through the store, whose writes catch their own failures
      // and raise their own toasts; a fault here still shows no thrown text,
      // which is diagnostic and goes to the log (I-01).
      logger.error("Unexpected error", "ImportDialog.import", err);
      setStatus("error");
      setMessage(t("import.importFailed"));
    }
  };

  const handlePreview = async () => {
    const parsed = decklistAsItsFormatReadsIt(parseTextDecklist(text), format);
    if (
      !parsed.commander &&
      !parsed.partner &&
      !parsed.companion &&
      parsed.cards.length === 0
    ) {
      setStatus("error");
      setMessage(t("import.noCardsFound"));
      return;
    }
    const names = new Set(decklistLines(parsed).map((line) => line.name));
    setStatus("validating");
    setMessage(t("import.validating", { count: names.size }));
    const requestId = ++previewRequest.current;
    try {
      const found = await lookUpPastedList(parsed, lang);
      if (requestId !== previewRequest.current) return;
      setPreview(found);
      setJoinsOpenDeck(!newDeck);
      setStatus("idle");
      setMessage("");
    } catch (err) {
      if (requestId !== previewRequest.current) return;
      // Only the card lookup can fail here, and `lookUpPastedList` reports any
      // Scryfall failure (timeout, network, 5xx) as a CardLookupError, so the
      // lookup sentence fits whatever was thrown. The thrown text is
      // diagnostic and goes to the log (I-01).
      logger.error("Unexpected error", "ImportDialog.preview", err);
      setStatus("error");
      setMessage(t("import.lookupFailed"));
    }
  };

  /** Drops the preview of a decklist that just changed, and any lookup still running for it. */
  const clearPreview = () => {
    previewRequest.current++;
    setPreview(null);
    setUsesRuleForAll(false);
    setReport(NOTHING_TO_REPORT);
  };

  const resetForm = useCallback(() => {
    setText("");
    setStatus("idle");
    setMessage("");
    setReport(NOTHING_TO_REPORT);
    setPreview(null);
    setUsesRuleForAll(false);
    setActiveTab("text");
  }, []);
  const scheduleFormReset = useResetAfterClose(open, resetForm);

  const handleClose = () => {
    previewRequest.current++;
    onOpenChange(false);
    scheduleFormReset();
  };

  // `flushSync` mounts the tab's field before it takes focus: the button pressed leaves with the
  // URL tab, and the player's next move is to paste.
  const pasteInstead = () => {
    flushSync(() => setActiveTab("text"));
    decklistRef.current?.focus();
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => (v ? onOpenChange(true) : handleClose())}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content
          {...focusReturn}
          className={cn(
            DIALOG_POSITION,
            "flex sm:w-[480px] sm:max-w-[90vw] flex-col gap-4 rounded-t-[var(--lumen-radius-xl)] sm:rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--lumen-shadow-lg)]"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
              {t("import.title")}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t("import.close")}
                className={cn(
                  DIALOG_CLOSE_TARGET,
                  "p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                )}
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Source switch */}
          <SegmentedControl
            aria-label={t("import.source")}
            options={[
              { value: "text", label: t("import.tabText") },
              { value: "url", label: t("import.tabUrl") },
            ]}
            value={activeTab}
            onChange={setActiveTab}
            className={cn(
              "w-fit border border-[var(--line)]",
              TOUCH_BUTTONS_INSIDE
            )}
          />

          {/* URL tab */}
          {activeTab === "url" && (
            <>
              {/* A successful import closes like any other close, so the
                  next opening starts on the Plain Text tab with empty fields. */}
              <ImportFromUrlTab
                format={format}
                newDeck={newDeck}
                onSuccess={handleClose}
                onPasteInstead={pasteInstead}
              />
              <div className={cn(DIALOG_FOOTER_IN_PADDING, "flex justify-end")}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleClose}
                >
                  {t("import.close")}
                </Button>
              </div>
            </>
          )}

          {/* Plain text tab */}
          {activeTab === "text" && (
            <>
              <Dialog.Description className="text-sm text-[var(--text-secondary)]">
                {t.rich(
                  getFormatConfig(format).hasCommander
                    ? "import.description"
                    : "import.descriptionNoCommander",
                  DESCRIPTION_RICH_TAGS
                )}
              </Dialog.Description>

              <textarea
                ref={decklistRef}
                className={cn(
                  textAreaShellClassName,
                  // It gives way to a long preview, but keeps a few lines in sight.
                  "h-48 min-h-24 resize-none font-mono"
                )}
                // The sample list is no name (WCAG 2.2 SC 1.3.1, 4.1.2).
                aria-label={t("import.fieldLabel")}
                placeholder={decklistExample(format)}
                value={text}
                onChange={(e) => {
                  clearPreview();
                  setText(e.target.value);
                  setStatus("idle");
                  setMessage("");
                }}
                disabled={status === "validating"}
              />
              <ImportFileButton
                replacing={text.trim() !== ""}
                disabled={status === "validating"}
                onRead={(result) => {
                  if (result.kind === "read") {
                    clearPreview();
                    setText(result.text);
                  }
                  setStatus(result.kind === "read" ? "idle" : "error");
                  setMessage(result.message);
                }}
              />

              {corrected && (
                <TextImportPreview
                  preview={corrected}
                  reading={preview}
                  joinsOpenDeck={joinsOpenDeck}
                  ruleForAll={{
                    checked: usesRuleForAll,
                    disabled: status !== "idle",
                    onChange: setUsesRuleForAll,
                  }}
                />
              )}
              <TextImportFeedback
                status={status}
                message={message}
                lookup={lookup}
                reading={preview}
                report={report}
              />
              <ImportCardOffers
                offers={imported ? [] : offers}
                answered={answered}
                disabled={status === "validating"}
                onToggle={toggle}
              />
              <TextImportActions
                status={status}
                text={text}
                previewed={corrected !== null}
                lookup={lookup}
                onClose={handleClose}
                onPreview={() => void handlePreview()}
                onImport={() => void handleImport()}
              />
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
