"use client";
/**
 * The question before a build is deleted.
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/DeleteBuildDialog
 */
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import {
  deleteDeckBuild,
  type DeckBuildSummary,
} from "@/lib/db/deck-build-api";
import { failureKind } from "./request-failure";

/** Props of {@link DeleteBuildDialog}. */
export interface DeleteBuildDialogProps {
  readonly deckId: string;
  readonly build: DeckBuildSummary;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onDeleted: () => void;
}

/** Names the build and what stays; a failure leaves it as it was and says so. */
export function DeleteBuildDialog({
  deckId,
  build,
  open,
  onClose,
  onDeleted,
}: DeleteBuildDialogProps) {
  const t = useTranslations("builder.builds");
  const deletion = useConfirmedAction(
    async () => {
      try {
        await deleteDeckBuild(deckId, build.id);
        return null;
      } catch (error) {
        return failureKind(error);
      }
    },
    () => {
      onClose();
      onDeleted();
    }
  );
  const { busy, failure } = deletion;

  return (
    <ConfirmDialog
      open={open}
      title={t("delete.title", { name: build.name })}
      confirmLabel={t(busy ? "delete.deleting" : "delete.confirm")}
      busy={busy}
      failure={
        failure && (
          <ErrorLine>
            {t(failure === "other" ? "delete.failed" : `dialog.${failure}`)}
          </ErrorLine>
        )
      }
      onConfirm={() => void deletion.confirm()}
      onClose={() => {
        deletion.reset();
        onClose();
      }}
    >
      <p>{t("delete.explanation")}</p>
    </ConfirmDialog>
  );
}
