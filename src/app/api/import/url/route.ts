import { NextResponse } from "next/server";
import { z } from "zod";
import { importFromUrl } from "@/lib/import/url-import";
import { MoxfieldRefusedError } from "@/lib/import/moxfield-refusal";
import { urlImportFailureCode } from "@/lib/import/url-import-cause";
import type { UrlImportFailureCode } from "@/lib/import/url-import-failure";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { rateLimitResponse } from "@/lib/api/route-kit";

const RATE_LIMIT = 10;        // max requests
const RATE_WINDOW = 60_000;   // per 60 seconds

const bodySchema = z.object({
  url: z.string().min(1).max(500),
});

// POST /api/import/url — proxy import from supported deck sources
// No auth required: importing is a public feature
export async function POST(request: Request) {
  // Rate limiting: 10 imports/min/IP
  const ip = getClientIp(request);
  const rl = checkRateLimit(`import:${ip}`, RATE_LIMIT, RATE_WINDOW);
  if (!rl.allowed) {
    return rateLimitResponse(
      rl,
      (seconds) => `Too many requests. Please wait ${seconds}s before retrying.`
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.issues.map((i) => i.message) },
      { status: 400 }
    );
  }

  try {
    const result = await importFromUrl(parsed.data.url);
    return NextResponse.json(result);
  } catch (err) {
    return failureResponse(err);
  }
}

/** The HTTP status of each failure: 422 when nothing on our side failed. */
const FAILURE_STATUS: Readonly<Record<UrlImportFailureCode, 422 | 500 | 502>> = {
  source_not_recognised: 422,
  deck_not_found: 422,
  deck_private: 422,
  no_cards: 422,
  source_blocked: 422,
  moxfield_refused: 422,
  source_unavailable: 502,
  import_failed: 500,
};

/**
 * Answers a failed import with its code, which the import dialog puts into the player's words,
 * and an English `error`.
 *
 * A 422's message is written by the importers. Any other text is internal (upstream hostnames,
 * timeouts, stack fragments) and stays in the log.
 */
function failureResponse(cause: unknown): NextResponse {
  const code = urlImportFailureCode(cause);
  const status = FAILURE_STATUS[code];
  const message = cause instanceof Error ? cause.message : "Import failed.";
  if (cause instanceof MoxfieldRefusedError) {
    // A deliberate refusal, not a fault here: logged so the owner can see
    // how often it happens, and never retried by another route.
    logger.warn("Moxfield refused the import", "POST /api/import/url", { status: cause.status });
  }
  if (status === 422) {
    return NextResponse.json({ error: message, code }, { status });
  }
  logger.error(message, "POST /api/import/url");
  return NextResponse.json({ error: "Import failed.", code }, { status });
}
