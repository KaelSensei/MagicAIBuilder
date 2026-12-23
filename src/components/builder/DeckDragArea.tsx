"use client";
/**
 * The part of the builder where cards are dragged: from the search to the deck,
 * and from one zone or group of the deck to another.
 *
 * Deck building (ui). It owns how a drag starts, which target is under it and
 * the label that follows a dragged search result; the page decides what a drop
 * does.
 *
 * @module builder/DeckDragArea
 */
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useReducedMotion } from "framer-motion";
import { useCallback, useState, type ReactNode } from "react";
import { useDragAnnouncements } from "@/components/builder/use-drag-announcements";
import { preferSmallerDropTarget } from "@/lib/deck/drop-targets";
import type { DeckZone } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";

interface DeckDragAreaProps {
  /** The zone the editor shows. */
  readonly activeZone: DeckZone;
  /** Applies the drop. */
  readonly onDragEnd: (event: DragEndEvent) => void;
  readonly children: ReactNode;
}

/** The targets under the pointer, else those the dragged card covers, smallest first. */
const collisionDetection: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  const hits = pointerHits.length > 0 ? pointerHits : rectIntersection(args);
  return preferSmallerDropTarget(hits, (id) => {
    const rect = args.droppableRects.get(id);
    return rect ? rect.width * rect.height : Number.POSITIVE_INFINITY;
  });
};

/** Lets the player drag, by mouse, finger or keyboard, the cards among `children`. */
export function DeckDragArea({
  activeZone,
  onDragEnd,
  children,
}: DeckDragAreaProps) {
  const accessibility = useDragAnnouncements(activeZone);
  // The label's way back is a script's animation, which the stylesheet's rule
  // for less motion does not reach (WCAG 2.2 SC 2.3.3).
  const wantsLessMotion = useReducedMotion();
  const [activeDragCard, setActiveDragCard] = useState<ScryfallCard | null>(
    null
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const handleDragStart = useCallback(
    (event: { active: { data: { current?: { card?: ScryfallCard } } } }) => {
      const card = event.active.data.current?.card;
      if (card) setActiveDragCard(card);
    },
    []
  );

  return (
    <DndContext
      accessibility={accessibility}
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={(event) => {
        setActiveDragCard(null);
        onDragEnd(event);
      }}
      measuring={{ droppable: { strategy: MeasuringStrategy.BeforeDragging } }}
    >
      {children}

      <DragOverlay dropAnimation={wantsLessMotion ? null : undefined}>
        {activeDragCard && (
          <div className="bg-[var(--surface)] border border-[var(--accent)] rounded px-3 py-2 text-sm text-[var(--text-primary)] shadow-xl">
            {activeDragCard.name}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
