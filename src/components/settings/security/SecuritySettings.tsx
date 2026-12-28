"use client";
/**
 * What Settings → Security holds under its title: the passkeys, Google,
 * two-step sign-in, the sessions and the log, read from the server each time the page opens.
 *
 * @module components/settings/security/SecuritySettings
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import { GoogleSection } from "./GoogleSection";
import { PasskeysSection } from "./PasskeysSection";
import { SecurityEventsSection } from "./SecurityEventsSection";
import { SessionsSection } from "./SessionsSection";
import { TwoStepSection } from "./two-step/TwoStepSection";
import { ACCOUNT_SECURITY_KEY, fetchAccountSecurity } from "./security-request";

/** The sections, or what stands in for them. */
export function SecuritySettings() {
  const t = useTranslations("settings.security");
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ACCOUNT_SECURITY_KEY,
    queryFn: fetchAccountSecurity,
    // An old list would show a session that has ended as open.
    staleTime: 0,
    gcTime: 0,
  });

  if (data?.kind === "signed-out") {
    return (
      <div className="space-y-2 text-sm">
        <ErrorLine className="text-sm">{t("signedOut")}</ErrorLine>
        <Link
          href="/auth/signin"
          className={cn(
            "inline-flex items-center text-[var(--accent-text)] underline underline-offset-2",
            TOUCH_MIN_HEIGHT
          )}
        >
          {t("signIn")}
        </Link>
      </div>
    );
  }
  return (
    <>
      {isError && (
        <div className="space-y-2">
          <ErrorLine className="text-sm">{t("failed")}</ErrorLine>
          <Button
            variant="secondary"
            aria-disabled={isFetching}
            onClick={() => void refetch()}
            className={TOUCH_MIN_HEIGHT}
          >
            {t("retry")}
          </Button>
        </div>
      )}
      {data === undefined && !isError && (
        <output aria-busy="true" className="block text-sm">
          {t("loading")}
        </output>
      )}
      {data && (
        <>
          {data.security.waysIn && data.security.passkeysOffered && (
            <PasskeysSection
              waysIn={data.security.waysIn}
              onChanged={() => void refetch()}
            />
          )}
          {data.security.waysIn && (
            <GoogleSection isLinked={data.security.waysIn.hasGoogle} />
          )}
          {data.security.twoStep && (
            <TwoStepSection
              twoStep={data.security.twoStep}
              hasPasskey={(data.security.waysIn?.passkeys.length ?? 0) > 0}
              onChanged={() => void refetch()}
            />
          )}
          <SessionsSection
            sessions={data.security.sessions}
            onEnded={() => void refetch()}
          />
          <SecurityEventsSection events={data.security.events} />
        </>
      )}
    </>
  );
}
