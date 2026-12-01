/* Órbita Geek — fundo animado de HQ com heróis originais da Órbita (canvas, sem imagens externas) */
(() => {
  const INK = "#05060a", TAU = Math.PI * 2;
  const cv = document.createElement("canvas");
  cv.id = "ogFundo"; cv.setAttribute("aria-hidden", "true");
  let g = cv.getContext("2d");
  let W = 0, H = 0, A = "#e8283a", B = "#f5b301", t = 0, last = 0, raf = 0;
  let stars = [], city = [], pops = [], nextPop = 1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = localStorage.getItem("og_fundo_pausado") === "1" || reduced.matches;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function colors() {
    const s = getComputedStyle(document.body);
    A = s.getPropertyValue("--a").trim() || A;
    B = s.getPropertyValue("--a2").trim() || B;
  }
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    stars = Array.from({ length: Math.round((W * H) / 11000) }, () => [rnd(0, W), rnd(0, H), rnd(.5, 1.8), rnd(0, TAU)]);
    city = [];
    for (let x = -10; x < W; ) { const w = rnd(44, 100); city.push([x, w, rnd(50, Math.min(190, H * .22)), Math.floor(rnd(0, 997))]); x += w + 3; }
    draw();
  }

  /* ---------- traços básicos ---------- */
  function shape(pts, fill, lw = 3) {
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
  }
  function limb(pts, color, w) { // braço ou perna com contorno de quadrinho
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = INK; g.lineWidth = w + 6; g.stroke();
    g.strokeStyle = color; g.lineWidth = w; g.stroke();
  }
  function ball(x, y, r, fill, lw = 3) {
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill();
    if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  }
  function glow(x, y, r, color) {
    const k = g.createRadialGradient(x, y, 0, x, y, r);
    k.addColorStop(0, "#fff"); k.addColorStop(.3, color); k.addColorStop(1, "transparent");
    g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function cape(x, y, len, color, phase) {
    const top = [], bottom = [];
    for (let i = 0; i <= 8; i++) {
      const p = i / 8, wave = Math.sin(t * 6 - p * 6 + phase) * 13 * p;
      top.push([x - len * p, y - 8 * p + wave]);
      bottom.unshift([x - len * p * .92, y + 10 + 48 * p + wave * 1.3]);
    }
    shape([...top, ...bottom], color);
  }

  /* ---------- heróis originais (desenhados olhando para a direita) ---------- */
  function cometa() { // voadora de capa
    cape(24, -10, 150, A, 0);
    limb([[-25, 6], [-62, 14], [-100, 10]], "#26325f", 15);
    limb([[-22, 14], [-55, 32], [-88, 40]], "#31407a", 15);
    limb([[-100, 10], [-116, 8]], B, 16); limb([[-88, 40], [-103, 44]], B, 16);
    limb([[-26, 9], [30, -4]], "#31407a", 30);
    limb([[24, -6], [58, -4], [96, -20]], "#31407a", 13); ball(99, -21, 9, B);
    limb([[18, 4], [4, 24], [26, 30]], "#26325f", 12); ball(29, 31, 8, B);
    ball(48, -24, 16, "#c98d6b");
    shape([[33, -29], [46, -44], [64, -34], [52, -33], [40, -20], [14, -16], [28, -30]], "#241632");
    shape([[45, -29], [65, -29], [62, -20], [47, -21]], B, 2);
    shape([[8, -9], [20, 1], [8, 11], [-3, 1]], B, 2);
  }
  function propulsor() { // robô com jatos
    const f = 1 + Math.sin(t * 30) * .15;
    [[-30, 56], [10, 62]].forEach(([x, y]) => {
      shape([[x - 9, y], [x + 9, y], [x - 12, y + 48 * f]], B, 0.1); glow(x, y + 4, 15, B);
    });
    limb([[-8, 18], [-26, 34], [-30, 52]], "#8f9bb3", 17);
    limb([[8, 18], [20, 40], [10, 58]], "#aab6cc", 17);
    limb([[-18, -18], [-48, -2], [-56, 22]], "#8f9bb3", 14); ball(-56, 24, 10, A);
    shape([[-30, -34], [28, -34], [18, 24], [-18, 24]], "#c3ccdd");
    shape([[-30, -34], [28, -34], [14, -18], [-16, -18]], A);
    limb([[24, -22], [52, -30], [74, -56]], "#aab6cc", 14); ball(76, -58, 11, A); glow(84, -68, 17, B);
    shape([[-17, -68], [15, -70], [22, -50], [10, -37], [-13, -37], [-22, -52]], "#c3ccdd");
    shape([[-12, -58], [17, -59], [13, -49], [-9, -49]], "#0b1020", 2);
    limb([[-7, -54], [11, -54]], B, 2);
    limb([[-2, -70], [-8, -86]], "#aab6cc", 3); ball(-8, -88, 5, A);
    glow(-1, -2, 15 + Math.sin(t * 4) * 3, B);
  }
  function arcana() { // maga com orbe
    const w = Math.sin(t * 3) * 7;
    cape(-4, -30, 82, B, 2);
    shape([[-20, -26], [18, -26], [36 + w, 62], [12, 52], [0, 70 + w], [-18, 52], [-44 - w, 64]], "#3b1d66");
    shape([[-17, 6], [17, 6], [19, 15], [-19, 15]], A, 2);
    limb([[-14, -18], [-40, -8], [-54, -30]], "#52298c", 12); ball(-55, -34, 7, "#8d5a43");
    limb([[14, -18], [42, -12], [60, -30]], "#52298c", 12); ball(61, -33, 7, "#8d5a43");
    ball(0, -46, 16, "#8d5a43");
    shape([[-24, -42], [-19, -64], [2, -76], [23, -61], [24, -40], [13, -55], [-12, -55]], "#52298c");
    limb([[3, -47], [8, -47]], "#fff", 3);
    const ox = 78, oy = -52 + w;
    glow(ox, oy, 28, A);
    g.strokeStyle = B; g.lineWidth = 2;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(ox, oy, 32, 10, t * 1.4 + (i * Math.PI) / 3, 0, TAU); g.stroke(); }
  }
  function foguete() { // controle-foguete, mascote do logo
    const f = 1 + Math.sin(t * 26) * .2;
    shape([[-44, -10], [-44 - 55 * f, 0], [-44, 10]], B, 0.1); glow(-48, 0, 17, B);
    shape([[-24, -16], [-48, -36], [-4, -20]], A); shape([[-24, 16], [-48, 36], [-4, 20]], A);
    g.beginPath(); g.moveTo(-44, -19); g.quadraticCurveTo(25, -34, 62, 0); g.quadraticCurveTo(25, 34, -44, 19); g.closePath();
    g.fillStyle = A; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    limb([[-24, 0], [-4, 0]], B, 6); limb([[-14, -10], [-14, 10]], B, 6);
    [[16, -8], [26, 1], [16, 10], [6, 1]].forEach(([x, y]) => ball(x, y, 4, B, 2));
  }
  function vigia() { // silhueta no topo do prédio
    cape(2, -52, 70, A, 4);
    limb([[-5, -18], [-13, 0]], "#0d1224", 10); limb([[5, -18], [16, 0]], "#0d1224", 10);
    shape([[-17, -54], [17, -54], [8, -16], [-8, -16]], "#151c36");
    limb([[-14, -48], [-24, -32], [-9, -24]], "#151c36", 8); limb([[14, -48], [24, -32], [9, -24]], "#151c36", 8);
    ball(0, -66, 11, "#151c36"); limb([[1, -67], [8, -67]], B, 3);
  }

  function place(fn, x, y, s, rot, alpha, flip) {
    g.save(); g.globalAlpha = alpha; g.translate(x, y); g.scale(flip ? -s : s, s); g.rotate(rot); fn(); g.restore();
  }
  // herói que cruza a tela e volta pelo outro lado
  function fly(fn, speed, offset, yFrac, s, alpha, dir, tilt) {
    const span = W + 440, p = (((t * speed + offset * span) % span) + span) % span;
    const x = dir > 0 ? p - 220 : W + 220 - p;
    const y = H * yFrac + Math.sin(t * 1.3 + offset * 9) * 24;
    g.save(); g.globalAlpha = alpha * .35; g.strokeStyle = B; g.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      const sx = x - dir * (150 + Math.abs(i) * 18) * s, sy = y + i * 17 * s;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - dir * (60 + ((t * 90 + i * 31) % 55)), sy); g.stroke();
    }
    g.restore();
    place(fn, x, y, s, tilt, alpha, dir < 0);
  }

  /* ---------- cenário ---------- */
  function backdrop() {
    g.save(); g.translate(W * .84, H * .2); g.rotate(t * .035);
    g.fillStyle = A; g.globalAlpha = .055;
    const R = Math.max(W, H);
    for (let i = 0; i < 18; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, (i * TAU) / 18, ((i + .45) * TAU) / 18); g.fill(); }
    g.restore();
    // retícula de impressão nos cantos
    g.fillStyle = A; g.globalAlpha = .2;
    [[0, H * .34], [W, H * .72]].forEach(([cx, cy]) => {
      for (let x = -260; x <= 260; x += 15) for (let y = -260; y <= 260; y += 15) {
        const r = 4.2 * (1 - Math.hypot(x, y) / 260);
        if (r > .5) { g.beginPath(); g.arc(cx + x, cy + y, r, 0, TAU); g.fill(); }
      }
    });
    g.fillStyle = "#fff";
    stars.forEach(([x, y, r, p]) => { g.globalAlpha = .25 + .35 * Math.abs(Math.sin(t * .8 + p)); g.fillRect(x, y, r, r); });
    // planeta com anel
    g.save(); g.translate(W * .1, H * .22 + Math.sin(t * .5) * 8); g.globalAlpha = .55;
    const pr = Math.max(30, Math.min(66, W * .045));
    const ring = (from, to) => { g.beginPath(); g.ellipse(0, 0, pr * 1.8, pr * .48, -.3, from, to); g.strokeStyle = B; g.lineWidth = 5; g.stroke(); };
    ring(Math.PI, TAU);
    const k = g.createRadialGradient(-pr * .4, -pr * .4, 4, 0, 0, pr);
    k.addColorStop(0, A); k.addColorStop(1, "#14070d"); ball(0, 0, pr, k);
    ring(0, Math.PI); g.restore();
  }
  function skyline() {
    g.globalAlpha = .85;
    city.forEach(([x, w, h, seed]) => {
      g.fillStyle = "#0a0e1a"; g.fillRect(x, H - h, w, h);
      g.fillStyle = A; g.fillRect(x, H - h, w, 2);
      g.fillStyle = B;
      for (let i = 0, y = H - h + 12; y < H - 8; y += 16) for (let wx = x + 8; wx < x + w - 10; wx += 15, i++) {
        if ((seed + i * 7) % 11 < 2) { g.globalAlpha = .45; g.fillRect(wx, y, 5, 7); }
      }
      g.globalAlpha = .85;
    });
    const roof = city.find(([x]) => x > W * .07) || city[0];
    if (roof) place(vigia, roof[0] + roof[1] / 2, H - roof[2], .95, 0, .95);
  }
  const WORDS = ["POW!", "ZAP!", "BOOM!", "KRAK!", "VUSH!", "GG!"];
  function onomatopoeia(dt) {
    nextPop -= dt;
    if (nextPop <= 0) {
      const left = Math.random() < .5;
      pops.push({ x: W * (left ? rnd(.07, .22) : rnd(.78, .93)), y: rnd(H * .28, H * .75), w: WORDS[Math.floor(rnd(0, WORDS.length))], r: rnd(-.25, .25), age: 0 });
      nextPop = rnd(2.2, 4.5);
    }
    pops = pops.filter((p) => (p.age += dt) < 2);
    pops.forEach((p) => {
      const s = Math.min(1, p.age * 6) * (1 + Math.max(0, .25 - Math.abs(p.age - .18)));
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(s, s); g.globalAlpha = .6 * Math.min(1, (2 - p.age) * 2);
      shape(Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 48 : 76; return [Math.cos((i * TAU) / 24) * r * 1.25, Math.sin((i * TAU) / 24) * r * .75]; }), A, 4);
      g.font = "40px 'Bebas Neue', Impact, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 7; g.strokeStyle = INK; g.strokeText(p.w, 0, 2); g.fillStyle = B; g.fillText(p.w, 0, 2);
      g.restore();
    });
  }

  function draw(dt = 0) {
    g.clearRect(0, 0, W, H); g.lineCap = "round"; g.lineJoin = "round";
    backdrop();
    const s = Math.max(.55, Math.min(1.15, W / 1500));
    fly(foguete, 120, .15, .12, s * .75, .75, -1, .1);
    onomatopoeia(dt);
    skyline();
    fly(cometa, 85, .78, .42, s * 1.1, .8, 1, -.08);
    // nas laterais, onde o conteúdo não cobre
    place(propulsor, W * .93, H * .52 + Math.sin(t * 1.1) * 26, s, Math.sin(t * .7) * .05, .8, true);
    place(arcana, W * .07, H * .62 + Math.sin(t * .9 + 2) * 22, s, 0, .8, false);
    g.globalAlpha = 1;
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 32) return; // ~30 quadros por segundo para poupar bateria
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; draw(dt);
  }
  const run = () => { cancelAnimationFrame(raf); if (!paused && !document.hidden) raf = requestAnimationFrame(loop); };

  // retratos dos mascotes usados nos cartões e telas vazias: [centro x, centro y, largura, altura]
  const ART = { cometa: [cometa, -20, -2, 275, 120], propulsor: [propulsor, 14, 8, 180, 215], arcana: [arcana, 28, -4, 175, 165], foguete: [foguete, -20, 0, 180, 85], vigia: [vigia, -22, -38, 120, 100] };
  window.OG_MASCOTES = {
    draw(canvas, id) {
      const [fn, cx, cy, w, h] = ART[id] || ART.foguete, main = g;
      g = canvas.getContext("2d"); colors();
      g.clearRect(0, 0, canvas.width, canvas.height); g.save(); g.lineCap = "round"; g.lineJoin = "round";
      const s = Math.min(canvas.width / w, canvas.height / h) * .95;
      g.translate(canvas.width / 2, canvas.height / 2); g.scale(s, s); g.translate(-cx, -cy); fn(); g.restore();
      g = main;
    },
  };

  function init() {
    document.body.prepend(cv);
    t = 6; nextPop = .5; colors(); resize(); run();
    addEventListener("resize", resize);
    document.addEventListener("visibilitychange", run);
    new MutationObserver(() => { colors(); draw(); }).observe(document.body, { attributes: true, attributeFilter: ["data-hero"] });
    const btn = document.createElement("button");
    btn.type = "button"; btn.id = "ogFundoBtn";
    const label = () => {
      btn.innerHTML = paused ? "▶<span> Animar fundo</span>" : "⏸<span> Pausar fundo</span>";
      btn.setAttribute("aria-label", paused ? "Animar fundo" : "Pausar fundo");
    };
    btn.onclick = () => { paused = !paused; localStorage.setItem("og_fundo_pausado", paused ? "1" : "0"); label(); run(); };
    label(); document.body.appendChild(btn);
  }
  document.addEventListener("DOMContentLoaded", init);
})();
