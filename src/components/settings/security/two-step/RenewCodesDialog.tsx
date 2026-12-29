"use client";
/**
 * The question before the recovery codes are replaced. Mount it when it is
 * asked for.
 *
 * @module components/settings/security/two-step/RenewCodesDialog
 */
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/** Props of {@link RenewCodesDialog}. */
export interface RenewCodesDialogProps {
  /** How many codes still work, and will not. */
  readonly codesLeft: number;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

/** Asks before the recovery codes a player may have kept stop working. */
export function RenewCodesDialog({
  codesLeft,
  onConfirm,
  onClose,
}: RenewCodesDialogProps) {
  const t = useTranslations("settings.security.twoStep.renewDialog");
  return (
    <ConfirmDialog
      open
      tone="primary"
      title={t("title")}
      confirmLabel={t("confirm")}
      busy={false}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p>{t("body", { count: codesLeft })}</p>
    </ConfirmDialog>
  );
}
