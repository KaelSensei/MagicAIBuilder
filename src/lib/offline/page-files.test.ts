// @vitest-environment node
/**
 * The files the offline page needs to open with no connection (I-19 slice 3).
 */
import { describe, expect, it } from "vitest";
import { fetchPageFiles, staticFilesNamedIn } from "./page-files";

const PAGE = "/offline/en";
const HTML = `<!DOCTYPE html><html><head>
<link rel="preload" href="/_next/static/media/geist-s.p.woff2" as="font"/>
<link rel="stylesheet" href="/_next/static/css/main.css?dpl=abc" data-precedence="next"/>
<script src="/_next/static/chunks/app/offline/%5Blocale%5D/page-1.js" async=""></script>
<script src="/_next/static/chunks/webpack-9.js" async=""></script></head><body>
<script>self.__next_f.push([1,"2:I[1,[\\"33\\",\\"static/chunks/33-7f.js\\",\\"9\\",\\"static/chunks/webpack-9.js\\"],\\"\\"]"])</script>
</body></html>`;
const CSS = `@font-face{src:url(/_next/static/media/inter-s.woff2) format("woff2")}
@font-face{src:url("/_next/static/media/geist-s.p.woff2")}
a{background:url(data:image/png;base64,AA)}`;

/** A site that serves these files, each with its type. */
function siteWith(
  overrides: Readonly<Record<string, () => Response>> = {}
): (path: string) => Promise<Response> {
  return async (path) => {
    const special = overrides[path];
    if (special) return special();
    if (path === PAGE) return typed(HTML, "text/html; charset=utf-8");
    if (path.includes(".css")) return typed(CSS, "text/css; charset=UTF-8");
    return typed(`file ${path}`, "application/javascript");
  };
}

const typed = (body: string, type: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": type } });

describe("staticFilesNamedIn", () => {
  it("finds the files of the tags and of the page's own data, each once", () => {
    expect(staticFilesNamedIn(HTML)).toEqual([
      "/_next/static/media/geist-s.p.woff2",
      "/_next/static/css/main.css",
      "/_next/static/chunks/app/offline/%5Blocale%5D/page-1.js",
      "/_next/static/chunks/webpack-9.js",
      "/_next/static/chunks/33-7f.js",
    ]);
  });

  it("finds none in a text that names none", () => {
    expect(staticFilesNamedIn("a{color:red}")).toEqual([]);
  });
});

describe("fetchPageFiles", () => {
  it("brings every file, the fonts of the stylesheets included, and the page last", async () => {
    const files = await fetchPageFiles(PAGE, siteWith());

    expect(files.map(({ path }) => path)).toEqual([
      "/_next/static/media/geist-s.p.woff2",
      "/_next/static/css/main.css",
      "/_next/static/chunks/app/offline/%5Blocale%5D/page-1.js",
      "/_next/static/chunks/webpack-9.js",
      "/_next/static/chunks/33-7f.js",
      "/_next/static/media/inter-s.woff2",
      PAGE,
    ]);
  });

  it("gives responses that can still be read", async () => {
    const files = await fetchPageFiles(PAGE, siteWith());

    expect(await files.at(-1)?.response.text()).toBe(HTML);
    expect(
      await files.find(({ path }) => path.includes(".css"))?.response.text()
    ).toBe(CSS);
  });

  it.each([
    ["the page is missing", PAGE, () => typed(HTML, "text/html", 404)],
    ["the page is not a page", PAGE, () => typed("{}", "application/json")],
    [
      "a file is missing, as after a new release",
      "/_next/static/chunks/33-7f.js",
      () => typed("gone", "text/plain", 404),
    ],
    [
      "a shop's sign-in page answers for a file",
      "/_next/static/chunks/33-7f.js",
      () => typed("<html>", "text/html"),
    ],
    [
      "a file comes with no type",
      "/_next/static/chunks/33-7f.js",
      () => {
        const untyped = typed("x", "text/plain");
        untyped.headers.delete("content-type");
        return untyped;
      },
    ],
    [
      "the answer comes from another address",
      PAGE,
      () =>
        Object.defineProperty(typed(HTML, "text/html"), "redirected", {
          value: true,
        }),
    ],
  ])("fails as a whole when %s", async (_when, path, answer) => {
    await expect(
      fetchPageFiles(PAGE, siteWith({ [path]: answer }))
    ).rejects.toThrow(path);
  });
});
