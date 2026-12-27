"use client";
/**
 * The form that creates a build, from the main build or from a pasted list (I-55 2.1, 2.2).
 *
 * Deck building (ui), loaded with `BuildsDialog`. What the player typed stays until a build is
 * created. It waits while the main build is being saved: the build is made from what is stored.
 *
 * @module builder/builds/NewBuildForm
 */
import { useId, useState, type SyntheticEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input, textAreaShellClassName } from "@/components/ui/Input";
import type { DeckBuildSummary } from "@/lib/db/deck-build-api";
import {
  MAX_BUILD_NAME_LENGTH,
  MAX_PASTED_LIST_LENGTH,
} from "@/lib/deck/builds/build-limits";
import { useDeckStore } from "@/lib/deck/store";
import { NewBuildFailure } from "./NewBuildFailure";
import { useNewBuild } from "./use-new-build";

/** Props of {@link NewBuildForm}. */
export interface NewBuildFormProps {
  readonly deckId: string;
  /** The main build the list of builds was read with. */
  readonly mainFingerprint: string;
  /** Reads the builds, and the main build's fingerprint, again. */
  readonly refresh: () => Promise<void>;
  readonly onOpen: (slug: string) => void;
}

const LABEL = "block text-xs font-medium text-[var(--text-secondary)]";

const SOURCES = ["main", "list"] as const;
type Source = (typeof SOURCES)[number];

/** The form; the build it creates opens, unless something about it is left to say. */
export function NewBuildForm({
  deckId,
  mainFingerprint,
  refresh,
  onOpen,
}: NewBuildFormProps) {
  const t = useTranslations("builder.builds.create");
  const locale = useLocale();
  const [name, setName] = useState("");
  const [from, setFrom] = useState<Source>("main");
  const [text, setText] = useState("");
  const isMainSaving = useDeckStore(
    (state) => state.isSyncing || state.isSavingPaused
  );
  const creation = useNewBuild({ deckId, mainFingerprint, refresh, onOpen });
  const id = useId();

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (creation.isBusy || isMainSaving) return;
    void creation.create(
      name.trim(),
      from === "main" ? { kind: "main" } : { kind: "list", text, locale }
    );
  };

  if (creation.created) {
    return <CreatedWithNotice {...creation.created} onOpen={onOpen} />;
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
      <div className="space-y-1">
        <label htmlFor={`${id}-name`} className={LABEL}>
          {t("name")}
        </label>
        <Input
          id={`${id}-name`}
          value={name}
          maxLength={MAX_BUILD_NAME_LENGTH}
          onChange={(event) => setName(event.target.value)}
          autoComplete="off"
          className="w-full"
        />
      </div>
      <SourceFields from={from} onFrom={setFrom} text={text} onText={setText} />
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

/** What the build starts from, with the field for a pasted list. */
function SourceFields({
  from,
  onFrom,
  text,
  onText,
}: {
  readonly from: Source;
  readonly onFrom: (source: Source) => void;
  readonly text: string;
  readonly onText: (text: string) => void;
}) {
  const t = useTranslations("builder.builds.create");
  const id = useId();
  return (
    <>
      <fieldset>
        <legend className={LABEL}>{t("source")}</legend>
        {SOURCES.map((source) => (
          <label
            key={source}
            className="flex min-h-9 cursor-pointer items-center gap-2 [@media(pointer:coarse)]:min-h-11"
          >
            <input
              type="radio"
              name={`${id}-source`}
              checked={from === source}
              onChange={() => onFrom(source)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            {t(source === "main" ? "fromMain" : "fromList")}
          </label>
        ))}
      </fieldset>
      {from === "list" && (
        <div className="space-y-1">
          <label htmlFor={`${id}-list`} className={LABEL}>
            {t("list")}
          </label>
          <textarea
            id={`${id}-list`}
            value={text}
            rows={8}
            maxLength={MAX_PASTED_LIST_LENGTH}
            onChange={(event) => onText(event.target.value)}
            aria-describedby={`${id}-hint`}
            className={textAreaShellClassName}
          />
          <p id={`${id}-hint`} className="text-xs text-[var(--text-secondary)]">
            {t("listHint")}
          </p>
        </div>
      )}
    </>
  );
}

/** A build created, with the printings of the pasted list that were not found. */
function CreatedWithNotice({
  build,
  printingsNotFound,
  onOpen,
}: {
  readonly build: DeckBuildSummary;
  readonly printingsNotFound: readonly string[];
  readonly onOpen: (slug: string) => void;
}) {
  const t = useTranslations("builder.builds");
  const { name, slug } = build;
  return (
    <div className="space-y-2 border-t border-[var(--line)] pt-4">
      <p role="alert">
        {t("create.printingsNotFound", {
          name,
          names: printingsNotFound.join(", "),
        })}
      </p>
      <Button onClick={() => onOpen(slug)}>
        {t("dialog.openNamed", { name })}
      </Button>
    </div>
  );
}
