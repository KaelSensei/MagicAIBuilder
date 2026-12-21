/**
 * The `<target>/v1` export fixtures (I-50 requirement 1.4): each target's
 * result for the `v1` deck, exported with no platform facts, matches its
 * fixture byte for byte, and the same deck always gives the same result
 * (1.5). The `<target>/layouts-v1` fixtures pin each target's name rule for
 * one card of each layout (2.5), with the export context each one carries.
 */
import { describe, expect, it } from "vitest";
import {
  EXPORT_TARGETS,
  NO_EXPORT_CONTEXT,
  VERIFIED_IMPORTS,
  exportDeck,
} from "@/lib/deck/export";
import type {
  ExportFixture,
  LayoutExportFixture,
} from "./exports/fixtures/export-fixture";
import { ARCHIDEKT_EXPORT_V1 } from "./exports/fixtures/archidekt-v1";
import { ARCHIDEKT_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/archidekt-layouts-v1";
import { ARENA_EXPORT_V1 } from "./exports/fixtures/arena-v1";
import { ARENA_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/arena-layouts-v1";
import { COCKATRICE_EXPORT_V1 } from "./exports/fixtures/cockatrice-v1";
import { COCKATRICE_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/cockatrice-layouts-v1";
import { EDHREC_EXPORT_V1 } from "./exports/fixtures/edhrec-v1";
import { EDHREC_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/edhrec-layouts-v1";
import { FORGE_EXPORT_V1 } from "./exports/fixtures/forge-v1";
import { FORGE_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/forge-layouts-v1";
import { GOLDFISH_EXPORT_V1 } from "./exports/fixtures/goldfish-v1";
import { GOLDFISH_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/goldfish-layouts-v1";
import { MOXFIELD_EXPORT_V1 } from "./exports/fixtures/moxfield-v1";
import { MOXFIELD_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/moxfield-layouts-v1";
import { MTGO_EXPORT_V1 } from "./exports/fixtures/mtgo-v1";
import { MTGO_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/mtgo-layouts-v1";
import { PLAINTEXT_EXPORT_V1 } from "./exports/fixtures/plaintext-v1";
import { PLAINTEXT_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/plaintext-layouts-v1";
import { TABLETEXT_EXPORT_V1 } from "./exports/fixtures/tabletext-v1";
import { TABLETEXT_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/tabletext-layouts-v1";
import { TAPPEDOUT_EXPORT_V1 } from "./exports/fixtures/tappedout-v1";
import { TAPPEDOUT_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/tappedout-layouts-v1";
import { TTS_EXPORT_V1 } from "./exports/fixtures/tts-v1";
import { TTS_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/tts-layouts-v1";
import { XMAGE_EXPORT_V1 } from "./exports/fixtures/xmage-v1";
import { XMAGE_LAYOUTS_EXPORT_V1 } from "./exports/fixtures/xmage-layouts-v1";

const FIXTURES: readonly ExportFixture[] = [
  MOXFIELD_EXPORT_V1,
  ARENA_EXPORT_V1,
  MTGO_EXPORT_V1,
  COCKATRICE_EXPORT_V1,
  XMAGE_EXPORT_V1,
  FORGE_EXPORT_V1,
  TTS_EXPORT_V1,
  TABLETEXT_EXPORT_V1,
  TAPPEDOUT_EXPORT_V1,
  ARCHIDEKT_EXPORT_V1,
  GOLDFISH_EXPORT_V1,
  EDHREC_EXPORT_V1,
  PLAINTEXT_EXPORT_V1,
];

describe("export fixtures, version 1", () => {
  it("cover every shipped target once", () => {
    expect(FIXTURES.map((fixture) => fixture.target)).toEqual([
      ...EXPORT_TARGETS,
    ]);
  });

  it.each(FIXTURES)("$version matches its content byte for byte", (fixture) => {
    expect(
      exportDeck(fixture.input, fixture.target, NO_EXPORT_CONTEXT).content
    ).toBe(fixture.expected.content);
  });

  it.each(FIXTURES)(
    "$version matches its file name, MIME type and notices",
    (fixture) => {
      expect(
        exportDeck(fixture.input, fixture.target, NO_EXPORT_CONTEXT)
      ).toEqual(fixture.expected);
    }
  );

  it.each(FIXTURES)(
    "$version gives the same result on every run",
    (fixture) => {
      expect(
        exportDeck(fixture.input, fixture.target, NO_EXPORT_CONTEXT)
      ).toEqual(exportDeck(fixture.input, fixture.target, NO_EXPORT_CONTEXT));
    }
  );

  // The export dialog reads VERIFIED_IMPORTS to label a destination untested
  // (5.5); the fixture header is where a person records the import (1.4).
  it.each(FIXTURES)(
    "$version records the same import as the export dialog reads",
    (fixture) => {
      expect(VERIFIED_IMPORTS[fixture.target]).toEqual(fixture.verifiedImport);
    }
  );
});

const LAYOUT_FIXTURES: readonly LayoutExportFixture[] = [
  MOXFIELD_LAYOUTS_EXPORT_V1,
  ARENA_LAYOUTS_EXPORT_V1,
  MTGO_LAYOUTS_EXPORT_V1,
  COCKATRICE_LAYOUTS_EXPORT_V1,
  XMAGE_LAYOUTS_EXPORT_V1,
  FORGE_LAYOUTS_EXPORT_V1,
  TTS_LAYOUTS_EXPORT_V1,
  TABLETEXT_LAYOUTS_EXPORT_V1,
  TAPPEDOUT_LAYOUTS_EXPORT_V1,
  ARCHIDEKT_LAYOUTS_EXPORT_V1,
  GOLDFISH_LAYOUTS_EXPORT_V1,
  EDHREC_LAYOUTS_EXPORT_V1,
  PLAINTEXT_LAYOUTS_EXPORT_V1,
];

describe("export layout fixtures, version 1", () => {
  it("cover every shipped target once", () => {
    expect(LAYOUT_FIXTURES.map((fixture) => fixture.target)).toEqual([
      ...EXPORT_TARGETS,
    ]);
  });

  it.each(LAYOUT_FIXTURES)(
    "$version writes each layout's name byte for byte",
    (fixture) => {
      expect(
        exportDeck(fixture.input, fixture.target, fixture.context).content
      ).toBe(fixture.expected.content);
    }
  );

  it.each(LAYOUT_FIXTURES)(
    "$version matches its file name, MIME type and notices",
    (fixture) => {
      expect(
        exportDeck(fixture.input, fixture.target, fixture.context)
      ).toEqual(fixture.expected);
    }
  );

  it.each(LAYOUT_FIXTURES)(
    "$version gives the same result on every run",
    (fixture) => {
      expect(
        exportDeck(fixture.input, fixture.target, fixture.context)
      ).toEqual(exportDeck(fixture.input, fixture.target, fixture.context));
    }
  );
});
