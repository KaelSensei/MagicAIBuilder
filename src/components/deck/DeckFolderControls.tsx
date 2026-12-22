"use client";

import { useCallback, useEffect, useState } from "react";
import { FolderPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Deck } from "@/lib/deck/types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DeckBulkFolderMove } from "./DeckBulkFolderMove";
import { DeckFolderActions, type DeckFolderOption } from "./DeckFolderActions";
import { FolderName } from "./FolderName";
import { LibraryTool } from "./LibraryTool";

const FOLDER_TAB_CLASS =
  "inline-flex h-8 items-center rounded-[var(--radius-control)] px-2.5 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] aria-pressed:bg-[var(--surface-hover)] aria-pressed:font-medium aria-pressed:text-[var(--text-primary)]";

interface Props {
  readonly decks: readonly Pick<Deck, "id" | "name" | "folderId">[];
  readonly filterId: string;
  readonly onFilterChange: (folderId: string) => void;
  readonly onMoved: () => Promise<void>;
}

/**
 * Creates, filters and assigns private folders for decks owned by the viewer.
 * The folders are tabs of the library's toolbar; creating, renaming and filling
 * them is the "Organize" tool beside them. Render it inside a `flex flex-wrap`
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

  const loadFolders = useCallback(async () => {
    const response = await fetch("/api/deck-folders");
    if (!response.ok) return;
    const body: unknown = await response.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("folders" in body) ||
      !Array.isArray(body.folders)
    )
      return;
    setFolders(
      body.folders.filter(
        (folder): folder is DeckFolderOption =>
          typeof folder === "object" &&
          folder !== null &&
          "id" in folder &&
          typeof folder.id === "string" &&
          "name" in folder &&
          typeof folder.name === "string"
      )
    );
  }, []);

  useEffect(() => {
    void loadFolders();
  }, [loadFolders]);

  const createFolder = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    const response = await fetch("/api/deck-folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    if (response.ok) {
      setName("");
      await loadFolders();
    }
    setBusy(false);
  };

  const tabs = [
    { id: "all", label: t("all") },
    { id: "", label: t("unfiled") },
    ...folders.map((folder) => ({
      id: folder.id,
      label: <FolderName name={folder.name} />,
    })),
  ];

  return (
    <>
      <div className="mr-auto flex flex-wrap items-center gap-1">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filterId === id}
            onClick={() => onFilterChange(id)}
            className={FOLDER_TAB_CLASS}
          >
            {label}
          </button>
        ))}
      </div>
      <LibraryTool label={t("organize")} icon={FolderPlus}>
        <div className="space-y-3">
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
              setBusy={setBusy}
              onChanged={loadFolders}
              onDeleted={(folderId) => {
                if (filterId === folderId) onFilterChange("all");
              }}
            />
          </div>
          <DeckBulkFolderMove
            decks={decks}
            folders={folders}
            busy={busy}
            setBusy={setBusy}
            onMoved={onMoved}
          />
        </div>
      </LibraryTool>
    </>
  );
}
