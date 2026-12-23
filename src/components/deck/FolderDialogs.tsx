"use client";
/**
 * The two questions about a folder of decks: its new name, and whether to
 * delete it. Shared by the folders of My Decks and those of the saved public
 * decks, which word a refusal alike.
 *
 * Deck library (ui). Mount a dialog when it is asked for: each opening starts
 * from the folder's own name and no failure. Not responsible for: the requests
 * and reading the folders again, which the caller does in `onRename` and
 * `onDelete`.
 *
 * @module deck/FolderDialogs
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import type {
  DeckFolderOption,
  FolderRefusal,
} from "@/lib/deck/deck-folder-client";
import { FolderFailureLine } from "./FolderFailureLine";

/** The longest folder name both folder routes accept. */
const MAX_FOLDER_NAME = 80;

interface FolderDialogProps {
  readonly folder: DeckFolderOption;
  readonly onClose: () => void;
  /** Where focus goes when the button that asked is gone or disabled. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

interface RenameFolderDialogProps extends FolderDialogProps {
  /** Saves the trimmed name; answers null once done, or why not. */
  readonly onRename: (name: string) => Promise<FolderRefusal | null>;
}

/**
 * Asks for a folder's new name. A refusal keeps the dialog and the name typed;
 * the name it already has closes the dialog and sends nothing.
 */
export function RenameFolderDialog({
  folder,
  onRename,
  onClose,
  returnFocusFallback,
}: RenameFolderDialogProps) {
  const t = useTranslations("dialogs");
  const fieldId = useId();
  const [typed, setTyped] = useState(folder.name);
  const name = typed.trim();
  const { busy, failure, confirm } = useConfirmedAction(
    async () => (name === folder.name ? null : onRename(name)),
    onClose
  );

  return (
    <ConfirmDialog
      open
      title={t("renameNamed", { name: folder.name })}
      tone="primary"
      confirmLabel={busy ? t("saving") : t("save")}
      busy={busy}
      confirmDisabled={name === ""}
      failure={
        failure && (
          <FolderFailureLine failure={{ change: "rename", refusal: failure }} />
        )
      }
      onConfirm={() => void confirm()}
      onClose={onClose}
      returnFocusFallback={returnFocusFallback}
    >
      <label htmlFor={fieldId} className="block">
        {t("folder.nameLabel")}
      </label>
      <Input
        id={fieldId}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        maxLength={MAX_FOLDER_NAME}
        autoComplete="off"
        className={cn("w-full", TOUCH_MIN_HEIGHT)}
      />
    </ConfirmDialog>
  );
}

interface DeleteFolderDialogProps extends FolderDialogProps {
  /** Deletes the folder; answers null once it is gone, or why it is not. */
  readonly onDelete: () => Promise<FolderRefusal | null>;
}

/** Asks before a folder is deleted, and says where its decks go. */
export function DeleteFolderDialog({
  folder,
  onDelete,
  onClose,
  returnFocusFallback,
}: DeleteFolderDialogProps) {
  const t = useTranslations("dialogs");
  const { busy, failure, confirm } = useConfirmedAction(onDelete, onClose);

  return (
    <ConfirmDialog
      open
      title={t("deleteNamed", { name: folder.name })}
      confirmLabel={busy ? t("deleting") : t("delete")}
      busy={busy}
      failure={
        failure && (
          <FolderFailureLine failure={{ change: "delete", refusal: failure }} />
        )
      }
      onConfirm={() => void confirm()}
      onClose={onClose}
      returnFocusFallback={returnFocusFallback}
    >
      <p>{t("folder.decksKept")}</p>
    </ConfirmDialog>
  );
}
