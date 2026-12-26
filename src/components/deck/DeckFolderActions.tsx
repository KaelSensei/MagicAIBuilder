"use client";

import { useCallback, useRef, useState, type Ref } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  deleteDeckFolder,
  renameDeckFolder,
  type DeckFolderOption,
  type FolderRefusal,
} from "@/lib/deck/deck-folder-client";
import { DeleteFolderDialog, RenameFolderDialog } from "./FolderDialogs";

interface Props {
  readonly folders: readonly DeckFolderOption[];
  readonly busy: boolean;
  /**
   * Runs a change to a folder while the panel's buttons wait, reads the folders
   * again after a refusal, and hands the refusal back for the dialog to tell.
   */
  readonly attempt: (
    change: () => Promise<FolderRefusal | null>
  ) => Promise<FolderRefusal | null>;
  readonly onRenamed: () => Promise<void>;
  /** The folder is gone and its decks are unfiled. */
  readonly onDeleted: (folderId: string) => Promise<void>;
  /** Where focus goes once the last folder, and with it the list to choose from, is gone. */
  readonly lastFolderFocus: () => HTMLElement | null;
}

/** The question on screen, and the folder it was asked about, which may leave the list meanwhile. */
interface AskedChange {
  readonly change: "rename" | "delete";
  readonly folder: DeckFolderOption;
}

interface FolderSelectProps {
  readonly ref: Ref<HTMLSelectElement>;
  readonly folders: readonly DeckFolderOption[];
  /** Empty while no folder is chosen. */
  readonly chosenId: string;
  readonly onChoose: (folderId: string) => void;
}

/** The list the player picks the folder to change from. */
function FolderSelect({ ref, folders, chosenId, onChoose }: FolderSelectProps) {
  const t = useTranslations("deck.home.folders");
  return (
    <select
      ref={ref}
      aria-label={t("manageLabel")}
      value={chosenId}
      onChange={(event) => onChoose(event.target.value)}
      className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--background)] px-2 py-2 text-xs"
    >
      <option value="">{t("chooseFolder")}</option>
      {folders.map((folder) => (
        <option key={folder.id} value={folder.id}>
          {folder.name}
        </option>
      ))}
    </select>
  );
}

interface FolderQuestionProps {
  readonly asked: AskedChange;
  readonly onRename: (
    folder: DeckFolderOption,
    name: string
  ) => Promise<FolderRefusal | null>;
  readonly onDelete: (
    folder: DeckFolderOption
  ) => Promise<FolderRefusal | null>;
  readonly onClose: () => void;
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** The dialog of the change asked for. */
function FolderQuestion({
  asked: { change, folder },
  onRename,
  onDelete,
  ...dialog
}: FolderQuestionProps) {
  return change === "rename" ? (
    <RenameFolderDialog
      {...dialog}
      folder={folder}
      onRename={(name) => onRename(folder, name)}
    />
  ) : (
    <DeleteFolderDialog
      {...dialog}
      folder={folder}
      onDelete={() => onDelete(folder)}
    />
  );
}

/** Provides explicit rename and safe-delete actions for private deck folders. */
export function DeckFolderActions({
  folders,
  busy,
  attempt,
  onRenamed,
  onDeleted,
  lastFolderFocus,
}: Props) {
  const t = useTranslations("deck.home.folders");
  const [folderId, setFolderId] = useState("");
  const [asked, setAsked] = useState<AskedChange | null>(null);
  const folderList = useRef<HTMLSelectElement>(null);
  const focusFolderList = useCallback(
    () => folderList.current ?? lastFolderFocus(),
    [lastFolderFocus]
  );
  // Undefined too once the chosen folder was deleted in another tab.
  const chosen = folders.find((folder) => folder.id === folderId);

  const ask = (change: AskedChange["change"]) => {
    if (chosen) setAsked({ change, folder: chosen });
  };

  const rename = (folder: DeckFolderOption, name: string) =>
    attempt(async () => {
      const refusal = await renameDeckFolder(folder.id, name);
      if (refusal === null) await onRenamed();
      return refusal;
    });

  const remove = (folder: DeckFolderOption) =>
    attempt(async () => {
      const refusal = await deleteDeckFolder(folder.id);
      // A folder already deleted in another tab is what the player asked for.
      if (refusal !== null && refusal !== "missing") return refusal;
      setFolderId("");
      await onDeleted(folder.id);
      return null;
    });

  if (folders.length === 0 && asked === null) return null;
  return (
    <div className="flex gap-2">
      <FolderSelect
        ref={folderList}
        folders={folders}
        chosenId={chosen?.id ?? ""}
        onChoose={setFolderId}
      />
      <button
        type="button"
        aria-label={t("rename")}
        disabled={busy || !chosen}
        onClick={() => ask("rename")}
        className="rounded border border-[var(--line)] p-2 disabled:opacity-40"
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={t("delete")}
        disabled={busy || !chosen}
        onClick={() => ask("delete")}
        className="rounded border border-[var(--tone-danger-border)] p-2 text-[var(--tone-danger)] disabled:opacity-40"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      {asked && (
        <FolderQuestion
          asked={asked}
          onRename={rename}
          onDelete={remove}
          onClose={() => setAsked(null)}
          returnFocusFallback={focusFolderList}
        />
      )}
    </div>
  );
}
