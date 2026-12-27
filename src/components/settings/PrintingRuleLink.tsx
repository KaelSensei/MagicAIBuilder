/**
 * "Printings" on Settings → Account: the way to the player's printing rule
 * (I-57 slice 4). The account menu is in the builder's first load, whose budget
 * is spent, so the link lives here.
 *
 * @module components/settings/PrintingRuleLink
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";

export function PrintingRuleLink() {
  const t = useTranslations("settings.printings");
  return (
    <section
      aria-labelledby="printing-rule-link"
      className="space-y-1 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        id="printing-rule-link"
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">{t("intro")}</p>
      <Link
        href="/settings/printings"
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
