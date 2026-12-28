/**
 * Passkeys as a page uses them: whether this browser has them, and the two
 * questions it asks the player (I-61 requirements 3.1, 3.2 and 3.5).
 *
 * Identity context, browser only. `@simplewebauthn/browser` is loaded when a
 * question is asked, never with a page
 * (https://simplewebauthn.dev/docs/packages/browser, read 2026-12-27, version
 * 14.2).
 *
 * @module auth/passkeys/browser-passkeys
 */
import { useSyncExternalStore } from "react";
import { z } from "zod";
import { relyingParty } from "./relying-party";
import type { CreationOptions, RequestOptions } from "./webauthn";

const nothingChanges = () => () => undefined;

function hasPasskeysHere(): boolean {
  return (
    typeof window.PublicKeyCredential === "function" &&
    relyingParty()?.origin === window.location.origin
  );
}

/**
 * Whether this browser can use a passkey on this address. The server's page
 * says yes, so that nothing moves in the browsers that can: most of them.
 */
export function usePasskeysHere(): boolean {
  return useSyncExternalStore(nothingChanges, hasPasskeysHere, () => true);
}

/** What came of asking the player for a passkey. */
export type CeremonyOutcome =
  /** The browser's answer, for the server to check. */
  | { readonly kind: "answered"; readonly answer: unknown }
  /** The player closed the question, let it time out, or has no passkey here. */
  | { readonly kind: "given-up" }
  /** This device already has a passkey of the account. */
  | { readonly kind: "already-here" }
  | { readonly kind: "failed" };

/** The names WebAuthn gives its refusals (https://www.w3.org/TR/webauthn-3/#sctn-op-create, read 2026-12-27). */
function refusalOf(error: unknown): CeremonyOutcome {
  const name = error instanceof Error ? error.name : null;
  switch (name) {
    case "NotAllowedError":
    case "AbortError":
      return { kind: "given-up" };
    case "InvalidStateError":
      return { kind: "already-here" };
    default:
      return { kind: "failed" };
  }
}

/** Asks the player to make a passkey. Never rejects. */
export async function createPasskey(
  optionsJSON: CreationOptions
): Promise<CeremonyOutcome> {
  try {
    const { startRegistration } = await import("@simplewebauthn/browser");
    return {
      kind: "answered",
      answer: await startRegistration({ optionsJSON }),
    };
  } catch (error) {
    return refusalOf(error);
  }
}

/** Asks the player for one of their passkeys. Never rejects. */
export async function askPasskey(
  optionsJSON: RequestOptions
): Promise<CeremonyOutcome> {
  try {
    const { startAuthentication } = await import("@simplewebauthn/browser");
    return {
      kind: "answered",
      answer: await startAuthentication({ optionsJSON }),
    };
  } catch (error) {
    return refusalOf(error);
  }
}

/**
 * Lets the browser offer the player's passkeys in the address field, which
 * must say `autocomplete="… webauthn"`. It shows nothing by itself.
 *
 * @param readOptions - called only in a browser that can do it
 * @param signal - ends the offer. It must end before another question is asked
 * @returns the answer, or null when none came, for whatever reason
 */
export async function offerPasskeys(
  readOptions: () => Promise<RequestOptions | null>,
  signal: AbortSignal
): Promise<unknown> {
  try {
    const browser = await import("@simplewebauthn/browser");
    if (!(await browser.browserSupportsWebAuthnAutofill())) return null;
    const optionsJSON = await readOptions();
    if (optionsJSON === null || signal.aborted) return null;
    const end = () => browser.WebAuthnAbortService.cancelCeremony();
    signal.addEventListener("abort", end, { once: true });
    try {
      return await browser.startAuthentication({
        optionsJSON,
        useBrowserAutofill: true,
      });
    } finally {
      signal.removeEventListener("abort", end);
    }
  } catch {
    return null;
  }
}

/** What the page checks of the options: the browser checks the rest. */
const isObject = (value: unknown) =>
  typeof value === "object" && value !== null;
const creation = z.object({ options: z.custom<CreationOptions>(isObject) });
const request = z.object({ options: z.custom<RequestOptions>(isObject) });

/** @returns the options of a new passkey in a route's answer, or null */
export async function creationOptionsIn(
  response: Response
): Promise<CreationOptions | null> {
  const body: unknown = await response.json().catch(() => null);
  return creation.safeParse(body).data?.options ?? null;
}

/** Asks a route what to ask the browser. @returns null when it does not say */
export async function readRequestOptions(
  url: string
): Promise<RequestOptions | null> {
  const response = await fetch(url, { method: "POST" }).catch(() => null);
  if (!response?.ok) return null;
  const body: unknown = await response.json().catch(() => null);
  return request.safeParse(body).data?.options ?? null;
}
