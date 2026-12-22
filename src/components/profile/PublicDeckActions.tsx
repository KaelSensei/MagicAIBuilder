"use client";
/**
 * The action bar of a public deck page: save, fork, share, print and the table
 * view, with the credit to the source deck when this one is a fork and the public forks this
 * one inspired.
 *
 * Community context (ui). Saving and forking need a signed-in visitor and
 * leave the owner's deck untouched: a save bookmarks it as a saved deck of the
 * visitor, a fork copies it into a private deck the visitor owns.
 *
 * @module profile/PublicDeckActions
 */
import { useCallback, useState, type ReactNode } from "react";
import { Bookmark, CopyPlus, Printer, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { TableViewLink } from "@/components/deck/TableViewLink";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import { forkPublicDeck } from "@/lib/db/deck-api";
import type { InspiredForks } from "@/lib/deck/inspired-forks";
import { InspiredForksLine } from "./InspiredForksLine";

/** At least 44 px high under a finger (I-117 requirement 6.1). */
const TOUCH_HEIGHT = "[@media(pointer:coarse)]:min-h-11";

/**
 * A button around one icon: at least 44 px each way under a finger. On a phone
 * the two of them share a line.
 */
const ICON_ACTION_CLASS = `flex-1 sm:flex-none ${TOUCH_HEIGHT} [@media(pointer:coarse)]:min-w-11`;

interface ForkAttribution {
  readonly id: string;
  readonly name: string;
  readonly author: string | null;
}

interface PublicDeckActionsProps {
  readonly deckId: string;
  readonly deckName: string;
  readonly isSignedIn: boolean;
  readonly forkedFrom?: ForkAttribution;
  /** The public decks forked from this one, listed beside the credit. */
  readonly inspiredForks?: InspiredForks;
  /** The page's Export button, which holds the deck's rows; it follows the table view. */
  readonly exportAction?: ReactNode;
}

interface ForkSourceLinkProps {
  /** Id of the public deck this one was forked from. */
  readonly sourceDeckId: string;
  /** The link text: the chunks of the message's `<link>` tag. */
  readonly children: ReactNode;
}

/**
 * Links the fork credit to the source deck's public page, in the reader's
 * locale: the localized `Link` adds the `/fr` prefix a plain anchor dropped
 * (#1842).
 */
function ForkSourceLink({ sourceDeckId, children }: ForkSourceLinkProps) {
  return (
    <Link
      href={`/deck/${sourceDeckId}`}
      className="font-medium text-[var(--accent-text)] hover:underline"
    >
      {children}
    </Link>
  );
}

/**
 * The `<link>` tag handler of `deck.public.forkedFrom`. It is built out here,
 * so `PublicDeckActions` declares no component while it renders (Sonar S6478),
 * and the source deck reaches the link as a prop.
 */
function forkSourceLinkTag(sourceDeckId: string) {
  return function renderForkSourceLink(chunks: ReactNode) {
    return (
      <ForkSourceLink sourceDeckId={sourceDeckId}>{chunks}</ForkSourceLink>
    );
  };
}

/** Actions that preserve ownership boundaries on a public deck page. */
export function PublicDeckActions({
  deckId,
  deckName,
  isSignedIn,
  forkedFrom,
  inspiredForks,
  exportAction,
}: PublicDeckActionsProps) {
  const t = useTranslations("deck");
  const router = useRouter();
  const [forking, setForking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [shared, setShared] = useState(false);

  const handleFork = useCallback(async () => {
    if (!isSignedIn || forking) return;
    setForking(true);
    try {
      const fork = await forkPublicDeck(deckId);
      router.push(`/builder/${fork.id}`);
    } finally {
      setForking(false);
    }
  }, [deckId, forking, isSignedIn, router]);

  const handleSave = useCallback(async () => {
    if (!isSignedIn || saving || saved) return;
    setSaving(true);
    setSaveError(false);
    try {
      const response = await fetch("/api/community/decks/" + deckId + "/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderId: null }),
      });
      if (response.ok) setSaved(true);
      else setSaveError(true);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }, [deckId, isSignedIn, saved, saving]);

  const handleShare = useCallback(async () => {
    const shareData = { title: deckName, url: window.location.href };
    if (navigator.share) await navigator.share(shareData);
    else await navigator.clipboard.writeText(shareData.url);
    setShared(true);
  }, [deckName]);

  let saveLabel = t("savedFolders.save");
  let saveAccessibleLabel = t("public.saveDeck");
  if (saved) {
    saveLabel = t("savedFolders.saved");
    saveAccessibleLabel = t("public.savedDeck");
  } else if (saving) {
    saveLabel = t("savedFolders.saving");
    saveAccessibleLabel = t("public.savingDeck");
  }

  return (
    <div className="flex flex-col gap-2">
      {forkedFrom ? (
        <p className="pb-1 text-xs text-[var(--text-secondary)]">
          {t.rich("public.forkedFrom", {
            source: forkedFrom.author
              ? t("public.forkSource", {
                  name: forkedFrom.name,
                  author: forkedFrom.author,
                })
              : forkedFrom.name,
            link: forkSourceLinkTag(forkedFrom.id),
          })}
        </p>
      ) : null}
      <Button
        onClick={() => void handleFork()}
        disabled={!isSignedIn || forking}
        aria-label={forking ? t("public.forkingDeck") : t("public.forkDeck")}
        className={TOUCH_HEIGHT}
      >
        <CopyPlus className="h-4 w-4" aria-hidden="true" />
        {forking ? t("public.forking") : t("public.fork")}
      </Button>
      {/* Beside the commander, a phone leaves the row 164 px: saving takes a line of its own. */}
      <div className="flex flex-wrap gap-2 sm:flex-nowrap">
        <Button
          variant="secondary"
          onClick={() => void handleSave()}
          disabled={!isSignedIn || saving || saved}
          aria-label={saveAccessibleLabel}
          className={cn("basis-full sm:flex-1", TOUCH_HEIGHT)}
        >
          <Bookmark
            className="h-4 w-4"
            fill={saved ? "currentColor" : "none"}
            aria-hidden="true"
          />
          {saveLabel}
        </Button>
        <Button
          variant="secondary"
          size="icon"
          onClick={() => void handleShare()}
          aria-label={shared ? t("public.deckShared") : t("share.openShare")}
          className={ICON_ACTION_CLASS}
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          onClick={() => window.print()}
          aria-label={t("public.printGuide")}
          className={ICON_ACTION_CLASS}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      <TableViewLink href={`/deck/${deckId}/table`} />
      {exportAction}
      {saveError ? (
        <p role="alert" className="text-xs text-[var(--tone-danger)]">
          {t("public.saveFailed")}
        </p>
      ) : null}
      <div className="text-xs text-[var(--text-secondary)]">
        <InspiredForksLine inspiredForks={inspiredForks} />
      </div>
    </div>
  );
}
