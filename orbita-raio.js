/* Órbita Geek — energia: raios em volta da aba ou do botão sob o mouse (ou focado pelo teclado) */
(() => {
  // para dar o efeito a outro elemento, acrescente a classe "raio" nele ou inclua o seletor aqui
  const ALVOS = "button, .btn, [role=button], [role=tab], #social a, .buy a, a.search-result, input[type=submit], .raio";
  const MARGEM = 14;       // espaço para os raios em volta do elemento
  const TROCA = 70;        // a cada quantos ms o raio muda de forma
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)");

  const tela = document.createElement("canvas");
  tela.id = "ogRaio";
  tela.setAttribute("aria-hidden", "true");
  tela.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:2147483000;display:none";
  const g = tela.getContext("2d");

  let alvo = null, quadro = 0, ultimaTroca = 0, forma = null, fim = 0, cores = ["#38bdf8", "#f5b301"];

  const acaso = (n) => (Math.random() - 0.5) * 2 * n;

  // ponto da borda arredondada (com a direção para fora) a uma distância d do começo
  function naBorda(d, w, h, r) {
    const retoX = w - 2 * r, retoY = h - 2 * r, arco = (Math.PI / 2) * r;
    const trechos = [
      [retoX, (t) => [r + t, 0, 0, -1]], [arco, (t) => canto(w - r, r, -Math.PI / 2 + t / r)],
      [retoY, (t) => [w, r + t, 1, 0]], [arco, (t) => canto(w - r, h - r, t / r)],
      [retoX, (t) => [w - r - t, h, 0, 1]], [arco, (t) => canto(r, h - r, Math.PI / 2 + t / r)],
      [retoY, (t) => [0, h - r - t, -1, 0]], [arco, (t) => canto(r, r, Math.PI + t / r)],
    ];
    function canto(cx, cy, a) { return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }
    for (const [tam, f] of trechos) { if (d <= tam) return f(d); d -= tam; }
    return [r, 0, 0, -1];
  }

  function gerar(w, h, r) {
    const volta = 2 * (w - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r;
    const passos = Math.max(16, Math.round(volta / 9));
    const fio = (amplitude) => {
      const pontos = [];
      for (let i = 0; i <= passos; i++) {
        const [x, y, nx, ny] = naBorda((volta * i) / passos, w, h, r);
        const k = i === 0 || i === passos ? 0 : 2 + acaso(amplitude);
        pontos.push([x + nx * k + acaso(1.4), y + ny * k + acaso(1.4)]);
      }
      return pontos;
    };
    const faiscas = Array.from({ length: 3 + Math.floor(Math.random() * 3) }, () => {
      let [x, y, nx, ny] = naBorda(Math.random() * volta, w, h, r);
      const pontos = [[x, y]];
      for (let i = 0; i < 3; i++) { x += nx * 4 + acaso(4); y += ny * 4 + acaso(4); pontos.push([x, y]); }
      return pontos;
    });
    return { w, h, r, fios: [fio(4.5), fio(2.5)], faiscas };
  }

  function traco(pontos, cor, largura, brilho, alfa) {
    g.beginPath();
    pontos.forEach(([x, y], i) => (i ? g.lineTo(x + MARGEM, y + MARGEM) : g.moveTo(x + MARGEM, y + MARGEM)));
    g.strokeStyle = cor; g.lineWidth = largura; g.shadowColor = cor; g.shadowBlur = brilho; g.globalAlpha = alfa;
    g.stroke();
  }

  function desenhar(agora) {
    if (!alvo) return;
    const caixa = alvo.getBoundingClientRect();
    if (!alvo.isConnected || alvo.disabled || caixa.width < 4 || caixa.height < 4 || (fim && agora > fim)) return parar();
    const w = Math.round(caixa.width), h = Math.round(caixa.height);
    const mudouTamanho = !forma || forma.w !== w || forma.h !== h;
    const trocar = mudouTamanho || (!calmo.matches && agora - ultimaTroca > TROCA);
    // o canvas tem só o tamanho do botão: leve mesmo em telas grandes
    tela.style.transform = `translate(${caixa.left - MARGEM}px, ${caixa.top - MARGEM}px)`;
    if (trocar) {
      ultimaTroca = agora;
      const escala = Math.min(2, window.devicePixelRatio || 1), cw = w + 2 * MARGEM, ch = h + 2 * MARGEM;
      if (mudouTamanho) {
        tela.width = Math.round(cw * escala); tela.height = Math.round(ch * escala);
        tela.style.width = `${cw}px`; tela.style.height = `${ch}px`;
      }
      const raio = Math.max(2, Math.min(parseFloat(getComputedStyle(alvo).borderTopLeftRadius) || 0, w / 2 - 1, h / 2 - 1));
      forma = gerar(w, h, raio);
      g.setTransform(escala, 0, 0, escala, 0, 0);
      g.clearRect(0, 0, cw, ch);
      g.lineJoin = "round"; g.lineCap = "round"; g.globalCompositeOperation = "lighter";
      const [a, b] = cores;
      traco(forma.fios[0], a, 3.0, 16, 0.9);
      traco(forma.fios[1], b, 1.8, 10, 0.85);
      traco(forma.fios[0], "#ffffff", 1.0, 5, 0.98);
      if (!calmo.matches) forma.faiscas.forEach((f, i) => traco(f, i % 2 ? b : "#ffffff", 1.1, 8, 0.9));
    }
    quadro = requestAnimationFrame(desenhar);
  }

  function ligar(el, duracao = 0) {
    if (el === alvo && !duracao && !fim) return;
    parar();
    if (!el || el.disabled) return;
    alvo = el; fim = duracao ? performance.now() + duracao : 0;
    const estilo = getComputedStyle(document.body);
    cores = [estilo.getPropertyValue("--a").trim() || cores[0], estilo.getPropertyValue("--a2").trim() || cores[1]];
    if (!tela.isConnected) document.body.appendChild(tela);
    tela.style.display = "block";
    quadro = requestAnimationFrame(desenhar);
  }
  function parar() {
    cancelAnimationFrame(quadro); alvo = null; forma = null; fim = 0;
    tela.style.display = "none";
  }

  const doAlvo = (n) => (n instanceof Element ? n.closest(ALVOS) : null);
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const el = doAlvo(e.target);
    if (el) ligar(el); else if (alvo) parar();
  }, { passive: true });
  document.addEventListener("pointerout", (e) => { if (e.pointerType !== "touch" && !e.relatedTarget) parar(); }, { passive: true });
  // no celular não existe "passar o mouse": o toque dá um choque rápido
  document.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") { const el = doAlvo(e.target); if (el) ligar(el, 450); } }, { passive: true });
  document.addEventListener("focusin", (e) => { const el = doAlvo(e.target); if (el && el.matches(":focus-visible")) ligar(el); });
  document.addEventListener("focusout", (e) => { if (alvo && doAlvo(e.target) === alvo && !alvo.matches(":hover")) parar(); });
  document.addEventListener("visibilitychange", () => document.hidden && parar());
  window.addEventListener("blur", parar);
})();
