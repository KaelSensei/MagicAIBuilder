"use client";
/**
 * Why the deck's builds could not be read, and a button to try again.
 *
 * Deck building (ui), loaded with the dialogs that list them.
 *
 * @module builder/builds/BuildsLoadFailure
 */
import type { UseQueryResult } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { failureKind } from "./request-failure";

/** The reason in words, and the button. */
export function BuildsLoadFailure({
  of: { error, refetch },
}: {
  readonly of: Pick<UseQueryResult, "error" | "refetch">;
}) {
  const kind = failureKind(error);
  const t = useTranslations("builder.builds.dialog");
  return (
    <div className="space-y-2">
      <ErrorLine className="text-sm">
        {t(kind === "other" ? "loadFailed" : kind)}
      </ErrorLine>
      <Button variant="secondary" onClick={() => void refetch()}>
        {t("retry")}
      </Button>
    </div>
  );
}
