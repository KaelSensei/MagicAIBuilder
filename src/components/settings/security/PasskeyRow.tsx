"use client";
/**
 * One passkey of the list on Settings → Security, with the ways to rename it and
 * to take it away.
 *
 * @module components/settings/security/PasskeyRow
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import type { ListedPasskey } from "@/lib/auth/account-security/security-contract";
import { RemovePasskeyDialog, RenamePasskeyDialog } from "./PasskeyDialogs";
import { usePlaceText } from "./use-place-text";

/** Props of {@link PasskeyRow}. */
export interface PasskeyRowProps {
  readonly passkey: ListedPasskey;
  /** A change is under way: no other starts. */
  readonly busy: boolean;
  /** @returns whether to ask before removing; false when it cannot be removed */
  readonly mayRemove: () => boolean;
  readonly onRename: (name: string) => void;
  readonly onRemove: (endOtherSessions: boolean) => void;
}

/** The line. */
export function PasskeyRow({
  passkey,
  busy,
  mayRemove,
  onRename,
  onRemove,
}: PasskeyRowProps) {
  const t = useTranslations("settings.security.passkeys");
  const { moment } = usePlaceText();
  const detailsId = useId();
  const [asking, setAsking] = useState<"rename" | "remove" | null>(null);
  const { name, backedUp, createdAt, lastUsedAt } = passkey;

  const close = () => setAsking(null);
  const askToRemove = () => {
    if (!busy && mayRemove()) setAsking("remove");
  };

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1 basis-48 space-y-0.5">
        <p className="font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">
          {name}
        </p>
        <p id={detailsId} className="text-xs">
          {t("added", { date: moment(createdAt) })}
          {" · "}
          {lastUsedAt === null
            ? t("neverUsed")
            : t("lastUsed", { date: moment(lastUsedAt) })}
          {" · "}
          {backedUp ? t("synced") : t("oneDevice")}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          aria-label={t("renameNamed", { name })}
          aria-disabled={busy}
          onClick={() => !busy && setAsking("rename")}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("renameButton")}
        </Button>
        <Button
          variant="secondary"
          aria-label={t("removeNamed", { name })}
          aria-describedby={detailsId}
          aria-disabled={busy}
          onClick={askToRemove}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("removeButton")}
        </Button>
      </div>
      {asking === "rename" && (
        <RenamePasskeyDialog
          name={name}
          onConfirm={(wanted) => {
            close();
            if (wanted !== name) onRename(wanted);
          }}
          onClose={close}
        />
      )}
      {asking === "remove" && (
        <RemovePasskeyDialog
          name={name}
          onConfirm={(endsOthers) => {
            close();
            onRemove(endsOthers);
          }}
          onClose={close}
        />
      )}
    </li>
  );
}
