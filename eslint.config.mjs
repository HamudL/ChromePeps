import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Next 16: `next lint` gibt es nicht mehr, gelintet wird per ESLint-CLI
// (`npm run lint` → `eslint .`). eslint-config-next liefert die Flat-Config
// jetzt selbst, FlatCompat/@eslint/eslintrc ist nicht mehr nötig.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    // Statische Prototyp-Seite (public/start.html + js/) — kein App-Code,
    // wurde auch von `next lint` nie geprüft.
    "public/**",
    // Generierter Prisma-Client (prisma generate) — kein handgeschriebener Code.
    "src/generated/**",
  ]),
]);

export default eslintConfig;
