"use client";
// Export modal with multiple format support
import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Printer } from "lucide-react";
import { ProxyExportModal } from "./ProxyExportModal";
import { ExportArenaCoverage } from "./ExportArenaCoverage";
import { ExportNameCheck } from "./ExportNameCheck";
import { ExportNotices } from "./ExportNotices";
import { ExportTargetButtons } from "./ExportTargetButtons";
import { ExportTargetOptions } from "./ExportTargetOptions";
import { RegistrationSheetRow } from "./RegistrationSheetRow";
import { useExportContext } from "@/hooks/useExportContext";
import type { Deck } from "@/lib/deck/types";
import {
  EXPORT_TARGETS,
  NO_EXPORT_CONTEXT,
  NO_EXPORT_OPTIONS,
  exportDeckWithOptions,
  exportPlainText,
  type ExportNotice,
  type ExportOptions,
  type ExportResult,
  type ExportTarget,
} from "@/lib/deck/export";
import { shareOrCopy } from "@/lib/share-or-copy";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { textAreaShellClassName } from "@/components/ui/Input";
import { cn } from "@/components/ui/utils";

interface ExportModalProps {
  readonly deck: Deck;
  readonly onClose: () => void;
}

// Brand names, deliberately not translated. Plain text is not a brand: its
// label comes from the catalog, shared with the import dialog's tab. The table
// text row names TableCommander, the one table whose import was read (I-50
// source 17): Untap.in's paste format is unverified (I-50 requirement 3.6), so
// the row promises nothing for it.
const BRAND_LABELS: Record<Exclude<ExportTarget, "plaintext">, string> = {
  moxfield: "Moxfield",
  arena: "MTG Arena",
  mtgo: "MTGO",
  cockatrice: "Cockatrice",
  xmage: "XMage",
  forge: "Forge",
  tts: "Tabletop Simulator",
  tabletext: "TableCommander",
  tappedout: "TappedOut",
  archidekt: "Archidekt",
  goldfish: "MTGGoldfish",
  edhrec: "EDHRec",
};

/**
 * The notices a target's row shows: all of them once the printings are read;
 * before that, none about a printing, since every printing looks unknown
 * until the read answers (I-50 requirements 1.2 and 2.1).
 */
function shownNotices(
  notices: readonly ExportNotice[],
  printingsRead: boolean
): readonly ExportNotice[] {
  if (printingsRead) return notices;
  return notices.filter(
    ({ kind }) => kind !== "printingMissing" && kind !== "imageMissing"
  );
}

/** What the player ticked under each target's row; a row's choices change its own target only. */
type TickedOptions = Readonly<Partial<Record<ExportTarget, ExportOptions>>>;

/** The choices ticked under `format`'s row: none until the player ticks one. */
function optionsOf(ticked: TickedOptions, format: ExportTarget): ExportOptions {
  return ticked[format] ?? NO_EXPORT_OPTIONS;
}

export function ExportModal({ deck, onClose }: ExportModalProps) {
  const t = useTranslations("deck");
  const [copied, setCopied] = useState<ExportTarget | null>(null);
  const [showProxy, setShowProxy] = useState(false);
  const previewId = useId();
  const formatLabel = (format: ExportTarget): string =>
    format === "plaintext" ? t("import.tabText") : BRAND_LABELS[format];
  // The names each target reads depend on the printings' layouts, which the
  // deck does not store: no output is offered until they are read (I-50 2.1).
  const exportContext = useExportContext(deck);
  const ready = exportContext.status === "ready";
  const context =
    exportContext.status === "ready"
      ? exportContext.context
      : NO_EXPORT_CONTEXT;
  const [ticked, setTicked] = useState<TickedOptions>({});
  // Every target's result, built once per deck, context and options: the rows
  // show its notices before the player copies or downloads (I-50 requirement 1.2).
  const exports = useMemo(
    () =>
      EXPORT_TARGETS.map((format) => ({
        format,
        result: exportDeckWithOptions(deck, format, {
          context,
          options: optionsOf(ticked, format),
        }),
      })),
    [deck, context, ticked]
  );

  // On a phone, copy opens the share sheet (I-50 requirement 5.4); only a
  // copy to the clipboard says "Copied!".
  const handleCopy = async (format: ExportTarget, result: ExportResult) => {
    const outcome = await shareOrCopy({
      text: result.content,
      title: deck.name,
    });
    if (outcome !== "copied") return;
    setCopied(format);
    setTimeout(() => setCopied(null), 2000);
  };

  const totalDeckCards =
    deck.cards
      .filter((c) => c.zone === "main")
      .reduce((s, c) => s + c.quantity, 0) +
    (deck.commander ? 1 : 0) +
    (deck.partner ? 1 : 0);

  const previewText = exportPlainText(deck, context);
  const totalCards =
    deck.cards.reduce((s, c) => s + c.quantity, 0) +
    (deck.commander ? 1 : 0) +
    (deck.partner ? 1 : 0);

  return (
    <>
      {showProxy && (
        <ProxyExportModal deck={deck} onClose={() => setShowProxy(false)} />
      )}
      {/* Capped to the viewport: a paper deck's notice lists can make the dialog taller than a
          laptop screen, so its body scrolls under the title bar and Close stays in view. */}
      <Modal
        open
        onClose={onClose}
        title={t("export.title")}
        className="flex max-h-[90dvh] flex-col"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Preview, named by its visible heading (WCAG 2.2 SC 1.3.1, 4.1.2) */}
          <div className="px-5 pt-4">
            <label
              htmlFor={previewId}
              className="block text-xs text-[var(--text-secondary)] uppercase tracking-wide mb-2"
            >
              {t("export.deckList", { count: totalCards })}
            </label>
            <textarea
              id={previewId}
              readOnly
              value={previewText}
              className={cn(
                textAreaShellClassName,
                "h-36 resize-none font-mono text-xs text-[var(--text-secondary)]"
              )}
            />
          </div>

          <div className="px-5 pt-3">
            <ExportNameCheck deck={deck} state={exportContext} />
          </div>

          {/* Export buttons */}
          <div className="px-5 pb-4 pt-2 space-y-2">
            {exports.map(({ format, result }) => (
              <div key={format}>
                <ExportTargetButtons
                  format={format}
                  label={formatLabel(format)}
                  result={result}
                  ready={ready}
                  copied={copied === format}
                  onCopy={() => handleCopy(format, result)}
                />
                {format === "arena" ? (
                  <ExportArenaCoverage
                    deck={deck}
                    state={exportContext}
                    format={formatLabel(format)}
                  />
                ) : null}
                <ExportTargetOptions
                  deck={deck}
                  format={format}
                  label={formatLabel(format)}
                  options={optionsOf(ticked, format)}
                  onChange={(options) =>
                    setTicked((current) => ({ ...current, [format]: options }))
                  }
                />
                <ExportNotices
                  format={formatLabel(format)}
                  notices={shownNotices(result.notices, ready)}
                />
              </div>
            ))}
            <RegistrationSheetRow deck={deck} />
            {/* Proxy export */}
            <div className="pt-2 border-t border-[var(--border)]">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowProxy(true)}
                disabled={totalDeckCards === 0}
                className="w-full justify-start"
                title={
                  totalDeckCards === 0
                    ? t("export.addCardsForProxy")
                    : t("export.proxyTooltip")
                }
              >
                <Printer className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                {t("export.proxySheets")}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
