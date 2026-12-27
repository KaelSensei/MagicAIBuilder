"use client";
/**
 * Says at all times that a build is being edited, and which (I-55 3.3).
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

/** Stays at the top while the cards scroll under it. It takes the focus as the build opens. */
export function BuildBanner({
  address: { deckId, slug },
  build,
}: {
  readonly address: BuildAddress;
  readonly build: OpenBuild;
}) {
  const t = useTranslations("builder.builds.screen");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  return (
    <div className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 md:px-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1 basis-64">
          <h1
            ref={title}
            tabIndex={-1}
            className="line-clamp-2 text-base font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]"
          >
            {t("editing", { name: build.build.name })}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] [overflow-wrap:anywhere]">
            {t("mainUntouched", { deck: build.deckName })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BuildSwitcher deckId={deckId} shown={{ slug, label: t("change") }} />
          <Button variant="secondary" onClick={() => showBuild(null)}>
            {t("toMain")}
          </Button>
        </div>
      </div>
    </div>
  );
}
