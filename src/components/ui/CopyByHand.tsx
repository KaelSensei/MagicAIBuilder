"use client";
/**
 * What a Copy button leaves when the browser refuses the clipboard and the page
 * does not show the same text: the refusal, and the text in a field to copy by
 * hand.
 *
 * Shared UI, beside `CopyRefusedNotice`, for a button that also offers no file.
 *
 * @module ui/CopyByHand
 */
import { useTranslations } from "next-intl";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { textAreaShellClassName } from "@/components/ui/Input";
import { cn } from "@/components/ui/utils";

/** The refusal and the text, whole, which a focus on the field selects. */
export function CopyByHand({ text }: { readonly text: string }) {
  const t = useTranslations("common.clipboard");
  return (
    <div className="basis-full space-y-2">
      <CopyRefusedNotice instead="select" />
      <textarea
        readOnly
        value={text}
        aria-label={t("textToCopy")}
        onFocus={(event) => event.currentTarget.select()}
        className={cn(
          textAreaShellClassName,
          "h-24 resize-none font-mono text-xs"
        )}
      />
    </div>
  );
}
