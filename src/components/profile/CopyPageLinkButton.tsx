"use client";
/**
 * The quiet "Copy link" button of the public deck page: copies the page's
 * address, then says so for two seconds, or that the browser refused (I-08).
 *
 * Community context (ui).
 *
 * @module profile/CopyPageLinkButton
 */
import { Check, Link2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { DeckActionFailure } from "@/components/deck/DeckActionRefusal";
import { usePageLinkCopy } from "@/hooks/usePageLinkCopy";

interface CopyPageLinkButtonProps {
  /** The look of the row of links the button stands in. */
  readonly className: string;
}

/** The button, and its refusal on a line of its own after the row's links. */
export function CopyPageLinkButton({ className }: CopyPageLinkButtonProps) {
  const t = useTranslations("deck.share");
  const { copied, refused, copyLink } = usePageLinkCopy();
  const Icon = copied ? Check : Link2;

  return (
    <>
      <button
        type="button"
        onClick={() => void copyLink()}
        className={className}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {copied ? t("copiedLink") : t("copyLink")}
      </button>
      {refused ? (
        <DeckActionFailure className="order-last basis-full">
          {t("copyLinkFailed")}
        </DeckActionFailure>
      ) : null}
    </>
  );
}
