import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Next 16: `next lint` gibt es nicht mehr, gelintet wird per ESLint-CLI
// (`npm run lint` → `eslint .`). eslint-config-next liefert die Flat-Config
// jetzt selbst, FlatCompat/@eslint/eslintrc ist nicht mehr nötig.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Neu mit eslint-plugin-react-hooks 7 (über eslint-config-next 16):
    // Regeln für den React Compiler. Sie treffen vor allem bestehende
    // Hydration-Muster (setMounted(true), localStorage nach dem Mount
    // lesen). Bis die Stellen einzeln umgebaut sind, als Warnung sichtbar
    // statt den Lint-Lauf zu brechen.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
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
