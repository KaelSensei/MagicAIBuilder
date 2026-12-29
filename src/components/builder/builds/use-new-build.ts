"use client";
/**
 * Creating a build, and why none was created.
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/use-new-build
 */
import { useState } from "react";
import {
  createDeckBuildThroughApi,
  type CreatedBuild,
  type CreateRefusal,
} from "@/lib/db/deck-build-api";
import type { BuildSource } from "@/lib/deck/builds/deck-build-use-cases";
import { MAX_DECKLIST_LINES } from "@/lib/deck/import";
import { failureKind } from "./request-failure";

/** Why no build was created: the route's reason, a failed request, or a field left empty. */
export type NewBuildFailureReason =
  | CreateRefusal
  | {
      readonly reason:
        | "signedOut"
        | "tooMany"
        | "other"
        | "name-needed"
        | "list-needed"
        | "deck-needed";
    }
  | { readonly reason: "list-too-long"; readonly limit: number };

/** The builds' list, around the creation. */
export interface NewBuildInput {
  readonly deckId: string;
  readonly mainFingerprint: string;
  readonly refresh: () => Promise<void>;
  readonly onOpen: (slug: string) => void;
}

/**
 * @returns the creation, its state, and the build created when something is left to say of it:
 *   printings that were not found, or the deck its cards come from, which stays as it was
 */
export function useNewBuild({
  deckId,
  mainFingerprint,
  refresh,
  onOpen,
}: NewBuildInput) {
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<NewBuildFailureReason | null>(null);
  const [created, setCreated] = useState<CreatedBuild | null>(null);

  const send = async (name: string, source: BuildSource) => {
    try {
      const outcome = await createDeckBuildThroughApi(deckId, {
        name,
        source,
        mainFingerprint,
      });
      // The list then shows the new build; after a refusal, it holds the main build as it is now.
      await refresh();
      if (outcome.kind === "refused") setFailure(outcome.refusal);
      else if (source.kind === "deck" || outcome.printingsNotFound.length > 0)
        setCreated(outcome);
      else onOpen(outcome.build.slug);
    } catch (error) {
      setFailure({ reason: failureKind(error) });
    }
  };

  const create = async (name: string, source: BuildSource) => {
    setFailure(null);
    if (name === "") return setFailure({ reason: "name-needed" });
    if (source.kind === "deck" && source.deckId === "") {
      return setFailure({ reason: "deck-needed" });
    }
    if (source.kind === "list") {
      if (source.text.trim() === "")
        return setFailure({ reason: "list-needed" });
      if (source.text.split("\n").length > MAX_DECKLIST_LINES) {
        return setFailure({
          reason: "list-too-long",
          limit: MAX_DECKLIST_LINES,
        });
      }
    }
    setIsBusy(true);
    await send(name, source);
    setIsBusy(false);
  };

  return { create, isBusy, failure, created };
}
