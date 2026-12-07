// Sentry browser SDK init — runs in the client bundle.
// The DSN is public by design (it only allows sending events, nothing else),
// so exposing it via NEXT_PUBLIC_* is fine and required for Sentry to boot.
import * as Sentry from "@sentry/nextjs";
import { SENTRY_DATA_COLLECTION, SENTRY_TUNNEL_PATH } from "./sentry.shared";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,

    // Performance monitoring — 10% of transactions in prod to keep volume sane.
    // Dev captures everything so we can iterate quickly.
    tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

    // No session replay for now — can be enabled later if we need it.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,

    // Keine personenbezogenen Daten (IP, Cookies, Bodies), siehe sentry.shared.ts.
    dataCollection: SENTRY_DATA_COLLECTION,

    // Events über die eigene Origin schicken (Adblocker-Bypass). Der Server
    // beantwortet den Pfad per serveTunnelIntegration (sentry.server.config.ts).
    tunnel: { path: SENTRY_TUNNEL_PATH },

    // Silence the SDK's own console noise in prod.
    debug: false,
  });
}

// App Router navigation instrumentation — tracks client-side route changes
// so they show up as transactions in Sentry's performance view.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
