/**
 * The pictures of one printing that another program may link to (I-50
 * requirements 4.1, 4.2 and 4.7). Solitary: a pure reading of Scryfall's
 * fields. The addresses are Scryfall's own, read on 2026-12-20 from
 * https://api.scryfall.com/cards/inr/60 and https://api.scryfall.com/cards/dmr/215.
 */
import { describe, expect, it } from "vitest";
import { cardPictures, linkableCardPicture } from "./card-pictures";

const IMAGE_HOST = "https://cards.scryfall.io";
const FIRE_ICE = `${IMAGE_HOST}/normal/front/1/8/18303862-4726-4136-814f-157aa7006579.jpg?1783918420`;
const DELVER = `${IMAGE_HOST}/normal/front/6/9/6904ea20-e504-47da-95a0-08739fdde260.jpg?1783908173`;
const ABERRATION = `${IMAGE_HOST}/normal/back/6/9/6904ea20-e504-47da-95a0-08739fdde260.jpg?1783908173`;

describe("cardPictures", () => {
  it("gives a one-picture card its JPEG exactly as Scryfall wrote it, with its artist", () => {
    expect(
      cardPictures({
        image_status: "highres_scan",
        artist: "David Martin & Franz Vohwinkel",
        image_uris: { jpeg: FIRE_ICE },
        // A split card has two faces and one picture.
        card_faces: [{ artist: "David Martin" }, { artist: "Franz Vohwinkel" }],
      })
    ).toEqual([
      { imageUrl: FIRE_ICE, artist: "David Martin & Franz Vohwinkel" },
    ]);
  });

  it("gives a card printed on both sides its front, then its back, each with its own artist", () => {
    expect(
      cardPictures({
        image_status: "highres_scan",
        artist: "Nils Hamm",
        card_faces: [
          { artist: "Nils Hamm", image_uris: { jpeg: DELVER } },
          { artist: "Somebody Else", image_uris: { jpeg: ABERRATION } },
        ],
      })
    ).toEqual([
      { imageUrl: DELVER, artist: "Nils Hamm" },
      { imageUrl: ABERRATION, artist: "Somebody Else" },
    ]);
  });

  it("reads the JPEG under its old name, `normal`, from a card stored before Scryfall renamed it", () => {
    expect(cardPictures({ image_uris: { normal: DELVER } })).toEqual([
      { imageUrl: DELVER, artist: null },
    ]);
  });

  it("takes the JPEG under its new name when Scryfall gives both names", () => {
    expect(
      cardPictures({ image_uris: { jpeg: DELVER, normal: ABERRATION } })
    ).toEqual([{ imageUrl: DELVER, artist: null }]);
  });

  it("names no artist when Scryfall gives an empty name", () => {
    expect(cardPictures({ artist: "", image_uris: { jpeg: DELVER } })).toEqual([
      { imageUrl: DELVER, artist: null },
    ]);
  });

  // The large JPEG and the PNG stop on 2027-01-01, and a WebP or a crop is
  // not a whole card another program can read.
  it("never falls back to a size Scryfall retires, a WebP or a crop", () => {
    expect(
      cardPictures({
        image_uris: {
          large: `${IMAGE_HOST}/large/front/1/8/x.jpg`,
          png: `${IMAGE_HOST}/png/front/1/8/x.png`,
          grid: `${IMAGE_HOST}/grid/front/1/8/x.webp`,
          art_crop: `${IMAGE_HOST}/art_crop/front/1/8/x.jpg`,
        },
      })
    ).toEqual([]);
  });

  it.each(["missing", "placeholder"])(
    "gives none while Scryfall says the picture is %s",
    (image_status) => {
      expect(
        cardPictures({ image_status, image_uris: { jpeg: DELVER } })
      ).toEqual([]);
    }
  );

  it.each([
    ["another host", "https://images.example.test/normal/front/x.jpg"],
    ["an unencrypted address", DELVER.replace("https:", "http:")],
    [
      "a host that only looks like Scryfall's",
      "https://cards.scryfall.io.example.test/normal/x.jpg",
    ],
    ["no address at all", "normal/front/x.jpg"],
  ])("refuses a picture on %s", (_case, jpeg) => {
    expect(cardPictures({ image_uris: { jpeg } })).toEqual([]);
  });

  it("never shows a back as the front when the front has no picture", () => {
    expect(
      cardPictures({
        card_faces: [{}, { image_uris: { jpeg: ABERRATION } }],
      })
    ).toEqual([]);
  });

  it("keeps the front alone when only the back has no picture", () => {
    expect(
      cardPictures({ card_faces: [{ image_uris: { jpeg: DELVER } }, {}] })
    ).toEqual([{ imageUrl: DELVER, artist: null }]);
  });

  it("gives none for a card stored without any picture", () => {
    expect(cardPictures({})).toEqual([]);
  });
});

describe("linkableCardPicture", () => {
  it("gives the JPEG of the WebP a deck row stores, with its face and cache stamp", () => {
    expect(
      linkableCardPicture(
        `${IMAGE_HOST}/grid/back/6/9/6904ea20-e504-47da-95a0-08739fdde260.webp?1783908173`
      )
    ).toBe(ABERRATION);
  });

  it.each([
    ["no picture", ""],
    ["the bundled card back", "/images/card-back.svg"],
    ["another host", DELVER.replace(IMAGE_HOST, "https://example.com")],
    ["a Scryfall address that is not a card's", `${IMAGE_HOST}/red.jpg`],
  ])("gives none for a row that stores %s", (_label, storedUrl) => {
    expect(linkableCardPicture(storedUrl)).toBeNull();
  });
});
