"use client";
/**
 * The screen of one build (I-55 3.2, 3.3): which build it is, in words, then its cards.
 *
 * Deck building (ui), loaded on demand by `BuildScreenSlot` in place of the main build's editor, so
 * that none of the main build's figures, tools or shortcuts can be taken for the build's.
 *
 * @module builder/builds/BuildScreen
 */
import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { BuildAddress } from "@/lib/deck/builds/build-editor";
import { BuildEditorPanel } from "./BuildEditorPanel";
import { enterBuildScreen, pageBuilds, useBuildEntry } from "./builds-on-page";
import { SignInAgainLink } from "./SignInAgainLink";
import {
  forgetMissingBuild,
  settleOnBuild,
  showBuild,
} from "./use-shown-build";

/** Props of the screen of one build. */
export interface BuildScreenProps {
  readonly deckId: string;
  /** The build's address in its deck. */
  readonly slug: string;
}

/** The build at that address, or why there is none to show. */
export function BuildScreen({ deckId, slug }: BuildScreenProps) {
  const address = useMemo(() => ({ deckId, slug }), [deckId, slug]);
  const entry = useBuildEntry(address);
  useEffect(() => {
    void pageBuilds.open(address);
    return enterBuildScreen(address);
  }, [address]);
  const kind = entry?.kind;
  useEffect(() => {
    if (kind === "open") settleOnBuild(deckId, slug);
    if (kind === "gone") forgetMissingBuild(deckId, slug);
  }, [kind, deckId, slug]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {/* No deck: the header's Import makes a deck of its own instead of filling the main build. */}
      <Header />
      <main
        id="main-content"
        className="flex min-h-0 flex-1 scroll-pt-16 flex-col overflow-y-auto"
      >
        {entry?.kind === "open" ? (
          <BuildEditorPanel address={address} build={entry.build} />
        ) : (
          <NoBuild
            address={address}
            kind={entry?.kind ?? "loading"}
            isSignedOut={entry?.kind === "failed" && entry.isSignedOut}
          />
        )}
      </main>
    </div>
  );
}

/** What stands in for the build: it is on its way, it could not be read, or there is none. */
function NoBuild({
  address,
  kind,
  isSignedOut,
}: {
  readonly address: BuildAddress;
  readonly kind: "loading" | "failed" | "gone";
  readonly isSignedOut: boolean;
}) {
  const t = useTranslations("builder.builds.screen");
  if (kind === "loading") {
    return (
      <output className="p-6 text-sm text-[var(--text-secondary)]">
        {t("loading")}
      </output>
    );
  }
  const failed = isSignedOut ? "signedOut" : "loadFailed";
  return (
    <div className="flex flex-col items-start gap-3 p-6">
      <ErrorLine className="text-sm">
        {t(kind === "gone" ? "notFound" : failed)}
      </ErrorLine>
      <div className="flex flex-wrap gap-2">
        {isSignedOut && <SignInAgainLink />}
        {kind === "failed" && (
          <Button onClick={() => void pageBuilds.open(address)}>
            {t("retry")}
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => showBuild(address.deckId, null)}
        >
          {t("toMain")}
        </Button>
      </div>
    </div>
  );
}
