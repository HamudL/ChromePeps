import { z } from "zod";

type WithoutDefault<T> = T extends z.ZodDefault<infer Inner> ? Inner : T;

type PartialUpdateShape<Shape extends z.ZodRawShape> = {
  [K in keyof Shape]: z.ZodOptional<WithoutDefault<Shape[K]>>;
};

/**
 * Update-Variante eines Create-Schemas: alle Felder optional, aber OHNE
 * deren `.default()`-Werte.
 *
 * Hintergrund: Seit Zod 4 greifen Defaults auch in optionalen Feldern.
 * `createXSchema.partial()` würde bei einem PATCH, der z.B. nur `name`
 * schickt, `isActive: true`, `stock: 0` usw. ergänzen und damit
 * Bestandswerte in der DB überschreiben. Hier wird pro Top-Level-Feld der
 * Default entfernt, sodass fehlende Felder `undefined` bleiben (= Prisma
 * lässt sie unverändert). Defaults in verschachtelten Objekten (z.B.
 * `images[].sortOrder`) bleiben bewusst erhalten — wer das Array schickt,
 * ersetzt es komplett, dort gilt dieselbe Semantik wie beim Anlegen.
 */
export function partialUpdate<Shape extends z.ZodRawShape>(
  schema: z.ZodObject<Shape>,
): z.ZodObject<PartialUpdateShape<Shape>> {
  const shape: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    const inner = field instanceof z.ZodDefault ? field.unwrap() : field;
    shape[key] = (inner as z.ZodType).optional();
  }
  return z.object(shape) as unknown as z.ZodObject<PartialUpdateShape<Shape>>;
}
