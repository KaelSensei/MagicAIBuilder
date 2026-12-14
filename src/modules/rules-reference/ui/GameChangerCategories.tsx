/**
 * The Game Changers in force, sorted by the categories Wizards gave them (#2127).
 *
 * Rules reference context, `ui/`. Presentational, rendered on the server so the names reach no
 * browser bundle. The names come from the format-rules context, not from Scryfall, whose list can
 * lag behind an announcement: the section names its date and links its source.
 *
 * @module rules-reference/ui/GameChangerCategories
 */
import { useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import {
  currentCommanderRules,
  GAME_CHANGER_CATEGORIES,
  type GameChangerCategory,
} from "@/modules/format-rules";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";

/** One list per category, under the date and link of the announcement. */
export function GameChangerCategories() {
  const t = useTranslations("rules.categories");
  const format = useFormatter();
  const titleId = useId();
  const { announcedOn, url } = currentCommanderRules();

  return (
    <section
      aria-labelledby={titleId}
      className="w-full max-w-5xl mx-auto px-4 pb-8 flex flex-col gap-4"
    >
      <div>
        <h2 id={titleId} className="text-xl font-bold">
          {t("title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t("intro")}
        </p>
        <OutboundLink href={url} className="text-sm underline">
          {t("source", { date: announcementDayText(format, announcedOn) })}
        </OutboundLink>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GAME_CHANGER_CATEGORIES.map((category) => (
          <CategoryList key={category.id} category={category} />
        ))}
      </div>
    </section>
  );
}

function CategoryList({
  category: { id, cards },
}: Readonly<{ category: GameChangerCategory }>) {
  const t = useTranslations("rules.categories");
  const titleId = useId();

  return (
    <div>
      <h3 id={titleId} className="font-semibold">
        {t(id, { count: cards.length })}
      </h3>
      <ul
        aria-labelledby={titleId}
        className="mt-1 text-sm text-[var(--text-secondary)]"
      >
        {cards.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>
  );
}
