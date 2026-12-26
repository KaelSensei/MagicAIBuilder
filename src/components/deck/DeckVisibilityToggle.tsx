"use client";
/**
 * The builder's switch between a public deck, on its owner's profile and open
 * to anyone, and a private one.
 *
 * The switch shows what the server last confirmed. A refused change leaves it
 * where it was and says so in a toast, so an owner never takes a public deck
 * for a private one (I-08).
 *
 * Under the switch of a public deck stands a link to choose a username, for an
 * owner who has none (`ChooseUsernameLink`): on its own line, so that the deck
 * name in the same bar keeps its room.
 *
 * @module components/deck/DeckVisibilityToggle
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Globe, Lock, Loader2 } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import {
  DECK_VISIBILITY_FAILURE_MESSAGES,
  useDeckFailureReport,
} from "@/hooks/useDeckFailureReport";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { updateDeck } from "@/lib/db/deck-api";

/** The link's code, in a chunk of its own: most decks open private. */
const chooseUsernameCode = onDemandPart("ChooseUsernameLink", () =>
  import("./ChooseUsernameLink").then((module) => module.ChooseUsernameLink)
);

interface DeckVisibilityToggleProps {
  readonly deckId: string;
  readonly initialIsPublic: boolean;
  /** The owner's username, when the page knows it; without it, the link looks it up. */
  readonly username?: string | null;
  readonly className?: string;
}

export function DeckVisibilityToggle({
  deckId,
  initialIsPublic,
  username,
  className,
}: DeckVisibilityToggleProps) {
  const t = useTranslations("deck");
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  const [loading, setLoading] = useState(false);
  const chooseUsername = useOnDemandPart(
    chooseUsernameCode,
    isPublic && !username
  );
  const reportFailure = useDeckFailureReport(DECK_VISIBILITY_FAILURE_MESSAGES);

  const handleToggle = async () => {
    if (loading) return;
    setLoading(true);
    const next = !isPublic;
    try {
      await updateDeck(deckId, { isPublic: next });
      setIsPublic(next);
    } catch (error) {
      reportFailure("changeDeckVisibility", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={cn(
        "ml-1 flex flex-col justify-center border-l border-[var(--line)] pl-3 whitespace-nowrap",
        className
      )}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggle}
          disabled={loading}
          role="switch"
          aria-checked={isPublic}
          aria-label={
            isPublic ? t("visibility.makePrivate") : t("visibility.makePublic")
          }
          className={cn(
            // The box around the switch makes it a 44 px target under a thumb.
            "relative w-9 h-5 rounded-full transition-colors duration-200 shrink-0 [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-3",
            isPublic ? "bg-[var(--tone-success)]" : "bg-[var(--border)]",
            loading && "opacity-60 cursor-not-allowed"
          )}
        >
          {loading ? (
            <Loader2 className="absolute inset-0 m-auto w-3 h-3 animate-spin text-[var(--on-accent)]" />
          ) : (
            <span
              className={cn(
                "absolute top-0.5 left-0.5 w-4 h-4 rounded-full shadow transition-transform duration-200",
                isPublic
                  ? "translate-x-4 bg-[var(--on-accent)]"
                  : "translate-x-0 bg-white"
              )}
            />
          )}
        </button>

        <div className="flex items-center gap-1.5">
          {isPublic ? (
            <Globe className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          )}
          <span className="text-xs text-[var(--text-secondary)]">
            {isPublic ? t("visibility.public") : t("visibility.private")}
          </span>
        </div>

        {isPublic && (
          // The localized Link keeps the owner's locale prefix (/fr/deck/{id});
          // a hand-built /deck/{id} sent a French owner to the English page.
          <Link
            href={`/deck/${deckId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-[var(--accent-text)] hover:underline ml-1"
          >
            {t("visibility.view")}
          </Link>
        )}
      </div>

      {isPublic && !username && chooseUsername.status === "ready" && (
        <chooseUsername.value />
      )}
    </div>
  );
}
