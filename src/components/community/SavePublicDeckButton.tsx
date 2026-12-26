"use client";
/**
 * The "Save to a folder" control of a public deck page, beside the plain "Save"
 * of `PublicDeckActions`, which files the deck nowhere: opens a small panel that
 * lists the viewer's folders, then bookmarks the deck in the chosen one or
 * unfiled.
 *
 * Community context (UI). Both the folder read and the save go through the
 * community client; any rejection shows one failure line in the panel and
 * leaves the choice in place. Hidden from visitors and from the deck's owner.
 * Not responsible for: the request wire format
 * (`lib/community/community-client.ts`).
 */
import { useState } from "react";
import { Bookmark, Check, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  fetchSavedDeckLibrary,
  savePublicDeck,
} from "@/lib/community/community-client";
import type { SavedDeckFolder } from "@/lib/community/deck-folders";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";

interface Props {
  readonly deckId: string;
  readonly isSignedIn: boolean;
  readonly isOwner: boolean;
}

/** Saves a public deck as a private bookmark in an optional personal folder. */
export function SavePublicDeckButton({ deckId, isSignedIn, isOwner }: Props) {
  const t = useTranslations("deck.savedFolders");
  const [open, setOpen] = useState(false);
  const [folders, setFolders] = useState<readonly SavedDeckFolder[]>([]);
  const [folderId, setFolderId] = useState("");
  const [status, setStatus] = useState<
    "idle" | "loading" | "saving" | "saved" | "error"
  >("idle");

  if (!isSignedIn || isOwner) return null;

  const show = async () => {
    setOpen(true);
    setStatus("loading");
    try {
      const library = await fetchSavedDeckLibrary();
      setFolders(library.folders);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  };

  const save = async () => {
    setStatus("saving");
    try {
      await savePublicDeck(deckId, folderId || null);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };

  if (status === "saved" && !open)
    return (
      <span className="inline-flex items-center gap-1 text-xs text-[var(--tone-success)]">
        <Check className="h-3.5 w-3.5" />
        {t("saved")}
      </span>
    );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void show()}
        className={`flex items-center gap-1.5 text-left text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] ${TOUCH_MIN_HEIGHT}`}
      >
        <Bookmark className="h-3.5 w-3.5" />
        {t("saveDeck")}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-3 w-72 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{t("chooseFolder")}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("close")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {status === "loading" ? (
            <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-[var(--accent-text)]" />
          ) : (
            <>
              <label className="mt-3 block text-xs text-[var(--text-secondary)]">
                {t("folder")}
                <select
                  value={folderId}
                  onChange={(event) => setFolderId(event.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-primary)]"
                >
                  <option value="">{t("unfiled")}</option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </label>
              {status === "error" && (
                <ErrorLine className="mt-2">{t("failed")}</ErrorLine>
              )}
              {status === "saved" ? (
                <p className="mt-3 flex items-center gap-1 text-xs text-[var(--tone-success)]">
                  <Check className="h-3.5 w-3.5" />
                  {t("saved")}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={status === "saving"}
                  className="mt-3 w-full rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
                >
                  {status === "saving" ? t("saving") : t("save")}
                </button>
              )}
              <Link
                href="/saved-decks"
                className="mt-3 block text-center text-xs text-[var(--accent-text)] hover:underline"
              >
                {t("manage")}
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
