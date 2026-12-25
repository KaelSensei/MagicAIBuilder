"use client";
/**
 * Deletes the deck saved on this device, once the player confirms (I-19
 * requirement 4.2). Shared by the offline page and the download dialog.
 *
 * @module components/offline/DeleteCopyButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";

interface DeleteCopyButtonProps {
  /** The saved deck's name. */
  readonly name: string;
  /** Deletes the copy; never rejects. */
  readonly onDelete: () => Promise<void>;
}

/** The button and its question. */
export function DeleteCopyButton({ name, onDelete }: DeleteCopyButtonProps) {
  const t = useTranslations("offline");
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  async function confirm() {
    setIsBusy(true);
    await onDelete();
    setIsBusy(false);
    setIsAsking(false);
  }

  return (
    <>
      <Button
        variant="secondary"
        className={TOUCH_MIN_HEIGHT}
        onClick={() => setIsAsking(true)}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {t("dialog.delete")}
      </Button>
      <ConfirmDialog
        open={isAsking}
        title={t("delete.title")}
        confirmLabel={t("delete.confirm")}
        busy={isBusy}
        onConfirm={() => void confirm()}
        onClose={() => setIsAsking(false)}
      >
        <p>{t("delete.body", { name })}</p>
      </ConfirmDialog>
    </>
  );
}
