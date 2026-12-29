"use client";
/**
 * The playtest of a build (I-55 7.6): the game with the build's own list, or why it cannot be
 * played yet.
 *
 * Deck building (ui), in a chunk of its own that `PlaytestBuildButton` loads. The game never writes
 * to the build or to the main build; what it stores is the run the player records, for this build.
 *
 * @module builder/builds/BuildPlaytest
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { PlaytestModal } from "@/components/playtest/PlaytestModal";
import { Modal } from "@/components/ui/Modal";
import { playedDeckOfBuild } from "@/lib/deck/builds/build-deck";
import { shownBuild, type OpenBuild } from "@/lib/deck/builds/build-editor";
import { buildView } from "@/lib/deck/builds/build-view";

interface BuildPlaytestProps {
  readonly deckId: string;
  /** The build as it is stored; null when its last edits could not be. */
  readonly build: OpenBuild | null;
  readonly onClose: () => void;
}

/** The game, or a dialog that says the build has to be saved first. */
export function BuildPlaytest({ build, ...props }: BuildPlaytestProps) {
  return build ? (
    <BuildGame build={build} {...props} />
  ) : (
    <NotSaved onClose={props.onClose} />
  );
}

function BuildGame({
  deckId,
  build,
  onClose,
}: BuildPlaytestProps & { readonly build: OpenBuild }) {
  const deck = useMemo(() => playedDeckOfBuild(deckId, build), [deckId, build]);
  const played = useMemo(() => {
    const { id, name } = build.build;
    const { held } = buildView(shownBuild(build));
    return { id, name, heldCount: held.length };
  }, [build]);
  return <PlaytestModal deck={deck} build={played} onClose={onClose} />;
}

function NotSaved({ onClose }: Pick<BuildPlaytestProps, "onClose">) {
  const t = useTranslations("playtest");
  return (
    <Modal open onClose={onClose} title={t("title")}>
      <p
        role="alert"
        className="px-5 py-4 text-sm text-[var(--text-secondary)]"
      >
        {t("build.notSaved")}
      </p>
    </Modal>
  );
}
