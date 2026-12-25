/**
 * What one Wizards announcement changed for Commander decks: its card lists, the list totals from
 * that day, and the link to the announcement (I-48 slice 3, requirement 5.1).
 *
 * Rules reference context, `ui/`. Shared by the list of every announcement (`/rules/changes`) and
 * the page of one (`/rules/changes/[date]`), which each give it their own heading.
 *
 * @module rules-reference/ui/AnnouncementChanges
 */
import { useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import {
  commanderRulesOn,
  type CommanderAnnouncement,
} from "@/modules/format-rules";

/** The announcement whose changes to show. */
export interface AnnouncementChangesProps {
  readonly announcement: CommanderAnnouncement;
}

/**
 * The body of one announcement, without its heading: each list's added and removed cards, how
 * many cards each list held from that day, and Wizards' article.
 */
export function AnnouncementChanges({
  announcement: { date, url, changes },
}: AnnouncementChangesProps) {
  const t = useTranslations("rules.changes");
  const rules = commanderRulesOn(date);

  return (
    <>
      {changes.map(({ list, added, removed }) => (
        <div key={list} className="flex flex-col gap-3">
          <CardNames
            label={t(`${list}.added`, { count: added.length })}
            names={added}
          />
          <CardNames
            label={t(`${list}.removed`, { count: removed.length })}
            names={removed}
          />
        </div>
      ))}
      {rules !== null && (
        <p className="text-sm text-[var(--text-secondary)]">
          {t("totals", {
            gameChangers: rules.gameChangers.length,
            banned: rules.banned.length,
          })}
        </p>
      )}
      <OutboundLink
        href={url}
        className="flex items-center [@media(pointer:coarse)]:min-h-11 text-sm underline w-fit"
      >
        {t("source")}
      </OutboundLink>
    </>
  );
}

/** One labelled list of card names in columns of text; nothing when the announcement named none. */
function CardNames({
  label,
  names,
}: {
  readonly label: string;
  readonly names: readonly string[];
}) {
  if (names.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-medium">{label}</h3>
      <ul
        aria-label={label}
        className="mt-1 gap-x-9 text-sm leading-7 text-[var(--text-secondary)] sm:columns-2"
      >
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>
  );
}
