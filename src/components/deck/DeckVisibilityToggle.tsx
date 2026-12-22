"use client";
// Toggle deck visibility: Public (visible on profile) vs Private
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Globe, Lock, Loader2 } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import { logger } from "@/lib/logger";

interface DeckVisibilityToggleProps {
  readonly deckId: string;
  readonly initialIsPublic: boolean;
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

  const handleToggle = async () => {
    if (loading) return;
    setLoading(true);
    const next = !isPublic;
    try {
      const res = await fetch(`/api/decks/${deckId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: next }),
      });
      if (res.ok) {
        setIsPublic(next);
      }
    } catch (err) {
      logger.error("Unexpected error", "DeckVisibilityToggle", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={cn("ml-1 flex items-center gap-2 border-l border-[var(--line)] pl-3 whitespace-nowrap", className)}>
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
          "relative w-9 h-5 rounded-full transition-colors duration-200 shrink-0",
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
              isPublic ? "translate-x-4 bg-[var(--on-accent)]" : "translate-x-0 bg-white"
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

      {isPublic && !username && (
        <span
          className="ml-1 max-w-[9rem] truncate text-xs text-[var(--text-secondary)]"
          title={t("visibility.noUsername")}
        >
          {t("visibility.noUsername")}
        </span>
      )}
    </div>
  );
}
