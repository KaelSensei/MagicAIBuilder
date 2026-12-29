"use client";
/**
 * The player's gift link in its dialog: the settings as the server has them, one change at a time, and
 * what to say of the last one.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/gifts/use-gift-link
 */
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { GiftLinkAction } from "@/lib/collection/wanted/gifts/gift-link";
import {
  changeGiftSettings,
  fetchGiftSettings,
  type GiftSettingsView,
} from "@/lib/collection/wanted/gifts/gift-link-requests";
import {
  WantedListUnread,
  type WantedRefusal,
} from "@/lib/collection/wanted/wanted-list-requests";

const GIFT_LINK_KEY = ["gift-link"] as const;

/** What a change did, as the sentence it has. */
export type GiftLinkDone =
  Exclude<GiftLinkAction["action"], "showPrices"> | "pricesOn" | "pricesOff";

/** What became of the last change. */
export type GiftLinkOutcome =
  | { readonly kind: "done"; readonly did: GiftLinkDone }
  | { readonly kind: "refused"; readonly why: WantedRefusal };

/** The settings and the way to change them. */
export interface GiftLinkState {
  /** Undefined until they are read. */
  readonly settings: GiftSettingsView | undefined;
  /** Why they could not be read, or null. */
  readonly unread: WantedRefusal | null;
  readonly retry: () => void;
  readonly outcome: GiftLinkOutcome | null;
  readonly isBusy: boolean;
  /** Sends a change; one made while another is on its way is dropped. */
  readonly change: (action: GiftLinkAction) => Promise<void>;
}

function doneBy(sent: GiftLinkAction): GiftLinkDone {
  if (sent.action !== "showPrices") return sent.action;
  return sent.showPrices ? "pricesOn" : "pricesOff";
}

export function useGiftLink(): GiftLinkState {
  const client = useQueryClient();
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: GIFT_LINK_KEY,
    queryFn: fetchGiftSettings,
    retry: false,
    // Read at each opening: another tab may have replaced the link.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [outcome, setOutcome] = useState<GiftLinkOutcome | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // The state shows a render later than a second press can come.
  const sending = useRef(false);

  const why = error instanceof WantedListUnread ? error.why : "failed";
  return {
    settings: data,
    unread: error && !isFetching ? why : null,
    retry: () => void refetch(),
    outcome,
    isBusy,
    async change(action) {
      if (sending.current) return;
      sending.current = true;
      setIsBusy(true);
      setOutcome(null);
      const answer = await changeGiftSettings(action);
      sending.current = false;
      setIsBusy(false);
      if ("kind" in answer) {
        setOutcome({ kind: "refused", why: answer.why });
        return;
      }
      client.setQueryData(GIFT_LINK_KEY, answer);
      setOutcome({ kind: "done", did: doneBy(action) });
    },
  };
}
