"use client";
/**
 * Lazy entry to the screen that shows and edits a build (I-55 slice 3).
 *
 * Deck building (ui). It arrives once a build is opened, and never for a deck without builds. While
 * it does, or when it fails to, the player is told in its place.
 *
 * @module builder/builds/BuildScreenSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";

/** The screen's code, in a chunk of its own. */
export const buildScreenCode = onDemandPart("BuildScreen", () =>
  import("./BuildScreen").then((module) => module.BuildScreen)
);

/** Props of the screen of one build. */
export interface BuildScreenProps {
  readonly deckId: string;
  /** The build's address in its deck. */
  readonly slug: string;
}

/** The build's screen, loaded on demand. */
export function BuildScreenSlot(props: BuildScreenProps) {
  const t = useTranslations("builder.builds.screen");
  const code = useOnDemandPart(buildScreenCode, true);
  // One screen per build: nothing typed or filtered in one stays for the next.
  if (code.status === "ready")
    return <code.value key={props.slug} {...props} />;
  return (
    <main id="main-content" className="p-6">
      {code.status === "failed" ? (
        <OnDemandFailure onRetry={() => void buildScreenCode.load()} />
      ) : (
        <output className="text-sm text-[var(--text-secondary)]">
          {t("loading")}
        </output>
      )}
    </main>
  );
}
