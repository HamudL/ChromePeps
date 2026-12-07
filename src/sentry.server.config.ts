// Sentry Node.js SDK init — runs in the Next.js server runtime (server
// components, route handlers, server actions). Loaded from instrumentation.ts.
import * as Sentry from "@sentry/nextjs";
import { SENTRY_DATA_COLLECTION, SENTRY_TUNNEL_PATH } from "./sentry.shared";

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,

    // Performance monitoring — 10% of transactions in prod.
    tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

    // No PII — stay DSGVO-clean (siehe sentry.shared.ts).
    dataCollection: SENTRY_DATA_COLLECTION,

    // Same-Origin-Tunnel für die Browser-Events (POST /monitoring). Das SDK
    // beantwortet die Requests, bevor die App sie sieht, und leitet nur
    // Envelopes für die erlaubten DSNs weiter. Der Browser nutzt
    // NEXT_PUBLIC_SENTRY_DSN — weicht SENTRY_DSN davon ab, muss die
    // Browser-DSN explizit erlaubt werden.
    integrations: [
      Sentry.serveTunnelIntegration({
        path: SENTRY_TUNNEL_PATH,
        allowedDsns: process.env.NEXT_PUBLIC_SENTRY_DSN
          ? [process.env.NEXT_PUBLIC_SENTRY_DSN]
          : [],
      }),
    ],

    debug: false,

    // Rauschen aus abgebrochenen Streaming-Responses unterdrücken. Wenn ein
    // Client (Docker-Healthcheck, Bot, oder ein echter User der den Tab
    // mitten im Laden schließt) die Verbindung während des React-Server-
    // Streamings kappt, wirft Node intern
    // `controller[kState].transformAlgorithm is not a function`. Der Fehler
    // ist harmlos (0 User je betroffen, kein Datenverlust), hat aber bis dato
    // ~1000 Events/Tag erzeugt und echte Fehler verdeckt. Substring-Match,
    // spezifisch genug um keine realen Bugs zu schlucken.
    ignoreErrors: ["transformAlgorithm is not a function"],
  });
}
