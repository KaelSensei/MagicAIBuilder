"use client";
/**
 * The line a Copy button shows when the browser refuses the clipboard: nothing
 * was copied, and how to take the text all the same.
 *
 * Shared UI. `useCopyToClipboard` answers `refused`; the component that owns
 * the button shows this line near it. An alert, so a screen reader hears the
 * answer to the press.
 *
 * @module ui/CopyRefusedNotice
 */
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";

interface CopyRefusedNoticeProps {
  /**
   * What the player does instead: `"download"` where a button beside this one
   * gives the same text as a file, `"select"` where the text is on screen.
   */
  readonly instead: "download" | "select";
  readonly className?: string;
}

/** Says that nothing was copied, and what to do instead. */
export function CopyRefusedNotice({
  instead,
  className,
}: CopyRefusedNoticeProps) {
  const t = useTranslations("common.clipboard");
  return (
    <p
      role="alert"
      className={cn("text-xs text-[var(--tone-danger)]", className)}
    >
      {instead === "download" ? t("refusedDownload") : t("refusedSelect")}
    </p>
  );
}
