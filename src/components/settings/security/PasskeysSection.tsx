"use client";
/**
 * The passkeys of the account on Settings → Security: the list, and the ways to
 * add, rename and take one away (I-61 requirements 3.1, 3.6 and 7.5).
 *
 * A browser without passkeys can still read the list and take one away: that is
 * how the owner of a lost device closes it.
 *
 * @module components/settings/security/PasskeysSection
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import type { ListedWaysIn } from "@/lib/auth/account-security/security-contract";
import { usePasskeysHere } from "@/lib/auth/passkeys/browser-passkeys";
import { PasskeyRow } from "./PasskeyRow";
import { usePasskeyChanges } from "./usePasskeyChanges";

/** Props of {@link PasskeysSection}. */
export interface PasskeysSectionProps {
  readonly waysIn: ListedWaysIn;
  /** Something changed: read the account again. */
  readonly onChanged: () => void;
}

/** The section, inside the page's `<main>`. */
export function PasskeysSection({ waysIn, onChanged }: PasskeysSectionProps) {
  const t = useTranslations("settings.security.passkeys");
  const canAdd = usePasskeysHere();
  const { busy, news, dialog, headingRef, add, rename, remove, mayRemove } =
    usePasskeyChanges(waysIn, onChanged);
  const { passkeys, hasPassword, hasGoogle } = waysIn;

  return (
    <section
      aria-labelledby="passkeys-heading"
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)] shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        ref={headingRef}
        id="passkeys-heading"
        tabIndex={-1}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p>{t("explain")}</p>
      {hasGoogle && !hasPassword && passkeys.length === 0 && (
        <p>{t("onlyGoogle")}</p>
      )}

      <output className="block text-[var(--text-primary)] empty:hidden">
        {news?.kind === "done" ? news.message : null}
      </output>
      {news?.kind === "refused" && (
        <ErrorLine className="text-sm">{t(`failure.${news.why}`)}</ErrorLine>
      )}

      <ul className="divide-y divide-[var(--line)] empty:hidden">
        {passkeys.map((passkey) => (
          <PasskeyRow
            key={passkey.id}
            passkey={passkey}
            busy={busy}
            mayRemove={mayRemove}
            onRename={(name) => void rename(passkey, name)}
            onRemove={(endsOthers) => void remove(passkey, endsOthers)}
          />
        ))}
      </ul>

      {canAdd ? (
        <Button
          variant="secondary"
          size="md"
          aria-disabled={busy}
          onClick={() => !busy && void add()}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("add")}
        </Button>
      ) : (
        <p>{t("unsupported")}</p>
      )}
      {dialog}
    </section>
  );
}
