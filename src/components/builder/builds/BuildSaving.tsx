"use client";
/**
 * Whether the build's edits are saved; when they are not, why, and what the player can do.
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/BuildSaving
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type {
  BuildAddress,
  BuildSavingFailure,
  OpenBuild,
} from "@/lib/deck/builds/build-editor";
import { pageBuilds } from "./builds-on-page";
import { SignInAgainLink } from "./SignInAgainLink";
import { useEditSubject } from "./use-refusal-text";
import { showBuild } from "./use-shown-build";

interface BuildSavingProps {
  readonly address: BuildAddress;
  readonly build: OpenBuild;
}

/** The notice of edits not saved, empty while saving works. */
export function BuildSaving({ address, build }: BuildSavingProps) {
  const t = useTranslations("builder.builds.saving");
  const { failure, dropped, droppedTogether } = build;
  const subjectOf = useEditSubject();
  const listed = (subjects: readonly string[]) =>
    subjects.map(subjectOf).join(", ");
  // Mounted at all times, so that a screen reader hears it fill.
  return (
    <div role="alert">
      {failure !== null && (
        <div className="flex items-start gap-2 border-b border-[var(--tone-warning-border)] bg-[var(--tone-warning-fill)] px-3 py-2 text-sm text-[var(--text-primary)] md:px-6">
          <StatusIcon status="warn" className="mt-0.5 h-4 w-4" />
          <div className="min-w-0 flex-1 space-y-2">
            <p>{t(failure)}</p>
            {dropped.length > 0 && (
              <p className="font-medium [overflow-wrap:anywhere]">
                {t("dropped", { names: listed(dropped) })}
              </p>
            )}
            {droppedTogether.length > 0 && (
              <p className="font-medium [overflow-wrap:anywhere]">
                {t("droppedTogether", { names: listed(droppedTogether) })}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <FailureActions
                address={address}
                failure={failure}
                hasWaiting={build.waiting.length > 0}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FailureActions({
  address,
  failure,
  hasWaiting,
}: {
  readonly address: BuildAddress;
  readonly failure: BuildSavingFailure;
  readonly hasWaiting: boolean;
}) {
  const t = useTranslations("builder.builds");
  if (failure === "gone") {
    return (
      <Button
        onClick={() => {
          pageBuilds.forget(address);
          showBuild(address.deckId, null);
        }}
      >
        {t("screen.toMain")}
      </Button>
    );
  }
  const drop = () => pageBuilds.dropWaiting(address);
  // Every edit was refused: there is nothing left to save or to drop.
  if (!hasWaiting) return <Button onClick={drop}>{t("saving.ok")}</Button>;
  return (
    <>
      {failure === "signedOut" && <SignInAgainLink />}
      <Button onClick={() => pageBuilds.retry(address)}>
        {t(failure === "mainChanged" ? "saving.save" : "saving.retry")}
      </Button>
      <Button variant="secondary" onClick={drop}>
        {t("saving.drop")}
      </Button>
    </>
  );
}
