// @vitest-environment node
/**
 * Keeps one reader of the session cookie (I-61 requirement 1.2). A page or a
 * route that asks Auth.js directly would accept a session that was ended: this
 * test names it. The middleware reads the cookie too, on the Edge runtime,
 * where no database can be asked; it only chooses between a page and the
 * sign-in page.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SOURCE = join(__dirname, "..", "..", "..");

/** The only modules that may import `auth` or `handlers`; the link to Google imports `signIn`. */
const MAY_IMPORT_CONFIG = [
  "app/api/auth/[...nextauth]/route.ts",
  "app/api/user/google/link/route.ts",
  "lib/auth/session-registry/current-session.ts",
];

/** The only modules that may build an Auth.js instance or decode its token. */
const MAY_BUILD_AUTH = ["lib/auth/config.ts", "middleware.ts"];

/** An import of `lib/auth/config`, by the alias or a relative path, static or not. */
const IMPORTS_CONFIG =
  /(?:from|import|require)\s*\(?\s*["'](?:@\/lib\/auth\/config|\.{1,2}(?:\/[\w.-]+)*?\/config)["']/;
/** A value import of what can read the cookie by itself. */
const BUILDS_AUTH =
  /import\s+(?!type\b)\w+[^;]*from\s+["']next-auth["']|(?:from|import)\s*\(?\s*["'](?:@auth\/core|next-auth\/(?:jwt|lib|middleware))["']/;
const TYPE_IMPORT = /import\s+type\b[^;]*;/g;

const modules = readdirSync(SOURCE, { recursive: true, encoding: "utf8" })
  .filter(
    (path) =>
      /\.tsx?$/.test(path) &&
      !/\.test\.tsx?$/.test(path) &&
      !/(^|\/)(testing|test)\//.test(path.split(sep).join("/"))
  )
  .map((path) => ({
    path: relative(SOURCE, join(SOURCE, path)).split(sep).join("/"),
    code: readFileSync(join(SOURCE, path), "utf8").replace(TYPE_IMPORT, ""),
  }));

/** The modules `pattern` matches; a relative path counts inside `lib/auth` only. */
function matching(pattern: RegExp): string[] {
  return modules
    .filter(({ path, code }) => {
      const match = pattern.exec(code)?.[0] ?? "";
      return (
        match !== "" && (!/["']\./.test(match) || path.startsWith("lib/auth/"))
      );
    })
    .map(({ path }) => path)
    .sort((left, right) => left.localeCompare(right));
}

describe("readers of the session cookie", () => {
  it("only the session registry, Auth.js's own route and the link to Google import the Auth.js instance", () => {
    expect(matching(IMPORTS_CONFIG)).toEqual(MAY_IMPORT_CONFIG);
  });

  it("nothing else builds an instance or decodes the token", () => {
    expect(matching(BUILDS_AUTH)).toEqual(MAY_BUILD_AUTH);
  });

  it.each([
    'import { auth } from "@/lib/auth/config";',
    'const { auth } = await import("@/lib/auth/config");',
    'import { auth } from "./config";',
    'import { auth } from "../config";',
  ])("recognises %s", (line) => {
    expect(IMPORTS_CONFIG.test(line)).toBe(true);
  });

  it.each([
    'import NextAuth from "next-auth";',
    'import { getToken } from "next-auth/jwt";',
  ])("recognises %s", (line) => {
    expect(BUILDS_AUTH.test(line)).toBe(true);
  });
});
