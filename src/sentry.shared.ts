// Gemeinsame Sentry-Einstellungen für Browser, Node- und Edge-Runtime.
// Nur Typ-Import, damit die Datei in jedes Bundle passt.
import type * as Sentry from "@sentry/nextjs";

type DataCollection = NonNullable<
  NonNullable<Parameters<typeof Sentry.init>[0]>["dataCollection"]
>;

// Same-Origin-Tunnel: Der Browser schickt seine Events an /monitoring statt an
// *.ingest.sentry.io, damit Adblocker sie nicht verwerfen. Der Server leitet
// sie per `serveTunnelIntegration` an Sentry weiter. Der Pfad liegt nicht im
// Matcher von src/proxy.ts, Auth greift dort also nicht.
export const SENTRY_TUNNEL_PATH = "/monitoring";

// DSGVO: Sentry 11 hat `sendDefaultPii` durch `dataCollection` ersetzt und
// sammelt ohne Angabe ALLES (User, Cookies, Request-/Response-Bodies,
// DB-Query-Parameter, lokale Variablen). Hier wird das wieder auf das
// Niveau von `sendDefaultPii: false` (v10) zurückgedreht, an zwei Stellen
// noch strenger: keine URL-Query-Parameter (Reset-/Verify-Links) und keine
// lokalen Variablen in Stack-Frames (Passwörter, Adressen).
// Header bleiben an; Cookies und als sensibel erkannte Werte (Authorization,
// Tokens, Keys) filtert das SDK immer heraus.
export const SENTRY_DATA_COLLECTION: DataCollection = {
  userInfo: false,
  cookies: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};
