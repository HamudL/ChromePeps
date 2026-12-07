import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma-CLI-Konfiguration (seit Prisma 7 Pflicht für die Datenbank-URL).
 *
 * - Die URL steht nicht mehr in schema.prisma. `process.env` statt des
 *   `env()`-Helpers, weil `env()` bei fehlender Variable wirft — und
 *   `prisma generate` läuft im Docker-Build und in CI ohne DATABASE_URL.
 *   Migrate-Befehle (`migrate deploy`, `db push`, `db seed`) bekommen die
 *   URL zur Laufzeit aus der Umgebung (docker compose / CI-Env).
 * - Prisma 7 lädt `.env` nicht mehr selbst, daher `dotenv/config`.
 * - Der Seed-Befehl zog aus `package.json#prisma.seed` hierher um.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: 'ts-node --compiler-options {"module":"CommonJS"} prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
