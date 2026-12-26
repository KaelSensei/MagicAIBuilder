"use client";
/**
 * The Rename and Delete buttons of one folder of saved public decks, with the
 * dialogs they open.
 *
 * Community context (ui). Sends the change through the community client; the
 * library reads itself again in `onChanged`, before the dialog closes.
 *
 * @module components/community/SavedFolderActions
 */
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DeleteFolderDialog,
  RenameFolderDialog,
} from "@/components/deck/FolderDialogs";
import {
  CommunityApiError,
  deleteSavedDeckFolder,
  renameSavedDeckFolder,
} from "@/lib/community/community-client";
import {
  folderRefusalOfStatus,
  type DeckFolderOption,
  type FolderRefusal,
} from "@/lib/deck/deck-folder-client";

interface SavedFolderActionsProps {
  readonly folder: DeckFolderOption;
  /** Reads the library again; it must not reject. */
  readonly onChanged: () => Promise<void>;
  /** Where focus goes once the folder, and these buttons, are gone. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** Sends a change to a folder; answers null once done, or why it was refused. */
async function refusalOf(
  send: () => Promise<unknown>
): Promise<FolderRefusal | null> {
  try {
    await send();
    return null;
  } catch (error) {
    return error instanceof CommunityApiError
      ? folderRefusalOfStatus(error.status)
      : "failed";
  }
}

/** Two icon buttons named after the folder; each asks in a dialog first. */
export function SavedFolderActions({
  folder,
  onChanged,
  returnFocusFallback,
}: SavedFolderActionsProps) {
  const t = useTranslations("deck.savedFolders");
  const [asked, setAsked] = useState<"rename" | "delete" | null>(null);
  const close = () => setAsked(null);

  const rename = async (name: string) => {
    const refusal = await refusalOf(() =>
      renameSavedDeckFolder(folder.id, name)
    );
    if (refusal === null) await onChanged();
    return refusal;
  };

  const remove = async () => {
    const refusal = await refusalOf(() => deleteSavedDeckFolder(folder.id));
    // A folder already deleted in another tab is what the player asked for.
    if (refusal !== null && refusal !== "missing") return refusal;
    await onChanged();
    return null;
  };

  return (
    <div className="ml-auto flex gap-1">
      <button
        type="button"
        onClick={() => setAsked("rename")}
        aria-label={t("renameFolder", { name: folder.name })}
        className="rounded p-1.5 hover:bg-[var(--surface-hover)]"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setAsked("delete")}
        aria-label={t("deleteFolder", { name: folder.name })}
        className="rounded p-1.5 text-[var(--tone-danger)] hover:bg-[var(--tone-danger-fill)]"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
      {asked === "rename" && (
        <RenameFolderDialog
          folder={folder}
          onRename={rename}
          onClose={close}
          returnFocusFallback={returnFocusFallback}
        />
      )}
      {asked === "delete" && (
        <DeleteFolderDialog
          folder={folder}
          onDelete={remove}
          onClose={close}
          returnFocusFallback={returnFocusFallback}
        />
      )}
    </div>
  );
}
