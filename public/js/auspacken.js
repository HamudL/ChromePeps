// Versand: Box öffnet sich beim Scrollen. 64 gerenderte Einzelbilder werden nach dem Scrollfortschritt auf ein Canvas
// gezeichnet; die Überschrift baut sich Zeile für Zeile auf. Drei Bildformate (quer, mittel, hoch): von denen, bei denen
// die Box neben bzw. über dem tatsächlich gesetzten Text Platz hat, das mit dem Seitenverhältnis am nächsten am Fenster.
// Ohne JavaScript oder bei reduzierter Bewegung bleibt das Standbild mit allen Absätzen stehen.
(() => {
  const el = document.querySelector("[data-auspacken]");
  if (!el) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches) return;

  const N = 64;
  const canvas = el.querySelector(".auspacken-film");
  const ctx = canvas.getContext("2d");
  const zeilen = [...el.querySelectorAll(".titel-zeile")];
  const absaetze = [...el.querySelectorAll(".auspacken-absaetze p")];

  // Scrollfortschritt -> Bild (0..N-1), mit Haltepunkten: zu, Deckel hebt ab, offen, Fahrt auf den Stempel, Stempel
  const KURVE = [[0, 0], [0.08, 0], [0.42, 35], [0.52, 35], [0.86, N - 1], [1, N - 1]];
  // Scrollfortschritt -> Schritt der Überschrift; zwischen 0,62 und 0,8 (Kamerafahrt) steht kein Absatz
  const schrittBei = (p) => (p < 0.2 ? 0 : p < 0.62 ? 1 : p < 0.8 ? 1.5 : 2);

  // Bildformate mit den Grenzen dessen, was zu sehen sein muss (Bildanteile über alle 64 Bilder; quer und mittel legt
  // scene_karton.py rahmen() fest, alle drei sind an den fertigen Bildern nachgemessen).
  // quer: links von 'links' ist jedes Bild schwarz (dort steht der Text), bis 'rechts' muss alles ins Fenster.
  // mittel, hoch: Text unten; über 'unten' liegt alles, links/rechts begrenzen Box und abhebenden Deckel (die
  // Nahaufnahme am Ende darf bis an den Rand gehen, der Stempel bleibt innerhalb).
  const FORMATE = {
    quer: { w: 2560, h: 1440, links: 0.49, rechts: 0.95 },
    mittel: { w: 1800, h: 1800, links: 0.14, rechts: 0.86, unten: 0.54 },
    hoch: { w: 1200, h: 1800, links: 0.2, rechts: 0.8, unten: 0.73 },
  };
  const LUFT = 24;   // Mindestabstand Text–Bildinhalt in CSS-Pixeln
  const RAND = 12;   // mittel, hoch: Mindestabstand der Box zum Fensterrand

  let fmt = null, lage = { x: 0, y: 0 }, bilder = [], gewuenscht = 0, gezeichnet = -1, schritt = -1;
  let an = false, wartet = false;
  const pfad = (f, i) => `bilder/karton/${f}/${String(i + 1).padStart(3, "0")}.webp`;

  // Textmaße in CSS-Pixeln ab der Canvas-Ecke: rechte Kante im Querlayout, Oberkante im Layout „Text unten“
  function textMasse() {
    const vorher = el.classList.contains("auspacken--text-unten");
    const c = canvas.getBoundingClientRect();
    const rg = document.createRange();
    el.classList.remove("auspacken--text-unten");
    let rechts = 0;
    for (const z of zeilen) { rg.selectNodeContents(z); rechts = Math.max(rechts, rg.getBoundingClientRect().right); }
    for (const a of absaetze) rechts = Math.max(rechts, a.getBoundingClientRect().right);
    el.classList.add("auspacken--text-unten");
    const oben = zeilen[0].getBoundingClientRect().top;
    el.classList.toggle("auspacken--text-unten", vorher);
    return { rechts: rechts - c.left, oben: oben - c.top };
  }

  // Lage eines Formats im Canvas (Canvas-Pixel) und wie weit es den Text verfehlt (0 = passt)
  function lageFuer(name, m) {
    const F = FORMATE[name], cw = canvas.width, ch = canvas.height, k = cw / canvas.clientWidth;
    const s = Math.max(cw / F.w, ch / F.h), w = F.w * s, h = F.h * s;
    if (name === "quer") {
      if (cw < ch) return { x: 0, y: 0, fehl: Infinity };
      const t = (m.rechts + LUFT) * k;
      const lo = Math.max(cw - w, t - F.links * w);   // rechts bis an den Rand, links nichts unter dem Text
      const hi = cw - F.rechts * w;                    // Box ganz im Fenster
      const mitte = (t + cw) / 2 - ((F.links + F.rechts) / 2) * w;   // mittig im Raum rechts vom Text
      return { x: Math.min(hi, Math.max(lo, mitte)), y: (ch - h) / 2, fehl: Math.max(0, lo - hi) };
    }
    const x = (cw - w) / 2, rand = RAND * k;
    const yText = Math.min(0, (m.oben - LUFT) * k - F.unten * h);   // so weit hoch, dass der Inhalt über dem Text endet
    const fehl = Math.max(0, rand - (x + F.links * w)) + Math.max(0, x + F.rechts * w - (cw - rand)) +
      Math.max(0, ch - h - yText);
    return { x, y: Math.max(ch - h, yText), fehl };
  }

  // Von den Formaten, die passen, das mit dem Seitenverhältnis am nächsten am Fenster (am wenigsten beschnitten);
  // passt keines, das mit der kleinsten Überschneidung
  function formatWaehlen() {
    const m = textMasse();
    const a = canvas.width / canvas.height;
    const wahl = Object.keys(FORMATE).map((name) => ({
      name, l: lageFuer(name, m), abstand: Math.abs(Math.log(FORMATE[name].w / FORMATE[name].h / a)),
    }));
    const passend = wahl.filter((v) => v.l.fehl === 0);
    const best = passend.length ? passend.sort((p, q) => p.abstand - q.abstand)[0]
      : wahl.sort((p, q) => p.l.fehl - q.l.fehl)[0];
    lage = best.l;
    return best.name;
  }

  function laden(f) {
    fmt = f;
    bilder = new Array(N);
    gezeichnet = -1;
    // erst grob (jedes 8., dann 4., 2.), dann der Rest: so ist die Sequenz sofort im Groben scrubbbar
    const reihe = [];
    for (const st of [N, 8, 4, 2, 1]) for (let i = 0; i < N; i += st) if (!reihe.includes(i)) reihe.push(i);
    if (!reihe.includes(N - 1)) reihe.splice(1, 0, N - 1);
    let k = 0;
    const weiter = () => {
      if (fmt !== f || k >= reihe.length) return;
      const i = reihe[k++];
      const im = new Image();
      im.decoding = "async";
      im.onload = () => {
        if (fmt !== f) return;
        bilder[i] = im;
        if (gezeichnet < 0 || Math.abs(i - gewuenscht) < Math.abs(gezeichnet - gewuenscht)) zeichnen();
        weiter();
      };
      im.onerror = weiter;
      im.src = pfad(f, i);
    };
    for (let n = 0; n < 4; n++) weiter();
  }

  function einrichten() {
    groesse();
    const f = formatWaehlen();
    el.classList.toggle("auspacken--text-unten", f !== "quer");
    if (f !== fmt) laden(f);
    gezeichnet = -1;
  }

  // nächstgelegenes geladenes Bild zum gewünschten
  function naechstes(i) {
    for (let d = 0; d < N; d++) {
      if (bilder[i - d]) return i - d;
      if (bilder[i + d]) return i + d;
    }
    return -1;
  }

  function groesse() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gezeichnet = -1; }
  }

  function zeichnen() {
    const i = naechstes(gewuenscht);
    if (i < 0 || i === gezeichnet) return;
    const im = bilder[i];
    const cw = canvas.width, ch = canvas.height;
    const s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(im, lage.x, lage.y, im.naturalWidth * s, im.naturalHeight * s);
    gezeichnet = i;
  }

  function fortschritt() {
    const r = el.getBoundingClientRect();
    const weg = r.height - innerHeight;
    return weg > 0 ? Math.min(1, Math.max(0, -r.top / weg)) : 0;
  }

  function bildBei(p) {
    for (let k = 1; k < KURVE.length; k++) {
      const [p0, f0] = KURVE[k - 1], [p1, f1] = KURVE[k];
      if (p <= p1) return Math.round(f0 + (f1 - f0) * (p1 > p0 ? (p - p0) / (p1 - p0) : 0));
    }
    return N - 1;
  }

  function schrittSetzen(s) {
    if (s === schritt) return;
    schritt = s;
    zeilen.forEach((z, k) => z.classList.toggle("an", k <= Math.floor(s)));
    absaetze.forEach((a, k) => {
      const sichtbar = k === s;
      a.classList.toggle("an", sichtbar);
      a.inert = !sichtbar;
    });
  }

  function takt() {
    wartet = false;
    const p = fortschritt();
    gewuenscht = bildBei(p);
    schrittSetzen(schrittBei(p));
    zeichnen();
  }
  const anfordern = () => { if (!wartet && an) { wartet = true; requestAnimationFrame(takt); } };

  function start() {
    if (an) return;
    an = true;
    // Anfangszustand ohne Übergänge setzen: lädt die Seite mitten im Abschnitt, blitzen sonst kurz alle Absätze auf
    el.classList.add("auspacken--film", "auspacken--still");
    einrichten();
    takt();
    void el.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("auspacken--still")));
  }

  // erst laden, wenn der Abschnitt näher kommt (anderthalb Bildschirmhöhen vorher)
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { start(); io.disconnect(); } },
    { rootMargin: "150% 0px 150% 0px" });
  io.observe(el);

  addEventListener("scroll", anfordern, { passive: true });
  const neuMessen = () => {
    if (!an) return;
    einrichten();
    anfordern();
  };
  addEventListener("resize", neuMessen);
  // Textmaße hängen an den Webfonts: sind sie beim Start noch nicht geladen, nach dem Laden neu messen
  document.fonts?.ready.then(neuMessen);
  reduce.addEventListener?.("change", (e) => { if (e.matches) location.reload(); });
})();
