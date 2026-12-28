/**
 * The words in which a reader is told what a shown build changes (I-55 9.4). The choice of builds
 * is pinned at the page's boundary, by `page.shown-builds.test.tsx`.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ShownBuildChange } from "@/lib/deck/builds/shown-build-head";
import { renderWithIntl } from "@/test/render-with-intl";
import { ShownBuilds } from "./ShownBuilds";

const show = (changes: readonly ShownBuildChange[], locale?: "fr") =>
  renderWithIntl(
    <ShownBuilds
      builds={[{ slug: "table-b2", name: "Table B2" }]}
      shownBuild={{
        slug: "table-b2",
        name: "Table B2",
        description: null,
        changes,
      }}
      path="/deck/deck-1"
      isBuildMissing={false}
    />,
    { locale }
  );

const line = { zone: "main", name: "Forest" } as const;
const slot = { kind: "slot", slot: "commander" } as const;

describe("what a shown build changes", () => {
  it.each<readonly [ShownBuildChange, string]>([
    [{ ...line, kind: "add", quantity: 1 }, "Added: Forest"],
    [{ ...line, kind: "add", quantity: 3 }, "Added: 3 Forest"],
    [{ ...line, kind: "out", quantity: 2 }, "Left out: 2 Forest"],
    [
      { ...line, kind: "quantity", quantity: 1, mainQuantity: 6 },
      "Forest: 1 copy, 6 in the main build",
    ],
    [{ ...line, kind: "printing" }, "Forest: another printing"],
    [
      { ...line, zone: "sideboard", kind: "add", quantity: 1 },
      "Added: Forest (sideboard)",
    ],
    [
      { ...line, zone: "maybeboard", kind: "printing" },
      "Forest: another printing (considering)",
    ],
    [
      { ...slot, name: "Kinnan", mainName: "Atraxa" },
      "Commander: Kinnan, in place of Atraxa",
    ],
    [
      { ...slot, name: "Kinnan", mainName: null },
      "Commander: Kinnan, none in the main build",
    ],
    [
      { ...slot, name: null, mainName: "Atraxa" },
      "Commander: none, Atraxa in the main build",
    ],
  ])("is said in words: %o", (change, words) => {
    show([change]);

    expect(screen.getByText(words)).toBeInTheDocument();
    expect(
      screen.getByText("1 difference from the main build")
    ).toBeInTheDocument();
  });

  it("is said for a build that changes nothing, with no list to open", () => {
    show([]);

    expect(
      screen.getByText("Same cards as the main build")
    ).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("is said in French", () => {
    show([{ ...line, kind: "add", quantity: 3 }], "fr");

    expect(
      screen.getByRole("navigation", { name: "Configurations de ce deck" })
    ).toBeInTheDocument();
    expect(screen.getByText(/^Ajout\s?: 3 Forest$/)).toBeInTheDocument();
  });
});
