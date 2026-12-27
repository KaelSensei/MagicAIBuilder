"use client";
/**
 * Says at all times that a build is being edited, which one, and whether it is saved (I-55 3.3).
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/BuildBanner
 */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { BuildAddress, OpenBuild } from "@/lib/deck/builds/build-editor";
import { BuildSwitcher } from "./BuildSwitcher";
import { showBuild } from "./use-shown-build";

/** The name and the saving state stay on screen while the rest scrolls: a phone has little room. */
export function BuildBanner({
  address: { deckId, slug },
  build,
}: {
  readonly address: BuildAddress;
  readonly build: OpenBuild;
}) {
  const t = useTranslations("builder.builds");
  const title = useRef<HTMLHeadingElement>(null);
  // The button the player opened the build with is gone.
  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  return (
    <>
      <div className="sticky top-0 z-10 flex flex-wrap items-baseline gap-x-3 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 md:px-6">
        <h1
          ref={title}
          tabIndex={-1}
          className="line-clamp-2 min-w-0 text-base font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]"
        >
          {t("screen.editing", { name: build.build.name })}
        </h1>
        <output className="text-xs text-[var(--text-secondary)]">
          {t(`saving.${savingState(build)}`)}
        </output>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-3 pt-3 md:px-6">
        <p className="min-w-0 flex-1 basis-64 text-xs text-[var(--text-secondary)] [overflow-wrap:anywhere]">
          {t("screen.mainUntouched", { deck: build.deckName })}
        </p>
        <BuildSwitcher
          deckId={deckId}
          shown={{ slug, label: t("screen.change") }}
        />
        <Button variant="secondary" onClick={() => showBuild(deckId, null)}>
          {t("screen.toMain")}
        </Button>
      </div>
    </>
  );
}

function savingState({
  waiting,
  failure,
}: OpenBuild): "saved" | "saving" | "notSaved" {
  if (waiting.length === 0) return "saved";
  return failure === null ? "saving" : "notSaved";
}
