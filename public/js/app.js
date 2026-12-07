// chromepeps – Prototyp: Hash-Routen, Katalog, Produktseite mit Drehung, Chargen-Pass, Warenkorb.
(() => {
  "use strict";
  const P = window.CP_PRODUKTE;
  const Z = window.CP_ZEICHEN;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const datum = (iso) => (iso ? iso.split("-").reverse().join(".") : "folgt");
  const abPreis = (p) => Math.min(...p.varianten.map((v) => v[1]));
  const name = (p) => p.label.join(" / ");
  // Teilnamen nicht am Bindestrich umbrechen (bpc-157 / tb-500), nur am Schrägstrich
  const nameHtml = (p) => p.label.map((l) => `<span class="nw">${esc(l)}</span>`).join(" / ");
  // Für große Titel: jedes Wort bleibt ganz, Umbruch nur an Leerzeichen und Schrägstrich
  const nameHtmlWort = (p) => p.label.map((l) => l.split(" ").map((w) => `<span class="nw">${esc(w)}</span>`).join(" ")).join(" / ");
  // Titel so weit verkleinern, bis das längste Wort in die Spalte passt (kein "retatrutid / e")
  function titelEinpassen(h) {
    if (!h) return;
    h.style.fontSize = "";
    let gr = parseFloat(getComputedStyle(h).fontSize);
    while (h.scrollWidth > h.clientWidth + 1 && gr > 22) { gr -= 1; h.style.fontSize = gr + "px"; }
  }
  const bild = (slug) => `bilder/katalog/${slug}.webp`;            // 1200 x 1500
  const bildKlein = (slug) => `bilder/katalog/klein/${slug}.webp`;  // 640 x 800
  const mengen = (p) => {
    const n = p.varianten.map((v) => v[0]);
    return n.every((x) => / mg$/.test(x)) && n.length > 1 ? n.map((x) => x.replace(/ mg$/, "")).join(", ") + " mg" : n.join(", ");
  };
  const gebiet = (p) => p.kategorie.replace(/ Research$/, "").toLowerCase();
  const rein = (p) => p.reinheit.replace("> ", "&gt;&#8201;");
  const VERSAND = 5.99, FREI_AB = 200;

  const svgZeichen = (key) => `<svg viewBox="${Z[key].viewBox}" aria-hidden="true" focusable="false"><path d="${Z[key].d}"/></svg>`;
  $$("[data-zeichen]").forEach((el) => (el.innerHTML = svgZeichen(el.dataset.zeichen)));

  // Favicon: cp-Zeichen weiß auf Schwarz
  (() => {
    const [, , w, h] = Z.cp.viewBox.split(" ").map(Number);
    const s = Math.max(w, h) + 40;
    const x0 = (w - s) / 2, y0 = (h - s) / 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${s} ${s}"><rect x="${x0}" y="${y0}" width="${s}" height="${s}" rx="${s * 0.14}" fill="#000"/><path fill="#fff" d="${Z.cp.d}"/></svg>`;
    const l = document.createElement("link");
    l.rel = "icon"; l.type = "image/svg+xml"; l.href = "data:image/svg+xml," + encodeURIComponent(svg);
    document.head.appendChild(l);
  })();

  const ansageEl = $("[data-ansage]");
  const ansage = (t) => { ansageEl.textContent = ""; setTimeout(() => (ansageEl.textContent = t), 40); };

  // ---------------------------------------------------------------- Kacheln
  const kachel = (p) => `<li class="kachel"><a href="#produkt-${p.slug}">
      <img src="${bildKlein(p.slug)}" srcset="${bildKlein(p.slug)} 640w, ${bild(p.slug)} 1200w" sizes="(min-width: 900px) 24vw, 46vw" width="640" height="800" alt="" loading="lazy">
      <span class="kachel-daten">
        <span class="kachel-name">${nameHtml(p)}</span>
        <span class="kachel-preis">ab ${eur.format(abPreis(p))}</span>
        <span class="kachel-meta">${esc(mengen(p))}</span>
        <span class="kachel-rein">${rein(p)}</span>
      </span></a></li>`;
  $("[data-kacheln='alle']").innerHTML = P.map(kachel).join("");

  // ---------------------------------------------------------------- Analysefeld
  function analyse(p) {
    const z = [
      ["reinheit (hplc)", rein(p)],
      ["charge", p.charge ? `<a href="#charge-${encodeURIComponent(p.charge)}">${esc(p.charge)}</a>` : "folgt"],
      ["prüflabor", p.charge ? "janoshik" : "folgt"],
      ["geprüft am", datum(p.geprueft)],
      ["lagerung", "&minus;20&#8201;°C, dunkel"],
    ];
    if (p.cas) z.push(["cas", esc(p.cas)]);
    if (p.mw) z.push(["molmasse", esc(p.mw)]);
    if (p.sequenz) z.push(["sequenz", esc(p.sequenz)]);
    z.push(["forschungsgebiet", esc(gebiet(p))]);
    return `<div class="panel" role="table" aria-label="Analyse ${esc(p.name)}">
      <div class="panel-kopf" role="row"><span role="columnheader">analyse</span><span role="columnheader" class="vh">wert</span></div>
      ${z.map(([k, v]) => `<div class="zeile" role="row"><span role="cell">${k}</span><b role="cell">${v}</b></div>`).join("")}
    </div>`;
  }

  // ---------------------------------------------------------------- Katalogseite
  const kat = { gebiet: "alle", ansicht: "liste" };
  const gebiete = ["alle", ...new Set(P.map(gebiet))];
  $("[data-filter]").innerHTML = gebiete.map((g) => `<button type="button" class="chip" data-gebiet="${esc(g)}" aria-pressed="${g === "alle"}">${esc(g)}</button>`).join("");
  $("[data-filter]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-gebiet]");
    if (!b) return;
    kat.gebiet = b.dataset.gebiet;
    $$("[data-gebiet]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    zeichneKatalog();
  });
  $$("[data-ansicht]").forEach((b) => b.addEventListener("click", () => {
    kat.ansicht = b.dataset.ansicht;
    $$("[data-ansicht]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    zeichneKatalog();
  }));
  function zeichneKatalog() {
    const liste = P.filter((p) => kat.gebiet === "alle" || gebiet(p) === kat.gebiet);
    const host = $("[data-katalog-inhalt]");
    if (kat.ansicht === "raster") {
      host.innerHTML = `<ul class="kacheln">${liste.map(kachel).join("")}</ul>`;
    } else {
      host.innerHTML = `<div class="liste-rahmen"><table class="liste">
        <caption class="vh">Alle Peptide mit Analysedaten</caption>
        <thead><tr><th scope="col"><span class="vh">bild</span></th><th scope="col">peptid</th><th scope="col" class="opt2">menge</th><th scope="col">reinheit</th>
          <th scope="col" class="opt">charge</th><th scope="col" class="opt">geprüft am</th><th scope="col" class="rechts">preis ab</th></tr></thead>
        <tbody>${liste.map((p) => `<tr data-href="#produkt-${p.slug}">
          <td class="bild"><img src="${bildKlein(p.slug)}" width="56" height="70" alt="" loading="lazy"></td>
          <td class="name"><a href="#produkt-${p.slug}">${nameHtml(p)}</a><span class="gebiet">${esc(gebiet(p))}</span></td>
          <td class="opt2">${esc(mengen(p))}</td><td>${rein(p)}</td>
          <td class="opt">${esc(p.charge || "folgt")}</td><td class="opt">${datum(p.geprueft)}</td>
          <td class="rechts"><b>${eur.format(abPreis(p))}</b></td></tr>`).join("")}</tbody></table></div>`;
    }
    ansage(`${liste.length} Peptide angezeigt.`);
  }
  $("[data-katalog-inhalt]").addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-href]");
    if (tr && !e.target.closest("a")) location.hash = tr.dataset.href;
  });

  // ---------------------------------------------------------------- Produktseite
  function zeichneProdukt(p) {
    const host = $("[data-produkt]");
    const dreht = p.slug === "glp-3-rt";
    host.innerHTML = `
      <div class="produkt-bild">
        ${dreht
          ? `<div class="dreh" tabindex="0" role="slider" aria-label="Vial drehen" aria-valuemin="0" aria-valuemax="354" aria-valuenow="0" aria-valuetext="0 Grad">
               <img src="bilder/dreh/800/000.webp" width="1200" height="1500" alt="Vial ${esc(p.name)} ${esc(p.dosis)} mit Silberetikett, drehbar">
             </div>
             <div class="dreh-skala" aria-hidden="true">${"<i></i>".repeat(60)}</div>
             <p class="dreh-hinweis">zum drehen ziehen oder pfeiltasten nutzen</p>`
          : `<img src="${bild(p.slug)}" width="1200" height="1500" alt="Vial ${esc(p.name)} ${esc(p.dosis)} mit Silberetikett">`}
      </div>
      <div class="produkt-info">
        <h1 class="d" id="produkt-titel">${nameHtmlWort(p)}</h1>
        <p class="produkt-kurz">${esc(p.kurz)}</p>
        <fieldset class="varianten"><legend>menge pro vial</legend>
          ${p.varianten.map(([n], i) => `<label class="variante"><input type="radio" name="variante" value="${i}"${i === 0 ? " checked" : ""}><span>${esc(n)}</span></label>`).join("")}
        </fieldset>
        <p class="preis"><span data-preis>${eur.format(p.varianten[0][1])}</span><small>inkl. MwSt., zzgl. Versand</small></p>
        <div class="kaufen">
          <div class="menge" role="group" aria-label="Anzahl">
            <button type="button" data-schritt="-1" aria-label="Eins weniger">&minus;</button>
            <output data-anzahl aria-live="polite">1</output>
            <button type="button" data-schritt="1" aria-label="Eins mehr">+</button>
          </div>
          <button class="knopf" type="button" data-rein>in den warenkorb</button>
        </div>
        <p class="versandzeile">Versandkostenfrei ab 200 €. Lieferung in 2–4 Werktagen innerhalb Deutschlands.</p>
        ${analyse(p)}
        ${p.bericht ? `<p class="bericht"><a class="textlink" href="${esc(p.bericht)}" target="_blank" rel="noopener">prüfbericht bei janoshik ansehen</a></p>` : ""}
        <p class="ruo-box">Nur für Forschungszwecke. Nicht zur Anwendung am Menschen oder Tier. Kein Arzneimittel, kein Nahrungsergänzungsmittel.</p>
      </div>`;

    let v = 0, n = 1;
    host.querySelector(".varianten").addEventListener("change", (e) => {
      v = Number(e.target.value);
      host.querySelector("[data-preis]").textContent = eur.format(p.varianten[v][1]);
    });
    host.querySelectorAll("[data-schritt]").forEach((b) => b.addEventListener("click", () => {
      n = Math.max(1, Math.min(20, n + Number(b.dataset.schritt)));
      host.querySelector("[data-anzahl]").textContent = n;
    }));
    host.querySelector("[data-rein]").addEventListener("click", () => korbRein(p.slug, v, n));
    if (dreht) dreher(host.querySelector(".dreh"));
    titelEinpassen($("#produkt-titel"));

    const andere = [...P.filter((x) => x !== p && x.kategorie === p.kategorie), ...P.filter((x) => x !== p && x.kategorie !== p.kategorie)].slice(0, 4);
    $("[data-kacheln='weitere']").innerHTML = andere.map(kachel).join("");
  }

  if ("ResizeObserver" in window) {
    let breite = 0;   // nur auf Breitenänderung reagieren, sonst löst die eigene Höhenänderung erneut aus
    new ResizeObserver(([e]) => {
      const b = Math.round(e.contentRect.width);
      if (b !== breite) { breite = b; titelEinpassen($("#produkt-titel")); }
    }).observe($("[data-produkt]"));
  }
  if (document.fonts) document.fonts.ready.then(() => titelEinpassen($("#produkt-titel")));

  // Drehung: 60 Bilder, Ziehen oder Pfeiltasten. Bildsatz nach tatsächlich nötigen Pixeln (800 oder 1200 breit);
  // erst das sichtbare Bild, danach der Rest abwechselnd links und rechts davon.
  function dreher(el) {
    const N = 60;
    const img = el.querySelector("img");
    const striche = $$(".dreh-skala i");
    const satz = el.clientWidth * (window.devicePixelRatio || 1) > 860 ? 1200 : 800;
    const pfad = (i) => `bilder/dreh/${satz}/${String(i).padStart(3, "0")}.webp`;
    const bilder = [];
    const lade = (i) => {
      if (!bilder[i]) { bilder[i] = new Image(); bilder[i].decoding = "async"; bilder[i].src = pfad(i); }
      return bilder[i];
    };
    img.src = pfad(0);
    const rest = () => { for (let k = 1; k < N; k++) lade(k % 2 ? (N - (k + 1) / 2) % N : k / 2); };
    if (img.complete) rest(); else img.addEventListener("load", rest, { once: true });
    let f = 0, start = null, f0 = 0;
    const setze = (x) => {
      f = ((Math.round(x) % N) + N) % N;
      img.src = lade(f).src;
      el.setAttribute("aria-valuenow", String(f * 6));
      el.setAttribute("aria-valuetext", `${f * 6} Grad`);
      striche.forEach((s, i) => s.classList.toggle("an", i === f));
    };
    el.addEventListener("pointerdown", (e) => { start = e.clientX; f0 = f; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", (e) => { if (start !== null) setze(f0 + (e.clientX - start) / (el.clientWidth / 48)); });
    const ende = () => (start = null);
    el.addEventListener("pointerup", ende);
    el.addEventListener("pointercancel", ende);
    el.addEventListener("keydown", (e) => {
      const s = e.shiftKey ? 5 : 1;
      if (e.key === "ArrowRight") setze(f + s);
      else if (e.key === "ArrowLeft") setze(f - s);
      else if (e.key === "Home") setze(0);
      else return;
      e.preventDefault();
    });
    setze(0);
  }

  // ---------------------------------------------------------------- Chargen-Pass
  function chargenPass(host, modus) {
    const id = `charge-${modus}`;
    host.innerHTML = `
      ${modus === "seite" ? `<h1 class="d d--1" id="pass-titel-seite">chargen-pass</h1>` : `<h2 class="d d--2" id="pass-titel">chargen-pass</h2>`}
      <p class="pass-einleitung">Die Chargennummer steht auf dem Etikett und auf dem Stempel des Vakuumbeutels. Geben Sie sie ein, um Prüflabor, Prüfdatum und die Reinheitsvorgabe dieser Charge zu sehen.</p>
      <form class="pruef-form" novalidate>
        <label for="${id}">chargennummer</label>
        <input id="${id}" name="charge" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CS-re10-0322" aria-describedby="${id}-hinweis">
        <button class="knopf knopf--schwarz" type="submit">charge prüfen</button>
        <p class="pruef-hinweis" id="${id}-hinweis">Groß- und Kleinschreibung spielt keine Rolle.</p>
      </form>
      <div class="ergebnis-ort"></div>
      <div class="chargen-liste">
        <h3 class="d d--3">alle geprüften chargen</h3>
        <div class="liste-rahmen"><table class="liste">
          <thead><tr><th scope="col">charge</th><th scope="col">peptid</th><th scope="col" class="rechts">geprüft am</th></tr></thead>
          <tbody>${P.filter((p) => p.charge).map((p) => `<tr>
            <td><button type="button" class="charge-knopf" data-charge="${esc(p.charge)}">${esc(p.charge)}</button></td>
            <td>${nameHtml(p)} <span class="nw">${esc(p.dosis)}</span></td><td class="rechts">${datum(p.geprueft)}</td></tr>`).join("")}</tbody>
        </table></div>
      </div>`;
    const form = host.querySelector("form");
    const feld = host.querySelector("input");
    const ort = host.querySelector(".ergebnis-ort");
    form.addEventListener("submit", (e) => { e.preventDefault(); pruefe(feld.value, ort, modus); });
    host.querySelector("tbody").addEventListener("click", (e) => {
      const b = e.target.closest("[data-charge]");
      if (!b) return;
      feld.value = b.dataset.charge;
      pruefe(b.dataset.charge, ort, modus);
      ort.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    });
    return { feld, ort };
  }

  function pruefe(roh, ort, modus) {
    const code = String(roh).trim().replace(/\s+/g, "").toUpperCase();
    if (!code) {
      ort.innerHTML = `<p class="pruef-fehler">Bitte geben Sie eine Chargennummer ein. Sie steht auf dem Etikett unter „charge“.</p>`;
      ansage("Bitte eine Chargennummer eingeben.");
      return;
    }
    const p = P.find((x) => x.charge && x.charge.toUpperCase() === code);
    if (!p) {
      ort.innerHTML = `<p class="pruef-fehler">Zu „${esc(roh.trim())}“ gibt es keine geprüfte Charge. Prüfen Sie die Schreibweise auf dem Etikett oder wählen Sie die Charge unten aus der Liste.</p>`;
      ansage("Keine Charge gefunden.");
      return;
    }
    ort.innerHTML = `<article class="ergebnis" aria-labelledby="erg-${modus}">
      <div class="ergebnis-kopf">
        <p class="d" id="erg-${modus}">${nameHtml(p)} ${esc(p.dosis)}</p>
        <a class="textlink" href="#produkt-${p.slug}">zum produkt</a>
      </div>
      <div class="panel" role="table" aria-label="Daten der Charge ${esc(p.charge)}">
        <div class="panel-kopf" role="row"><span role="columnheader">charge</span><span role="columnheader">${esc(p.charge)}</span></div>
        <div class="zeile" role="row"><span role="cell">reinheit (hplc), vorgabe</span><b role="cell">${rein(p)}</b></div>
        <div class="zeile" role="row"><span role="cell">prüflabor</span><b role="cell">janoshik</b></div>
        <div class="zeile" role="row"><span role="cell">geprüft am</span><b role="cell">${datum(p.geprueft)}</b></div>
        <div class="zeile" role="row"><span role="cell">lagerung</span><b role="cell">&minus;20&#8201;°C, dunkel</b></div>
      </div>
      ${p.bericht ? `<p class="ergebnis-fuss"><a class="textlink" href="${esc(p.bericht)}" target="_blank" rel="noopener">prüfbericht bei janoshik ansehen</a></p>` : ""}
    </article>`;
    const eingabe = ort.parentElement && ort.parentElement.querySelector("input");
    if (eingabe) eingabe.value = p.charge;   // Schreibweise wie auf dem Etikett
    ansage(`Charge ${p.charge} gefunden: ${p.name} ${p.dosis}, geprüft am ${datum(p.geprueft)} bei Janoshik.`);
    if (modus === "seite") { try { history.replaceState(null, "", `#charge-${encodeURIComponent(p.charge)}`); } catch (e) { /* eingebettet ohne History */ } }
  }

  chargenPass($("[data-chargen-pass='start']"), "start");
  const passSeite = chargenPass($("[data-chargen-pass='seite']"), "seite");

  // ---------------------------------------------------------------- Warenkorb
  let korb = [];
  try { korb = JSON.parse(localStorage.getItem("cp-korb") || "[]"); } catch (e) { korb = []; }
  const speichern = () => { try { localStorage.setItem("cp-korb", JSON.stringify(korb)); } catch (e) { /* ohne Speicher weiter */ } };
  const korbEl = $("#korb"), schleier = $(".korb-schleier"), korbKnopf = $("[data-korb-auf]");
  let zurueck = null;

  function korbRein(slug, v, n) {
    const x = korb.find((k) => k.slug === slug && k.v === v);
    if (x) x.n = Math.min(20, x.n + n); else korb.push({ slug, v, n });
    speichern();
    zeichneKorb();
    const p = P.find((q) => q.slug === slug);
    korbAuf();
    ansage(`${p.name} ${p.varianten[v][0]} liegt im Warenkorb.`);
  }

  function zeichneKorb() {
    const anzahl = korb.reduce((s, k) => s + k.n, 0);
    $("[data-korb-zahl]").textContent = anzahl;
    const host = $("[data-korb-inhalt]");
    if (!korb.length) {
      host.innerHTML = `<div class="korb-leer"><p>Ihr Warenkorb ist leer.</p><a class="textlink" href="#katalog" data-korb-zu>zum katalog</a></div>`;
      return;
    }
    const zwischen = korb.reduce((s, k) => s + P.find((p) => p.slug === k.slug).varianten[k.v][1] * k.n, 0);
    const versand = zwischen >= FREI_AB ? 0 : VERSAND;
    host.innerHTML = `<ul class="korb-liste">${korb.map((k, i) => {
      const p = P.find((q) => q.slug === k.slug);
      const [vn, pr] = p.varianten[k.v];
      return `<li class="korb-posten">
        <img src="${bildKlein(p.slug)}" width="60" height="75" alt="">
        <div><p class="korb-name">${nameHtml(p)}</p><p class="korb-var">${esc(vn)}, je ${eur.format(pr)}</p>
          <div class="korb-werkzeug">
            <div class="menge" role="group" aria-label="Anzahl ${esc(p.name)} ${esc(vn)}">
              <button type="button" data-k="${i}" data-d="-1" aria-label="Eins weniger">&minus;</button><output>${k.n}</output><button type="button" data-k="${i}" data-d="1" aria-label="Eins mehr">+</button>
            </div>
            <button type="button" class="korb-weg" data-weg="${i}">entfernen</button>
          </div></div>
        <p class="korb-betrag">${eur.format(pr * k.n)}</p></li>`;
    }).join("")}</ul>
    <div class="panel korb-summen" role="table" aria-label="Summen">
      <div class="zeile" role="row"><span role="cell">zwischensumme</span><b role="cell">${eur.format(zwischen)}</b></div>
      <div class="zeile" role="row"><span role="cell">versand deutschland</span><b role="cell">${versand ? eur.format(versand) : "frei"}</b></div>
      <div class="zeile" role="row"><span role="cell">gesamt</span><b role="cell">${eur.format(zwischen + versand)}</b></div>
    </div>
    ${versand ? `<p class="korb-frei">Noch ${eur.format(FREI_AB - zwischen)} bis zum kostenlosen Versand.</p>` : ""}
    <button type="button" class="knopf knopf--schwarz" data-kasse>zur kasse</button>
    <p class="korb-notiz" data-kasse-notiz hidden>Bestellungen sind noch nicht möglich. Der Verkauf startet in Kürze.</p>`;
  }

  $("[data-korb-inhalt]").addEventListener("click", (e) => {
    const d = e.target.closest("[data-d]"), w = e.target.closest("[data-weg]"), k = e.target.closest("[data-kasse]");
    if (d) {
      const x = korb[Number(d.dataset.k)];
      x.n = Math.max(0, Math.min(20, x.n + Number(d.dataset.d)));
      if (!x.n) korb.splice(Number(d.dataset.k), 1);
    } else if (w) {
      korb.splice(Number(w.dataset.weg), 1);
      ansage("Artikel entfernt.");
    } else if (k) {
      $("[data-kasse-notiz]").hidden = false;
      return;
    } else return;
    speichern();
    zeichneKorb();
    $(".korb-schliessen").focus();
  });

  function korbAuf() {
    // Safari fokussiert Knöpfe beim Klick nicht -> notfalls zum Warenkorb-Knopf im Kopf zurück
    const a = document.activeElement;
    zurueck = a && a !== document.body && !korbEl.contains(a) ? a : korbKnopf;
    korbEl.hidden = false; schleier.hidden = false;
    korbKnopf.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    $(".korb-schliessen").focus();
  }
  function korbZu() {
    if (korbEl.hidden) return;
    korbEl.hidden = true; schleier.hidden = true;
    korbKnopf.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    if (zurueck && document.contains(zurueck)) zurueck.focus();
  }
  korbKnopf.addEventListener("click", korbAuf);
  document.addEventListener("click", (e) => { if (e.target.closest("[data-korb-zu]")) korbZu(); });
  document.addEventListener("keydown", (e) => {
    if (korbEl.hidden) return;
    if (e.key === "Escape") korbZu();
    if (e.key === "Tab") {   // Fokus im Warenkorb halten
      const f = $$("button, a[href], input, [tabindex='0']", korbEl).filter((x) => !x.closest("[hidden]"));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  zeichneKorb();

  // ---------------------------------------------------------------- Routen
  const TITEL = "chromepeps";
  let ersterAufruf = true;
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h === "inhalt") { $("#inhalt").focus(); return; }
    korbZu();
    let seite = "start", ziel = null, fokus = null;
    if (h === "katalog") seite = "katalog";
    else if (h.startsWith("produkt-") && P.some((p) => p.slug === h.slice(8))) seite = "produkt";
    else if (h === "charge" || h.startsWith("charge-")) seite = "charge";
    else if (h === "versand" || h === "chargen-pass") ziel = h;

    $$(".seite").forEach((s) => (s.hidden = s.dataset.seite !== seite));
    $$(".kopf-nav a, .fuss nav a").forEach((a) => {
      const t = a.getAttribute("href").slice(1);
      const an = t === h || (t === "charge" && seite === "charge") || (t === "katalog" && seite === "katalog");
      if (an) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });

    if (seite === "start") {
      document.title = `${TITEL} – Forschungspeptide, jede Charge geprüft`;
      fokus = $("#hero-titel");
    } else if (seite === "katalog") {
      document.title = `Katalog – ${TITEL}`;
      zeichneKatalog();
      fokus = $("#kat-titel");
    } else if (seite === "produkt") {
      const p = P.find((x) => x.slug === h.slice(8));
      document.title = `${p.name} ${p.dosis} – ${TITEL}`;
      zeichneProdukt(p);
      fokus = $("#produkt-titel");
    } else if (seite === "charge") {
      document.title = `Chargen-Pass – ${TITEL}`;
      fokus = $("#pass-titel-seite");
      if (h.startsWith("charge-")) {
        passSeite.feld.value = h.slice(7);
        pruefe(h.slice(7), passSeite.ort, "seite");
      }
    }

    if (ziel) {
      requestAnimationFrame(() => document.getElementById(ziel).scrollIntoView({ behavior: reduce || ersterAufruf ? "auto" : "smooth" }));
    } else {
      window.scrollTo(0, 0);
    }
    if (!ersterAufruf && fokus && !ziel) {
      fokus.setAttribute("tabindex", "-1");
      fokus.focus({ preventScroll: true });
    }
    ersterAufruf = false;
  }
  // Kopfleiste: oben durchsichtig (Differenz), beim Scrollen fester schwarzer Balken
  const kopf = $(".kopf");
  const kopfZustand = () => kopf.classList.toggle("kopf--fest", window.scrollY > 8);
  window.addEventListener("scroll", kopfZustand, { passive: true });
  window.addEventListener("hashchange", () => requestAnimationFrame(kopfZustand));

  window.addEventListener("hashchange", route);
  route();
  kopfZustand();
})();
