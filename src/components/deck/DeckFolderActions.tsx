"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  deleteDeckFolder,
  renameDeckFolder,
  type DeckFolderOption,
} from "@/lib/deck/deck-folder-client";
import type { FolderFailure } from "./FolderFailureLine";

interface Props {
  readonly folders: readonly DeckFolderOption[];
  readonly busy: boolean;
  /** Runs a change while the buttons wait, then tells the failure it answers. */
  readonly run: (change: () => Promise<FolderFailure | null>) => Promise<void>;
  readonly onRenamed: () => Promise<void>;
  /** The folder is gone and its decks are unfiled. */
  readonly onDeleted: (folderId: string) => Promise<void>;
}

/** Provides explicit rename and safe-delete actions for private deck folders. */
export function DeckFolderActions({
  folders,
  busy,
  run,
  onRenamed,
  onDeleted,
}: Props) {
  const t = useTranslations("deck.home.folders");
  const [folderId, setFolderId] = useState("");

  const rename = async () => {
    const folder = folders.find((candidate) => candidate.id === folderId);
    if (!folder) return;
    const name = window.prompt(t("renamePrompt"), folder.name)?.trim();
    if (!name || name === folder.name) return;
    await run(async () => {
      const refusal = await renameDeckFolder(folder.id, name);
      if (refusal !== null) return { change: "rename", refusal };
      await onRenamed();
      return null;
    });
  };

  const remove = async () => {
    if (!folderId || !window.confirm(t("deleteConfirm"))) return;
    await run(async () => {
      const refusal = await deleteDeckFolder(folderId);
      // A folder already deleted in another tab is what the player asked for.
      if (refusal !== null && refusal !== "missing")
        return { change: "delete", refusal };
      setFolderId("");
      await onDeleted(folderId);
      return null;
    });
  };

  if (folders.length === 0) return null;
  return (
    <div className="flex gap-2">
      <select
        aria-label={t("manageLabel")}
        value={folderId}
        onChange={(event) => setFolderId(event.target.value)}
        className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--background)] px-2 py-2 text-xs"
      >
        <option value="">{t("chooseFolder")}</option>
        {folders.map((folder) => (
          <option key={folder.id} value={folder.id}>
            {folder.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-label={t("rename")}
        disabled={busy || !folderId}
        onClick={() => void rename()}
        className="rounded border border-[var(--line)] p-2 disabled:opacity-40"
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={t("delete")}
        disabled={busy || !folderId}
        onClick={() => void remove()}
        className="rounded border border-red-500/40 p-2 text-red-400 disabled:opacity-40"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
