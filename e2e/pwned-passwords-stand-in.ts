/**
 * The Pwned Passwords stand-in of the E2E stack: an HTTP server that answers
 * the range API of https://haveibeenpwned.com/API/v3#PwnedPasswords (read
 * 2026-12-27) and knows only the passwords a spec told it about.
 *
 * `docker-compose.e2e.yml` runs it as the `pwned-passwords` service and points
 * the app's server at it with `PWNED_PASSWORDS_API_BASE_URL`. A spec leaks a
 * password with `leakPassword` (`leaked-password.ts`), which sends its hash to
 * `PUT /leaked/{SHA-1}`: a path the real service does not have.
 *
 * Run with `pnpm exec tsx e2e/pwned-passwords-stand-in.ts`.
 *
 * @module e2e/pwned-passwords-stand-in
 */
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";

/** Fixed: the compose file and the health check name it. */
const PORT = 8788;
/** As the real service pads an answer: hashes nobody has, with a count of 0. */
const PADDING = Array.from(
  { length: 800 },
  (_, line) => `${line.toString(16).toUpperCase().padStart(35, "0")}:0`
);

const leaked = new Set<string>();

function rangeOf(prefix: string): string {
  const known = [...leaked]
    .filter((hash) => hash.startsWith(prefix))
    .map((hash) => `${hash.slice(prefix.length)}:3`);
  return [...PADDING, ...known].join("\r\n");
}

function serve(
  { method, url = "" }: IncomingMessage,
  response: ServerResponse
): void {
  const [, prefix] = /^\/range\/([0-9A-F]{5})$/.exec(url) ?? [];
  const [, hash] = /^\/leaked\/([0-9A-F]{40})$/.exec(url) ?? [];
  if (method === "GET" && prefix !== undefined) {
    response.writeHead(200, { "content-type": "text/plain" });
    response.end(rangeOf(prefix));
  } else if (method === "PUT" && hash !== undefined) {
    leaked.add(hash);
    response.writeHead(204).end();
  } else {
    response.writeHead(url === "/health" ? 204 : 404).end();
  }
}

createServer(serve).listen(PORT, () => {
  console.log(`Pwned Passwords stand-in listening on http://0.0.0.0:${PORT}`);
});
