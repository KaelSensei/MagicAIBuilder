import { describe, it, expect } from "vitest";
import {
  readJsonBody,
  readJsonBodyWithin,
  readOptionalJsonBody,
  readRecord,
} from "./json-body";

/**
 * The distinction this helper exists to preserve: a body the server could not
 * parse is the client's problem (400), not the server's (500).
 *
 * The case that motivated it is not a malicious payload but an ordinary one —
 * a request stream truncated because the page navigated away mid-flight. That
 * happens during normal teardown, and it was producing 500s and error logs
 * that looked exactly like a real incident.
 */

const bodyOf = (raw: string): Request =>
  new Request("http://localhost/api/test", { method: "POST", body: raw });

describe("readJsonBody", () => {
  it("returns the parsed value for valid JSON", async () => {
    const result = await readJsonBody(bodyOf('{"name":"Atraxa","quantity":1}'));

    expect(result.ok).toBe(true);
    expect(result.ok && result.value).toEqual({ name: "Atraxa", quantity: 1 });
  });

  it("answers 400, not 500, for a truncated body", async () => {
    const result = await readJsonBody(bodyOf('{"name":"Atra'));

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.response.status).toBe(400);
  });

  it("answers 400 for an empty body", async () => {
    const result = await readJsonBody(bodyOf(""));

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.response.status).toBe(400);
  });

  it("answers 400 for a body that is not JSON at all", async () => {
    const result = await readJsonBody(bodyOf("<html>nope</html>"));

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.response.status).toBe(400);
  });

  it("names the problem in the response", async () => {
    const result = await readJsonBody(bodyOf("{"));
    const payload = result.ok === false ? await result.response.json() : null;

    expect(payload).toEqual({ error: "Malformed request body" });
  });

  it("accepts a valid JSON value that is not an object", async () => {
    const result = await readJsonBody(bodyOf("[1,2,3]"));

    expect(result.ok && result.value).toEqual([1, 2, 3]);
  });
});

/*
 * A route that gains an optional body must keep answering the clients that
 * send none, as `POST /api/decks/[id]/duplicate` did when it learned to take
 * the copy's name (I-04).
 */
describe("readOptionalJsonBody", () => {
  it("reads an empty body as no value", async () => {
    const result = await readOptionalJsonBody(bodyOf(""));

    expect(result).toEqual({ ok: true, value: undefined });
  });

  it("reads a request sent without a body as no value", async () => {
    const result = await readOptionalJsonBody(
      new Request("http://localhost/api/test", { method: "POST" })
    );

    expect(result).toEqual({ ok: true, value: undefined });
  });

  it("returns the parsed value for valid JSON", async () => {
    const result = await readOptionalJsonBody(bodyOf('{"name":"Atraxa"}'));

    expect(result).toEqual({ ok: true, value: { name: "Atraxa" } });
  });

  it("answers 400 for a body that is sent but is not JSON", async () => {
    const result = await readOptionalJsonBody(bodyOf('{"name":"Atra'));
    const payload = result.ok === false ? await result.response.json() : null;

    expect(result.ok === false && result.response.status).toBe(400);
    expect(payload).toEqual({ error: "Malformed request body" });
  });
});

describe("readJsonBodyWithin", () => {
  /** A body sent in pieces, which counts the pieces the server took. */
  function inPieces(pieces: readonly Uint8Array[]) {
    let taken = 0;
    const body = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          const piece = pieces[taken];
          if (!piece) return controller.close();
          taken += 1;
          controller.enqueue(piece);
        },
      },
      { highWaterMark: 0 }
    );
    const request = new Request("http://localhost/api/test", { method: "POST" });
    Object.defineProperty(request, "body", { value: body });
    return { request, taken: () => taken };
  }

  it("reads a body exactly at the limit, counted in bytes", async () => {
    // {"n":"é"} is 9 characters and 10 bytes.
    expect(await readJsonBodyWithin(bodyOf('{"n":"é"}'), 10)).toEqual({
      ok: true,
      value: { n: "é" },
    });
    const over = await readJsonBodyWithin(bodyOf('{"n":"é"}'), 9);
    expect(over.ok === false && over.response.status).toBe(413);
  });

  it("keeps a character whose bytes arrive in two pieces", async () => {
    const bytes = new TextEncoder().encode('{"n":"é"}');
    const { request } = inPieces([bytes.slice(0, 7), bytes.slice(7)]);

    expect(await readJsonBodyWithin(request, 100)).toEqual({
      ok: true,
      value: { n: "é" },
    });
  });

  it("stops reading once the body passes the limit", async () => {
    const { request, taken } = inPieces(
      Array.from({ length: 10 }, () => new Uint8Array(8))
    );

    const result = await readJsonBodyWithin(request, 10);

    expect(result.ok === false && result.response.status).toBe(413);
    expect(taken()).toBe(2);
  });

  it("answers 400 for a missing, empty or malformed body", async () => {
    const requests = [
      new Request("http://localhost/api/test", { method: "POST" }),
      bodyOf(""),
      bodyOf('{"name":"Atra'),
    ];
    const results = await Promise.all(
      requests.map((request) => readJsonBodyWithin(request, 100))
    );

    expect(results.map((r) => r.ok === false && r.response.status)).toEqual([
      400, 400, 400,
    ]);
  });
});

describe("readRecord", () => {
  it("exposes the properties of an object body", () => {
    expect(readRecord({ name: "Atraxa" })).toEqual({ name: "Atraxa" });
  });

  it("gives an empty record for a body that is not an object", () => {
    expect(readRecord(null)).toEqual({});
    expect(readRecord("Atraxa")).toEqual({});
    expect(readRecord(7)).toEqual({});
    expect(readRecord(undefined)).toEqual({});
  });

  it("treats an array as no record, so index access cannot pass for a field", () => {
    expect(readRecord([1, 2, 3])).toEqual({});
  });
});
