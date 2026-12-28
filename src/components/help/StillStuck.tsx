/**
 * The end of every page of the help centre: the way to the report form, for a
 * reader the page did not help (I-64 requirement 7.1).
 *
 * Site context, ui. Nothing names the article here: the link reads the page it
 * is on, so an article's page attaches its own.
 *
 * @module components/help/StillStuck
 */
import { useTranslations } from "next-intl";
import { ReportProblemLink } from "@/components/bug-report/ReportProblemLink";
import { LINK_CLASS } from "@/components/methods/MethodLayout";

/** "Still stuck? Report a problem", as one link. */
export function StillStuck() {
  const t = useTranslations("help");
  return (
    <ReportProblemLink className={`${LINK_CLASS} self-start text-sm`}>
      {t("stillStuck")}
    </ReportProblemLink>
  );
}
