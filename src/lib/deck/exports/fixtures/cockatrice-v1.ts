/**
 * `cockatrice/v1`: the Cockatrice `.cod` export of {@link EXPORT_DECK_V1}.
 *
 * Checked against Cockatrice's source code, not by an import: the elements
 * and attributes are those `DeckList::write` and
 * `AbstractDecklistCardNode::writeElement` write and `DeckList::readElement`
 * and `InnerDecklistNode::readCardElement` read, and the commanders sit in
 * `main` as Cockatrice's own Moxfield import puts them (I-50 source 10,
 * https://github.com/Cockatrice/Cockatrice, master 418ca28, read
 * 2026-12-06). No person has yet recorded the Cockatrice version and the date
 * of a successful import of this content (I-50 requirement 1.4). The `v1`
 * deck has no printings, so each card is written by name only, with a
 * `printingMissing` notice.
 *
 * @module deck/exports/fixtures/cockatrice-v1
 */
import { EXPORT_DECK_V1, type ExportFixture } from "./export-fixture";

/** The Cockatrice export contract, version 1. */
export const COCKATRICE_EXPORT_V1: ExportFixture = {
  version: "cockatrice/v1",
  target: "cockatrice",
  verifiedImport: null,
  input: EXPORT_DECK_V1,
  expected: {
    content: [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<cockatrice_deck version="1">',
      "    <deckname>Lim-Dûl's Vault</deckname>",
      '    <bannerCard providerId="">Sidar Kondo of Jamuraa</bannerCard>',
      "    <comments></comments>",
      '    <zone name="main">',
      '        <card number="1" name="Sidar Kondo of Jamuraa"/>',
      '        <card number="1" name="Vial Smasher the Fierce"/>',
      '        <card number="1" name="Sol Ring"/>',
      '        <card number="1" name="Fire // Ice"/>',
      '        <card number="1" name="Kongming, &quot;Sleeping Dragon&quot;"/>',
      '        <card number="10" name="Plains"/>',
      "    </zone>",
      '    <zone name="side">',
      '        <card number="1" name="Lurrus of the Dream-Den"/>',
      '        <card number="2" name="Negate"/>',
      "    </zone>",
      "</cockatrice_deck>",
    ].join("\n"),
    fileName: "lim_dul_s_vault.cod",
    mimeType: "application/xml",
    notices: [
      {
        kind: "cardMoved",
        cardName: "Sidar Kondo of Jamuraa",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
      {
        kind: "cardMoved",
        cardName: "Vial Smasher the Fierce",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
      {
        kind: "cardDropped",
        cardName: "Counterspell",
        quantity: 1,
        from: "maybeboard",
      },
      {
        kind: "printingMissing",
        cardName: "Sidar Kondo of Jamuraa",
        quantity: 1,
      },
      {
        kind: "printingMissing",
        cardName: "Vial Smasher the Fierce",
        quantity: 1,
      },
      { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
      { kind: "printingMissing", cardName: "Fire // Ice", quantity: 1 },
      {
        kind: "printingMissing",
        cardName: 'Kongming, "Sleeping Dragon"',
        quantity: 1,
      },
      { kind: "printingMissing", cardName: "Plains", quantity: 10 },
      {
        kind: "printingMissing",
        cardName: "Lurrus of the Dream-Den",
        quantity: 1,
      },
      { kind: "printingMissing", cardName: "Negate", quantity: 2 },
    ],
  },
};
