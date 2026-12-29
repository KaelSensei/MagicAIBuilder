import { expect, it } from "vitest";
import { challengeFor, serves } from "./challenge";

const NOW = new Date("2026-12-28T10:00:00.000Z");
const holder = { userId: "ada", sid: "laptop" } as const;

it("serves the purpose it was sent for, and no other of the same session", () => {
  const ticket = challengeFor("digest", { kind: "google-link", holder }, NOW);

  expect(serves(ticket, { kind: "google-link", holder }, NOW)).toBe(true);
  expect(serves(ticket, { kind: "passkey-register", holder }, NOW)).toBe(false);
  expect(serves(ticket, { kind: "passkey-proof", holder }, NOW)).toBe(false);
});
