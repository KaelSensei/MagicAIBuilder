/**
 * One tournament deck of the meta panel: a link to its page on the source site,
 * with its placement, name, event context and format.
 *
 * Meta-insights context, `ui/`. Presentational: the tournament section decides
 * which decks to list.
 *
 * @module meta-insights/ui/TournamentDeckRow
 */
import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import { OutboundLink } from "@/components/ui/OutboundLink";
import type { TournamentDeck } from "@/modules/meta-insights/domain/types";

/** The deck one row links to. */
export interface TournamentDeckRowProps {
  readonly deck: TournamentDeck;
}

/**
 * A deck row that opens the source page in a new tab. The placement badge and
 * the format line appear only when the source gave them. One star per level
 * rates the event, as MTGTop8 does; the stars are on the row, with words for a
 * screen reader, because a hover title hides them from touch and keyboard
 * (I-64 requirement 4.5).
 */
export function TournamentDeckRow({ deck }: TournamentDeckRowProps) {
  const t = useTranslations("deck");
  return (
    <OutboundLink
      href={deck.url}
      className="flex items-start gap-2 px-2 py-2 rounded hover:bg-[var(--surface-hover)] transition-colors group"
    >
      <div className="flex-1 min-w-0">
        <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
          {deck.placement && (
            <span className="shrink-0 px-1 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] text-[0.6875rem] font-semibold tabular-nums">
              #{deck.placement}
            </span>
          )}
          {deck.eventLevel && (
            <span className="shrink-0 text-[0.6875rem] text-[var(--text-secondary)]">
              <span aria-hidden="true">{"★".repeat(deck.eventLevel)}</span>
              <span className="sr-only">
                {t("meta.tournamentEventLevel", { count: deck.eventLevel })}
              </span>
            </span>
          )}
          <span className="truncate">{deck.name}</span>
        </p>
        <p className="text-[0.6875rem] text-[var(--text-secondary)] truncate">
          {[deck.player, deck.event, deck.date].filter(Boolean).join(" · ")}
        </p>
        {deck.format && (
          <p className="text-[0.6875rem] text-[var(--text-secondary)]/70 truncate">
            {deck.format}
          </p>
        )}
      </div>
      {/* Always shown on touch, revealed by hover or focus where the device can hover (I-117 6.2) */}
      <ExternalLink className="w-3 h-3 text-[var(--text-secondary)] shrink-0 mt-0.5 opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100 transition-opacity" />
    </OutboundLink>
  );
}
