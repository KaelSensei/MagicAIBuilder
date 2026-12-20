// @vitest-environment node
/**
 * The route hands its query string to `oembedResponse`, whose own suite
 * (`src/lib/seo/oembed-response.test.ts`) covers every answer. Only the answers
 * that read no database are asked for here.
 */
import { expect, it } from "vitest";
import { GET } from "./route";

const ENDPOINT = "https://site.example/oembed";

it("answers 404 in JSON to a request that names no page", async () => {
  const response = await GET(new Request(ENDPOINT));

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: "Not found" });
});

it("answers 501 to a request for XML", async () => {
  const response = await GET(new Request(`${ENDPOINT}?format=xml`));

  expect(response.status).toBe(501);
});
