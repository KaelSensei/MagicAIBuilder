/**
 * The builds a deck's owner shows, on the page of somebody who reads the deck (I-55 9.2, 9.3): the
 * choice between them, then what the one on screen says and changes.
 *
 * Deck building (ui), for the public deck page and the share page. It has no state and no
 * `"use client"`: the pages render it on the server and hand it to their view, so a reader loads
 * no code for it and the choice works before the page's script does. It reads nothing itself, and
 * nothing private reaches it (`lib/deck/builds/shown-build.ts`).
 *
 * @module components/deck/ShownBuilds
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import { pathOnBuild } from "@/lib/deck/builds/build-path";
import type {
  DeckWithShownBuilds,
  ShownBuildChange,
  ShownBuildHead,
} from "@/lib/deck/builds/shown-build-head";

interface ShownBuildsProps extends DeckWithShownBuilds {
  /** The page's own path, without its locale: the main build's. */
  readonly path: string;
  /** Whether the address names a build the deck does not show. */
  readonly isBuildMissing: boolean;
}

/** The choice and the build on screen; nothing for a deck that shows no build. */
export function ShownBuilds({
  builds = [],
  shownBuild,
  path,
  isBuildMissing,
}: ShownBuildsProps) {
  if (builds.length === 0 && !isBuildMissing) return null;
  return (
    <div className="mt-5 space-y-3 text-[0.8125rem]">
      {isBuildMissing ? <BuildMissingNotice /> : null}
      {builds.length > 0 ? (
        <BuildChoice
          builds={builds}
          shownSlug={shownBuild?.slug ?? null}
          path={path}
        />
      ) : null}
      {shownBuild ? <BuildOnScreen build={shownBuild} /> : null}
    </div>
  );
}

/** One notice for a private build, a deleted one and a wrong address: it must not tell them apart. */
export function BuildMissingNotice() {
  const t = useTranslations("deck.shownBuilds");
  return (
    <output className="block rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2 text-[var(--text-primary)]">
      {t("missing")}
    </output>
  );
}

interface BuildChoiceProps extends Pick<ShownBuildsProps, "path"> {
  readonly builds: NonNullable<DeckWithShownBuilds["builds"]>;
  readonly shownSlug: string | null;
}

function BuildChoice({ builds, shownSlug, path }: BuildChoiceProps) {
  const t = useTranslations("deck.shownBuilds");
  const choices = [{ slug: null, name: t("main") }, ...builds];
  return (
    <nav aria-label={t("title")}>
      <ul className="flex flex-wrap gap-2">
        {choices.map(({ slug, name }) => {
          const isShown = slug === shownSlug;
          return (
            <li key={slug ?? ""} className="max-w-full">
              <Link
                href={pathOnBuild(path, slug)}
                aria-current={isShown ? "page" : undefined}
                // The reader stays where they are, and fifty builds are not read ahead.
                scroll={false}
                prefetch={false}
                className={cn(
                  "inline-flex min-h-8 items-center rounded-[var(--radius-control)] border px-3 py-1 [overflow-wrap:anywhere] transition-colors",
                  TOUCH_MIN_HEIGHT,
                  isShown
                    ? "border-[var(--text-primary)] font-medium text-[var(--text-primary)]"
                    : "border-[var(--line)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Its description, and the list of what it changes behind one line, closed at first. */
function BuildOnScreen({ build }: { readonly build: ShownBuildHead }) {
  const t = useTranslations("deck.shownBuilds");
  const changeText = useChangeText();
  const headingId = useId();
  const { name, description, changes } = build;
  const count = t("differences", { count: changes.length });
  return (
    <section aria-labelledby={headingId} className="space-y-2">
      <h2 id={headingId} className="sr-only">
        {name}
      </h2>
      {description ? (
        <p className="max-w-prose [overflow-wrap:anywhere] text-[var(--text-primary)]">
          {description}
        </p>
      ) : null}
      {changes.length === 0 ? (
        <p className="text-[var(--text-secondary)]">{count}</p>
      ) : (
        <details>
          <summary
            className={cn(
              "flex w-fit cursor-pointer items-center text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--text-primary)]",
              TOUCH_MIN_HEIGHT
            )}
          >
            {count}
          </summary>
          <ul className="mt-1 space-y-1 [overflow-wrap:anywhere] text-[var(--text-primary)]">
            {changes.map((change) => (
              <li key={keyOf(change)}>{changeText(change)}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

const keyOf = (change: ShownBuildChange): string =>
  change.kind === "slot" ? change.slot : `${change.zone}/${change.name}`;

/** Says one change in words: no colour and no sign alone tells what it is. */
function useChangeText(): (change: ShownBuildChange) => string {
  const t = useTranslations("deck.shownBuilds");
  const lineText = (change: Exclude<ShownBuildChange, { kind: "slot" }>) => {
    const { kind, name } = change;
    switch (kind) {
      case "add":
      case "out": {
        const { quantity } = change;
        return t(kind, { card: t("copies", { quantity, name }) });
      }
      case "quantity": {
        const { quantity, mainQuantity } = change;
        return t("quantity", { name, quantity, mainQuantity });
      }
      case "printing":
        return t("printing", { name });
      default: {
        const unknown: never = kind;
        return unknown;
      }
    }
  };
  return (change) => {
    if (change.kind === "slot") {
      const { name, mainName } = change;
      const slot = t(`slots.${change.slot}`);
      if (name === null)
        return t("slotEmpty", { slot, mainName: mainName ?? "" });
      return mainName === null
        ? t("slotAdded", { slot, name })
        : t("slotInstead", { slot, name, mainName });
    }
    const line = lineText(change);
    switch (change.zone) {
      case "main":
        return line;
      case "sideboard":
        return t("inSideboard", { line });
      case "maybeboard":
        return t("inMaybeboard", { line });
      default: {
        const unknown: never = change.zone;
        return unknown;
      }
    }
  };
}
