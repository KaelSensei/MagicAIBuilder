"use client";
/**
 * One line of a build: its copies, its card, and what sets it apart from the main build.
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/BuildLine
 */
import { useTranslations } from "next-intl";
import { Minus, Plus } from "lucide-react";
import { CardTooltip } from "@/components/card/CardTooltip";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { Button } from "@/components/ui/Button";
import type {
  BuildView,
  BuildViewLine,
  LineMarker,
} from "@/lib/deck/builds/build-view";
import type { DeckFormat } from "@/lib/deck/formats";
import { BuildLineMenu } from "./BuildLineMenu";
import type { BuildEdits } from "./use-build-edits";

const STEP_CLASS = "size-7 shrink-0 p-0 [@media(pointer:coarse)]:size-11";

/** The line. Its last copy taken out moves it to "Out of this build", or drops an added card. */
export function BuildLine({
  line: { card, marker },
  format,
  view,
  edits,
}: {
  readonly line: BuildViewLine;
  readonly format: DeckFormat;
  readonly view: BuildView;
  readonly edits: BuildEdits;
}) {
  const t = useTranslations("builder.builds.line");
  const name = useLocalizedDeckName(card.name);
  const { quantity } = card;
  // A line to check is decided in its own section: here, a press could only be refused.
  const isHeld = marker?.kind === "held";
  return (
    <li className="flex break-inside-avoid items-center gap-1 border-b border-[var(--line)] py-0.5">
      {!isHeld && (
        <Button
          variant="ghost"
          size="icon"
          className={STEP_CLASS}
          aria-label={t("removeOne", { name })}
          onClick={() => edits.setQuantity(card, quantity - 1)}
        >
          <Minus className="h-3.5 w-3.5" aria-hidden />
        </Button>
      )}
      <span className="w-6 shrink-0 text-center tabular-nums">{quantity}</span>
      {!isHeld && (
        <Button
          variant="ghost"
          size="icon"
          className={STEP_CLASS}
          aria-label={t("addOne", { name })}
          onClick={() => edits.setQuantity(card, quantity + 1)}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
        </Button>
      )}
      <div className="min-w-0 flex-1 pl-1">
        <CardTooltip card={card}>
          <span className="[overflow-wrap:anywhere]">{name}</span>
        </CardTooltip>
        {marker && (
          <div className="flex flex-wrap items-center gap-x-2">
            <Marker marker={marker} />
            {marker.kind !== "add" && !isHeld && (
              <Button
                variant="ghost"
                className="px-2 py-1 text-xs"
                aria-label={t("followNamed", { name })}
                onClick={() => edits.follow(card)}
              >
                {t("follow")}
              </Button>
            )}
          </div>
        )}
      </div>
      {!isHeld && (
        <BuildLineMenu
          card={card}
          name={name}
          format={format}
          view={view}
          edits={edits}
        />
      )}
    </li>
  );
}

/** The difference in words, never by colour alone. */
function Marker({ marker }: { readonly marker: LineMarker }) {
  const t = useTranslations("builder.builds.line");
  return (
    <span className="text-xs text-[var(--accent-text)]">
      {marker.kind === "quantity"
        ? t("quantity", { main: marker.mainQuantity })
        : t(marker.kind)}
      {marker.kind === "quantity" && marker.isOtherPrinting && (
        <> · {t("printing")}</>
      )}
    </span>
  );
}
