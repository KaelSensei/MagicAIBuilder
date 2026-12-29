/**
 * The way from Settings → Account to another settings page. The account menu is
 * in the builder's first load, whose budget is spent, so these links live here.
 *
 * @module components/settings/SettingsLinkCard
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";

/** Props of {@link SettingsLinkCard}. */
export interface SettingsLinkCardProps {
  /** The page: its folder, and the group of its texts under `settings`. */
  readonly page: "printings" | "security";
}

/** What the page is for, and a link to it. */
export function SettingsLinkCard({ page }: SettingsLinkCardProps) {
  const t = useTranslations(`settings.${page}`);
  const headingId = `${page}-settings-link`;
  return (
    <section
      aria-labelledby={headingId}
      className="space-y-1 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        id={headingId}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">{t("intro")}</p>
      <Link
        href={`/settings/${page}`}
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
