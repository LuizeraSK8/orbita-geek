/* Órbita Geek — Monte seu PC: catálogo (pecas.js), checagens de compatibilidade e lista de compras */
(() => {
  const P = window.OG_PECAS;
  const ORDEM = [
    ["cpu", "Processador (CPU)"], ["mobo", "Placa-mãe"], ["ram", "Memória RAM"], ["gpu", "Placa de vídeo (GPU)"],
    ["cooler", "Cooler"], ["storage", "Armazenamento principal"], ["extra", "Disco extra (opcional)"], ["case", "Gabinete"], ["psu", "Fonte (PSU)"],
  ];
  const START = { cpu: "r5600", mobo: "b550m", ram: "d4-16", gpu: "rtx5060", cooler: "box", storage: "nv1", extra: "none", case: "mid", psu: "p550" };
  const PRESETS = {
    sem_gpu: ["Sem placa de vídeo", "Ryzen 5 5600G · jogos leves", { cpu: "r5600g", gpu: "none", case: "matx", psu: "p450" }],
    entrada: ["Entrada 1080p", "Ryzen 5 5600 · RTX 5060", {}],
    qhd: ["Gamer 1440p", "Ryzen 5 7600 · RX 9070", { cpu: "r7600", mobo: "b650m", ram: "d5-32f", gpu: "rx9070", cooler: "t1", psu: "p750g", case: "air" }],
    ultra: ["Ultra 4K", "Ryzen 7 9800X3D · RTX 5080", { cpu: "r9800x3d", mobo: "x870", ram: "d5-32f", gpu: "rtx5080", cooler: "aio360", storage: "nv2", psu: "p1000g", case: "air" }],
    criador: ["Criador Intel", "Core Ultra 7 265K · 64GB", { cpu: "u7265k", mobo: "z890", ram: "d5-64", gpu: "rtx5070ti", cooler: "aio360", storage: "nv2", extra: "hd4", psu: "p850g", case: "air" }],
    mini: ["Mini-ITX", "Ryzen 7 7800X3D · compacto", { cpu: "r7800x3d", mobo: "b650i", ram: "d5-32f", gpu: "rtx5070", cooler: "aio240", psu: "s750", case: "itxaio" }],
  };

  const peca = (tipo, id) => P[tipo].find((p) => p.id === id) || P[tipo][0];
  const montar = (ids) => Object.fromEntries(ORDEM.map(([t]) => [t, peca(t, ids[t])]));
  const potencia = (b) => {
    const base = b.cpu.watts + b.gpu.watts + 90; // 90 W: placa-mãe, memória, discos e ventoinhas
    return Math.max(Math.ceil((base * 1.25) / 50) * 50, b.gpu.fonteMin, 400);
  };
  const cabeNoGabinete = (b, g) => g.placas.includes(b.mobo.formato) && b.gpu.mm <= g.gpuMax &&
    (b.cooler.radiador ? b.cooler.radiador <= g.radMax : b.cooler.altura <= g.coolerMax);
  const fonteEncaixa = (f, g) => f.formato === "SFX" || g.fonte === "ATX";

  // regra usada pelo filtro "mostrar só o que encaixa"
  const SERVE = {
    mobo: (p, b) => p.socket === b.cpu.socket,
    ram: (p, b) => p.ddr === b.mobo.ddr,
    cooler: (p, b) => (p.id !== "box" || b.cpu.box) && p.capacidade >= b.cpu.watts * 0.65,
    case: (p, b) => cabeNoGabinete(b, p),
    psu: (p, b) => p.watts >= potencia(b) && fonteEncaixa(p, b.case),
  };
  // troca o que deixou de encaixar, na ordem de dependência
  function ajustar(ids, mudou) {
    const trocadas = [];
    ["mobo", "ram", "cooler", "case", "psu"].forEach((t) => {
      const b = montar(ids);
      if (t === mudou || SERVE[t](b[t], b)) return;
      const op = P[t].filter((p) => SERVE[t](p, b)).sort((x, y) => x.preco - y.preco)[0];
      if (op) { ids[t] = op.id; trocadas.push(ORDEM.find((o) => o[0] === t)[1]); }
    });
    return trocadas;
  }

  function checar(ids) {
    const b = montar(ids), { cpu, mobo, ram, gpu, cooler, storage, psu } = b, g = b.case, w = potencia(b);
    const lista = [], add = (nivel, texto) => lista.push({ nivel, texto });
    const sn = (ok, bom, ruim) => add(ok ? "ok" : "bad", ok ? bom : ruim);
    sn(cpu.socket === mobo.socket, `Socket compatível (${cpu.socket})`, `Socket incompatível: processador ${cpu.socket}, placa ${mobo.socket}`);
    sn(mobo.ddr === ram.ddr, `Memória ${ram.ddr} compatível`, `Memória ${ram.ddr} não encaixa em placa ${mobo.ddr}`);
    if (gpu.id !== "none") add("ok", "Saída de vídeo pela placa de vídeo");
    else if (!cpu.video) add("bad", "Sem imagem: este processador não tem vídeo integrado. Escolha uma placa de vídeo.");
    else add(cpu.video === 2 ? "ok" : "warn", cpu.video === 2 ? "Vídeo integrado para jogos leves" : "Vídeo integrado básico: serve para trabalho e estudo, não para jogos pesados");
    if (cooler.id === "box" && !cpu.box) add("bad", "Este processador não vem com cooler. Escolha um.");
    else if (cooler.capacidade < cpu.watts * 0.65) add("bad", `Cooler fraco para um processador que pode puxar ${cpu.watts}W`);
    else if (cooler.capacidade < cpu.watts) add("warn", `Cooler no limite: o processador pode puxar ${cpu.watts}W e perder desempenho por calor`);
    else add("ok", "Cooler adequado ao processador");
    sn(g.placas.includes(mobo.formato), `Placa ${mobo.formato} cabe no gabinete`, `Placa ${mobo.formato} não cabe neste gabinete`);
    if (gpu.id !== "none") sn(gpu.mm <= g.gpuMax, `Placa de vídeo cabe (cerca de ${gpu.mm}mm; limite ${g.gpuMax}mm)`, `Placa de vídeo longa demais: cerca de ${gpu.mm}mm, limite ${g.gpuMax}mm`);
    if (cooler.radiador) sn(cooler.radiador <= g.radMax, `Radiador de ${cooler.radiador}mm cabe`, `Gabinete não comporta radiador de ${cooler.radiador}mm`);
    else sn(cooler.altura <= g.coolerMax, "Altura do cooler cabe no gabinete", `Cooler alto demais: ${cooler.altura}mm, limite ${g.coolerMax}mm`);
    sn(fonteEncaixa(psu, g), psu.formato === "SFX" && g.fonte === "ATX" ? "Fonte SFX (confira o suporte adaptador)" : `Fonte ${psu.formato} compatível com o gabinete`, "Este gabinete pede fonte SFX");
    sn(psu.watts >= w, `Fonte de ${psu.watts}W (sugerido: ${w}W ou mais)`, `Fonte de ${psu.watts}W é pouco; sugerido: ${w}W ou mais`);

    // avisos que não impedem o PC de funcionar, mas merecem atenção
    if (gpu.marca === "NVIDIA" && gpu.watts >= 300 && !psu.atx3) add("warn", "Prefira fonte ATX 3.1 com cabo 12V-2x6 para esta placa de vídeo");
    if (mobo.entrada && cpu.watts > 140) add("warn", "Placa-mãe de entrada para um processador de alto consumo: pode limitar o desempenho");
    const biosNova = (cpu.socket === "AM5" && /^Ryzen \d [89]/.test(cpu.nome) && /^(a620|b650)/.test(mobo.id)) ||
      (cpu.socket === "AM4" && /^(a520|b450)/.test(mobo.id)) || (cpu.socket === "LGA1700" && /-1[34]\d{3}/.test(cpu.nome));
    if (biosNova && cpu.socket === mobo.socket) add("warn", "Confirme se a BIOS da placa-mãe reconhece este processador (pode precisar atualizar)");
    if (ram.pentes === 1) add("warn", "Um pente só: dois pentes (canal duplo) rendem melhor");
    if (ram.gb < 16) add("warn", "8GB é pouco para jogos atuais");
    if (storage.hd) add("warn", "Sem SSD o PC fica lento; use um SSD como disco principal");
    return { b, lista, watts: w };
  }
  window.OG_PC = { checar, ajustar, montar, START, PRESETS, SERVE };

  /* ---------- TELA ---------- */
  const $ = (id) => document.getElementById(id);
  const money = (v) => `R$ ${v.toLocaleString("pt-BR")}`;
  function iniciar() {
    if (!P || !$("steps")) return;
    const { esc, mission, reward, toast, state, persist } = window.OG;
    const ids = { ...START };
    const grupo = (t, p) => ({ cpu: p.socket, mobo: p.socket, ram: p.ddr, gpu: p.id === "none" ? "" : p.marca, psu: `Formato ${p.formato}` }[t] || "");

    $("presets").innerHTML = Object.entries(PRESETS).map(([k, [t, d]]) => `<button type="button" class="preset" data-preset="${k}"><b>${t}</b><small>${d}</small></button>`).join("");
    $("steps").innerHTML = ORDEM.map(([t, rotulo], i) => `<div class="step set"><label for="sel-${t}"><span class="num">${String(i + 1).padStart(2, "0")}</span>${rotulo}<small id="qtd-${t}"></small></label><select id="sel-${t}" data-part="${t}"></select></div>`).join("");

    function opcoes() {
      const b = montar(ids), filtro = $("onlyFit").checked;
      ORDEM.forEach(([t]) => {
        const lista = P[t].filter((p) => !filtro || !SERVE[t] || SERVE[t](p, b) || p.id === ids[t]);
        const grupos = new Map();
        lista.forEach((p) => { const k = grupo(t, p); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(p); });
        const opt = (p) => `<option value="${esc(p.id)}" ${p.id === ids[t] ? "selected" : ""}>${esc(p.nome)}${p.formato && t === "mobo" ? ` · ${esc(p.formato)}` : ""}${p.preco ? ` — ${money(p.preco)}` : ""}</option>`;
        $(`sel-${t}`).innerHTML = [...grupos].map(([k, ps]) => (k ? `<optgroup label="${esc(k)}">${ps.map(opt).join("")}</optgroup>` : ps.map(opt).join(""))).join("");
        $(`qtd-${t}`).textContent = lista.length === P[t].length ? `${lista.length} opções` : `${lista.length} de ${P[t].length}`;
      });
    }

    function render() {
      opcoes();
      const { b, lista, watts } = checar(ids);
      const ruins = lista.filter((c) => c.nivel === "bad").length, avisos = lista.filter((c) => c.nivel === "warn").length;
      const pct = Math.round(((lista.length - ruins) / lista.length) * 100);
      $("pct").textContent = `${pct}%`; $("ring").style.setProperty("--p", pct);
      $("status").textContent = ruins ? "ATENÇÃO NA BUILD" : avisos ? "ENCAIXA, COM AVISOS" : "TUDO CONFERIDO";
      $("status").className = `status ${ruins ? "bad" : "ok"}`;
      const total = ORDEM.reduce((s, [t]) => s + b[t].preco, 0);
      $("total").textContent = money(total); $("watts").textContent = `${watts}W`;
      const meta = Number($("budget").value) || 0;
      $("budgetMsg").textContent = !meta ? "" : total <= meta ? `Dentro do orçamento: sobram ${money(meta - total)}.` : `Passou do orçamento em ${money(total - meta)}.`;
      $("budgetMsg").className = `fmsg ${total <= meta ? "ok" : "bad"}`;
      const icone = { ok: "check", warn: "bolt", bad: "x" };
      const peso = { bad: 0, warn: 1, ok: 2 };
      $("checks").innerHTML = [...lista].sort((a, c) => peso[a.nivel] - peso[c.nivel])
        .map((c) => `<li class="${c.nivel}"><svg class="i"><use href="#i-${icone[c.nivel]}"/></svg><span>${esc(c.texto)}</span></li>`).join("");
      perfil(b);
      $("buyList").innerHTML = ORDEM.filter(([t]) => b[t].preco).map(([t, rotulo]) => {
        const nome = b[t].nome;
        return `<li><span>${esc(nome)}</span><a href="https://www.google.com/search?q=${encodeURIComponent(`${rotulo.replace(/\s*\(.*\)/, "")} ${nome} preço`)}" target="_blank" rel="noopener noreferrer">Buscar</a></li>`;
      }).join("");
      $("priceNote").textContent = P.precosRevisadosEm ? `Preços de referência revisados em ${window.OG.fmtDate(P.precosRevisadosEm, { dateStyle: "long" })}.` : "Preços são estimativas de referência, sem consulta a lojas. Confira antes de comprar.";
    }

    // classe de resolução indicada; não prevê FPS, que muda conforme o jogo e a configuração
    function perfil(b) {
      const faixa = b.gpu.faixa, res = $("resSel").value;
      const notas = { 1080: [0, 1, 2, 2, 2, 2], 1440: [0, 0, 1, 2, 2, 2], "4k": [0, 0, 0, 1, 1, 2] }[res];
      const nota = notas[faixa] ?? 0;
      const texto = b.gpu.id === "none"
        ? (b.cpu.video === 2 ? "Jogos leves e antigos, com gráficos reduzidos." : "Sem placa de vídeo dedicada: não indicado para jogos.")
        : ["Abaixo do ideal: espere reduzir bastante os gráficos.", "Dá para jogar ajustando gráficos ou usando upscaling.", "Classe indicada para esta resolução."][nota];
      $("fps").innerHTML = `<li><span>Placa de vídeo</span><span class="bar"><i style="width:${faixa * 20}%"></i></span><b>${faixa}/5</b></li>`;
      $("bott").textContent = `${texto} Classificação geral da Órbita, não é teste de desempenho: confira análises dos jogos que você quer.`;
    }

    $("steps").addEventListener("change", (e) => {
      const t = e.target.dataset.part; if (!t) return;
      ids[t] = e.target.value;
      if ($("onlyFit").checked) { const trocadas = ajustar(ids, t); if (trocadas.length) toast(`Ajustei para encaixar: ${trocadas.join(", ")}`, "warn"); }
      render(); mission("pc");
    });
    $("presets").addEventListener("click", (e) => { const k = e.target.closest("[data-preset]")?.dataset.preset; if (k) { Object.assign(ids, START, PRESETS[k][2]); render(); } });
    $("onlyFit").addEventListener("change", () => { if ($("onlyFit").checked) ajustar(ids); render(); });
    $("budget").addEventListener("input", render);
    $("resSel").addEventListener("change", render);
    $("clearB").addEventListener("click", () => { Object.assign(ids, START); render(); });
    $("saveB").addEventListener("click", () => {
      const b = montar(ids);
      state.builds.push({ name: `${b.cpu.nome} + ${b.gpu.id === "none" ? "vídeo integrado" : b.gpu.nome}`, summary: `${b.mobo.nome} · ${b.ram.nome} · ${b.storage.nome} · ${b.psu.nome}`, total: $("total").textContent });
      persist(); toast("Build salva na sua coleção"); reward(`build:${new Date().toLocaleDateString("sv")}`, 15, "Build salva");
    });
    $("copyB").addEventListener("click", () => {
      const b = montar(ids);
      const texto = ORDEM.filter(([t]) => b[t].preco).map(([t, r]) => `${r}: ${b[t].nome}`).concat(`Total estimado: ${$("total").textContent}`).join("\n");
      navigator.clipboard?.writeText(texto).then(() => toast("Lista copiada!"), () => toast("Não consegui copiar", "warn"));
    });
    render();
  }
  if (window.document?.addEventListener) document.addEventListener("DOMContentLoaded", iniciar);
})();
