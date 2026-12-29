// @vitest-environment node
import { describe, expect, it } from "vitest";
import { planRebuild } from "./rebuild-public-deck-search";

const LOCAL = "postgresql://magic:secret@localhost:5432/audit";
const REMOTE = "postgresql://owner:secret@db.example.test/app";

describe("planning a rebuild of the search rows", () => {
  it("writes to a local database", () => {
    expect(planRebuild(LOCAL, [])).toEqual({ outcome: "run", dryRun: false });
  });

  it("only counts with --dry-run", () => {
    expect(planRebuild(LOCAL, ["--dry-run"])).toEqual({
      outcome: "run",
      dryRun: true,
    });
  });

  it.each([undefined, "", "mysql://localhost/app"])(
    "refuses without a readable database address (%s)",
    (address) => {
      expect(planRebuild(address, [])).toMatchObject({
        outcome: "refuse",
        reason: expect.stringMatching(/DATABASE_URL is missing/),
      });
    }
  );

  it.each([[[]], [["--dry-run"]], [["--host=db.example.org"]]])(
    "refuses a remote database the operator does not name (%s), and prints no address",
    (argv) => {
      const plan = planRebuild(REMOTE, argv);

      expect(plan).toMatchObject({
        outcome: "refuse",
        reason: expect.stringMatching(/--host=/),
      });
      expect(JSON.stringify(plan)).not.toMatch(/secret|example/);
    }
  );

  it("runs on the remote database the operator names", () => {
    expect(
      planRebuild(REMOTE, ["--", "--host=db.example.test", "--dry-run"])
    ).toEqual({ outcome: "run", dryRun: true });
  });

  it("refuses an option it does not know, such as a misspelt dry run", () => {
    expect(planRebuild(LOCAL, ["--dryrun"])).toMatchObject({
      outcome: "refuse",
      reason: expect.stringMatching(/option/),
    });
  });
});
