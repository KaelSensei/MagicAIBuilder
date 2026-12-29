"use client";
/**
 * The viewer's saved-deck library: their folders, each with its saved decks,
 * the unfiled saved decks, and the folder tools (create, rename, delete, move
 * a deck).
 *
 * Community context (UI). Every write goes through the community client and
 * is followed by a reload of the whole library, so the page shows what the
 * server holds; any rejection shows one failure banner with a retry, except
 * a refused rename or delete, told in its dialog (`SavedFolderActions`). Not
 * responsible for: the request wire format
 * (`lib/community/community-client.ts`) and the reading of one library entry
 * (`lib/community/deck-folders.ts`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Folder, FolderPlus, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  createSavedDeckFolder,
  fetchSavedDeckLibrary,
  savePublicDeck,
} from "@/lib/community/community-client";
import type { SavedDeckFoldersResponse } from "@/lib/community/deck-folders";
import { SavedDeckCard } from "./SavedDeckCard";
import { SavedFolderActions } from "./SavedFolderActions";

const EMPTY: SavedDeckFoldersResponse = { folders: [], unfiled: [] };

/** Private library for organizing bookmarks of public decks. */
export function SavedDeckLibrary() {
  const t = useTranslations("deck.savedFolders");
  const [data, setData] = useState<SavedDeckFoldersResponse>(EMPTY);
  const [name, setName] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const library = useRef<HTMLElement>(null);
  const libraryElement = useCallback(() => library.current, []);

  // The library stays on screen while it is read again after a write, or the
  // button that asked would leave with it and take the focus along.
  const load = useCallback(async () => {
    try {
      setData(await fetchSavedDeckLibrary());
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = () => {
    setState("loading");
    void load();
  };

  /** Runs one library write, then reloads; a rejection shows the failure banner. */
  const writeThenReload = useCallback(
    async (write: () => Promise<unknown>, afterWrite?: () => void) => {
      try {
        await write();
      } catch {
        return setState("error");
      }
      afterWrite?.();
      await load();
    },
    [load]
  );

  const createFolder = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await writeThenReload(
      () => createSavedDeckFolder(trimmed),
      () => setName("")
    );
  };

  const moveDeck = useCallback(
    (deckId: string, folderId: string) =>
      writeThenReload(() => savePublicDeck(deckId, folderId || null)),
    [writeThenReload]
  );

  if (state === "loading")
    return (
      <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t("loading")}
      </div>
    );

  const sections = [
    { id: "", name: t("unfiled"), savedDecks: data.unfiled },
    ...data.folders,
  ];
  return (
    <section
      ref={library}
      tabIndex={-1}
      aria-label={t("title")}
      className="space-y-8"
    >
      {state === "error" && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-fill)] px-4 py-3 text-sm text-[var(--tone-danger)]"
        >
          <StatusIcon status="error" />
          <span>{t("failed")}</span>
          <button
            type="button"
            onClick={retry}
            className={cn(
              "ml-auto font-semibold hover:underline",
              TOUCH_MIN_HEIGHT
            )}
          >
            {t("retry")}
          </button>
        </div>
      )}
      <div className="flex max-w-lg gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          // No caption names the field, and a placeholder is no name
          // (WCAG 2.2 SC 1.3.1 and 4.1.2).
          aria-label={t("newFolderLabel")}
          placeholder={t("newFolderPlaceholder")}
          className={cn(
            "min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm",
            TOUCH_MIN_HEIGHT
          )}
        />
        <button
          type="button"
          onClick={() => void createFolder()}
          className={cn(
            "inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]",
            TOUCH_MIN_HEIGHT
          )}
        >
          <FolderPlus className="h-4 w-4 shrink-0" />
          {t("createFolder")}
        </button>
      </div>
      {sections.every((section) => section.savedDecks.length === 0) ? (
        <EmptyState
          className="mx-auto max-w-prose items-center py-12 text-center"
          help="share-a-deck"
        >
          {t("empty")}
        </EmptyState>
      ) : (
        sections.map(
          (section) =>
            section.savedDecks.length > 0 && (
              <section key={section.id || "unfiled"} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Folder className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <h2 className="min-w-0 font-semibold wrap-anywhere">
                    {section.name}
                  </h2>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {section.savedDecks.length}
                  </span>
                  {section.id && (
                    <SavedFolderActions
                      folder={section}
                      onChanged={load}
                      returnFocusFallback={libraryElement}
                    />
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {section.savedDecks.map((saved) => (
                    <SavedDeckCard
                      key={saved.deck.id}
                      saved={saved}
                      folderId={section.id}
                      folders={data.folders}
                      moveDeck={moveDeck}
                    />
                  ))}
                </div>
              </section>
            )
        )
      )}
    </section>
  );
}
