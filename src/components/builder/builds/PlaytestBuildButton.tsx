"use client";
/**
 * "Playtest this build", and the lazy entry to the game (I-55 7.6).
 *
 * Deck building (ui), loaded with `BuildScreen`. The playtest's code, in a chunk of its own, and
 * the build once its last edits are stored are one on-demand part: the server files a run under the
 * build as stored, so the game must deal that list.
 *
 * @module builder/builds/PlaytestBuildButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Dices } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { BuildAddress } from "@/lib/deck/builds/build-editor";
import { storedBuild } from "./stored-build";

/** The playtest's code and the build it plays, asked again for each opening. */
const buildPlaytestPart = (address: BuildAddress) =>
  onDemandPart("BuildPlaytest", async () => {
    const [{ BuildPlaytest }, build] = await Promise.all([
      import("./BuildPlaytest"),
      storedBuild(address),
    ]);
    return { BuildPlaytest, build };
  });

interface OfBuild {
  readonly address: BuildAddress;
}

/** The button, and the game while it is open. */
export function PlaytestBuildButton({ address }: OfBuild) {
  const t = useTranslations("playtest.build");
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <Dices className="h-4 w-4" aria-hidden />
        {t("open")}
      </Button>
      {isOpen && <Opening address={address} onClose={() => setIsOpen(false)} />}
    </>
  );
}

/** One opening: mounted while the build is played, so each one deals a new game. */
function Opening({
  address,
  onClose,
}: OfBuild & { readonly onClose: () => void }) {
  const t = useTranslations("playtest");
  const [part] = useState(() => buildPlaytestPart(address));
  return (
    <OnDemandDialog part={part} open title={t("title")} onClose={onClose}>
      {({ BuildPlaytest, build }) => (
        <BuildPlaytest
          deckId={address.deckId}
          build={build}
          onClose={onClose}
        />
      )}
    </OnDemandDialog>
  );
}
