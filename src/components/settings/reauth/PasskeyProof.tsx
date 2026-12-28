"use client";
/**
 * "Use a passkey" in the question that asks who is there, for an account that
 * has one, in a browser that can use it (I-61 requirement 2.2).
 *
 * @module components/settings/reauth/PasskeyProof
 */
import { useTranslations } from "next-intl";
import { minutesFrom } from "@/components/settings/retry-after";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import { usePasskeysHere } from "@/lib/auth/passkeys/browser-passkeys";
import {
  requestPasskeyReauth,
  type PasskeyProofFailure,
} from "./reauth-request";

/** The button; nothing in a browser without passkeys. */
export function PasskeyProof({ onProven }: { readonly onProven: () => void }) {
  const t = useTranslations("settings.reauth.passkey");
  const isOffered = usePasskeysHere();
  const { busy, failure, confirm } = useConfirmedAction(
    requestPasskeyReauth,
    onProven
  );
  if (!isOffered) return null;

  return (
    <div className="space-y-2 pt-1">
      <Button
        variant="secondary"
        aria-disabled={busy}
        onClick={() => {
          if (!busy) void confirm();
        }}
        className={TOUCH_MIN_HEIGHT}
      >
        {busy ? t("asking") : t("use")}
      </Button>
      {failure && (
        <ErrorLine className="text-sm">
          <PasskeyFailureText failure={failure} />
        </ErrorLine>
      )}
    </div>
  );
}

/** Why the passkey did not open the way. */
function PasskeyFailureText({
  failure,
}: {
  readonly failure: PasskeyProofFailure;
}) {
  const t = useTranslations("settings.reauth");
  switch (failure.kind) {
    case "signedOut":
      return t("failure.signedOut");
    case "tooManyAttempts":
      return failure.retryAfterSeconds === null
        ? t("failure.tooManyAttemptsLater")
        : t("failure.tooManyAttempts", {
            minutes: minutesFrom(failure.retryAfterSeconds),
          });
    case "givenUp":
    case "notRecorded":
    case "failed":
      return t(`passkey.${failure.kind}`);
    default: {
      const unhandled: never = failure;
      return unhandled;
    }
  }
}
