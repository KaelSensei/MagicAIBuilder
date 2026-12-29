"use client";
/**
 * Why the wanted list is not shown, and the way to ask again.
 *
 * Collection context (ui): the page and the dialog that gives the list as text both read it.
 *
 * @module components/collection/wanted/UnreadNotice
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";

interface UnreadNoticeProps {
  readonly why: WantedRefusal;
  readonly onRetry: () => void;
}

export function UnreadNotice({ why, onRetry }: UnreadNoticeProps) {
  const t = useTranslations("collection.wanted");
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
