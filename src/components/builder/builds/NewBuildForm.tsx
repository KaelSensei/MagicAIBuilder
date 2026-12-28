"use client";
/**
 * The form that creates a build, from the main build, another deck of the player or a pasted list
 * (I-55 2.1, 2.3, 2.5).
 *
 * Deck building (ui), loaded with `BuildsDialog`. What the player typed stays until a build is
 * created. It waits while the main build is being saved: the build is made from what is stored.
 *
 * @module builder/builds/NewBuildForm
 */
import { useId, useState, type SyntheticEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { OtherDeckSummary } from "@/hooks/useOtherDecks";
import type { CreatedBuild } from "@/lib/db/deck-build-api";
import type { BuildSource } from "@/lib/deck/builds/deck-build-use-cases";
import { useDeckStore } from "@/lib/deck/store";
import { BuildNameField } from "./BuildNameField";
import { BuildSourceFields, type SourceKind } from "./BuildSourceFields";
import { BuildFromDeckNotice, PrintingsNotFoundNotice } from "./CreatedBuild";
import { NewBuildFailure } from "./NewBuildFailure";
import { useNewBuild } from "./use-new-build";

/** Props of {@link NewBuildForm}. */
export interface NewBuildFormProps {
  readonly deckId: string;
  /** The deck's format: a build takes the cards of a deck of the same one only. */
  readonly format: string;
  /** The main build the list of builds was read with. */
  readonly mainFingerprint: string;
  /** Reads the builds, and the main build's fingerprint, again. */
  readonly refresh: () => Promise<void>;
  readonly onOpen: (slug: string) => void;
}

/** The form; the build it creates opens, unless something about it is left to say. */
export function NewBuildForm({
  deckId,
  format,
  mainFingerprint,
  refresh,
  onOpen,
}: NewBuildFormProps) {
  const t = useTranslations("builder.builds.create");
  const locale = useLocale();
  const [name, setName] = useState("");
  const [from, setFrom] = useState<SourceKind>("main");
  const [sourceDeck, setSourceDeck] = useState<OtherDeckSummary | null>(null);
  const [text, setText] = useState("");
  const isMainSaving = useDeckStore(
    (state) => state.isSyncing || state.isSavingPaused
  );
  const creation = useNewBuild({ deckId, mainFingerprint, refresh, onOpen });
  const id = useId();

  const source: Readonly<Record<SourceKind, BuildSource>> = {
    main: { kind: "main" },
    deck: { kind: "deck", deckId: sourceDeck?.id ?? "" },
    list: { kind: "list", text, locale },
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (creation.isBusy || isMainSaving) return;
    void creation.create(name.trim(), source[from]);
  };

  if (creation.created) {
    return (
      <CreatedStep
        {...creation.created}
        sourceName={from === "deck" ? sourceDeck?.name : undefined}
        onOpen={onOpen}
      />
    );
  }
  return (
    <form
      onSubmit={submit}
      aria-labelledby={`${id}-title`}
      className="space-y-3 border-t border-[var(--line)] pt-4"
    >
      <h3 id={`${id}-title`} className="font-semibold">
        {t("title")}
      </h3>
      <BuildNameField name={name} onName={setName} />
      <BuildSourceFields
        deck={{ deckId, format }}
        from={from}
        onFrom={setFrom}
        sourceDeck={sourceDeck}
        onSourceDeck={setSourceDeck}
        text={text}
        onText={setText}
      />
      {creation.failure && <NewBuildFailure failure={creation.failure} />}
      {isMainSaving && (
        <output className="block text-xs text-[var(--text-secondary)]">
          {t("mainSaving")}
        </output>
      )}
      <Button
        type="submit"
        aria-disabled={creation.isBusy || isMainSaving}
        className="aria-disabled:opacity-50"
      >
        {t(creation.isBusy ? "creating" : "submit")}
      </Button>
    </form>
  );
}

/** The build created, with what is left to say of it and the way to open it. */
function CreatedStep({
  sourceName,
  onOpen,
  ...created
}: CreatedBuild & {
  /** The deck its cards come from; undefined for a pasted list. */
  readonly sourceName: string | undefined;
  readonly onOpen: (slug: string) => void;
}) {
  const t = useTranslations("builder.builds.dialog");
  const { name, slug } = created.build;
  return (
    <div className="space-y-2 border-t border-[var(--line)] pt-4">
      {sourceName === undefined ? (
        <PrintingsNotFoundNotice {...created} />
      ) : (
        <BuildFromDeckNotice build={created.build} sourceName={sourceName} />
      )}
      <Button onClick={() => onOpen(slug)}>{t("openNamed", { name })}</Button>
    </div>
  );
}
