"use client";
/**
 * What the collection page says when the collection could not be read.
 *
 * Collection context, page UI.
 *
 * @module components/collection/CollectionLoadNotice
 */
import { useTranslations } from "next-intl";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { cn } from "@/components/ui/utils";

/** The failure, and Try again. The rows already on the page stay. */
export function CollectionLoadNotice({ onRetry }: { readonly onRetry: () => Promise<void> }) {
  const t = useTranslations("collection");
  return (
    <div role="alert" className={cn(cardSurfaceClassName, "flex flex-wrap items-center gap-3 border-amber-500/30 p-4 text-sm")}>
      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
      <span>{t("loadFailed")}</span>
      <Button type="button" variant="secondary" size="sm" onClick={() => void onRetry()}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {t("retry")}
      </Button>
    </div>
  );
}
