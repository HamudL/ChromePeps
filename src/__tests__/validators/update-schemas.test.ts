import { describe, it, expect } from "vitest";
import { z } from "zod";
import { partialUpdate } from "@/validators/partial-update";
import { updateAddressSchema } from "@/validators/address";
import { updateCertificateSchema } from "@/validators/certificate";
import {
  updateProductSchema,
  updateCategorySchema,
} from "@/validators/product";
import { updatePromoCodeSchema } from "@/validators/promo";
import {
  updateBlogPostSchema,
  updateFaqItemSchema,
  updateGlossarTermSchema,
} from "@/validators/wissen";
import { createReviewSchema } from "@/validators/review";

const CUID = "clx1a2b3c4d5e6f7g8h9i0jkl";

// Seit Zod 4 greifen `.default()`-Werte auch in optionalen Feldern. Ein
// PATCH mit nur einem Feld darf deshalb keine Defaults ergänzen, sonst
// überschreibt er Bestandswerte (isActive, stock, isDefault …).
describe("Update-Schemas ergänzen keine Defaults", () => {
  it("partialUpdate entfernt Top-Level-Defaults und macht alles optional", () => {
    const base = z.object({
      name: z.string(),
      active: z.boolean().default(true),
      count: z.number().default(0),
    });
    expect(partialUpdate(base).parse({})).toEqual({});
    expect(partialUpdate(base).parse({ active: false })).toEqual({
      active: false,
    });
  });

  it("Produkt-Update mit nur name lässt stock/isActive unangetastet", () => {
    const out = updateProductSchema.parse({ id: CUID, name: "Neu" });
    expect(out).toEqual({ id: CUID, name: "Neu" });
  });

  it("verschachtelte Defaults (images[].sortOrder) bleiben erhalten", () => {
    const out = updateProductSchema.parse({
      id: CUID,
      images: [{ url: "/a.png" }],
    });
    expect(out.images).toEqual([{ url: "/a.png", sortOrder: 0 }]);
  });

  it.each([
    ["Adresse", updateAddressSchema, { id: CUID }],
    ["Zertifikat", updateCertificateSchema, { id: CUID }],
    ["Kategorie", updateCategorySchema, { id: CUID }],
    ["Promo", updatePromoCodeSchema, {}],
    ["Blogpost", updateBlogPostSchema, { id: CUID }],
    ["FAQ-Eintrag", updateFaqItemSchema, { id: CUID }],
    ["Glossar", updateGlossarTermSchema, { id: CUID }],
  ] as const)("%s: leeres Update bleibt leer", (_name, schema, input) => {
    expect(schema.parse(input)).toEqual(input);
  });

  it("Update validiert weiterhin die Feldregeln", () => {
    expect(
      updateProductSchema.safeParse({ id: CUID, stock: -1 }).success,
    ).toBe(false);
    expect(updateAddressSchema.safeParse({ id: "kein-cuid" }).success).toBe(
      false,
    );
  });
});

describe("Zod-4-Fehlermeldungen", () => {
  it("eigene Meldung bei falschem Typ (ehem. invalid_type_error)", () => {
    const res = createReviewSchema.safeParse({ productId: "p", rating: "5" });
    expect(res.success).toBe(false);
    expect(res.error?.issues[0].message).toBe("Rating must be a number");
  });
});
