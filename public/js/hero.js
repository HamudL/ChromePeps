// Hero: das Zeichen chrome/peps als flüssiges Chrom, eingelassen in geschliffenen Basalt.
// Der Mauszeiger ist die Lichtquelle. Ohne Maus wandert das Licht langsam über den Stein.
// Technik: exaktes Distanzfeld des Zeichens (aus den Vektor-Umrissen), daraus Höhe und Normale
// je Pixel; Stein und Chrom werden in einem Fragment-Shader beleuchtet (inkl. Schatten der Kante).
(() => {
  const root = document.querySelector("[data-hero]");
  if (!root) return;
  const canvas = root.querySelector("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) {
    root.classList.add("hero--statisch");
    return;
  }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const M = window.CP_ZEICHEN["block-buendig"];
  const [VX, VY, VW, VH] = M.viewBox.split(" ").map(Number);
  const BAND = 18; // Einheiten; weiter entfernt gilt der Stein als eben
  const PPU = 2; // Texel je Einheit

  // ---------------------------------------------------------------- Distanzfeld
  function buildSdf() {
    const pad = BAND;
    const W = Math.ceil((VW + 2 * pad) * PPU), H = Math.ceil((VH + 2 * pad) * PPU);
    const dist = new Float32Array(W * H).fill(BAND);
    const R = BAND * PPU;
    for (const poly of M.polys) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const ax = (a[0] - VX + pad) * PPU, ay = (a[1] - VY + pad) * PPU;
        const bx = (b[0] - VX + pad) * PPU, by = (b[1] - VY + pad) * PPU;
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - R)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + R));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by) - R)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + R));
        const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
        for (let y = y0; y <= y1; y++) {
          const py = y + 0.5;
          for (let x = x0; x <= x1; x++) {
            const px = x + 0.5;
            let t = ((px - ax) * dx + (py - ay) * dy) / l2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const ex = px - ax - t * dx, ey = py - ay - t * dy;
            const d = Math.sqrt(ex * ex + ey * ey) / PPU;
            const k = y * W + x;
            if (d < dist[k]) dist[k] = d;
          }
        }
      }
    }
    // Vorzeichen: innen negativ (gerade-ungerade-Füllung, Punzen bleiben außen)
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.setTransform(PPU, 0, 0, PPU, (pad - VX) * PPU, (pad - VY) * PPU);
    ctx.beginPath();
    for (const poly of M.polys) {
      poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    }
    ctx.fill("evenodd");
    const px = ctx.getImageData(0, 0, W, H).data;
    for (let k = 0; k < W * H; k++) if (px[k * 4 + 3] > 127) dist[k] = -dist[k];
    return { W, H, dist, pad };
  }

  // ---------------------------------------------------------------- Shader
  const VS = `#version 300 es
  in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

  const FS = `#version 300 es
  precision highp float;
  uniform sampler2D uSdf;
  uniform vec2 uRes;          // Zeichenfläche in Pixeln
  uniform vec4 uPlace;        // Zeichen auf dem Schirm: x, y (oben links, px), Einheiten je px, -
  uniform vec4 uTex;          // Textur-Ursprung (Einheiten) xy, Texturgröße (Einheiten) zw
  uniform vec3 uLight;        // Lichtposition in Einheiten (x, y nach unten, z über dem Stein)
  uniform float uTime;
  uniform float uPower;
  out vec4 o;

  uniform vec3 uCam;          // Kameraposition (Einheiten), leicht perspektivisch
  const float BAND = ${BAND.toFixed(1)};
  const float C = 0.9;   // Fase der Steinkante
  const float G = 2.6;   // Chrom liegt am Rand so tief unter der Steinoberfläche
  const float A = 2.45;  // Wölbung des Chroms (Oberflächenspannung)
  const float R = 7.5;   // Radius der Wölbung

  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
  vec2 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float md = 8.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y);
      vec2 r = g + vec2(hash(i + g), hash(i + g + 31.7)) - f; float d = dot(r, r);
      if (d < md){ md = d; id = hash(i + g + 71.3); } }
    return vec2(sqrt(md), id); }

  float sdfAt(vec2 u){ vec2 tc = (u - uTex.xy) / uTex.zw;
    if (any(lessThan(tc, vec2(0.0))) || any(greaterThan(tc, vec2(1.0)))) return BAND;
    return texture(uSdf, tc).r; }
  float heightAt(float d){
    if (d >= 0.0){ float x = max(0.0, 1.0 - d / C); return -0.5 * C * x * x; }
    float s = 1.0 - clamp(-d / R, 0.0, 1.0);
    return -G + A * sqrt(1.0 - s * s); }
  float slopeAt(float d){
    if (d >= 0.0){ float x = max(0.0, 1.0 - d / C); return 1.0 * x; }
    float s = 1.0 - clamp(-d / R, 0.02, 1.0);
    return -(A / R) * s / sqrt(1.0 - s * s); }
  float stoneMicro(vec2 u){ return (fbm(u * 1.1) - 0.5) * 0.09 + (vnoise(u * 3.4) - 0.5) * 0.035; }
  // flüssiges Metall ist nie ganz eben: sehr flache Wellen auf der Oberfläche
  float chromeWave(vec2 u){ return (vnoise(u * 0.032) - 0.5) * 1.0 + (vnoise(u * 0.071 + 7.0) - 0.5) * 0.18; }
  float angDiff(float a, float b){ float d = a - b; return abs(atan(sin(d), cos(d))); }
  // Studio, das sich im Chrom spiegelt: schwarzer Raum, große Softbox über der Kamera,
  // zwei hohe Streifenleuchten seitlich. Harte Kanten der Leuchten = typischer Chrom-Look.
  float studio(vec3 R){
    float e = 0.006;
    vec2 q = R.xy / max(R.z, 0.08);
    // großer Diffusor oben links: weicher Verlauf von hell nach dunkel quer über das Zeichen
    float f = dot(q - vec2(0.0, -0.05), normalize(vec2(0.86, 0.51)));
    e += (1.0 - smoothstep(-0.2, 0.12, f)) * 0.6 * (1.0 - smoothstep(0.5, 0.85, length(q)));
    float az = atan(R.y, R.x), el = R.z;
    float band = smoothstep(0.07, 0.15, el) * (1.0 - smoothstep(0.6, 0.7, el));
    e += (1.0 - smoothstep(0.03, 0.065, angDiff(az, 2.98))) * band * 0.95;
    e += (1.0 - smoothstep(0.03, 0.065, angDiff(az, -0.42))) * band * 0.7;
    e += (1.0 - smoothstep(0.0, 0.22, el)) * 0.025;
    return e;
  }

  void main(){
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 u = vec2(${VX.toFixed(1)}, ${VY.toFixed(1)}) + (px - uPlace.xy) * uPlace.z;
    float d = sdfAt(u);
    float e = 0.45;
    vec2 g = vec2(sdfAt(u + vec2(e, 0)) - sdfAt(u - vec2(e, 0)), sdfAt(u + vec2(0, e)) - sdfAt(u - vec2(0, e))) / (2.0 * e);
    float h = heightAt(d);
    vec2 gh = slopeAt(d) * g;
    bool chrome = d < 0.0;
    if (!chrome){
      float m0 = stoneMicro(u);
      gh += vec2(stoneMicro(u + vec2(0.5, 0)) - m0, stoneMicro(u + vec2(0, 0.5)) - m0) / 0.5;
    } else {
      float w0 = chromeWave(u), inner = smoothstep(0.5, 6.0, -d);
      gh += inner * vec2(chromeWave(u + vec2(1.5, 0)) - w0, chromeWave(u + vec2(0, 1.5)) - w0) / 1.5;
    }
    vec3 N = normalize(vec3(-gh, 1.0));
    vec3 P = vec3(u, h);
    vec3 Lv = uLight - P;
    float r2 = dot(Lv, Lv);
    vec3 L = Lv * inversesqrt(r2);
    float att = uPower / (1.0 + r2 / (230.0 * 230.0));
    vec3 V = normalize(uCam - P);

    // Schatten der Steinkante (Höhenfeld in Lichtrichtung abtasten)
    float sh = 1.0;
    if (d < 7.0){
      vec2 dir = normalize(L.xy + 1e-5);
      float tanE = L.z / max(length(L.xy), 1e-4);
      for (int i = 1; i <= 12; i++){
        float t = float(i) * 0.65;
        float hs = heightAt(sdfAt(u + dir * t));
        sh = min(sh, clamp((h + t * tanE - hs) * 2.2 + 1.0, 0.0, 1.0));
      }
    }

    vec3 col;
    if (chrome){
      // Chrom spiegelt ein dunkles Studio: große Softbox am Lichtpunkt, heißer Kern, feste Streifenleuchte
      vec3 Rr = reflect(-V, N);
      float c = dot(Rr, L);
      float soft = smoothstep(0.82, 0.96, c);
      float core = smoothstep(0.9925, 0.9985, c);
      float fres = 0.9 + 0.1 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
      float k = studio(Rr) + (soft * 0.7 + core * 5.0) * att * sh;
      float cav = mix(0.4, 1.0, smoothstep(0.0, 2.2, -d));       // Hohlkehle am Rand
      col = vec3(k * cav * fres);
    } else {
      vec2 c1 = cell(u * 0.95);
      float base = 0.03 + 0.012 * (fbm(u * 0.022) - 0.5);
      float tone = mix(0.84, 1.2, c1.y);
      float glint = step(0.984, c1.y) * smoothstep(0.5, 0.1, c1.x);
      float alb = base * tone + glint * 0.07;
      float rough = mix(0.4, 0.2, glint);
      float NoL = max(dot(N, L), 0.0);
      vec3 H = normalize(L + V);
      float NoH = max(dot(N, H), 0.0);
      float a2 = pow(rough * rough, 2.0);
      float D = a2 / (3.14159 * pow(NoH * NoH * (a2 - 1.0) + 1.0, 2.0));
      float F = 0.04 + 0.96 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
      float spec = D * F * 0.25;
      float ao = mix(0.55, 1.0, smoothstep(0.0, 4.0, d));
      col = vec3((alb * NoL + spec * NoL) * att * sh + alb * 0.05 * ao);
    }

    // Belichtung, Tonwerte, Vignette, Korn
    col *= 1.9;
    col = col / (1.0 + col);
    col = pow(col, vec3(1.0 / 2.2));
    vec2 q = gl_FragCoord.xy / uRes - 0.5;
    q.x *= uRes.x / uRes.y;
    col *= mix(0.62, 1.0, smoothstep(1.15, 0.25, length(q)));
    col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.03;
    o = vec4(col, 1.0);
  }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.error(err);
    root.classList.add("hero--statisch");
    return;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const uRes = U("uRes"), uPlace = U("uPlace"), uTex = U("uTex"), uLight = U("uLight"), uTime = U("uTime"), uPower = U("uPower"), uCam = U("uCam");

  const sdf = buildSdf();
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, sdf.W, sdf.H, 0, gl.RED, gl.FLOAT, sdf.dist);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U("uSdf"), 0);
  gl.uniform4f(uTex, VX - sdf.pad, VY - sdf.pad, sdf.W / PPU, sdf.H / PPU);

  // ---------------------------------------------------------------- Platzierung & Licht
  let place = { x: 0, y: 0, upp: 1, w: 0, h: 0, dpr: 1 };
  function layout() {
    const r = canvas.getBoundingClientRect();
    const mobile = r.width < 760;
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    // Zeichen in den freien Raum zwischen Kopfleiste und Text setzen, nie hinter den Text
    const kopfH = (document.querySelector(".kopf") || { offsetHeight: 64 }).offsetHeight;
    const text = root.querySelector(".hero-text");
    const oben = kopfH + (mobile ? 16 : 28);
    const unten = (text ? text.getBoundingClientRect().top - r.top : r.height) - (mobile ? 28 : 48);
    const breitMax = (mobile ? 0.86 : 0.62) * r.width;
    const wCss = Math.max(Math.min(breitMax, 200), Math.min(breitMax, Math.max(0, unten - oben) * (VW / VH)));
    const markW = wCss * dpr;
    const upp = VW / markW;
    const markH = VH / upp;
    const cy = ((oben + unten) / 2) * dpr;
    place = { x: (canvas.width - markW) / 2, y: cy - markH / 2, upp, w: r.width, h: r.height, dpr };
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform4f(uPlace, place.x, place.y, upp, 0);
    // Kamera über der Bildmitte, Abstand ≈ 1,6-fache Bildbreite (leichte Perspektive)
    const cx = VX + (canvas.width / 2 - place.x) * upp, cyU = VY + (canvas.height / 2 - place.y) * upp;
    gl.uniform3f(uCam, cx, cyU, canvas.width * upp * 1.6);
    dirty = true;
  }
  // Bildschirm-px (CSS) -> Zeichen-Einheiten
  const toUnits = (cx, cy) => [VX + (cx * place.dpr - place.x) * place.upp, VY + (cy * place.dpr - place.y) * place.upp];

  const light = { x: VX - 260, y: VY + VH * 0.15, z: 150 };
  const target = { x: VX + VW * 0.3, y: VY - 40 };
  let dirty = true, lastPointer = -1e9, t0 = performance.now(), introDone = reduce;
  const LZ = 125;

  function step(now) {
    const t = (now - t0) / 1000;
    if (!introDone) {
      // Einmaliger Lichtzug beim Laden: von links unten flach über das Zeichen
      const k = Math.min(1, t / 2.6), e = 1 - Math.pow(1 - k, 3);
      target.x = VX - 260 + (VW * 0.38 + 260) * e;
      target.y = VY + VH * 0.15 - (VH * 0.55) * e;
      if (k >= 1) introDone = true;
    } else if (!reduce && now - lastPointer > 3500) {
      // ruhige Wanderung, solange niemand den Zeiger bewegt
      const s = (now - t0) / 1000 * 0.11;
      target.x = VX + VW * (0.5 + 0.42 * Math.sin(s * 1.3));
      target.y = VY + VH * (0.45 + 0.75 * Math.sin(s * 0.9 + 1.2));
    }
    const ease = introDone ? 0.075 : 0.25;
    light.x += (target.x - light.x) * ease;
    light.y += (target.y - light.y) * ease;
    light.z = LZ;
    gl.uniform3f(uLight, light.x, light.y, light.z);
    gl.uniform1f(uTime, t);
    gl.uniform1f(uPower, 2.6);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let visible = true, raf = 0;
  function loop(now) {
    raf = 0;
    if (!visible) return;
    step(now);
    if (!reduce || dirty) raf = requestAnimationFrame(loop);
    dirty = false;
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(loop); };

  root.addEventListener("pointermove", (ev) => {
    const r = canvas.getBoundingClientRect();
    const [x, y] = toUnits(ev.clientX - r.left, ev.clientY - r.top);
    target.x = x; target.y = y;
    lastPointer = performance.now();
    introDone = true;
    dirty = true;
    kick();
  }, { passive: true });

  const neu = () => { layout(); kick(); };
  const ro = new ResizeObserver(neu);
  ro.observe(canvas);
  if (root.querySelector(".hero-text")) ro.observe(root.querySelector(".hero-text"));
  if (document.fonts) document.fonts.ready.then(neu);
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) kick(); }).observe(root);
  layout();
  if (reduce) { light.x = target.x = VX + VW * 0.22; light.y = target.y = VY - 60; }
  kick();
  root.classList.add("hero--bereit");
})();
