/**
 * The browser half of the import's requests: the player's stored collection, and
 * the changes they confirmed.
 *
 * Collection context, client.
 *
 * @module collection/import/import-client
 */
import { isRecord } from "@/lib/guards";
import { logger } from "@/lib/logger";
import { CollectionRefusal } from "@/lib/collection/request-refusal";
import type { ImportOutcome } from "./apply-import";
import { importRequestBody, MAX_IMPORT_BODY_BYTES } from "./import-changes";
import type { ImportPlan } from "./import-plan";

/**
 * What came back for an import. Only `saved` is known to have written; after
 * `failed` the answer itself may have been lost, so the caller reads the
 * collection again before it says anything about it.
 */
export type ImportAnswer =
  | ImportOutcome
  | { readonly status: "too-large" }
  | { readonly status: "failed" };

/**
 * Reads the signed-in player's stored collection rows.
 *
 * @returns the rows as the server sent them, not checked one by one
 * @throws {CollectionRefusal} when the server refuses, and any other error when it does not answer
 */
export async function fetchCollection(): Promise<readonly unknown[]> {
  const response = await fetch("/api/collection");
  if (!response.ok) {
    throw new CollectionRefusal("Collection read", response.status);
  }
  const rows: unknown = await response.json();
  if (!Array.isArray(rows)) throw new Error("Invalid collection payload");
  return rows;
}

/** Sends the changes of a plan. Never rejects. */
export async function postImport(plan: ImportPlan): Promise<ImportAnswer> {
  const body = JSON.stringify(importRequestBody(plan));
  if (new TextEncoder().encode(body).byteLength > MAX_IMPORT_BODY_BYTES) {
    return { status: "too-large" };
  }
  try {
    const response = await fetch("/api/collection/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (response.status === 413) return { status: "too-large" };
    return answerOf(response.status, await response.json());
  } catch (error) {
    logger.error("Collection import failed", "postImport", error);
    return { status: "failed" };
  }
}

function answerOf(status: number, body: unknown): ImportAnswer {
  if (!isRecord(body)) return { status: "failed" };
  const { created, changed, reason } = body;
  if (
    status === 200 &&
    typeof created === "number" &&
    typeof changed === "number"
  ) {
    return { status: "saved", created, changed };
  }
  if (reason === "collection-changed" || reason === "collection-full") {
    return { status: reason };
  }
  return { status: "failed" };
}
