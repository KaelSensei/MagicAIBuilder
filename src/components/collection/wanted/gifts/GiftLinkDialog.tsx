"use client";
/**
 * The dialog of the player's gift link: reads it at each opening, and says why when it cannot.
 *
 * Collection context (ui), loaded on demand by `GiftLinkButton.tsx`.
 *
 * @module components/collection/wanted/gifts/GiftLinkDialog
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Modal } from "@/components/ui/Modal";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";
import { GiftLinkPanel } from "./GiftLinkPanel";
import { useGiftLink } from "./use-gift-link";

/** Why the link is not shown, and the way to ask again. */
function LinkUnread({
  why,
  onRetry,
}: {
  readonly why: WantedRefusal;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("collection.wanted.giftLink");
  if (why === "notReady") return <p>{t("notReady")}</p>;
  const sentence = why === "signedOut" || why === "tooMany" ? why : "failed";
  return (
    <div className="space-y-3">
      <ErrorLine className="text-sm">{t(sentence)}</ErrorLine>
      <Button variant="secondary" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  );
}

/** Mounted while the dialog is open, so each opening reads the link again. */
function GiftLinkReader() {
  const t = useTranslations("collection.wanted.giftLink");
  const { settings, unread, retry, ...changes } = useGiftLink();
  if (settings) return <GiftLinkPanel settings={settings} {...changes} />;
  if (unread) return <LinkUnread why={unread} onRetry={retry} />;
  return <output className="block">{t("loading")}</output>;
}

/** The dialog. */
export function GiftLinkDialog({
  open,
  onClose,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const t = useTranslations("collection.wanted.giftLink");
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("title")}
      maxWidth="max-w-xl"
      className="max-h-[90dvh] overflow-y-auto"
    >
      <div className="space-y-4 px-5 py-4 text-sm text-[var(--text-secondary)]">
        <GiftLinkReader />
      </div>
    </Modal>
  );
}
