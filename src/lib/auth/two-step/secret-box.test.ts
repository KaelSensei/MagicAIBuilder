/** Pins the encryption of the app's secret: who can open it, and what a row says of it. */
import { createCipheriv, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  openSecret,
  sealSecret,
  secretKeyFrom,
  type SecretKey,
} from "./secret-box";

const SECRET = Buffer.from("12345678901234567890");

function aKey(): SecretKey {
  const key = secretKeyFrom(randomBytes(32).toString("base64"));
  if (!key) throw new Error("Not a key");
  return key;
}

const keys = { current: aKey(), previous: null };

/** The same box with one bit of the byte at `index` changed. */
function flipped(secretCiphertext: string, index: number): string {
  const box = Buffer.from(secretCiphertext, "base64");
  box.writeUInt8(box.readUInt8(index) ^ 1, index);
  return box.toString("base64");
}

describe("a sealed secret", () => {
  it("opens for its account", () => {
    const sealed = sealSecret(keys, "ada", SECRET);
    expect(openSecret(keys, "ada", sealed)).toEqual(SECRET);
  });

  it("does not hold the secret, and is never the same twice", () => {
    const one = sealSecret(keys, "ada", SECRET);
    const other = sealSecret(keys, "ada", SECRET);
    const box = Buffer.from(one.secretCiphertext, "base64");
    expect(box.includes(SECRET)).toBe(false);
    expect(one.secretCiphertext).not.toBe(other.secretCiphertext);
  });

  it("does not open for another account", () => {
    const sealed = sealSecret(keys, "ada", SECRET);
    expect(openSecret(keys, "grace", sealed)).toBeNull();
  });

  it.each([
    ["the IV", 0],
    ["the tag", 12],
    ["the secret", 28],
  ])("does not open once a bit of %s changed", (_part, index) => {
    const { keyId, secretCiphertext } = sealSecret(keys, "ada", SECRET);
    const changed = {
      keyId,
      secretCiphertext: flipped(secretCiphertext, index),
    };
    expect(openSecret(keys, "ada", changed)).toBeNull();
  });

  it("does not open when it was cut short", () => {
    const { keyId } = sealSecret(keys, "ada", SECRET);
    const cut = { keyId, secretCiphertext: "AAAA" };
    expect(openSecret(keys, "ada", cut)).toBeNull();
  });
});

// Four bytes can be guessed: Node takes such a tag unless it is told the length.
it("does not open with a tag shorter than sixteen bytes, even a right one", () => {
  const { id: keyId, bytes } = keys.current;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", bytes, iv, { authTagLength: 4 });
  cipher.setAAD(Buffer.from("two-step:v1:ada"));
  cipher.final();
  const secretCiphertext = Buffer.concat([iv, cipher.getAuthTag()]).toString(
    "base64"
  );
  expect(openSecret(keys, "ada", { keyId, secretCiphertext })).toBeNull();
});

describe("changing the key", () => {
  const sealed = sealSecret(keys, "ada", SECRET);
  const current = aKey();

  it("keeps old secrets readable while the previous key is given", () => {
    const both = { current, previous: keys.current };
    expect(openSecret(both, "ada", sealed)).toEqual(SECRET);
    expect(sealSecret(both, "ada", SECRET).keyId).toBe(current.id);
  });

  it("closes them once it is gone", () => {
    expect(openSecret({ current, previous: null }, "ada", sealed)).toBeNull();
  });
});

describe("a key from the environment", () => {
  it("has an id that does not hold the key", () => {
    const text = randomBytes(32).toString("base64");
    const key = secretKeyFrom(text);
    expect(key?.bytes.toString("base64")).toBe(text);
    expect(key?.id).toMatch(/^[0-9a-f]{16}$/);
    expect(key?.bytes.toString("hex")).not.toContain(key?.id);
  });

  it.each([
    ["nothing", ""],
    ["16 bytes", randomBytes(16).toString("base64")],
    ["48 bytes", randomBytes(48).toString("base64")],
    ["a sentence", "a sentence of forty-four characters, no key."],
    ["a key in quotes", `"${randomBytes(32).toString("base64")}"`],
    ["a key with a line after it", `${randomBytes(32).toString("base64")}\n`],
  ])("is refused when it is %s", (_what, text) => {
    expect(secretKeyFrom(text)).toBeNull();
  });
});
