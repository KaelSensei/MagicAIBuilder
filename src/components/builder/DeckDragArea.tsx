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
import { useCallback, useState, type ReactNode } from "react";
import { preferSmallerDropTarget } from "@/lib/deck/drop-targets";
import type { ScryfallCard } from "@/lib/scryfall/types";

interface DeckDragAreaProps {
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
export function DeckDragArea({ onDragEnd, children }: DeckDragAreaProps) {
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

      <DragOverlay>
        {activeDragCard && (
          <div className="bg-[var(--surface)] border border-[var(--accent)] rounded px-3 py-2 text-sm text-[var(--text-primary)] shadow-xl">
            {activeDragCard.name}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
