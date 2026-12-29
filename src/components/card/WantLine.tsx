"use client";
/**
 * What pressing "I want it" on a printing came to, said inside the printing selector.
 *
 * Card catalog (ui). In the dialog rather than in a toast, which a screen reader does not reach
 * behind it. The live region is there from the start, so that it is heard.
 *
 * @module components/card/WantLine
 */
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { WantNews } from "@/hooks/useWantPrinting";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";
import { usePrintingLabels } from "./use-printing-label";

/** The refusals this place has a sentence of its own for. */
function refusalKey(why: WantedRefusal) {
  switch (why) {
    case "signedOut":
    case "tooMany":
    case "gone":
    case "notReady":
      return why;
    default:
      return "failed";
  }
}

export function WantLine({ news }: { readonly news: WantNews | null }) {
  const t = useTranslations("card.printing.want");
  const labels = usePrintingLabels();
  return (
    <div className="text-xs break-words text-(--text-secondary)">
      {/* Not a second `status`: the selector's one says what the printing rule picks. */}
      <p aria-live="polite">
        {news?.kind === "saving" && t("saving")}
        {(news?.kind === "added" || news?.kind === "listed") &&
          t(news.kind, {
            printing: labels.long(news.printing) || news.printing.name,
          })}
      </p>
      {news?.kind === "refused" && (
        <ErrorLine>{t(`refused.${refusalKey(news.why)}`)}</ErrorLine>
      )}
    </div>
  );
}
