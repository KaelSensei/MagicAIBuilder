// @vitest-environment node
import { expect, it } from "vitest";
import { seedRefusal } from "./seed-performance-fixture";

it("seeds a local database", () => {
  expect(
    seedRefusal("postgresql://magic:secret@localhost:5432/audit")
  ).toBeNull();
});

it("refuses a remote database without printing its address or password", () => {
  const refusal = seedRefusal("postgresql://owner:secret@db.example.test/app");

  expect(refusal).toMatch(/^Refusing to seed: this database is not local/);
  expect(refusal).not.toMatch(/secret|example/);
});

it("refuses to run without a database address", () => {
  expect(seedRefusal(undefined)).toMatch(/^Refusing to seed: DATABASE_URL/);
});
