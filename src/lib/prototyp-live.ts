// Solange true, ist der statische Design-Prototyp (public/start.html + public/{css,js,bilder,schriften}) die
// Website: "/" zeigt den Prototyp, die Shop-Seiten leiten auf "/" um (temporär, 307). Erreichbar bleiben
// Rechtstexte, Login und Admin, API. Zurück zum Shop: auf false setzen (next.config.ts, sitemap.ts und die
// E2E-Tests richten sich danach).
export const PROTOTYP_LIVE = true;

// Shop-Seiten, die während der Prototyp-Phase auf "/" umgeleitet werden
export const SHOP_PFADE = [
  "/products",
  "/products/:path*",
  "/cart",
  "/checkout",
  "/checkout/:path*",
  "/faq",
  "/kontakt",
  "/order-status",
  "/order-status/:path*",
  "/qualitaetskontrolle",
  "/ueber-uns",
  "/versand",
  "/wissen",
  "/wissen/:path*",
  "/zahlung",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/dashboard",
  "/dashboard/:path*",
  "/verify-email",
];
