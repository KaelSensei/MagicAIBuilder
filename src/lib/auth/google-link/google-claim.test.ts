import { expect, it } from "vitest";
import { verifiedAddressIn } from "./google-claim";

it.each([
  [{ email: "Ada@Example.com", email_verified: true }, "ada@example.com"],
  [{ email: "ada@example.com", email_verified: false }, null],
  [{ email: "ada@example.com", email_verified: null }, null],
  [{ email: "ada@example.com" }, null],
  [{ email_verified: true }, null],
  [undefined, null],
])("reads %j as %j", (profile, address) => {
  expect(verifiedAddressIn(profile)).toBe(address);
});
