import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Seit Prisma 7 läuft der Client ohne Rust-Query-Engine und braucht einen
 * Driver-Adapter (hier node-postgres über @prisma/adapter-pg). Die URL kommt
 * wie bisher aus DATABASE_URL.
 *
 * `connectionTimeoutMillis`: node-postgres wartet ohne Angabe unbegrenzt auf
 * eine Verbindung; Prisma 6 brach nach 5 s ab. Das alte Verhalten bleibt, damit
 * ein hängender DB-Connect Requests nicht endlos blockiert.
 */
function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
  });
  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

/**
 * Prisma-P2002 (Unique-Constraint verletzt) erkennen — strukturell statt
 * über instanceof, weil der Fehler je nach Bundling/Edge-Runtime nicht
 * immer eine PrismaClientKnownRequestError-Instanz ist.
 */
export function isPrismaUniqueError(err: unknown): boolean {
  return (
    !!err &&
    typeof err === "object" &&
    "code" in err &&
    (err as { code: string }).code === "P2002"
  );
}
