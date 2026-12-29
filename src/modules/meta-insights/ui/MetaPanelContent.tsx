"use client";
/**
 * What the meta panel holds once it is open: the links to the community decks
 * and to EDHREC, the popular cards, the meta shifts and the recent tournament
 * decks. Without a commander it asks the visitor to pick one.
 *
 * Meta-insights context, `ui/`. `MetaPanel` loads this module on demand, so
 * the sections and the two sources' readers stay out of the builder's first
 * load (I-71 slice 7). It stays mounted while the panel is closed: the cards
 * read and the filter are there again at the next opening. `useMetaPanel`
 * (`client/`) owns the reads, the section components render them.
 *
 * @module meta-insights/ui/MetaPanelContent
 */
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { motion } from "@/components/ui/motion";
import { useMetaPanel } from "@/modules/meta-insights/client/useMetaPanel";
import { CommanderMetaLinks } from "./CommanderMetaLinks";
import { EdhrecCardsSection } from "./EdhrecCardsSection";
import { MetaShiftsSection } from "./MetaShiftsSection";
import { TournamentDecksSection } from "./TournamentDecksSection";

/** The deck the panel describes, and what adding a popular card does to it. */
export interface MetaPanelDeck {
  /** The deck's commander; null until one is chosen. */
  readonly commanderName: string | null;
  /** The deck's card names, for the in-deck check and the "not in deck" filter. */
  readonly deckCardNames: ReadonlySet<string>;
  readonly onAddCard: (cardName: string) => void;
}

/** The deck, and what the content and the panel's header tell each other. */
export interface MetaPanelContentProps extends MetaPanelDeck {
  /** Whether the panel is open. */
  readonly expanded: boolean;
  /** Told whether either source loads, for the header's spinner; stable across renders. */
  readonly onFetchingChange: (isFetching: boolean) => void;
}

/**
 * The open panel's sections. Nothing is fetched until it is opened; Refresh
 * reads both sources again past the server cache.
 */
export function MetaPanelContent({
  commanderName,
  deckCardNames,
  onAddCard,
  expanded,
  onFetchingChange,
}: MetaPanelContentProps) {
  const t = useTranslations("deck");
  const panel = useMetaPanel(commanderName, deckCardNames, expanded);
  const { isFetching } = panel;
  useEffect(() => onFetchingChange(isFetching), [isFetching, onFetchingChange]);

  return (
    // Not animated when it takes the place of the loading line, which it would first close.
    <AnimatePresence initial={false}>
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="px-3 pb-3 space-y-4">
            {commanderName ? (
              <>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={panel.refresh}
                    disabled={isFetching}
                    className="ml-auto flex items-center gap-1 text-[0.6875rem] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-40"
                  >
                    <RefreshCw className="w-3 h-3" />
                    {t("meta.refresh")}
                  </button>
                </div>
                <CommanderMetaLinks commanderName={commanderName} />
                <EdhrecCardsSection
                  edhrec={panel.edhrec}
                  deckCardNames={deckCardNames}
                  onAddCard={onAddCard}
                />
                <MetaShiftsSection shifts={panel.shifts} />
                <TournamentDecksSection tournament={panel.tournament} />
              </>
            ) : (
              <p className="text-xs text-[var(--text-secondary)] text-center py-4">
                {t("meta.selectCommander")}
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
