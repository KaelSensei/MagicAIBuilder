import { describe, expect, it } from "vitest";
import { streamedJson } from "./json-stream";

describe("streamedJson", () => {
  it("sends the same JSON in pieces, without cutting a character in two", async () => {
    const value = { name: "Lim-Dûl 𝔐 ".repeat(20_000), at: new Date(0), left: undefined };

    const response = streamedJson(value);

    expect(response.headers.get("content-type")).toBe("application/json");
    const pieces: Uint8Array[] = [];
    const reader = response.body?.getReader();
    for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) pieces.push(read.value);
    expect(pieces.length).toBeGreaterThan(1);
    expect(JSON.parse(Buffer.concat(pieces).toString("utf8"))).toEqual({ name: value.name, at: "1970-01-01T00:00:00.000Z" });
  });
});
