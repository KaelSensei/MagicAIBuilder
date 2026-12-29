import { describe, it, expect } from "vitest";
import {
  addCardRequestSchema,
  addCardSchema,
  MAX_CARD_NOTES_LENGTH,
  patchCardSchema,
} from "./card";

describe("addCardSchema", () => {
  const validCard = {
    scryfallId: "550e8400-e29b-41d4-a716-446655440000",
    name: "Lightning Bolt",
  };

  it("accepts minimal valid card", () => {
    const result = addCardSchema.safeParse(validCard);
    expect(result.success).toBe(true);
  });

  it("defaults quantity to 1", () => {
    const result = addCardSchema.safeParse(validCard);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.quantity).toBe(1);
  });

  it("defaults zone to main", () => {
    const result = addCardSchema.safeParse(validCard);
    if (result.success) expect(result.data.zone).toBe("main");
  });

  // I-57 2.4: a tab older than the column sends no reason.
  it("defaults the printing source to legacy", () => {
    expect(addCardSchema.parse(validCard).printingSource).toBe("legacy");
  });

  it("rejects a printing source the app does not know", () => {
    const result = addCardSchema.safeParse({
      ...validCard,
      printingSource: "guess",
    });
    expect(result.success).toBe(false);
  });

  it("defaults category to other", () => {
    const result = addCardSchema.safeParse(validCard);
    if (result.success) expect(result.data.category).toBe("other");
  });

  it("strips HTML tags from name", () => {
    const result = addCardSchema.safeParse({
      ...validCard,
      name: "<b>Lightning Bolt</b>",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.name).toBe("Lightning Bolt");
  });

  it("rejects invalid scryfallId format", () => {
    const result = addCardSchema.safeParse({ ...validCard, scryfallId: "not-a-uuid" });
    expect(result.success).toBe(false);
  });

  it("rejects empty name", () => {
    const result = addCardSchema.safeParse({ ...validCard, name: "" });
    expect(result.success).toBe(false);
  });

  it("rejects name over 200 chars", () => {
    const result = addCardSchema.safeParse({
      ...validCard,
      name: "a".repeat(201),
    });
    expect(result.success).toBe(false);
  });

  it("rejects quantity 0", () => {
    const result = addCardSchema.safeParse({ ...validCard, quantity: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects quantity over 99", () => {
    const result = addCardSchema.safeParse({ ...validCard, quantity: 100 });
    expect(result.success).toBe(false);
  });

  it("accepts sideboard zone", () => {
    const result = addCardSchema.safeParse({ ...validCard, zone: "sideboard" });
    expect(result.success).toBe(true);
  });

  it("accepts maybeboard zone", () => {
    const result = addCardSchema.safeParse({ ...validCard, zone: "maybeboard" });
    expect(result.success).toBe(true);
  });

  it("rejects invalid zone", () => {
    const result = addCardSchema.safeParse({ ...validCard, zone: "graveyard" });
    expect(result.success).toBe(false);
  });

  it("accepts valid category", () => {
    const result = addCardSchema.safeParse({ ...validCard, category: "creature" });
    expect(result.success).toBe(true);
  });

  it("rejects invalid category", () => {
    const result = addCardSchema.safeParse({ ...validCard, category: "spell" });
    expect(result.success).toBe(false);
  });

  it("accepts price as null", () => {
    const result = addCardSchema.safeParse({ ...validCard, price: null });
    expect(result.success).toBe(true);
  });

  it("rejects negative price", () => {
    const result = addCardSchema.safeParse({ ...validCard, price: -1 });
    expect(result.success).toBe(false);
  });

  // I-96 slice 4
  it("keeps the euro price an added card sends beside its dollars", () => {
    expect(
      addCardSchema.parse({ ...validCard, price: 1.25, priceEur: 0.9 })
    ).toMatchObject({ price: 1.25, priceEur: 0.9 });
  });

  it("reads a card sent by a tab older than the euro price as one without euros", () => {
    expect(addCardSchema.parse(validCard).priceEur).toBeNull();
  });

  it.each([-1, 100_001])("refuses a euro price of %d", (priceEur) => {
    expect(addCardSchema.safeParse({ ...validCard, priceEur }).success).toBe(
      false
    );
  });

  it("accepts isCommander flag", () => {
    const result = addCardSchema.safeParse({ ...validCard, isCommander: true });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.isCommander).toBe(true);
  });

  it("accepts full card data", () => {
    const result = addCardSchema.safeParse({
      scryfallId: "550e8400-e29b-41d4-a716-446655440000",
      name: "Atraxa, Praetors' Voice",
      manaCost: "{G}{W}{U}{B}",
      cmc: 4,
      typeLine: "Legendary Creature — Phyrexian Angel Horror",
      oracleText: "Flying, vigilance, deathtouch, lifelink. Proliferate.",
      colorIdentity: ["W", "U", "B", "G"],
      isGameChanger: true,
      isBanned: false,
      price: 14.5,
      category: "commander",
      quantity: 1,
      isCommander: true,
      zone: "main",
    });
    expect(result.success).toBe(true);
  });
});

describe("patchCardSchema", () => {
  it("accepts empty object (all optional)", () => {
    const result = patchCardSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts valid category", () => {
    const result = patchCardSchema.safeParse({ category: "land" });
    expect(result.success).toBe(true);
  });

  it("accepts valid zone", () => {
    const result = patchCardSchema.safeParse({ zone: "sideboard" });
    expect(result.success).toBe(true);
  });

  it("rejects invalid category", () => {
    const result = patchCardSchema.safeParse({ category: "tree" });
    expect(result.success).toBe(false);
  });

  it("rejects invalid zone", () => {
    const result = patchCardSchema.safeParse({ zone: "exile" });
    expect(result.success).toBe(false);
  });

  it("keeps a note as long as the note editor allows", () => {
    const notes = "x".repeat(MAX_CARD_NOTES_LENGTH);
    const result = patchCardSchema.safeParse({ notes });
    expect(result.success && result.data.notes).toBe(notes);
  });

  it("keeps a null note, which clears it", () => {
    const result = patchCardSchema.safeParse({ notes: null });
    expect(result.success && result.data.notes).toBeNull();
  });

  it("rejects a note one character over the bound", () => {
    const result = patchCardSchema.safeParse({
      notes: "x".repeat(MAX_CARD_NOTES_LENGTH + 1),
    });
    expect(result.success).toBe(false);
  });
});

describe("addCardRequestSchema", () => {
  const card = {
    scryfallId: "550e8400-e29b-41d4-a716-446655440000",
    name: "Lightning Bolt",
  };

  it("keeps a note as long as the note editor allows", () => {
    const notes = "x".repeat(MAX_CARD_NOTES_LENGTH);
    expect(addCardRequestSchema.parse({ ...card, notes }).notes).toBe(notes);
  });

  it("accepts a card without a note", () => {
    expect(
      addCardRequestSchema.parse({ ...card, notes: null }).notes
    ).toBeNull();
    expect(addCardRequestSchema.parse(card).notes).toBeUndefined();
  });

  it("rejects a note one character over the bound", () => {
    const notes = "x".repeat(MAX_CARD_NOTES_LENGTH + 1);
    expect(addCardRequestSchema.safeParse({ ...card, notes }).success).toBe(
      false
    );
  });

  it.each(["imageUri", "artCropUri"])(
    "accepts an empty %s, as a card saved without a picture holds",
    (field) => {
      expect(
        addCardRequestSchema.safeParse({ ...card, [field]: "" }).success
      ).toBe(true);
      expect(
        addCardRequestSchema.safeParse({ ...card, [field]: "ring.jpg" }).success
      ).toBe(false);
    }
  );
});
