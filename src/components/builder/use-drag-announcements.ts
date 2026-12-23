"use client";
/**
 * The sentences a screen reader hears while a card is dragged, in the player's
 * language, in place of dnd-kit's English ones, which name a card and its
 * target by their ids (I-04 AC-04-07, WCAG 2.2 SC 4.1.3).
 *
 * Deck building (ui). What is dragged carries the card's shown `name` in its
 * dnd-kit data, and each target the `place` a player knows it by.
 *
 * @module builder/use-drag-announcements
 */
import type { Active, Announcements, Over } from "@dnd-kit/core";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { ZONE_LABEL_KEYS } from "@/components/builder/zone-label-keys";
import { explicitDropZone } from "@/lib/deck/drop-targets";
import type { DeckZone } from "@/lib/deck/types";

/** A text of an element's dnd-kit data; empty when it carries none. */
function textOf(element: Active | Over, key: "name" | "place"): string {
  const text: unknown = element.data.current?.[key];
  return typeof text === "string" ? text : "";
}

/**
 * @param activeZone - the zone the editor shows, which takes a search result
 *   dropped anywhere on the deck but on another zone
 * @returns what `DndContext` reads aloud: the sentences, and the keys to use
 */
export function useDragAnnouncements(activeZone: DeckZone) {
  const t = useTranslations("builder.drag");
  const tZones = useTranslations("builder.zones");

  return useMemo(() => {
    /** Where a drop would put the card; empty where a drop changes nothing. */
    const placeOf = (active: Active, over: Over | null): string => {
      if (!over) return "";
      const isSearchResult = active.data.current?.source === "search";
      return isSearchResult && !explicitDropZone(String(over.id))
        ? tZones(ZONE_LABEL_KEYS[activeZone])
        : textOf(over, "place");
    };
    const putBack = ({ active }: { readonly active: Active }) =>
      t("putBack", { name: textOf(active, "name") });

    const announcements: Announcements = {
      onDragStart: ({ active }) =>
        t("pickedUp", { name: textOf(active, "name") }),
      onDragOver: ({ active, over }) => {
        const name = textOf(active, "name");
        const place = placeOf(active, over);
        return place ? t("over", { name, place }) : t("overNothing", { name });
      },
      onDragEnd: ({ active, over }) => {
        const place = placeOf(active, over);
        return place
          ? t("dropped", { name: textOf(active, "name"), place })
          : putBack({ active });
      },
      onDragCancel: putBack,
    };
    return {
      announcements,
      // The instructions name the list view: dnd-kit's arrow keys only move a
      // card that is a drop target itself, which the list's rows alone are.
      screenReaderInstructions: { draggable: t("instructions") },
    };
  }, [t, tZones, activeZone]);
}
