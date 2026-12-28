"use client";
/**
 * The two questions about one passkey: its new name, and whether to take it
 * away. Mount one when it is asked for.
 *
 * @module components/settings/security/PasskeyDialogs
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { MAX_PASSKEY_NAME } from "@/lib/auth/passkeys/passkey-store";

interface PasskeyDialogProps<Answer> {
  /** What the passkey is called now. */
  readonly name: string;
  /** The player confirmed. The dialog is closed by its caller. */
  readonly onConfirm: (answer: Answer) => void;
  readonly onClose: () => void;
}

/** Asks for another name. */
export function RenamePasskeyDialog({
  name,
  onConfirm,
  onClose,
}: PasskeyDialogProps<string>) {
  const t = useTranslations("settings.security.passkeys.rename");
  const inputId = useId();
  const [typed, setTyped] = useState(name);
  const wanted = typed.trim();

  return (
    <ConfirmDialog
      open
      tone="primary"
      title={t("title", { name })}
      confirmLabel={t("save")}
      busy={false}
      confirmDisabled={wanted === ""}
      onConfirm={() => onConfirm(wanted)}
      onClose={onClose}
    >
      <label
        htmlFor={inputId}
        className="block font-medium text-[var(--text-primary)]"
      >
        {t("label")}
      </label>
      <Input
        id={inputId}
        value={typed}
        maxLength={MAX_PASSKEY_NAME}
        autoComplete="off"
        onChange={(event) => setTyped(event.target.value)}
        className="w-full"
      />
    </ConfirmDialog>
  );
}

/** Asks before a passkey goes, and whether the other sessions go with it (requirement 1.8). */
export function RemovePasskeyDialog({
  name,
  onConfirm,
  onClose,
}: PasskeyDialogProps<boolean>) {
  const t = useTranslations("settings.security.passkeys.remove");
  const [endsOthers, setEndsOthers] = useState(true);

  return (
    <ConfirmDialog
      open
      title={t("title", { name })}
      confirmLabel={t("confirm")}
      busy={false}
      onConfirm={() => onConfirm(endsOthers)}
      onClose={onClose}
    >
      <p>{t("body")}</p>
      <label
        className={cn(
          "flex items-center gap-2.5 text-[var(--text-primary)]",
          TOUCH_MIN_HEIGHT
        )}
      >
        <input
          type="checkbox"
          checked={endsOthers}
          onChange={(event) => setEndsOthers(event.target.checked)}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        <span>{t("endOthers")}</span>
      </label>
    </ConfirmDialog>
  );
}
