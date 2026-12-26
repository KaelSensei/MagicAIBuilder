"use client";
/**
 * The panel of the share popover: the sharing switch and, once a link is live,
 * the link itself with its copy button; under them, the way to the deck's embed
 * code. Owns no state beyond the clipboard
 * flag; `SharePopover` drives it with `useShareLink`.
 */
import { useTranslations } from "next-intl";
import { CodeXml, Copy, Check, Link2, Loader2, X } from "lucide-react";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { ShareLinkState } from "@/hooks/useShareLink";

interface SharePopoverPanelProps {
  /** The dialog's element id, which the trigger's `aria-controls` names. */
  readonly id: string;
  readonly link: ShareLinkState;
  /** Opens the dialog that hands out the deck's embed code. */
  readonly onEmbed: () => void;
  readonly onClose: () => void;
}

/** The link row: the URL, selected on focus, and a copy button that announces the copy or its refusal. */
function ShareLinkRow({ shareUrl }: { readonly shareUrl: string }) {
  const t = useTranslations("deck");
  const [copied, copy, refused] = useCopyToClipboard();

  return (
    <div className="space-y-2">
      <p className="text-xs text-[var(--text-secondary)]">
        {t("share.anyoneCanView")}
      </p>
      <div className="flex items-center gap-1.5">
        <input
          readOnly
          value={shareUrl}
          aria-label={t("share.linkLabel")}
          onFocus={(e) => e.currentTarget.select()}
          className="flex-1 truncate rounded border border-[var(--border)] bg-[var(--background)] px-2 py-1.5 text-xs text-[var(--text-secondary)]"
        />
        <button
          type="button"
          onClick={() => void copy(shareUrl)}
          aria-label={copied ? t("share.copiedLink") : t("share.copyLink")}
          title={t("share.copyLink")}
          className="shrink-0 rounded border border-[var(--line)] p-1.5 text-[var(--text-secondary)] transition-all hover:border-[var(--border)] hover:text-[var(--text-primary)]"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[var(--tone-success)]" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
      {refused && <CopyRefusedNotice instead="select" />}
    </div>
  );
}

/** The way to the embed code, which needs a public deck and no share link. */
function EmbedRow({ onEmbed }: Pick<SharePopoverPanelProps, "onEmbed">) {
  const t = useTranslations("deck.embed");
  return (
    <button
      type="button"
      onClick={onEmbed}
      aria-haspopup="dialog"
      className={cn(
        "mt-3 flex w-full items-center gap-2 border-t border-[var(--line)] pt-3 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]",
        TOUCH_MIN_HEIGHT
      )}
    >
      <CodeXml className="h-4 w-4" aria-hidden="true" />
      {t("openDeck")}
    </button>
  );
}

/** Whether a share link is live, in words and a tinted icon. */
function ShareLinkStatus({ isEnabled }: { readonly isEnabled: boolean }) {
  const t = useTranslations("deck");
  return (
    <div className="flex items-center gap-2">
      {/* Not the globe and padlock of the visibility switch: a link says
          nothing of whether the deck is public. */}
      <Link2
        className={cn(
          "w-4 h-4",
          isEnabled
            ? "text-[var(--accent-text)]"
            : "text-[var(--text-secondary)]"
        )}
      />
      <span className="text-sm text-[var(--text-primary)]">
        {isEnabled ? t("share.linkActive") : t("share.noLink")}
      </span>
    </div>
  );
}

/**
 * A non-modal dialog named "Share deck", drawn under the trigger.
 *
 * It is a native `<dialog open>`: the element carries the dialog role itself,
 * and `SharePopover` keeps the closing (Escape, a press outside) and the
 * anchoring, which a modal `showModal()` would take over. The user-agent
 * stylesheet centres a dialog in its containing block and caps its size to
 * that block, so the classes reset the left edge, the margins and the caps.
 *
 * The switch is named for the action it performs next ("Enable sharing" /
 * "Disable sharing") and is disabled while a request is in flight.
 */
export function SharePopoverPanel({
  id,
  link,
  onEmbed,
  onClose,
}: SharePopoverPanelProps) {
  const t = useTranslations("deck");
  const tCommon = useTranslations("common");
  const { isEnabled, shareUrl, loading } = link;

  return (
    <dialog
      open
      id={id}
      aria-label={t("share.title")}
      className="absolute left-auto right-0 top-full z-50 m-0 mt-2 w-72 max-w-none max-h-none rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 text-[var(--text-primary)] shadow-[var(--lumen-shadow-md)]"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          {t("share.title")}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={tCommon("actions.close")}
          className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <ShareLinkStatus isEnabled={isEnabled} />
        <button
          type="button"
          onClick={isEnabled ? link.revoke : link.enable}
          disabled={loading}
          role="switch"
          aria-checked={isEnabled}
          aria-label={
            isEnabled ? t("share.disableSharing") : t("share.enableSharing")
          }
          className={cn(
            "relative h-5 w-10 shrink-0 rounded-full transition-colors duration-200",
            isEnabled ? "bg-[var(--accent)]" : "bg-[var(--border)]",
            loading && "cursor-not-allowed opacity-60"
          )}
        >
          {loading ? (
            <Loader2 className="absolute inset-0 m-auto w-3 h-3 animate-spin text-[var(--on-accent)]" />
          ) : (
            <span
              className={cn(
                "absolute left-0.5 top-0.5 h-4 w-4 rounded-full shadow transition-transform duration-200",
                isEnabled ? "translate-x-5 bg-[var(--on-accent)]" : "translate-x-0 bg-white"
              )}
            />
          )}
        </button>
      </div>

      {isEnabled && shareUrl !== null && <ShareLinkRow shareUrl={shareUrl} />}
      {!isEnabled && (
        <p className="text-xs text-[var(--text-secondary)]">
          {t("share.enableToGenerate")}
        </p>
      )}
      <EmbedRow onEmbed={onEmbed} />
    </dialog>
  );
}
