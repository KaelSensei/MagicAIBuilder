/**
 * "My reports" on Settings → Account: the way to the problems the player told
 * the team about (I-52 requirement 2.6). The account menu is in the builder's
 * first load, whose budget is spent, so the link lives here.
 *
 * @module components/bug-report/MyReportsLink
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";

/** What the page holds, and a link to it. */
export function MyReportsLink() {
  const t = useTranslations("problemReport.mine");
  return (
    <section
      aria-labelledby="my-reports-link"
      className="space-y-1 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        id="my-reports-link"
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">{t("intro")}</p>
      <Link
        href="/settings/my-reports"
        className={cn(
          "inline-flex items-center text-sm text-[var(--accent-text)] underline underline-offset-2",
          TOUCH_MIN_HEIGHT
        )}
      >
        {t("open")}
      </Link>
    </section>
  );
}
