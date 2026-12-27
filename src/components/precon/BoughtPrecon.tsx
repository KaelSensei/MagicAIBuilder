"use client";
/**
 * "I bought this precon" (I-17): one press adds the box's cards to the player's
 * collection, and one press takes exactly that back.
 *
 * A guest has no collection, so the action leads them to sign in and back here.
 *
 * @module precon/BoughtPrecon
 */
import { useId, useRef, type ReactNode } from "react";
import { PackageCheck, Undo2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  useBoughtPrecon,
  type BoughtPreconNotice,
} from "@/hooks/useBoughtPrecon";
import { useCallbackToThisPage } from "@/hooks/useCallbackToThisPage";
import type { OpenablePrecon } from "@/hooks/useOpenPrecon";
import { authPageHref } from "@/lib/auth/callback-url";
import type { BoxRefusal } from "@/lib/collection/precon-box/save-box";
import { SecondBoxQuestion } from "./SecondBoxQuestion";

const ACTION_CLASS = cn("w-full", TOUCH_MIN_HEIGHT);
const NOTE_CLASS = "mt-2 text-xs text-[var(--text-secondary)]";

/** The action for a player, or the way to sign in for a guest. */
export function BoughtPrecon(precon: OpenablePrecon) {
  const { status } = useSession();
  // While the session loads, a press asks the server, which refuses a guest.
  return status === "unauthenticated" ? (
    <GuestAction />
  ) : (
    <PlayerAction {...precon} />
  );
}

function GuestAction() {
  const t = useTranslations("precon.bought");
  const noteId = useId();
  return (
    <>
      <SignInLink describedBy={noteId}>
        <PackageCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t("guestAction")}
      </SignInLink>
      <p id={noteId} className={NOTE_CLASS}>
        {t("guestNote")}
      </p>
    </>
  );
}

/** Leads to sign-in, and back to this page. */
function SignInLink({
  describedBy,
  children,
}: {
  readonly describedBy?: string;
  readonly children: ReactNode;
}) {
  const callbackUrl = useCallbackToThisPage();
  return (
    <ButtonLink
      href={authPageHref("/auth/signin", callbackUrl)}
      variant="secondary"
      aria-describedby={describedBy}
      className={ACTION_CLASS}
    >
      {children}
    </ButtonLink>
  );
}

function PlayerAction(precon: OpenablePrecon) {
  const t = useTranslations("precon.bought");
  const noteId = useId();
  const action = useRef<HTMLButtonElement>(null);
  const bought = useBoughtPrecon(precon);
  const { work, notice, canUndo, isAsking } = bought;
  const { name, cardCount: count } = precon.summary;

  // The button pressed leaves the page with its answer; the focus must not leave with it.
  const focusAction = () => action.current?.focus();

  return (
    <>
      <Button
        ref={action}
        variant="secondary"
        aria-describedby={noteId}
        aria-disabled={work !== null}
        onClick={() => void bought.add()}
        className={ACTION_CLASS}
      >
        <PackageCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t(work === "adding" ? "adding" : "action")}
      </Button>
      <p id={noteId} className={NOTE_CLASS}>
        {t("note", { count })}
      </p>
      {isAsking && (
        <SecondBoxQuestion
          name={name}
          count={count}
          onConfirm={() => {
            focusAction();
            void bought.add(true);
          }}
          onCancel={() => {
            focusAction();
            bought.dismissQuestion();
          }}
        />
      )}
      <Outcome notice={notice} count={count} />
      {canUndo && (
        <>
          <Button
            variant="ghost"
            aria-disabled={work !== null}
            onClick={() => {
              focusAction();
              void bought.undo();
            }}
            className={cn("mt-1", ACTION_CLASS)}
          >
            <Undo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t(work === "undoing" ? "undoing" : "undo")}
          </Button>
          <p className="text-center text-xs text-[var(--text-secondary)]">
            {t("undoNote")}
          </p>
        </>
      )}
    </>
  );
}

interface OutcomeProps {
  readonly notice: BoughtPreconNotice | null;
  /** Cards in the box. */
  readonly count: number;
}

/** What the last press did. The status region stays mounted, so that a change in it is announced. */
function Outcome({ notice, count }: OutcomeProps) {
  return (
    <>
      <output className="block">
        {notice !== null && notice.kind !== "refused" && (
          <span className="mt-2 flex gap-2 text-sm text-[var(--text-primary)]">
            <StatusIcon status="ok" className="mt-0.5 h-4 w-4" />
            <Done notice={notice} count={count} />
          </span>
        )}
      </output>
      {notice?.kind === "refused" && (
        <Refusal action={notice.action} reason={notice.reason} />
      )}
    </>
  );
}

/** The sentence for a press that worked. */
function Done({
  notice,
  count,
}: {
  readonly notice: Exclude<BoughtPreconNotice, { kind: "refused" }>;
  readonly count: number;
}) {
  const t = useTranslations("precon.bought");
  return notice.kind === "added"
    ? t("added", { count })
    : t("takenBack", { count: notice.copies });
}

function Refusal({
  action,
  reason,
}: {
  readonly action: "add" | "undo";
  readonly reason: BoxRefusal;
}) {
  const t = useTranslations("precon.bought");
  return (
    <>
      <ErrorLine className="mt-2 text-sm">
        {t(refusalKey(action, reason))}
      </ErrorLine>
      {reason === "signed-out" && (
        <div className="mt-2">
          <SignInLink>{t("signIn")}</SignInLink>
        </div>
      )}
    </>
  );
}

/** The message of a refusal, in `precon.bought`. */
function refusalKey(action: "add" | "undo", reason: BoxRefusal) {
  switch (reason) {
    case "collection-changed":
      return "changed";
    case "collection-full":
      return "full";
    case "signed-out":
      return "signedOut";
    case "unknown":
      return "unknown";
    case "failed":
      return action === "add" ? "addFailed" : "undoFailed";
    default: {
      const unhandled: never = reason;
      return unhandled;
    }
  }
}
