"use client";
/**
 * "Where you are signed in" on Settings → Security: each live session, this
 * one marked, a way to end one and a way to end all the others (I-61
 * requirements 1.5 and 1.6).
 *
 * @module components/settings/security/SessionsSection
 */
import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useProofRequest } from "@/components/settings/reauth/useProofRequest";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { ListedSession } from "@/lib/auth/account-security/security-contract";
import {
  endOtherSessions,
  endSession,
  type EndRefusal,
} from "./security-request";
import { usePlaceText } from "./use-place-text";
import { useSecurityChange, type SecurityChange } from "./useSecurityChange";

type EndAction = SecurityChange<number, EndRefusal>;

/** Props of {@link SessionsSection}. */
export interface SessionsSectionProps {
  /** This one first; null while the site does not keep them yet. */
  readonly sessions: readonly ListedSession[] | null;
  /** Some sessions ended: read the list again. */
  readonly onEnded: () => void;
}

/** The section, inside the page's `<main>`. */
export function SessionsSection({ sessions, onEnded }: SessionsSectionProps) {
  const t = useTranslations("settings.security.sessions");
  const { device } = usePlaceText();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { ask, dialog } = useProofRequest();
  const { busy, news, run } = useSecurityChange<EndRefusal>({
    ask,
    onChanged: () => {
      // The button that was pressed goes with its session.
      headingRef.current?.focus();
      onEnded();
    },
  });

  const others = sessions?.filter(({ isCurrent }) => !isCurrent) ?? [];
  const endOne = (session: ListedSession): EndAction => ({
    send: () => endSession(session.id),
    describe: (count) =>
      count === 0
        ? t("alreadyEnded")
        : t("endedOne", { device: device(session) }),
  });
  const endAll: EndAction = {
    send: endOtherSessions,
    describe: (count) => t("endedOthers", { count }),
  };

  return (
    <section
      aria-labelledby="sessions-heading"
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)] shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        ref={headingRef}
        id="sessions-heading"
        tabIndex={-1}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p>{sessions === null ? t("unavailable") : t("explain")}</p>

      <output className="block text-[var(--text-primary)] empty:hidden">
        {news?.kind === "done" ? news.message : null}
      </output>
      {news?.kind === "refused" && (
        <ErrorLine className="text-sm">
          {t(news.why === "failed" ? "failed" : "signedOut")}
        </ErrorLine>
      )}

      <ul className="divide-y divide-[var(--line)] empty:hidden">
        {sessions?.map((session) => (
          <SessionRow
            key={session.id}
            session={session}
            busy={busy}
            onEnd={() => void run(endOne(session))}
          />
        ))}
      </ul>

      {sessions !== null && others.length === 0 && <p>{t("nowhereElse")}</p>}
      {others.length > 0 && (
        <EndOthers
          count={others.length}
          busy={busy}
          onEnd={() => void run(endAll)}
        />
      )}
      {dialog}
    </section>
  );
}

/** "Sign out everywhere else", and the question before it. */
function EndOthers({
  count,
  busy,
  onEnd,
}: {
  /** The other sessions on screen. */
  readonly count: number;
  readonly busy: boolean;
  readonly onEnd: () => void;
}) {
  const t = useTranslations("settings.security.sessions");
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <Button
        variant="secondary"
        size="md"
        aria-disabled={busy}
        onClick={() => !busy && setConfirming(true)}
        className={TOUCH_MIN_HEIGHT}
      >
        {t("endOthers")}
      </Button>
      {confirming && (
        <ConfirmDialog
          open
          title={t("confirm.title")}
          confirmLabel={t("confirm.button")}
          busy={false}
          onConfirm={() => {
            setConfirming(false);
            onEnd();
          }}
          onClose={() => setConfirming(false)}
        >
          <p>{t("confirm.body", { count })}</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function SessionRow({
  session,
  busy,
  onEnd,
}: {
  readonly session: ListedSession;
  readonly busy: boolean;
  readonly onEnd: () => void;
}) {
  const t = useTranslations("settings.security.sessions");
  const { device, country, moment } = usePlaceText();
  const detailsId = useId();
  const { isCurrent, method, createdAt, lastSeenAt } = session;

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1 basis-48 space-y-0.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium text-[var(--text-primary)]">
          {device(session)}
          {isCurrent && (
            <span className="rounded border border-[var(--line)] px-2 py-0.5 text-xs font-normal text-[var(--text-secondary)]">
              {t("current")}
            </span>
          )}
        </p>
        <p id={detailsId} className="text-xs">
          {country(session)}
          {" · "}
          {t(`signedIn.${method ?? "unknown"}`, { date: moment(createdAt) })}
          {" · "}
          {isCurrent ? t("inUse") : t("lastUsed", { date: moment(lastSeenAt) })}
        </p>
      </div>
      {!isCurrent && (
        <Button
          variant="secondary"
          aria-label={t("endNamed", { device: device(session) })}
          aria-describedby={detailsId}
          aria-disabled={busy}
          onClick={() => !busy && onEnd()}
          className={cn(TOUCH_MIN_HEIGHT, "shrink-0")}
        >
          {t("end")}
        </Button>
      )}
    </li>
  );
}
