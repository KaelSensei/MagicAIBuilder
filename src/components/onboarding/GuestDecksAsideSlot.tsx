"use client";
/**
 * Lazy entry to the guest decks set aside, for the few guests who have one.
 *
 * Identity (`components/onboarding`). The guest builder renders this slot; the
 * list's code loads only when this browser holds a deck aside.
 *
 * @module onboarding/GuestDecksAsideSlot
 */
import { useEffect, useState } from "react";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { hasDecksAside } from "@/lib/deck/guest-decks-aside";

/** The list's code, in a chunk of its own. */
export const guestDecksAsideCode = onDemandPart("GuestDecksAside", () =>
  import("./GuestDecksAside").then((module) => module.GuestDecksAside)
);

/** `GuestDecksAside`, once the page is there and a deck is aside. */
export function GuestDecksAsideSlot() {
  // Read after hydration: the server knows nothing of this browser's storage.
  const [isWanted, setIsWanted] = useState(false);
  useEffect(() => setIsWanted(hasDecksAside()), []);
  const list = useOnDemandPart(guestDecksAsideCode, isWanted);
  if (!isWanted || list.status !== "ready") return null;
  return <list.value />;
}
