"use client";
/**
 * Runs one request of a card at a time, and says when one is on its way.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/gifts/reservations/use-one-at-a-time
 */
import { useRef, useState } from "react";

/** @returns whether a request is on its way, and the way to send one; a press meanwhile is dropped */
export function useOneAtATime(): [
  isBusy: boolean,
  run: (request: () => Promise<void>) => Promise<void>,
] {
  const [isBusy, setIsBusy] = useState(false);
  // The state shows a render later than a second press can come.
  const sending = useRef(false);
  return [
    isBusy,
    async (request) => {
      if (sending.current) return;
      sending.current = true;
      setIsBusy(true);
      await request();
      sending.current = false;
      setIsBusy(false);
    },
  ];
}
