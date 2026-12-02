/* Órbita Geek — núcleo do portal: rotas, conteúdo, calendário, XP, missões, perfil e busca */
(() => {
  const C = window.OG_CONTEUDO || {};
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const safeUrl = (u) => (/^(https?:\/\/|\.?\/|img\/)/i.test(u || "") ? esc(u) : "#");
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const when = (s) => new Date(s.length === 10 ? `${s}T00:00:00-03:00` : s);
  const fmtDate = (s, o = { day: "2-digit", month: "short" }) => when(s).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", ...o });
  const empty = (mascot, title, text) => `<div class="soon card pad"><canvas data-mascote="${mascot}" width="220" height="170" aria-hidden="true"></canvas><span class="tag">Em breve</span><h3>${title}</h3><p class="muted">${text}</p></div>`;
  const paintMascots = (root = document) => root.querySelectorAll("canvas[data-mascote]").forEach((c) => window.OG_MASCOTES?.draw(c, c.dataset.mascote));

  const normKey = (s = "") =>
    String(s)
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const normUrlKey = (raw = "") => {
    const v = String(raw || "").trim();
    if (!v) return "";
    try {
      const u = new URL(v, location.origin);
      u.hash = "";
      return `${u.origin}${u.pathname}`.replace(/\/+$/, "").toLowerCase();
    } catch (_) {
      return normKey(v);
    }
  };

  function uniqueNews(list) {
    const seenUrl = new Set();
    const seenTitle = new Set();
    const seenSlug = new Set();
    const out = [];

    for (const item of list || []) {
      if (!item || !item.titulo) continue;
      const uKey = normUrlKey(item.url || item.fonteUrl || "");
      const tKey = normKey(item.titulo);
      const sKey = normKey(item.slug || "");

      if ((uKey && seenUrl.has(uKey)) || (tKey && seenTitle.has(tKey)) || (sKey && seenSlug.has(sKey))) {
        continue;
      }

      if (uKey) seenUrl.add(uKey);
      if (tKey) seenTitle.add(tKey);
      if (sKey) seenSlug.add(sKey);
      out.push(item);
    }

    return out;
  }

  // remove restos das versões com dados de exemplo
  ["orbita_news_cache_v1", "orbita_msgs", "orbita_posts", "orbita_reviews_v1"].forEach((k) => localStorage.removeItem(k));

  const state = {
    nick: localStorage.getItem("orbita_nick") || "Recruta",
    nickColor: localStorage.getItem("orbita_nick_color") || "#f5b301",
    hero: localStorage.getItem("orbita_hero") || "armadura",
    xp: Number(localStorage.getItem("orbita_xp") || 0),
    missions: read("orbita_missions", {}),
    savedNews: read("orbita_saved_news", []).filter((n) => n.slug),
    watchlist: read("orbita_watchlist", []),
    builds: read("orbita_builds", []),
    quizDone: localStorage.getItem("orbita_quiz_done") || "",
  };
  if (!/^#[0-9a-f]{6}$/i.test(state.nickColor)) state.nickColor = "#f5b301";

  function save() {
    const put = (k, v) => localStorage.setItem(k, v);
    put("orbita_nick", state.nick); put("orbita_nick_color", state.nickColor); put("orbita_hero", state.hero);
    put("orbita_xp", String(state.xp)); put("orbita_missions", JSON.stringify(state.missions));
    put("orbita_saved_news", JSON.stringify(state.savedNews)); put("orbita_watchlist", JSON.stringify(state.watchlist));
    put("orbita_builds", JSON.stringify(state.builds)); put("orbita_quiz_done", state.quizDone);
  }

  /* ---------- XP ---------- */
  const RANKS = [[1200, "Lenda da Órbita"], [700, "Comandante"], [350, "Vanguardista"], [150, "Agente"], [0, "Recruta"]];
  const rank = (xp) => RANKS.find(([min]) => xp >= min)[1];
  const mascotFor = (xp) => [...(C.mascotes || [])].reverse().find((m) => xp >= m.nivel) || { id: "foguete", nome: "Joyfoguete" };

  function toast(msg, type = "xp") {
    const box = $("toasts"); if (!box) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `<svg class="i"><use href="#i-bolt"/></svg><span>${esc(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 400); }, 2800);
  }
  function addXP(amount, reason = "") {
    const before = Math.floor(state.xp / 100) + 1;
    state.xp += amount; save(); updateHUD(); renderProfileCard();
    toast(`+${amount} XP${reason ? ` · ${reason}` : ""}`);
    const level = Math.floor(state.xp / 100) + 1;
    if (level > before) toast(`Nível ${level}! Você é ${rank(state.xp)}.`, "lvl");
  }
  function reward(key, amount, reason) {
    state.missions.once = state.missions.once || {};
    if (state.missions.once[key]) return;
    state.missions.once[key] = 1; addXP(amount, reason);
  }
  function updateHUD() {
    const text = { lvl: Math.floor(state.xp / 100) + 1, rankName: rank(state.xp), xpTxt: `${state.xp % 100}/100 XP`, hello: `Bem-vindo, ${state.nick === "Recruta" ? "recruta" : state.nick}` };
    Object.entries(text).forEach(([id, v]) => $(id) && ($(id).textContent = v));
    if ($("xpFill")) $("xpFill").style.width = `${state.xp % 100}%`;
  }

  /* ---------- MISSÕES DIÁRIAS: concluídas pela ação real, renovadas todo dia ---------- */
  const MISSIONS = [
    ["noticias", "Visitar a central de notícias", 10], ["lancamentos", "Conferir os lançamentos", 10],
    ["filmes", "Abrir a sala de filmes", 10], ["pc", "Trocar uma peça no Monte seu PC", 15],
    ["quiz", "Acertar o desafio diário", 15], ["chat", "Enviar mensagem no chat", 15],
    ["voto", "Votar no duelo da semana", 15],
  ];
  function freshMissions() {
    if (state.missions.date !== dayKey()) state.missions = { date: dayKey(), done: {}, once: state.missions.once || {} };
  }
  function mission(id) {
    freshMissions();
    const m = MISSIONS.find((x) => x[0] === id);
    if (!m || state.missions.done[id]) return;
    state.missions.done[id] = true; addXP(m[2], m[1]); renderMissions();
  }
  function renderMissions() {
    freshMissions();
    const ul = $("missions"); if (!ul) return;
    ul.innerHTML = MISSIONS.map(([id, label, xp]) => {
      const ok = state.missions.done[id];
      return `<li class="${ok ? "ok" : ""}"><svg class="i"><use href="#i-${ok ? "check" : "dot"}"/></svg><span>${label}</span><b>+${xp} XP</b></li>`;
    }).join("");
    if ($("mCount")) $("mCount").textContent = `${MISSIONS.filter(([id]) => state.missions.done[id]).length}/${MISSIONS.length}`;
  }

  /* ---------- DESAFIO DIÁRIO (a primeira opção de cada lista é a correta) ---------- */
  const QUIZ = [
    ["Qual recurso usa upscaling para aumentar a taxa de quadros sem trocar a placa?", ["DLSS / FSR", "Gabinete maior", "Filtro de luz azul", "Cabo VGA"]],
    ["Qual empresa criou The Legend of Zelda?", ["Nintendo", "Sega", "Capcom", "Konami"]],
    ["Quem escreveu O Senhor dos Anéis?", ["J.R.R. Tolkien", "C.S. Lewis", "George R.R. Martin", "Terry Pratchett"]],
    ["Quem é o autor de One Piece?", ["Eiichiro Oda", "Masashi Kishimoto", "Tite Kubo", "Yoshihiro Togashi"]],
    ["Qual empresa criou o PlayStation?", ["Sony", "Microsoft", "Nintendo", "Atari"]],
    ["Quem criou Dragon Ball?", ["Akira Toriyama", "Osamu Tezuka", "Go Nagai", "Hirohiko Araki"]],
    ["Quem escreveu o romance Duna?", ["Frank Herbert", "Isaac Asimov", "Arthur C. Clarke", "Philip K. Dick"]],
    ["Em jogos, o que significa NPC?", ["Personagem não jogável", "Nível por conquista", "Novo ponto de controle", "Número de partidas"]],
    ["Qual estúdio criou Minecraft?", ["Mojang", "Valve", "Epic Games", "Ubisoft"]],
    ["Quem criou Star Wars?", ["George Lucas", "Steven Spielberg", "Ridley Scott", "James Cameron"]],
    ["Qual peça precisa ter o mesmo socket do processador?", ["Placa-mãe", "Fonte", "SSD", "Monitor"]],
    ["Quem é a autora de Fullmetal Alchemist?", ["Hiromu Arakawa", "Rumiko Takahashi", "Naoko Takeuchi", "Koyoharu Gotouge"]],
  ];
  function renderQuiz() {
    if (!$("quizQuestion")) return;
    const n = Math.floor(when(dayKey()).getTime() / 864e5);
    const [q, options] = QUIZ[n % QUIZ.length];
    const shuffled = options.map((o, i) => [o, i]).sort((a, b) => ((a[1] * 7 + n) % 5) - ((b[1] * 7 + n) % 5));
    const [doneDay, result] = state.quizDone.split(":");
    const answered = doneDay === dayKey();
    $("quizQuestion").textContent = q;
    $("quizOptions").innerHTML = shuffled.map(([o, i]) => `<button type="button" data-q="${i}" ${answered ? "disabled" : ""} class="${answered && i === 0 ? "correct" : ""}">${o}</button>`).join("");
    $("quizFeedback").textContent = answered ? `${result === "1" ? "Você acertou!" : "Não foi dessa vez."} Amanhã tem outra pergunta.` : "Você tem uma tentativa por dia.";
    $("quizOptions").onclick = (e) => {
      const b = e.target.closest("[data-q]"); if (!b || answered) return;
      const ok = b.dataset.q === "0";
      state.quizDone = `${dayKey()}:${ok ? 1 : 0}`; save(); if (ok) mission("quiz"); renderQuiz();
    };
  }

  /* ---------- NOTÍCIAS E OPINIÃO (cada matéria tem link próprio; fallback automático sem imagem) ---------- */
  const CATS = ["Todas", "Games", "Cinema", "Séries", "HQs & Mangás", "Tecnologia"];
  const byDate = (list) => [...(list || [])].sort((a, b) => when(b.data) - when(a.data));
  let autoNews = [];
  const brokenImages = new Set();
  const allNews = () => byDate(uniqueNews([...autoNews, ...(C.noticias || [])]));
  const hasValidImg = (n) => Boolean(n.imagem && !brokenImages.has(n.imagem));
  const newsHref = (n) => (n.url ? safeUrl(n.url) : `#/noticias/${esc(n.slug)}`);
  const outside = (url) => (url ? ' target="_blank" rel="noopener noreferrer"' : "");
  const ago = (s) => {
    const min = Math.max(1, Math.round((Date.now() - when(s)) / 6e4));
    return s.length === 10 || min >= 7 * 1440 ? fmtDate(s) : min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.floor(min / 60)} h` : `há ${Math.floor(min / 1440)} d`;
  };
  let redraw = 0;
  document.addEventListener("error", (e) => {
    const src = e.target?.dataset?.nimg; if (!src) return;
    brokenImages.add(src); clearTimeout(redraw); redraw = setTimeout(renderNews, 150);
  }, true);
  function setAutoNews(list) {
    autoNews = Array.isArray(list) ? uniqueNews(list) : [];
    renderNews();
    const note = $("newsStatus");
    if (note) note.textContent = autoNews.length ? `Atualização automática ligada · última notícia ${ago(autoNews[0].data)}. Cada card automático abre a matéria no site de origem.` : "";
  }
  let category = "Todas", shown = 9;
  const card = (n, section, i) => `
    <article class="ncard tilt" data-slug="${esc(n.slug)}">
      ${section === "noticias" ? `<button type="button" class="save-news ${state.savedNews.some((s) => s.slug === n.slug) ? "saved" : ""}" data-save="${esc(n.slug)}" aria-label="Salvar leitura">★</button>` : ""}
      <a href="${section === "noticias" ? newsHref(n) : `#/${section}/${esc(n.slug)}`}"${outside(n.url)} style="text-decoration:none">
        ${hasValidImg(n) ? `<img class="art" src="${safeUrl(n.imagem)}" alt="" loading="lazy" ${section === "noticias" ? `data-nimg="${esc(n.imagem)}"` : ""} style="width:100%;object-fit:cover">` : `<div class="art c${i % 5}"><span class="halftone"></span><svg class="i"><use href="#i-news"/></svg></div>`}
        <div class="pad"><div class="row"><span class="tag">${esc(n.categoria || "Opinião")}</span>${n.nota != null ? `<span class="heat">Nota ${esc(n.nota)}</span>` : `<small class="muted">${section === "noticias" ? ago(n.data) : fmtDate(n.data)}</small>`}</div>
        <h3>${esc(n.titulo)}</h3><p>${esc(n.resumo)}</p>${n.url ? `<small class="nsource">Via ${esc(n.fonte)} ↗</small>` : ""}</div>
      </a>
    </article>`;

  function renderArticle(section, slug) {
    const list = section === "noticias" ? allNews() : C.opinioes;
    const box = $(section === "noticias" ? "newsArticle" : "opArticle");
    const listBox = $(section === "noticias" ? "newsList" : "opList");
    if (!box || !listBox) return;
    const a = slug && (list || []).find((x) => x.slug === slug);
    box.hidden = !slug; listBox.hidden = Boolean(slug);
    if (!slug) return;
    const base = C.siteUrl ? `${C.siteUrl.replace(/\/+$/, "")}/${section}/${slug}.html` : `${location.origin}${location.pathname}#/${section}/${slug}`;
    box.innerHTML = !a
      ? `<p class="muted">Essa matéria não foi encontrada.</p><a class="btn s sm" href="#/${section}">Voltar</a>`
      : `<a class="btn s sm" href="#/${section}">← Voltar</a>
         <article class="card pad article"><span class="tag">${esc(a.categoria || "Opinião do Luizera")}</span><h2>${esc(a.titulo)}</h2>
         <p class="muted">${esc(a.autor || "Órbita Geek")} · ${fmtDate(a.data, { dateStyle: "long" })}${a.nota != null ? ` · Nota ${esc(a.nota)}/10` : ""}</p>
         ${hasValidImg(a) ? `<img src="${safeUrl(a.imagem)}" alt=""><small class="muted">${esc(a.credito || "")}</small>` : ""}
         ${(a.texto || []).map((p) => `<p>${esc(p)}</p>`).join("")}
         ${a.fonteUrl ? `<p><a href="${safeUrl(a.fonteUrl)}" target="_blank" rel="noopener noreferrer">Fonte: ${esc(a.fonte || a.fonteUrl)}</a></p>` : ""}
         <button type="button" class="btn sm" id="shareArt">Compartilhar</button></article>`;
    if (a) { document.title = `${a.titulo} — Órbita Geek`; $("shareArt").onclick = () => share(a.titulo, base); }
  }
  async function share(title, url) {
    if (navigator.share) return navigator.share({ title, url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); toast("Link copiado!"); } catch (_) { prompt("Copie o link:", url); }
  }

  function renderNews() {
    const all = allNews();
    if ($("nfil")) $("nfil").innerHTML = all.length ? CATS.map((c) => `<button type="button" class="chip" data-ncat="${c}" aria-pressed="${c === category}">${c}</button>`).join("") : "";
    const list = category === "Todas" ? all : all.filter((n) => n.categoria === category);
    if ($("news")) $("news").innerHTML = list.length
      ? list.slice(0, shown).map((n, i) => card(n, "noticias", i)).join("") + (list.length > shown ? `<button type="button" class="btn s" id="moreNews">Carregar mais</button>` : "")
      : empty("vigia", "A redação está se preparando", all.length ? "Ainda não há matérias nesta categoria." : "As primeiras notícias da Órbita chegam em breve.");
    const ops = byDate(uniqueNews(C.opinioes));
    const opEmpty = empty("arcana", "Opinião do Luizera", "Críticas e recomendações assinadas estreiam em breve.");
    if ($("opinions")) $("opinions").innerHTML = ops.length ? ops.map((o, i) => card(o, "opiniao", i)).join("") : opEmpty;
    if ($("homeOpinion")) $("homeOpinion").innerHTML = ops.length ? ops.slice(0, 2).map((o, i) => card(o, "opiniao", i)).join("") : opEmpty;
    if ($("homeNews")) $("homeNews").innerHTML = all.length ? all.slice(0, 4).map((n, i) => card(n, "noticias", i)).join("") : empty("vigia", "Notícias a caminho", "Enquanto isso, veja o que está chegando no calendário.");
    paintMascots();
    document.dispatchEvent(new Event("og:news"));
  }

  /* ---------- CALENDÁRIO E CONTAGENS ---------- */
  const endOf = (x) => (x.fim ? when(x.fim) : new Date(when(x.inicio).getTime() + (x.inicio.length === 10 ? 864e5 : 3 * 36e5)));
  let calType = "Tudo";
  function calendarItem(x) {
    const now = Date.now(), live = when(x.inicio) <= now && endOf(x) > now;
    return `<div class="ev"><div class="d"><b>${fmtDate(x.inicio, { day: "2-digit" })}</b><small>${fmtDate(x.inicio, { month: "short" }).replace(".", "")}</small></div>
      <div style="flex:1"><span class="tag">${esc(x.tipo)}</span>${live ? ` <span class="live">acontecendo</span>` : ""}<h3>${esc(x.titulo)}</h3><p>${esc(x.detalhe)}</p></div>
      <div class="evbtns"><button type="button" class="btn s sm" data-ics="${esc(x.id)}">+ Agenda</button><a class="btn s sm" href="${safeUrl(x.fonteUrl)}" target="_blank" rel="noopener noreferrer">Fonte</a></div></div>`;
  }
  function renderCalendar() {
    const allItems = [...(C.lancamentos || [])].sort((a, b) => when(a.inicio) - when(b.inicio));
    const upcoming = allItems.filter((x) => endOf(x) > Date.now());
    const sourceList = upcoming.length ? upcoming : allItems;
    const types = ["Tudo", ...new Set(sourceList.map((x) => x.tipo))];
    if ($("calFilters")) $("calFilters").innerHTML = types.map((t) => `<button type="button" class="chip" data-cal="${t}" aria-pressed="${t === calType}">${t}</button>`).join("");
    const list = sourceList.filter((x) => calType === "Tudo" || x.tipo === calType);
    if ($("calendar")) $("calendar").innerHTML = list.length ? list.map(calendarItem).join("") : empty("vigia", "Calendário em atualização", "Novas datas entram em breve.");
    if ($("homeCalendar")) $("homeCalendar").innerHTML = sourceList.slice(0, 3).map(calendarItem).join("");
    paintMascots($("calendar") || document);
  }
  function downloadICS(id) {
    const x = (C.lancamentos || []).find((i) => i.id === id); if (!x) return;
    const z = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const day = (s, add = 0) => new Date(Date.parse(`${s}T12:00:00Z`) + add * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
    const dates = x.inicio.length === 10 ? [`DTSTART;VALUE=DATE:${day(x.inicio)}`, `DTEND;VALUE=DATE:${day(x.inicio, 1)}`] : [`DTSTART:${z(when(x.inicio))}`, `DTEND:${z(endOf(x))}`];
    const clean = (s) => String(s).replace(/([\;,])/g, "\\$1");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Orbita Geek//PT", "BEGIN:VEVENT", `UID:${x.id}@orbitageek`, `DTSTAMP:${z(new Date())}`, ...dates, `SUMMARY:${clean(x.titulo)}`, `DESCRIPTION:${clean(x.detalhe)}`, "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${clean(x.titulo)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = `${x.id}.ics`; a.click();
  }
  function countdown(elId, id) {
    const el = $(elId), x = (C.lancamentos || []).find((i) => i.id === id); if (!el || !x) return;
    const ms = when(x.inicio) - Date.now();
    if (ms <= 0) { el.innerHTML = `<div style="min-width:180px"><b style="font-size:1.4rem">${endOf(x) > Date.now() ? "É AGORA!" : "JÁ ROLOU"}</b></div>`; return; }
    el.innerHTML = [[ms / 864e5, "dias"], [(ms % 864e5) / 36e5, "hrs"], [(ms % 36e5) / 6e4, "min"], [(ms % 6e4) / 1000, "seg"]].map(([v, l]) => `<div><b>${Math.floor(v)}</b><small>${l}</small></div>`).join("");
  }
  const tick = () => { countdown("count", "ccxp26"); countdown("countFilm", "doomsday"); };

  /* ---------- COLEÇÃO ---------- */
  function renderCollection() {
    if ($("savedNewsCount")) $("savedNewsCount").textContent = state.savedNews.length;
    if ($("watchCount")) $("watchCount").textContent = state.watchlist.length;
    if ($("buildCount")) $("buildCount").textContent = state.builds.length;
    const row = (title, sub, side) => `<div class="collection-item"><div><strong>${esc(title)}</strong><p>${esc(sub)}</p></div>${side}</div>`;
    if ($("savedNews")) $("savedNews").innerHTML = state.savedNews.map((n) => row(n.titulo, n.categoria, `<a class="btn s sm" href="${newsHref(n)}"${outside(n.url)}>Abrir</a>`)).join("") || `<p class="muted">Nenhuma leitura salva ainda.</p>`;
    if ($("savedFilms")) $("savedFilms").innerHTML = state.watchlist.map((f, i) => row(f.title, f.kind || "Watchlist", `<button type="button" class="btn s sm" data-unwatch="${i}">Remover</button>`)).join("") || `<p class="muted">Sua watchlist está vazia.</p>`;
    if ($("savedBuilds")) $("savedBuilds").innerHTML = state.builds.map((b, i) => row(b.name, b.summary, `<span class="tag">${esc(b.total)}</span><button type="button" class="btn s sm" data-delbuild="${i}">Excluir</button>`)).join("") || `<p class="muted">Nenhuma build salva ainda.</p>`;
  }
  function renderFilms() {
    const films = (C.lancamentos || []).filter((x) => x.tipo === "Filme");
    if ($("films")) $("films").innerHTML = films.map((f, i) => {
      const on = state.watchlist.some((w) => w.title === f.titulo);
      return `<article class="film ${i === 0 ? "star" : ""}"><div class="art poster c${i % 5}"><span class="halftone"></span><span class="date">${fmtDate(f.inicio)}</span><svg class="i"><use href="#i-film"/></svg></div>
        <div class="pad"><h3>${esc(f.titulo)}</h3><p>${esc(f.detalhe)}</p><button type="button" class="btn s sm w" data-watch="${esc(f.titulo)}">${on ? "Na watchlist ✓" : "Adicionar à watchlist"}</button></div></article>`;
    }).join("");
  }

  /* ---------- OFERTAS (o Monte seu PC está em orbita-pc.js) ---------- */
  function setupDeals() {
    const deals = [
      ["Placa de vídeo 16GB", "Hardware", ["Kabum", "Terabyte", "Pichau"]], ["SSD NVMe PCIe 4.0 1TB", "Armazenamento", ["Amazon", "Kabum", "Mercado Livre"]],
      ["Console de nova geração", "Consoles", ["Amazon", "Magazine Luiza", "Kabum"]], ["Action figure colecionável", "Colecionáveis", ["Mercado Livre", "Amazon"]],
    ];
    const renderDeals = () => {
      if (!$("busca") || !$("deals")) return;
      const q = $("busca").value.trim().toLowerCase();
      $("deals").innerHTML = deals.filter(([t, c]) => `${t} ${c}`.toLowerCase().includes(q)).map(([t, c, stores]) => `<article class="card pad deal"><svg class="i"><use href="#i-tag"/></svg><span class="tag">${c}</span><h3>${t}</h3><div class="stores">${stores.map((s) => `<a class="btn s sm" href="https://www.google.com/search?q=${encodeURIComponent(`${s} ${t}`)}" target="_blank" rel="noopener noreferrer">${s}</a>`).join("")}</div></article>`).join("") || `<p class="muted">Nada encontrado.</p>`;
    };
    renderDeals(); $("busca")?.addEventListener("input", renderDeals);
  }

  /* ---------- PERFIL E CARTÃO COMPARTILHÁVEL ---------- */
  const HEROES = [["armadura", "Armadura", "#e8283a", "#f5b301"], ["escudo", "Escudo", "#2f6bff", "#e8283a"], ["trovao", "Trovão", "#38bdf8", "#e2e8f0"], ["furia", "Fúria", "#22c55e", "#a855f7"], ["vibranium", "Vibranium", "#a855f7", "#cbd5e1"]];
  function setHero(id) {
    if (!HEROES.some((h) => h[0] === id)) id = "armadura";
    state.hero = id; document.body.dataset.hero = id; save();
    document.querySelectorAll("[data-hero-pick],[data-hpick]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.heroPick || b.dataset.hpick) === id)));
    renderProfileCard(); paintMascots();
  }
  function renderProfileCard() {
    const el = $("pcard"); if (!el) return;
    const m = mascotFor(state.xp);
    el.innerHTML = `<div class="pav" style="background:${state.nickColor}">${esc(state.nick.slice(0, 2).toUpperCase())}</div><div><h3 style="color:${state.nickColor}">${esc(state.nick)}</h3><p class="muted">${rank(state.xp)} · Nível ${Math.floor(state.xp / 100) + 1} · ${state.xp} XP</p><div class="badges"><span class="badge on">Traje: ${HEROES.find((h) => h[0] === state.hero)?.[1] || "Armadura"}</span><span class="badge on">Mascote: ${esc(m.nome)}</span></div></div>`;
  }
  async function heroImage() {
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"), [, suit, c1, c2] = HEROES.find((h) => h[0] === state.hero) || HEROES[0];
    await document.fonts.load("100px 'Bebas Neue'").catch(() => {});
    g.fillStyle = "#06080e"; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W / 2, 560); g.fillStyle = c1; g.globalAlpha = 0.18;
    for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1100, (i * Math.PI) / 10, (i * Math.PI) / 10 + 0.14); g.fill(); }
    g.restore();
    g.lineWidth = 18; g.strokeStyle = c2; g.strokeRect(34, 34, W - 68, H - 68);
    const logo = new Image(); logo.src = "./logo-orbita-geek.webp";
    await logo.decode().then(() => g.drawImage(logo, W / 2 - 210, 60, 420, 420), () => {});
    const m = mascotFor(state.xp), mc = document.createElement("canvas"); mc.width = 720; mc.height = 520;
    window.OG_MASCOTES?.draw(mc, m.id); g.drawImage(mc, W / 2 - 360, 450);
    const text = (t, y, size, color) => { g.font = `${size}px 'Bebas Neue', Impact, sans-serif`; g.textAlign = "center"; g.lineWidth = 10; g.strokeStyle = "#000"; g.strokeText(t, W / 2, y, W - 120); g.fillStyle = color; g.fillText(t, W / 2, y, W - 120); };
    text(state.nick.toUpperCase(), 1080, 130, state.nickColor);
    text(`${rank(state.xp)} · NÍVEL ${Math.floor(state.xp / 100) + 1} · ${state.xp} XP`, 1160, 58, "#fff");
    text(`TRAJE ${suit} · MASCOTE ${m.nome}`.toUpperCase(), 1230, 44, c2);
    return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("blob"))), "image/png"));
  }
  async function shareHeroCard(download) {
    try {
      const blob = await heroImage(), file = new File([blob], "meu-cartao-orbita-geek.png", { type: "image/png" });
      if (!download && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: "Meu cartão de herói" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    } catch (e) { if (e.name !== "AbortError") toast("Não consegui gerar a imagem. Abra o site pelo endereço publicado.", "warn"); }
  }
  function setupProfile() {
    if (!$("nick") || !$("cores") || !$("heroGrid") || !$("fNick")) return;
    $("nick").value = state.nick === "Recruta" ? "" : state.nick;
    $("cores").innerHTML = ["#f5b301", "#38bdf8", "#4ade80", "#f472b6", "#c084fc"].map((c) => `<button type="button" class="sw" style="background:${c}" data-col="${c}" aria-label="Cor ${c}" aria-pressed="${state.nickColor === c}"></button>`).join("");
    $("cores").addEventListener("click", (e) => { const b = e.target.closest("[data-col]"); if (!b) return; state.nickColor = b.dataset.col; $("cores").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); save(); renderProfileCard(); });
    $("heroGrid").innerHTML = HEROES.map(([id, name, c1, c2]) => `<button type="button" class="hcard" data-hpick="${id}" style="--c1:${c1};--c2:${c2}"><span class="emb">★</span><b>${name}</b><small>Traje</small></button>`).join("");
    document.querySelectorAll("[data-hero-pick],[data-hpick]").forEach((b) => b.addEventListener("click", () => setHero(b.dataset.heroPick || b.dataset.hpick)));
    $("fNick").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("nick").value.trim(), ok = /^[A-Za-z0-9_]{3,16}$/.test(v);
      $("nMsg").className = `fmsg ${ok ? "ok" : "bad"}`; $("nMsg").textContent = ok ? "Identidade salva!" : "Use de 3 a 16 letras, números ou _.";
      if (ok) { state.nick = v; save(); updateHUD(); renderProfileCard(); reward("identidade", 15, "Identidade criada"); }
    });
    $("cardDownload")?.addEventListener("click", () => shareHeroCard(true));
    $("cardShare")?.addEventListener("click", () => shareHeroCard(false));
    setHero(state.hero);
  }

  /* ---------- BUSCA ---------- */
  function setupSearch() {
    const modal = $("searchModal"), input = $("siteSearch"), out = $("searchResults");
    if (!modal || !input || !out) return;
    const toggle = (open) => { modal.hidden = !open; if (open) setTimeout(() => input.focus(), 40); };
    $("openSearch")?.addEventListener("click", () => toggle(true));
    $("closeSearch")?.addEventListener("click", () => toggle(false));
    modal.addEventListener("click", (e) => { if (e.target === modal || e.target.closest("a")) toggle(false); });
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); toggle(modal.hidden); }
      if (e.key === "Escape" && !modal.hidden) toggle(false);
    });
    const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    input.addEventListener("input", () => {
      const q = plain(input.value.trim());
      const index = [
        ...allNews().map((n) => [n.titulo, `Notícia · ${n.categoria}${n.url ? ` · ${n.fonte}` : ""}`, n.url || `#/noticias/${esc(n.slug)}`]),
        ...(C.opinioes || []).map((n) => [n.titulo, "Opinião do Luizera", `#/opiniao/${n.slug}`]),
        ...(C.lancamentos || []).map((x) => [x.titulo, `${x.tipo} · ${fmtDate(x.inicio)}`, x.tipo === "Filme" ? "#/filmes" : "#/lancamentos"]),
        ...[...document.querySelectorAll("#nav [data-go]")].map((b) => [b.textContent.trim(), "Página do site", `#/${b.dataset.go}`]),
      ];
      const hits = q ? index.filter(([t, s]) => plain(`${t} ${s}`).includes(q)).slice(0, 12) : [];
      out.innerHTML = hits.map(([t, s, h]) => `<a class="search-result" href="${safeUrl(h.startsWith("#") ? `./${h}` : h)}"${outside(!h.startsWith("#"))} style="text-decoration:none"><span class="sr-icon">★</span><div><strong>${esc(t)}</strong><small>${esc(s)}</small></div></a>`).join("") || `<p class="muted" style="padding:12px">${q ? "Nenhum resultado." : "Digite para pesquisar no portal."}</p>`;
    });
  }

  /* ---------- REDES, CONTATO E MÍDIA ---------- */
  function renderLinks() {
    const names = { instagram: "Instagram", discord: "Discord", youtube: "YouTube", tiktok: "TikTok" };
    const links = Object.entries(C.redes || {}).filter(([k, v]) => names[k] && /^https:\/\//.test(v));
    if ($("social")) $("social").innerHTML = links.map(([k, v]) => `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${names[k]}</a>`).join("") || "<span>Redes sociais em breve</span>";
    if (C.contato && $("social")) $("social").insertAdjacentHTML("beforeend", `<a href="mailto:${esc(C.contato)}">Contato</a>`);
    const frame = (url, title, h) => (/^https:\/\/(open\.spotify\.com\/embed|www\.youtube(-nocookie)?\.com\/embed)\//.test(url || "") ? `<div class="card pad"><h3>${title}</h3><iframe src="${esc(url)}" title="${title}" width="100%" height="${h}" style="border:0;border-radius:12px;margin-top:8px" loading="lazy" allow="encrypted-media; fullscreen; picture-in-picture"></iframe></div>` : "");
    if ($("media")) $("media").innerHTML = frame(C.podcastSpotify, "Podcast", 152) + frame(C.playlistYouTube, "Playlist", 220) || empty("cometa", "Podcast e vídeos da Órbita", "Nosso canal de áudio e vídeo está a caminho.");
    if ($("mascots")) $("mascots").innerHTML = (C.mascotes || []).map((m) => `<article class="card pad mascot tilt"><canvas data-mascote="${esc(m.id)}" width="220" height="170" role="img" aria-label="${esc(m.nome)}"></canvas><h3>${esc(m.nome)}</h3><p class="muted">${esc(m.historia)}</p><span class="tag">${m.nivel > 1 ? `A partir de ${m.nivel} XP` : "Desde o início"}</span></article>`).join("");
    paintMascots();
  }

  /* ---------- ROTAS: cada seção e matéria tem seu endereço ---------- */
  const TITLES = { inicio: "Órbita Geek — A comunidade geek reunida", noticias: "Notícias", opiniao: "Opinião do Luizera", lancamentos: "Lançamentos", filmes: "Filmes", ofertas: "Ofertas", "monte-pc": "Monte seu PC", canais: "Canais", comunidade: "Comunidade", arena: "Arena", suporte: "Suporte", "minha-colecao": "Minha coleção", perfil: "Meu perfil" };
  let current = "";
  function show(tab, slug) {
    if (!TITLES[tab]) tab = "inicio";
    const changed = tab !== current; current = tab;
    document.querySelectorAll(".tab").forEach((s) => s.classList.toggle("on", s.id === tab));
    document.querySelectorAll("nav button[data-go]").forEach((b) => (b.dataset.go === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
    $("nav")?.classList.remove("open"); $("menu")?.setAttribute("aria-expanded", "false");
    document.title = tab === "inicio" ? TITLES.inicio : `${TITLES[tab]} — Órbita Geek`;
    if (tab === "noticias" || tab === "opiniao") renderArticle(tab, slug);
    if (tab === "minha-colecao") renderCollection();
    if (["noticias", "lancamentos", "filmes"].includes(tab)) mission(tab);
    if (changed) window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent("og:tab", { detail: tab }));
  }
  function route() {
    const h = location.hash;
    const member = h.match(/^#\/?membro\/([A-Za-z0-9_]{3,16})$/);
    if (member) { show("comunidade"); document.dispatchEvent(new CustomEvent("og:member", { detail: member[1] })); return; }
    if (h && !h.startsWith("#/")) { if (!current) show("inicio"); return; }
    const [tab, slug] = h.slice(2).split("/");
    show(tab || "inicio", slug && /^[a-z0-9-]+$/i.test(slug) ? slug : "");
  }
  const go = (tab) => { const h = `#/${tab}`; if (location.hash === h) route(); else location.hash = h; };

  function setupClicks() {
    document.addEventListener("click", (e) => {
      const t = (sel) => e.target.closest(sel);
      let el;
      if ((el = t("[data-go]"))) { e.preventDefault(); go(el.dataset.go); }
      else if ((el = t("[data-ncat]"))) { category = el.dataset.ncat; shown = 9; renderNews(); }
      else if (t("#moreNews")) { shown += 9; renderNews(); }
      else if ((el = t("[data-save]"))) {
        const slug = el.dataset.save, i = state.savedNews.findIndex((n) => n.slug === slug);
        if (i >= 0) state.savedNews.splice(i, 1);
        else {
          const n = allNews().find((x) => x.slug === slug); if (!n) return;
          state.savedNews.push({ slug, titulo: n.titulo, categoria: n.categoria, ...(n.url && { url: n.url }) }); reward(`news:${slug}`, 5, "Leitura salva");
        }
        save(); renderNews();
      } else if ((el = t("[data-cal]"))) { calType = el.dataset.cal; renderCalendar(); }
      else if ((el = t("[data-ics]"))) downloadICS(el.dataset.ics);
      else if ((el = t("[data-watch]"))) {
        const title = el.dataset.watch, i = state.watchlist.findIndex((w) => w.title === title);
        if (i >= 0) state.watchlist.splice(i, 1); else { state.watchlist.push({ title, kind: "Filme" }); reward(`watch:${title}`, 5, "Watchlist"); }
        save(); renderFilms();
      } else if ((el = t("[data-unwatch]"))) { state.watchlist.splice(+el.dataset.unwatch, 1); save(); renderCollection(); renderFilms(); }
      else if ((el = t("[data-delbuild]"))) { state.builds.splice(+el.dataset.delbuild, 1); save(); renderCollection(); }
    });
    $("menu")?.addEventListener("click", () => $("menu").setAttribute("aria-expanded", String($("nav").classList.toggle("open"))));
    document.querySelectorAll(".faq button").forEach((b) => b.addEventListener("click", () => {
      const open = b.getAttribute("aria-expanded") === "true";
      b.setAttribute("aria-expanded", String(!open)); b.nextElementSibling.hidden = open;
    }));
    window.addEventListener("hashchange", route);
  }

  window.OG = { persist: save, setAutoNews, addXP, reward, mission, toast, go, esc, rank, mascotFor, paintMascots, share, fmtDate, when, state };

  document.addEventListener("DOMContentLoaded", () => {
    setupClicks(); setupProfile(); setupDeals(); setupSearch();
    updateHUD(); renderMissions(); renderQuiz(); renderNews(); renderCalendar(); renderFilms(); renderLinks();
    tick(); setInterval(tick, 1000);
    route();
    document.querySelectorAll(".rv").forEach((el) => el.classList.add("in"));
  });
})();
