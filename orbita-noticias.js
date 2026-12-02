/* Órbita Geek — Notícias automáticas + leitura completa sem duplicação e datas corretas */
(() => {
  const $ = (id) => document.getElementById(id);

  const FEEDS = [
    { name: "Omelete", cat: "Cinema", url: "https://www.omelete.com.br/rss/cinema" },
    { name: "The Enemy", cat: "Games", url: "https://www.theenemy.com.br/rss/games" },
    { name: "Jovem Nerd", cat: "Séries", url: "https://jovemnerd.com.br/feed/" },
    { name: "TecMundo", cat: "Tecnologia", url: "https://rss.tecmundo.com.br/feed" },
  ];

  const RSS2JSON_BASE = "https://api.rss2json.com/v1/api.json?rss_url=";
  const CACHE_KEY = "og_auto_news_v6";
  const CACHE_TTL = 30 * 60 * 1000;
  const MAX_ITEMS = 12;

  let activeCategory = "Todas";
  let remoteItems = [];
  let manualItems = [];
  let isFetchingFeeds = false;

  function normText(v) {
    return String(v || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function slugify(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 75) || "noticia";
  }

  function stripHtml(html) {
    if (!html) return "";
    const tmp = document.createElement("div");
    tmp.innerHTML = String(html);
    tmp.querySelectorAll("script, style, noscript").forEach((el) => el.remove());
    return (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim();
  }

  function extractParagraphs(htmlOrText) {
    if (Array.isArray(htmlOrText)) {
      return htmlOrText.map((p) => stripHtml(p)).filter(Boolean);
    }
    if (!htmlOrText) return [];
    const tmp = document.createElement("div");
    tmp.innerHTML = String(htmlOrText);
    tmp.querySelectorAll("script, style, noscript").forEach((el) => el.remove());

    const blocks = Array.from(tmp.querySelectorAll("p, h2, h3, li, blockquote"))
      .map((el) => (el.textContent || "").replace(/\s+/g, " ").trim())
      .filter((t) => t.length > 25);

    if (blocks.length) return blocks.slice(0, 8);

    const plain = (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim();
    if (!plain) return [];
    const sentences = plain.match(/[^.!?]+[.!?]+(\s|$)/g) || [plain];
    const paras = [];
    for (let i = 0; i < sentences.length; i += 2) {
      const chunk = sentences.slice(i, i + 2).join(" ").trim();
      if (chunk) paras.push(chunk);
    }
    return paras.slice(0, 6);
  }

  function extractImage(entry) {
    if (entry.imagem && typeof entry.imagem === "string") return entry.imagem;
    if (entry.enclosure && entry.enclosure.link) return entry.enclosure.link;
    if (entry.thumbnail && typeof entry.thumbnail === "string" && entry.thumbnail.startsWith("http")) {
      return entry.thumbnail;
    }
    const raw = `${entry.content || ""} ${entry.description || ""}`;
    const match = raw.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (match && match[1] && !match[1].includes("feedburner") && !match[1].includes("pixel")) {
      return match[1];
    }
    return null;
  }

  function parseDateSafe(dateInput) {
    if (!dateInput) return new Date();
    if (typeof dateInput === "number") return new Date(dateInput);

    const str = String(dateInput).trim();

    // Se já vier formatado em pt-BR como "02 de dez" ou "01 de dezembro"
    const ptMonthMap = {
      jan: 0, janeiro: 0,
      fev: 1, fevereiro: 1,
      mar: 2, marco: 2, "março": 2,
      abr: 3, abril: 3,
      mai: 4, maio: 4,
      jun: 5, junho: 5,
      jul: 6, julho: 6,
      ago: 7, agosto: 7,
      set: 8, setembro: 8,
      out: 9, outubro: 9,
      nov: 10, novembro: 10,
      dez: 11, dezembro: 11,
    };
    const ptMatch = str.toLowerCase().match(/^(\d{1,2})\s+de\s+([a-zç]+)(?:\s+de\s+(\d{4}))?$/);
    if (ptMatch) {
      const day = Number(ptMatch[1]);
      const month = ptMonthMap[ptMatch[2]];
      const year = ptMatch[3] ? Number(ptMatch[3]) : new Date().getFullYear();
      if (typeof month === "number") {
        return new Date(year, month, day, 12, 0, 0);
      }
    }

    // Datas ISO apenas no formato YYYY-MM-DD devem ser criadas no fuso local (não UTC!)
    const isoDayMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoDayMatch) {
      const year = Number(isoDayMatch[1]);
      const month = Number(isoDayMatch[2]) - 1;
      const day = Number(isoDayMatch[3]);
      return new Date(year, month, day, 12, 0, 0);
    }

    // Datas no formato DD/MM/YYYY
    const brDayMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (brDayMatch) {
      const day = Number(brDayMatch[1]);
      const month = Number(brDayMatch[2]) - 1;
      const year = Number(brDayMatch[3]);
      return new Date(year, month, day, 12, 0, 0);
    }

    // Timestamps ou strings com horário no formato "YYYY-MM-DD HH:mm:ss"
    const normalizedStr = str.includes(" ") && !str.includes("T") ? str.replace(" ", "T") : str;
    const d = new Date(normalizedStr);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  }

  function formatDatePt(dateInput) {
    const d = parseDateSafe(dateInput);
    if (Number.isNaN(d.getTime())) return "Hoje";
    const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    return `${String(d.getDate()).padStart(2, "0")} de ${meses[d.getMonth()]}`;
  }

  function normalizeItem(raw, fallbackCat, fallbackFonte, isManual = false) {
    const title = stripHtml(raw.titulo || raw.title || "");
    if (!title) return null;

    const rawText = raw.texto || raw.content || raw.description || raw.resumo || "";
    const paragraphs = extractParagraphs(rawText);
    const summaryPlain = stripHtml(raw.resumo || raw.description || paragraphs[0] || "");
    const summary = summaryPlain.length > 155 ? `${summaryPlain.slice(0, 152).trim()}...` : summaryPlain;
    const url = raw.url || raw.fonteUrl || raw.link || "";
    const category = raw.categoria || fallbackCat || "Games";
    const source = raw.fonte || raw.credito || fallbackFonte || "Órbita Geek";

    const rawDateCandidate = raw.data || raw.created_at || raw.pubDate || null;
    const parsedDate = parseDateSafe(rawDateCandidate);
    const dateLabel = rawDateCandidate ? formatDatePt(parsedDate) : formatDatePt(new Date());
    const ts = Number.isNaN(parsedDate.getTime()) ? Date.now() : parsedDate.getTime();

    return {
      slug: raw.slug || slugify(`${title}-${dateLabel}`),
      categoria: category,
      data: dateLabel,
      _ts: ts,
      _manual: Boolean(isManual),
      titulo: title,
      resumo: summary || "Confira os detalhes completos desta matéria no portal Órbita Geek.",
      autor: raw.autor || raw.author || source,
      credito: raw.credito || `${source} · Redação Órbita Geek`,
      fonte: source,
      url: url,
      imagem: extractImage(raw),
      texto: paragraphs.length ? paragraphs : [summary || title],
    };
  }

  function dedupeList(list) {
    const seenSlug = new Set();
    const seenTitle = new Set();
    const result = [];
    for (const item of list) {
      if (!item) continue;
      const sKey = normText(item.slug);
      const tKey = normText(item.titulo);
      if ((sKey && seenSlug.has(sKey)) || (tKey && seenTitle.has(tKey))) continue;
      if (sKey) seenSlug.add(sKey);
      if (tKey) seenTitle.add(tKey);
      result.push(item);
    }
    return result;
  }

  function getMergedNews() {
    const baseData = window.OG_CONTEUDO && Array.isArray(window.OG_CONTEUDO.noticias)
      ? window.OG_CONTEUDO.noticias.map((n) => normalizeItem(n, n.categoria, n.fonte || "Órbita Geek", false)).filter(Boolean)
      : [];

    const combined = dedupeList([
      ...manualItems,
      ...remoteItems,
      ...baseData,
    ]);

    combined.sort((a, b) => {
      if (a._manual && !b._manual) return -1;
      if (!a._manual && b._manual) return 1;
      return (b._ts || 0) - (a._ts || 0);
    });

    return combined;
  }

  function syncGlobalNews() {
    const merged = getMergedNews();
    if (window.OG_CONTEUDO) {
      window.OG_CONTEUDO.noticias = merged;
    }
    return merged;
  }

  function setStatus(msg) {
    const el = $("newsStatus");
    if (el) el.textContent = msg;
  }

  function renderChips(items) {
    const fil = $("nfil");
    if (!fil) return;
    const cats = ["Todas", ...new Set(items.map((n) => n.categoria).filter(Boolean))];
    fil.innerHTML = "";
    cats.forEach((c) => {
      const b = document.createElement("button");
      b.className = "chip";
      b.type = "button";
      b.textContent = c;
      b.setAttribute("aria-pressed", String(c === activeCategory));
      b.addEventListener("click", () => {
        activeCategory = c;
        renderChips(items);
        renderNewsGrid(items);
      });
      fil.appendChild(b);
    });
  }

  function createNewsCard(n, idx, isFeatured) {
    const art = document.createElement("article");
    art.className = isFeatured ? "ncard big tilt" : "ncard tilt";
    art.dataset.newsSlug = n.slug;

    const artBox = document.createElement("div");
    artBox.className = `art c${idx % 5}`;

    const halftone = document.createElement("div");
    halftone.className = "halftone";
    artBox.appendChild(halftone);

    if (n.imagem) {
      const img = document.createElement("img");
      img.src = n.imagem;
      img.alt = n.titulo;
      img.loading = "lazy";
      img.style.cssText = "position:relative;z-index:1;width:100%;height:100%;object-fit:cover;display:block;";
      img.addEventListener("error", () => {
        img.remove();
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("class", "i");
        const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
        use.setAttribute("href", "#i-news");
        svg.appendChild(use);
        artBox.appendChild(svg);
      });
      artBox.appendChild(img);
    } else {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "i");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#i-news");
      svg.appendChild(use);
      artBox.appendChild(svg);
    }

    const pad = document.createElement("div");
    pad.className = "pad";

    const topRow = document.createElement("div");
    topRow.className = "row";

    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = n.categoria;

    const dateSpan = document.createElement("span");
    dateSpan.className = "muted";
    dateSpan.style.fontSize = ".75rem";
    dateSpan.textContent = n.data;

    topRow.appendChild(tag);
    topRow.appendChild(dateSpan);

    const h3 = document.createElement("h3");
    h3.textContent = n.titulo;

    const p = document.createElement("p");
    p.textContent = n.resumo;

    const src = document.createElement("span");
    src.className = "nsource";
    src.textContent = `${n.fonte || "Órbita Geek"} · Ler matéria completa`;

    pad.appendChild(topRow);
    pad.appendChild(h3);
    pad.appendChild(p);
    pad.appendChild(src);

    art.appendChild(artBox);
    art.appendChild(pad);

    art.addEventListener("click", (e) => {
      if (e.target.closest("button, a")) return;
      openNewsArticle(n.slug);
    });

    return art;
  }

  function renderNewsGrid(allItems) {
    const grid = $("news");
    if (!grid) return;

    const listSec = $("newsList");
    const artSec = $("newsArticle");
    if (listSec) listSec.hidden = false;
    if (artSec) artSec.hidden = true;

    const filtered = activeCategory === "Todas"
      ? allItems
      : allItems.filter((n) => n.categoria === activeCategory);

    grid.innerHTML = "";

    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.className = "muted news-empty";
      empty.textContent = "Nenhuma notícia encontrada nessa categoria no momento.";
      grid.appendChild(empty);
      return;
    }

    const renderedTitles = new Set();
    filtered.forEach((n, i) => {
      const tKey = normText(n.titulo);
      if (!tKey || renderedTitles.has(tKey)) return;
      renderedTitles.add(tKey);
      grid.appendChild(createNewsCard(n, i, activeCategory === "Todas" && i === 0));
    });

    if (typeof window.OG?.refreshNewsExtras === "function") {
      window.OG.refreshNewsExtras();
    }
  }

  function renderHomeNews(allItems) {
    const homeGrid = $("homeNews");
    if (!homeGrid) return;
    homeGrid.innerHTML = "";
    const renderedTitles = new Set();
    let count = 0;

    for (let i = 0; i < allItems.length && count < 3; i++) {
      const n = allItems[i];
      const tKey = normText(n.titulo);
      if (!tKey || renderedTitles.has(tKey)) continue;
      renderedTitles.add(tKey);
      homeGrid.appendChild(createNewsCard(n, i, false));
      count++;
    }
  }

  function openNewsArticle(slug) {
    const items = syncGlobalNews();
    const item = items.find((n) => n.slug === slug) || items[0];
    const listSec = $("newsList");
    const artSec = $("newsArticle");
    if (!item || !listSec || !artSec) return;

    const noticiasTab = $("noticias");
    if (noticiasTab && !noticiasTab.classList.contains("on")) {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("on"));
      noticiasTab.classList.add("on");
      document.querySelectorAll("nav button[data-go]").forEach((b) => {
        b.setAttribute("aria-current", String(b.dataset.go === "noticias"));
      });
    }

    listSec.hidden = true;
    artSec.hidden = false;

    const paragraphsHtml = (item.texto && item.texto.length ? item.texto : [item.resumo])
      .map((para) => `<p>${para}</p>`)
      .join("");

    const imgHtml = item.imagem
      ? `<img src="${item.imagem}" alt="${item.titulo}" style="width:100%;max-height:420px;object-fit:cover;border-radius:12px;margin:14px 0">`
      : "";

    const externalHtml = item.url
      ? `<a class="btn s sm" href="${item.url}" target="_blank" rel="noopener noreferrer" style="margin-top:14px">Abrir fonte original (${item.fonte || "Site"})</a>`
      : "";

    artSec.innerHTML = `
      <article class="card pad article" style="max-width:820px;margin:0 auto">
        <button type="button" class="btn s sm" id="backToNewsList">← Voltar para Notícias</button>
        <div style="margin-top:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <span class="tag">${item.categoria}</span>
          <span class="muted" style="font-size:.82rem">${item.data} · ${item.credito || item.fonte || "Órbita Geek"}</span>
        </div>
        <h2 style="margin:12px 0 10px;font-family:var(--fd);font-size:clamp(2rem,4vw,3rem);line-height:1">${item.titulo}</h2>
        <p class="muted" style="font-size:1rem;margin-bottom:10px">${item.resumo}</p>
        ${imgHtml}
        <div style="display:grid;gap:12px;margin-top:12px;line-height:1.7">${paragraphsHtml}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
          ${externalHtml}
        </div>
      </article>
    `;

    $("backToNewsList")?.addEventListener("click", () => {
      const merged = syncGlobalNews();
      renderChips(merged);
      renderNewsGrid(merged);
    });

    artSec.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeCache(items) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), items }));
    } catch (_) {}
  }

  async function fetchSingleFeed(feed) {
    const endpoint = `${RSS2JSON_BASE}${encodeURIComponent(feed.url)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(endpoint, { signal: controller.signal });
      if (!res.ok) return [];
      const data = await res.json();
      if (data.status !== "ok" || !Array.isArray(data.items)) return [];
      return data.items
        .map((it) => normalizeItem(it, feed.cat, feed.name, false))
        .filter(Boolean)
        .slice(0, 5);
    } catch (_) {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  async function refreshFeeds(force = false) {
    if (isFetchingFeeds) return;
    const cached = readCache();
    if (!force && cached && Date.now() - cached.savedAt < CACHE_TTL && cached.items.length) {
      remoteItems = cached.items;
      const merged = syncGlobalNews();
      renderChips(merged);
      renderNewsGrid(merged);
      renderHomeNews(merged);
      setStatus(`Notícias atualizadas · última atualização em ${formatDatePt(cached.savedAt)}.`);
      return;
    }

    isFetchingFeeds = true;
    setStatus("Sincronizando notícias da redação...");

    try {
      const results = await Promise.all(FEEDS.map((f) => fetchSingleFeed(f)));
      const flat = results.flat();
      flat.sort((a, b) => (b._ts || 0) - (a._ts || 0));
      const trimmed = dedupeList(flat).slice(0, MAX_ITEMS);

      if (trimmed.length) {
        remoteItems = trimmed;
        writeCache(trimmed);
      }
    } finally {
      isFetchingFeeds = false;
    }

    const merged = syncGlobalNews();
    renderChips(merged);
    renderNewsGrid(merged);
    renderHomeNews(merged);
    setStatus(`Notícias atualizadas · última notícia ${merged[0]?.data || "hoje"}. Clique em qualquer card para ler.`);
  }

  window.OG = window.OG || {};
  window.OG.openNewsArticle = openNewsArticle;
  window.OG.setAutoNews = (items) => {
    manualItems = Array.isArray(items)
      ? items.map((it) => normalizeItem(it, it.categoria || "Notícia", it.fonte || it.credito || "Órbita Geek", true)).filter(Boolean)
      : [];
    const merged = syncGlobalNews();
    renderChips(merged);
    renderNewsGrid(merged);
    renderHomeNews(merged);
  };
  window.OG.refreshAutoNews = () => refreshFeeds(true);

  document.addEventListener("DOMContentLoaded", () => {
    const cached = readCache();
    if (cached && Array.isArray(cached.items) && cached.items.length) {
      remoteItems = cached.items;
    }
    const initial = syncGlobalNews();
    renderChips(initial);
    renderNewsGrid(initial);
    renderHomeNews(initial);
    refreshFeeds(false);
  });

  document.addEventListener("click", (e) => {
    const navBtn = e.target.closest('nav button[data-go="noticias"]');
    if (navBtn) {
      const merged = syncGlobalNews();
      renderChips(merged);
      renderNewsGrid(merged);
    }
  });
})();
