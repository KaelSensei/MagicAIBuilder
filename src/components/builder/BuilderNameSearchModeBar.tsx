"use client";

import { useTranslations } from "next-intl";
import { Crown, Package } from "lucide-react";
import { HelpTip } from "@/components/help/HelpTip";
import { cn } from "@/components/ui/utils";
import { getFormatConfig } from "@/lib/deck/formats";
import type { Deck } from "@/lib/deck/types";
import { partnerSlotLabel, supportsPartner } from "@/lib/deck/pairing";

/** What the toggles find, and what the disabled Companion waits for (I-64 requirement 4.5). */
function ModesHelp({ deck }: { readonly deck: Deck }) {
  const t = useTranslations("builder.searchToggles");
  const whatTheyFind = t("help", {
    hasPartner: String(supportsPartner(deck.pairingType)),
    partner: partnerSlotLabel(deck.pairingType),
  });
  return (
    <HelpTip
      label={t("about")}
      explains={{
        text: deck.commander
          ? whatTheyFind
          : `${whatTheyFind} ${t("setCommanderFirst")}.`,
      }}
    />
  );
}

export interface BuilderNameSearchModeBarProps {
  readonly deck: Deck;
  readonly commanderMode: boolean;
  readonly partnerMode: boolean;
  readonly companionMode: boolean;
  readonly onToggleCommander: () => void;
  readonly onTogglePartner: () => void;
  readonly onToggleCompanion: () => void;
}

const MODE_CLASS =
  "flex min-h-6 items-center gap-1 rounded border px-1.5 py-0.5 text-xs whitespace-nowrap transition-colors";
/** An active pick is outlined, not only recoloured. */
const MODE_ON_CLASS =
  "border-[var(--border)] bg-[var(--accent-soft)] text-[var(--text-primary)]";
const MODE_OFF_CLASS =
  "border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]";

/**
 * Commander / partner / companion search toggles for the builder name search tab.
 *
 * Nothing in a format without a commander (CR 903.3): it has no command zone to fill, and the
 * builder seats a companion only beside a commander. That holds for a deck switched there with
 * its commander still on it.
 */
export function BuilderNameSearchModeBar({
  deck,
  commanderMode,
  partnerMode,
  companionMode,
  onToggleCommander,
  onTogglePartner,
  onToggleCompanion,
}: BuilderNameSearchModeBarProps) {
  const t = useTranslations("builder");
  if (!getFormatConfig(deck.format).hasCommander) return null;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        aria-pressed={commanderMode}
        onClick={onToggleCommander}
        className={cn(
          MODE_CLASS,
          commanderMode
            ? MODE_ON_CLASS
            : MODE_OFF_CLASS
        )}
      >
        <Crown className="w-3 h-3" />
        {t("searchToggles.commander")}
      </button>
      {supportsPartner(deck.pairingType) && (
        <button
          type="button"
          aria-pressed={partnerMode}
          onClick={onTogglePartner}
          className={cn(
            MODE_CLASS,
            partnerMode
              ? MODE_ON_CLASS
              : MODE_OFF_CLASS
          )}
        >
          <Crown className="w-3 h-3" />
          {partnerSlotLabel(deck.pairingType)}
        </button>
      )}
      <button
        type="button"
        disabled={!deck.commander}
        aria-pressed={companionMode}
        onClick={onToggleCompanion}
        className={cn(
          MODE_CLASS,
          companionMode
            ? MODE_ON_CLASS
            : MODE_OFF_CLASS,
          !deck.commander && "opacity-40"
        )}
      >
        <Package className="w-3 h-3" />
        {t("searchToggles.companion")}
      </button>
      <ModesHelp deck={deck} />
    </div>
  );
}
