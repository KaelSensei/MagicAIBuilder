"use client";
/**
 * Makes one of two similar decks a build of the other (I-55 2.3, 2.4): which deck keeps the build,
 * the build's name, and what becomes of the other deck.
 *
 * Deck building (ui), loaded with `SimilarDecksDialog`. The creation is the one of the builder's
 * list of builds; it names the main build of the deck kept, read when that deck is chosen.
 *
 * @module deck/similar-decks/PairBuildForm
 */
import { useState, type SyntheticEvent } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { BuildNameField } from "@/components/builder/builds/BuildNameField";
import { BuildFromDeckNotice } from "@/components/builder/builds/CreatedBuild";
import { NewBuildFailure } from "@/components/builder/builds/NewBuildFailure";
import { useNewBuild } from "@/components/builder/builds/use-new-build";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { fetchDeckBuilds } from "@/lib/db/deck-build-api";
import { buildNameOfDeck } from "@/lib/deck/builds/build-name";
import type { FoundPair } from "@/lib/deck/builds/find-near-duplicates";
import { KeptDeckChoice } from "./KeptDeckChoice";

/** Props of {@link PairBuildForm}. */
export interface PairBuildFormProps {
  readonly decks: FoundPair["decks"];
  readonly onCreated: () => void;
}

/** The form, then what was done. */
export function PairBuildForm({ decks, onCreated }: PairBuildFormProps) {
  const t = useTranslations("deck.similar");
  const submitText = useTranslations("builder.builds.create");
  const [first, second] = decks;
  const [keptId, setKeptId] = useState(first.id);
  /** Null until the player types one: the name offered follows their choice of deck. */
  const [typedName, setTypedName] = useState<string | null>(null);
  const [kept, source] =
    keptId === first.id ? [first, second] : [second, first];
  const name = typedName ?? buildNameOfDeck(source.name);

  const main = useQuery({
    queryKey: ["deck-builds", kept.id],
    queryFn: () => fetchDeckBuilds(kept.id),
    staleTime: 0,
  });
  const creation = useNewBuild({
    deckId: kept.id,
    mainFingerprint: main.data?.mainFingerprint ?? "",
    refresh: async () => {
      onCreated();
      await main.refetch();
    },
    // A build made from a deck is told first (`created`), never opened at once.
    onOpen: () => undefined,
  });
  const isWaiting = creation.isBusy || !main.data;
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (isWaiting) return;
    void creation.create(name.trim(), { kind: "deck", deckId: source.id });
  };

  if (creation.created) {
    const { build } = creation.created;
    return (
      <div className="space-y-2">
        <BuildFromDeckNotice build={build} sourceName={source.name} />
        <ButtonLink
          href={`/builder/${kept.id}?build=${encodeURIComponent(build.slug)}`}
          variant="secondary"
        >
          {t("openBuild", { kept: kept.name })}
        </ButtonLink>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <KeptDeckChoice
        decks={decks}
        keptId={keptId}
        onKeep={setKeptId}
        isDisabled={creation.isBusy}
      />
      <p className="[overflow-wrap:anywhere]">
        {t("result", { kept: kept.name, source: source.name })}
      </p>
      <BuildNameField name={name} onName={setTypedName} />
      <KeptDeckReading of={main} name={kept.name} />
      {creation.failure && <NewBuildFailure failure={creation.failure} />}
      <Button
        type="submit"
        aria-disabled={isWaiting}
        className="aria-disabled:opacity-50"
      >
        {submitText(creation.isBusy ? "creating" : "submit")}
      </Button>
    </form>
  );
}

/** That the deck kept is being read, or could not be. */
function KeptDeckReading({
  of: { isPending, isError, refetch },
  name: kept,
}: {
  readonly of: Pick<UseQueryResult, "isPending" | "isError" | "refetch">;
  readonly name: string;
}) {
  const t = useTranslations("deck.similar");
  if (isPending) {
    return (
      <output className="block text-xs text-[var(--text-secondary)]">
        {t("preparing", { kept })}
      </output>
    );
  }
  if (!isError) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ErrorLine className="text-sm">{t("prepareFailed", { kept })}</ErrorLine>
      <Button variant="secondary" onClick={() => void refetch()}>
        {t("retry")}
      </Button>
    </div>
  );
}
