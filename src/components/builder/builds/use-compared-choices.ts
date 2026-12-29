"use client";
/**
 * The lists of a deck the player can compare: the main build, its builds and its saved versions
 * (I-55 3.8).
 *
 * Deck building (ui), loaded with `CompareBuildsDialog`. Only their names are read here; the cards
 * of one are read once it is chosen (`use-compared-list.ts`).
 *
 * @module builder/builds/use-compared-choices
 */
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { listSnapshots, snapshotListKey } from "@/lib/db/snapshot-api";
import type { ComparedFrom, ComparedSide } from "./use-compared-list";
import { useDeckBuilds } from "./use-deck-builds";

/** A list to choose, with the value of its `<option>`. */
export interface Choice {
  readonly value: string;
  readonly label: string;
  readonly side: ComparedSide;
}

/** The main build's value. */
export const MAIN = "main";
/** A build's value. */
export const ofBuild = (slug: string) => `build/${slug}`;
const ofVersion = (id: string) => `version/${id}`;

/** The lists, in the order they are offered. */
export interface Choices {
  readonly builds: readonly Choice[];
  readonly versions: readonly Choice[];
  /** A part of the list could not be read; the rest is there. */
  readonly hasFailed: boolean;
  readonly retry: () => void;
}

/** @returns the list of that value; the main build for one that is gone */
export const choiceOf = (
  { builds, versions }: Choices,
  value: string
): Choice =>
  [...builds, ...versions].find((choice) => choice.value === value) ??
  builds[0];

/**
 * @param name - the name of the build on screen
 * @param isOpen - whether the dialog is on screen
 */
export function useComparedChoices(
  { deckId, slug }: ComparedFrom["address"],
  name: string,
  isOpen: boolean
): Choices {
  const t = useTranslations("builder.builds");
  const format = useFormatter();
  const builds = useDeckBuilds(deckId, isOpen);
  const versions = useQuery({
    queryKey: snapshotListKey(deckId),
    queryFn: () => listSnapshots(deckId),
    enabled: isOpen,
  });
  // The two lists on screen first can be chosen before the others are read.
  const listed = builds.data?.builds.some((build) => build.slug === slug)
    ? builds.data.builds
    : [{ slug, name }, ...(builds.data?.builds ?? [])];
  return {
    builds: [
      { value: MAIN, label: t("main"), side: { kind: "main" } },
      ...listed.map((build) => ({
        value: ofBuild(build.slug),
        label: build.slug === slug ? name : build.name,
        side: { kind: "build", slug: build.slug } as const,
      })),
    ],
    versions: (versions.data ?? []).map(({ id, name: saved, createdAt }) => ({
      value: ofVersion(id),
      label: t("compare.version", {
        name: saved,
        date: format.dateTime(new Date(createdAt), { dateStyle: "medium" }),
      }),
      side: { kind: "version", id },
    })),
    hasFailed: builds.isError || versions.isError,
    retry: () => {
      if (builds.isError) void builds.refetch();
      if (versions.isError) void versions.refetch();
    },
  };
}
