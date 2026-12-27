/**
 * What Settings → Printings asks the server: to save a rule, and to preview one.
 *
 * Browser only. The routes' own `error` texts are English and never shown.
 *
 * @module components/settings/printings/printing-rule-requests
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { isRecord } from "@/lib/guards";
import { printingRuleWasSaved } from "@/lib/printing/ask-printing-rule";
import type { PrintingPreferenceFields } from "@/lib/printing/printing-preference";
import type {
  PreviewedCard,
  PrintingPreviewAnswer,
} from "@/lib/printing/printing-preview";

/** What a save came to. */
export type SaveAnswer = "saved" | "signedOut" | "failed";

/** How long the choices must rest before a preview is asked: arrow keys go through every order. */
const SETTLING_MS = 400;

const TOO_MANY_REQUESTS = 429;
const UNAUTHORIZED = 401;

const send = (method: "PUT" | "POST", body: PrintingPreferenceFields) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/** Saves the player's rule. Never throws: no answer in time is `failed`. */
export async function savePrintingRule(
  fields: PrintingPreferenceFields
): Promise<SaveAnswer> {
  try {
    const { ok, status } = await withRequestDeadline((signal) =>
      fetch("/api/user/printing-preference", { ...send("PUT", fields), signal })
    );
    if (ok) {
      printingRuleWasSaved();
      return "saved";
    }
    return status === UNAUTHORIZED ? "signedOut" : "failed";
  } catch {
    return "failed";
  }
}

/** Why there is no preview at all. */
export class PreviewRefusal extends Error {
  constructor(readonly reason: "tooMany" | "failed") {
    super(`No printing preview: ${reason}`);
  }
}

/** The routes and the page are deployed together: the shape is checked, not each field. */
function isPreviewAnswer(body: unknown): body is PrintingPreviewAnswer {
  return (
    isRecord(body) &&
    Array.isArray(body.cards) &&
    body.cards.every((card) => isRecord(card) && typeof card.name === "string")
  );
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new PreviewRefusal("failed"));
    });
  });
}

/**
 * Previews a rule, once the player has stopped changing it.
 *
 * @param replaced - aborted when another rule is previewed instead
 * @throws PreviewRefusal when the server gives no preview
 */
export async function requestPreview(
  fields: PrintingPreferenceFields,
  replaced: AbortSignal
): Promise<readonly PreviewedCard[]> {
  await pause(SETTLING_MS, replaced);
  return withRequestDeadline(async (signal) => {
    const response = await fetch("/api/printings/preview", {
      ...send("POST", fields),
      signal,
    });
    if (response.status === TOO_MANY_REQUESTS) {
      throw new PreviewRefusal("tooMany");
    }
    const body: unknown = response.ok ? await response.json() : null;
    if (!isPreviewAnswer(body)) throw new PreviewRefusal("failed");
    return body.cards;
  });
}
