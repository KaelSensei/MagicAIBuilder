"use client";
/**
 * The changes a player makes to their passkeys in Settings → Security, and what
 * the section says of the last one.
 *
 * @module components/settings/security/usePasskeyChanges
 */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useProofRequest } from "@/components/settings/reauth/useProofRequest";
import type {
  ListedPasskey,
  ListedWaysIn,
} from "@/lib/auth/account-security/security-contract";
import { isLastWayIn } from "@/lib/auth/passkeys/ways-in";
import { summarizeDevice } from "@/lib/bug-report/device-summary";
import {
  addPasskey,
  removePasskey,
  renamePasskey,
  type PasskeyRefusal,
} from "./passkey-request";
import { usePlaceText } from "./use-place-text";
import { useSecurityChange } from "./useSecurityChange";

/**
 * @param waysIn - what opens the account now
 * @param onChanged - something changed: read the account again
 */
export function usePasskeyChanges(waysIn: ListedWaysIn, onChanged: () => void) {
  const t = useTranslations("settings.security.passkeys");
  const { device } = usePlaceText();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { ask, dialog } = useProofRequest();
  const { busy, news, run, refuse } = useSecurityChange<PasskeyRefusal>({
    ask,
    onChanged,
  });

  // The button that was pressed goes with its passkey, once the list is read again.
  const isRowGoing = useRef(false);
  const kept = waysIn.passkeys.length;
  useEffect(() => {
    if (isRowGoing.current) headingRef.current?.focus();
    isRowGoing.current = false;
  }, [kept]);

  return {
    busy,
    news,
    /** The question that asks for a proof, or null. */
    dialog,
    /** Takes the focus when the button that was pressed goes. */
    headingRef,
    /** Adds one under the name of this device: the player renames it if they want. */
    add: () =>
      run({
        send: () => {
          const { browser, os } = summarizeDevice({
            userAgent: navigator.userAgent,
            touchPoints: navigator.maxTouchPoints,
            viewportWidth: window.innerWidth,
          });
          return addPasskey(device({ browser, os, country: null }));
        },
        describe: (name) => t("addedNamed", { name }),
      }),
    rename: ({ id }: ListedPasskey, wanted: string) =>
      run({
        send: () => renamePasskey(id, wanted),
        describe: (name) => t("renamed", { name }),
      }),
    /** Whether to ask before removing one. It says why when none can go. */
    mayRemove: () => {
      const isLast = isLastWayIn(waysIn.passkeys.length, waysIn);
      if (isLast) refuse("last-way-in");
      return !isLast;
    },
    remove: ({ id, name }: ListedPasskey, endOtherSessions: boolean) =>
      run({
        send: () => removePasskey(id, endOtherSessions),
        describe: (count) =>
          endOtherSessions
            ? t("removedAndEnded", { name, count })
            : t("removed", { name }),
        onDone: () => {
          isRowGoing.current = true;
        },
      }),
  };
}
