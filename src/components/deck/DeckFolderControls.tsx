"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FolderPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createDeckFolder,
  fetchDeckFolders,
  type DeckFolderOption,
} from "@/lib/deck/deck-folder-client";
import type { Deck } from "@/lib/deck/types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DeckBulkFolderMove } from "./DeckBulkFolderMove";
import { DeckFolderActions } from "./DeckFolderActions";
import { FolderFailureLine, type FolderFailure } from "./FolderFailureLine";
import { FolderName } from "./FolderName";
import { LibraryTool } from "./LibraryTool";

const FOLDER_TAB_CLASS =
  "inline-flex h-8 items-center justify-center [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11 rounded-[var(--radius-control)] px-2.5 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] aria-pressed:bg-[var(--surface-hover)] aria-pressed:font-medium aria-pressed:text-[var(--text-primary)]";

/** The panel's fields and buttons, at least 44 px under a finger (I-117 requirement 6.1). */
const TOUCH_PANEL_CLASS =
  "[@media(pointer:coarse)]:[&_:is(button,input,select)]:min-h-11 [@media(pointer:coarse)]:[&_button]:min-w-11";

interface Props {
  readonly decks: readonly Pick<Deck, "id" | "name" | "folderId">[];
  readonly filterId: string;
  readonly onFilterChange: (folderId: string) => void;
  /** Reads the decks again, after they changed folder. */
  readonly onMoved: () => Promise<void>;
}

/**
 * Creates, filters and assigns private folders for decks owned by the viewer.
 * The folders are tabs of the library's toolbar; creating, renaming and filling
 * them is the "Organize" tool beside them. A change that was refused, or lost
 * by the network, says so and gives the buttons back. Render it inside a `flex flex-wrap`
 * row (see `LibraryTool`).
 */
export function DeckFolderControls({
  decks,
  filterId,
  onFilterChange,
  onMoved,
}: Props) {
  const t = useTranslations("deck.home.folders");
  const [folders, setFolders] = useState<readonly DeckFolderOption[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<FolderFailure | null>(null);
  const [isUnread, setIsUnread] = useState(false);
  const firstTab = useRef<HTMLButtonElement>(null);
  const firstTabElement = useCallback(() => firstTab.current, []);

  const loadFolders = useCallback(async () => {
    const listed = await fetchDeckFolders();
    setIsUnread(listed === null);
    if (listed !== null) setFolders(listed);
  }, []);

  useEffect(() => {
    void loadFolders();
  }, [loadFolders]);

  /**
   * A refusal can mean that the list on screen is out of date: a folder made or
   * deleted in another tab, or one whose answer the network lost. The refusal is
   * already told, so a list that cannot be read stays as it is.
   */
  const refreshStaleList = async () => {
    const listed = await fetchDeckFolders();
    if (listed !== null) setFolders(listed);
  };

  /**
   * Runs one change: the buttons wait for it and always come back. Hands its
   * failure back to whoever asked; `tell` hears it before the list is read again.
   */
  const attempt = async <Failure,>(
    change: () => Promise<Failure | null>,
    tell?: (refused: Failure | null) => void
  ): Promise<Failure | null> => {
    setBusy(true);
    setFailure(null);
    try {
      const refused = await change();
      tell?.(refused);
      if (refused !== null) await refreshStaleList();
      return refused;
    } finally {
      setBusy(false);
    }
  };

  /** Runs a change asked in the panel, which tells its failure under the control. */
  const run = async (change: () => Promise<FolderFailure | null>) => {
    await attempt(change, setFailure);
  };

  const createFolder = () =>
    run(async () => {
      const refusal = await createDeckFolder(name.trim());
      if (refusal !== null) return { change: "create", refusal };
      setName("");
      await loadFolders();
      return null;
    });

  const tabs = [
    { id: "all", label: t("all") },
    { id: "", label: t("unfiled") },
    ...folders.map((folder) => ({
      id: folder.id,
      label: <FolderName name={folder.name} />,
    })),
  ];

  const failureLine =
    failure === null ? null : <FolderFailureLine failure={failure} />;

  return (
    <>
      <div className="mr-auto flex flex-wrap items-center gap-1">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            ref={id === "all" ? firstTab : undefined}
            type="button"
            aria-pressed={filterId === id}
            onClick={() => onFilterChange(id)}
            className={FOLDER_TAB_CLASS}
          >
            {label}
          </button>
        ))}
        {isUnread ? (
          <p
            role="alert"
            className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--tone-danger)]"
          >
            {t("loadFailed")}
            <button
              type="button"
              onClick={() => void loadFolders()}
              className="font-medium text-[var(--accent-text)] underline underline-offset-2 hover:no-underline [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
            >
              {t("retry")}
            </button>
          </p>
        ) : null}
      </div>
      <LibraryTool label={t("organize")} icon={FolderPlus}>
        <div className={`space-y-3 ${TOUCH_PANEL_CLASS}`}>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr]">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              placeholder={t("namePlaceholder")}
              aria-label={t("namePlaceholder")}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy || !name.trim()}
              onClick={() => void createFolder()}
            >
              {t("create")}
            </Button>
            <DeckFolderActions
              folders={folders}
              busy={busy}
              attempt={attempt}
              onRenamed={loadFolders}
              onDeleted={async (folderId) => {
                if (filterId === folderId) onFilterChange("all");
                await Promise.all([loadFolders(), onMoved()]);
              }}
              lastFolderFocus={firstTabElement}
            />
          </div>
          {/* Beside the control that was refused: under the move form, a phone cuts it off. */}
          {failure?.change === "move" ? null : failureLine}
          <DeckBulkFolderMove
            decks={decks}
            folders={folders}
            busy={busy}
            run={run}
            onMoved={onMoved}
          />
          {failure?.change === "move" ? failureLine : null}
        </div>
      </LibraryTool>
    </>
  );
}
