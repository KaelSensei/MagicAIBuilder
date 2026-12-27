// @vitest-environment node
/**
 * What the site sends to Pwned Passwords, and how it reads the answer, against
 * a local server that speaks as the service does. The real one is never called.
 */
import { createHash } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pwnedPasswords } from "./pwned-passwords";
import {
  KNOWN_LEAK,
  LEAKED_PASSWORDS_CONTRACT_CASES,
} from "./testing/leaked-passwords-contract";

const sha1 = (text: string) =>
  createHash("sha1").update(text).digest("hex").toUpperCase();
const PREFIX = sha1(KNOWN_LEAK).slice(0, 5);
const END = sha1(KNOWN_LEAK).slice(5);
const OTHER_LINES = `${"0".repeat(35)}:0\r\n${"A".repeat(35)}:12`;

type Answer = (request: IncomingMessage, response: ServerResponse) => void;

/** The service: it knows one password, and pads its answers. */
const service: Answer = ({ url }, response) => {
  const line = url === `/range/${PREFIX}` ? `\r\n${END}:37` : "";
  response.end(`${OTHER_LINES}${line}\r\n${"B".repeat(35)}:0`);
};

let answer: Answer = service;
const asked: IncomingMessage[] = [];
const server = createServer((request, response) => {
  asked.push(request);
  answer(request, response);
});
let baseUrl = "";

beforeAll(async () => {
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve())
  );
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The server has no port");
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

beforeEach(() => {
  answer = service;
  asked.length = 0;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

const source = (deadlineMs = 2_000) => pwnedPasswords({ baseUrl, deadlineMs });

describe("Pwned Passwords, contract", () => {
  it.each(LEAKED_PASSWORDS_CONTRACT_CASES)("$name", ({ run }) => run(source()));
});

describe("what Pwned Passwords is asked", () => {
  it("is five characters of the hash, with padding, under the product's name", async () => {
    await source().includes(KNOWN_LEAK);

    const [request, ...others] = asked;
    expect(others).toEqual([]);
    expect(request?.method).toBe("GET");
    expect(request?.url).toBe(`/range/${PREFIX}`);
    expect(request?.headers["add-padding"]).toBe("true");
    expect(request?.headers["user-agent"]).toBe("MagicAIBuilder");
  });

  it("holds neither the password, nor its hash, nor a cookie", async () => {
    await source().includes(KNOWN_LEAK);

    const sent = JSON.stringify([asked[0]?.url, asked[0]?.rawHeaders]);
    expect(sent).not.toContain(KNOWN_LEAK);
    expect(sent.toUpperCase()).not.toContain(END);
    expect(sent.toUpperCase()).not.toContain(sha1(KNOWN_LEAK).slice(0, 6));
    expect(sent.toLowerCase()).not.toContain("cookie");
  });
});

describe("the answer of Pwned Passwords", () => {
  it("leaves out the padding, even when it holds the hash", async () => {
    answer = (_request, response) => response.end(`${END}:0\r\n${OTHER_LINES}`);

    expect(await source().includes(KNOWN_LEAK)).toBe(false);
  });

  it("may be in lower case and end its lines without a carriage return", async () => {
    answer = (_request, response) =>
      response.end(`${"a".repeat(35)}:1\n${END.toLowerCase()}:2\n`);

    expect(await source().includes(KNOWN_LEAK)).toBe(true);
  });

  it.each([
    ["an error", 503, `${END}:4`],
    ["a refusal", 429, "Rate limit is exceeded"],
    ["a page instead of hashes", 200, "<html>Sign in to the network</html>"],
    ["a page after a hash", 200, `${END}:4\r\n<html></html>`],
    ["nothing", 200, ""],
  ])("is a failure when it is %s", async (_name, status, body) => {
    answer = (_request, response) => response.writeHead(status).end(body);

    await expect(source().includes(KNOWN_LEAK)).rejects.toThrow(
      /^Pwned Passwords answered/
    );
  });

  it("is a failure when it sends the request elsewhere", async () => {
    answer = ({ url }, response) =>
      url === "/elsewhere"
        ? response.end(`${END}:4`)
        : response.writeHead(302, { location: "/elsewhere" }).end();

    await expect(source().includes(KNOWN_LEAK)).rejects.toThrow();
    expect(asked).toHaveLength(1);
  });

  it.each([
    ["never starts", () => undefined],
    [
      "never ends",
      (_request: IncomingMessage, response: ServerResponse) => {
        response.write(`${END}:4\r\n`);
      },
    ],
  ])("is a failure when it %s before the deadline", async (_name, slow) => {
    answer = slow;

    await expect(source(50).includes(KNOWN_LEAK)).rejects.toThrow(
      expect.objectContaining({ name: "TimeoutError" })
    );
  });
});
