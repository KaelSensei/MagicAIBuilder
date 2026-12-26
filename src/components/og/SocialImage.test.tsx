// @vitest-environment node
/** Where a long line of the link image is cut, seen on the drawn picture. */
import { ImageResponse } from "next/og";
import { describe, expect, it } from "vitest";
import { DECK_IMAGE_SIZE } from "@/lib/seo/deck-image";
import { SocialImage, type SocialImageDetail } from "./SocialImage";

/** Fills one line of the image and the start of a second. */
const LONG_NAME = "Jorn, God of Winter // Kaldring, the Rimestaff + Halvar, ";

async function draw(detail: SocialImageDetail): Promise<string> {
  const image = new ImageResponse(
    <SocialImage name="Partners" colorIdentity={[]} details={[detail]} />,
    DECK_IMAGE_SIZE
  );
  return Buffer.from(await image.arrayBuffer()).toString("base64");
}

describe("SocialImage", () => {
  it("prints the end of two long names on a second line, when the line may have one", async () => {
    const battle = `${LONG_NAME}God of Battle // Sword of the Realms`;
    const other = `${LONG_NAME}God of Battle // Shield of the Realms`;

    expect(await draw({ text: battle, lines: 2 })).not.toBe(
      await draw({ text: other, lines: 2 })
    );
    expect(await draw({ text: battle })).toBe(await draw({ text: other }));
  });
});
