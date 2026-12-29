"use client";
import React, { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { cn } from "@/components/ui/utils";
import type { CardFace } from "@/lib/deck/types";
import { CARD_BACK_URL } from "@/lib/scryfall/images";

interface CardFlipProps {
  readonly frontFace: CardFace;
  readonly backFace: CardFace;
  readonly isFlexibleLand?: boolean;
  readonly className?: string;
  readonly onClick?: () => void;
  /** Names what `onClick` does, from the name of the face on show. */
  readonly actionName?: (shownFace: string) => string;
}

function FaceImage({ face, side }: { readonly face: CardFace; readonly side: "front" | "back" }) {
  const [err, setErr] = useState(false);
  return (
    <div
      className={cn(
        "absolute inset-0 rounded-[4.75%] overflow-hidden backface-hidden",
        side === "back" && "[transform:rotateY(180deg)]",
      )}
      aria-hidden={side === "back"}
    >
      <Image
        src={err ? CARD_BACK_URL : face.imageUri}
        alt={face.name}
        width={223}
        height={310}
        className="block w-full h-auto"
        onError={() => setErr(true)}
        unoptimized
      />
    </div>
  );
}

const flipContainerBase =
  "relative w-full rounded-[4.75%] [transform-style:preserve-3d] transition-transform ease-in-out";

function FlipContainer({
  isFlipped,
  children,
}: {
  readonly isFlipped: boolean;
  readonly children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        flipContainerBase,
        isFlipped ? "[transform:rotateY(180deg)]" : "[transform:rotateY(0deg)]",
      )}
      style={{ transitionDuration: "350ms" }}
    >
      {children}
    </div>
  );
}

/** Interactive wrapper — renders a `<button>` when clickable, plain `<div>` otherwise. */
function InteractiveFlipContainer({
  isFlipped,
  label,
  onClick,
  children,
}: {
  readonly isFlipped: boolean;
  /** The button's name: what a press does. */
  readonly label?: string;
  readonly onClick?: () => void;
  readonly children: React.ReactNode;
}) {
  if (onClick) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className={cn(
          flipContainerBase,
          isFlipped ? "[transform:rotateY(180deg)]" : "[transform:rotateY(0deg)]",
          "cursor-pointer",
        )}
        style={{ transitionDuration: "350ms" }}
      >
        {children}
      </button>
    );
  }

  return (
    <FlipContainer isFlipped={isFlipped}>
      {children}
    </FlipContainer>
  );
}

/**
 * 3D card flip of a double-faced card, 350ms ease-in-out.
 *
 * The round turn-over button in the bottom-right corner is hidden until a
 * pointer hovers the card, and still shows on keyboard focus and on screens
 * without hover (WCAG 2.2 SC 2.4.7, I-04 accessibility bundle 5). Its name,
 * in the player's language, is the face it turns to.
 *
 * @param props - The two faces, the flexible-land badge, and the card's own click action with its name
 * @returns The flipping card with its turn-over button and double-faced badge
 */
export function CardFlip({
  frontFace,
  backFace,
  isFlexibleLand = false,
  className,
  onClick,
  actionName,
}: CardFlipProps) {
  const t = useTranslations("card");
  const [isFlipped, setIsFlipped] = useState(false);
  const flip = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsFlipped((p) => !p);
  };
  const active = isFlipped ? backFace : frontFace;
  const flipLabel = isFlipped
    ? t("showFront", { name: frontFace.name })
    : t("turnOverTo", { name: backFace.name });

  return (
    <div className={cn("relative group", className)} style={{ perspective: "1000px" }}>
      <InteractiveFlipContainer
        isFlipped={isFlipped}
        label={actionName?.(active.name)}
        onClick={onClick}
      >
        <div className="w-full" style={{ paddingTop: "139.46%" }} />
        <FaceImage face={frontFace} side="front" />
        <FaceImage face={backFace} side="back" />
      </InteractiveFlipContainer>

      <button
        type="button"
        aria-label={flipLabel}
        onClick={flip}
        className="absolute bottom-2 right-2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity duration-150 ring-1 ring-white/20"
      >
        <RefreshCw
          className={cn(
            "w-4 h-4 text-white transition-transform duration-300",
            isFlipped && "rotate-180",
          )}
        />
      </button>

      <div
        className={cn(
          "absolute top-1.5 left-1.5 z-10 px-1 py-0.5 rounded text-[0.6875rem] font-bold leading-none pointer-events-none select-none",
          isFlexibleLand
            ? "bg-black/80 text-white"
            : "bg-black/60 text-white/90",
        )}
      >
        <span aria-hidden="true">{isFlexibleLand ? "△▽ LAND" : "△▽"}</span>
        <span className="sr-only">
          {isFlexibleLand ? t("flexibleLand") : t("doubleFaced")}
        </span>
      </div>
    </div>
  );
}
