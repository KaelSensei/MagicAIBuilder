"use client";
/**
 * The deck a slot holds, why it no longer fits if so, and the other decks that would.
 *
 * Deck building context (ui).
 *
 * @module components/deck/projects/BuiltSlot
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { SlotDeck, SlotView } from "@/lib/deck/projects/project-view";
import { SlotButton } from "./SlotButton";
import { useCommanderNames, useIdentityWords } from "./use-project-words";
import type { useSlotActions } from "./use-slot-actions";

interface BuiltSlotProps {
  readonly slot: Extract<SlotView, { readonly state: "built" }>;
  readonly actions: ReturnType<typeof useSlotActions>;
}

function DeckName({ deck }: { readonly deck: SlotDeck }) {
  const commanderNames = useCommanderNames();
  return (
    <div className="min-w-0">
      <Link
        href={`/builder/${deck.id}`}
        className={cn(
          "inline-flex min-h-6 items-center text-[var(--accent-text)] underline-offset-2 hover:underline",
          TOUCH_MIN_HEIGHT
        )}
      >
        {deck.name}
      </Link>
      {deck.commanders.length > 0 && (
        <p className="text-xs">{commanderNames(deck.commanders)}</p>
      )}
    </div>
  );
}

export function BuiltSlot({ slot, actions }: BuiltSlotProps) {
  const t = useTranslations("projects.slot");
  const identityWords = useIdentityWords();
  const { alsoFits, deck, isPinned, misfit } = slot;
  return (
    <div className="space-y-3">
      <DeckName deck={deck} />
      {misfit && (
        <p className="text-[var(--text-primary)]">
          {misfit.kind === "otherIdentity"
            ? t("otherIdentity", { identity: identityWords(misfit.identity) })
            : t("otherFormat")}
        </p>
      )}
      {isPinned && (
        <div>
          {!misfit && <p>{t("chosen")}</p>}
          <SlotButton
            label={t("unpin")}
            about={actions.words}
            busy={actions.busy}
            onPress={actions.unpin}
          />
        </div>
      )}
      {alsoFits.length > 0 && (
        <div className="space-y-2">
          <p>{t("alsoFits")}</p>
          {/* No list inside the list of the slots: a reader would count both. */}
          {alsoFits.map((other) => (
            <div
              key={other.id}
              className="flex flex-wrap items-center justify-between gap-x-3"
            >
              <DeckName deck={other} />
              <SlotButton
                label={t("pin")}
                about={other.name}
                busy={actions.busy}
                onPress={() => actions.pin(other)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
