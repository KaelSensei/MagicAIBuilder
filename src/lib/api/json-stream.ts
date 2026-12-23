/**
 * A JSON answer sent as a stream, for the routes whose body grows with what the
 * player stores.
 *
 * Vercel answers 500 in place of a function's response over 4.5 MB, "except for
 * streamed responses" (https://vercel.com/docs/functions/limitations, updated
 * 2026-12-11, read 2026-12-23). A collection passes that at some 12,000 rows,
 * which a file import (I-26) reaches in one go.
 *
 * @module api/json-stream
 */
import { NextResponse } from "next/server";

/** The size of one piece, in bytes. */
const PIECE_BYTES = 64 * 1024;

/**
 * @param value - what `NextResponse.json` would take
 * @returns a 200 with the same body and content type, sent in pieces
 */
export function streamedJson(value: unknown): NextResponse {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= bytes.byteLength) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.subarray(sent, sent + PIECE_BYTES));
      sent += PIECE_BYTES;
    },
  });
  return new NextResponse(body, {
    headers: { "Content-Type": "application/json" },
  });
}
