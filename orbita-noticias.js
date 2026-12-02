/* Órbita Geek — notícias automáticas: lê o Supabase (auto_news) com fallback para feeds RSS */
(() => {
  const INTERVALO = 10 * 60 * 1000;
  const FEEDS = [
    { url: "https://www.omelete.com.br/rss", categoria: "Cultura Geek", fonte: "Omelete" },
    { url: "https://jovemnerd.com.br/feed/", categoria: "Games & Nerd", fonte: "Jovem Nerd" },
    { url: "https://www.ign.com/feeds/news.xml", categoria: "Games", fonte: "IGN" }
  ];

  let db = null;
  let ultima = 0;
  let buscando = false;

  const isHttps = (v) => typeof v === "string" && /^https:\/\//i.test(v.trim());

  const limparTexto = (html = "") =>
    String(html)
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const normalizarChave = (texto = "") =>
    limparTexto(texto)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const normalizarUrl = (rawUrl = "") => {
    const s = String(rawUrl || "").trim();
    if (!s) return "";
    try {
      const u = new URL(s, location.origin);
      u.hash = "";
      return `${u.origin}${u.pathname}`.replace(/\/+$/, "").toLowerCase();
    } catch (_) {
      return normalizarChave(s);
    }
  };

  function deduplicarNoticias(lista) {
    const vistasUrl = new Set();
    const vistasTitulo = new Set();
    const vistasSlug = new Set();
    const unicos = [];

    for (const item of lista || []) {
      if (!item || !item.titulo) continue;
      const kUrl = normalizarUrl(item.url || item.fonteUrl || "");
      const kTitulo = normalizarChave(item.titulo);
      const kSlug = normalizarChave(item.slug || "");

      if ((kUrl && vistasUrl.has(kUrl)) || (kTitulo && vistasTitulo.has(kTitulo)) || (kSlug && vistasSlug.has(kSlug))) {
        continue;
      }

      if (kUrl) vistasUrl.add(kUrl);
      if (kTitulo) vistasTitulo.add(kTitulo);
      if (kSlug) vistasSlug.add(kSlug);
      unicos.push(item);
    }

    return unicos;
  }

  function normalizarSupabase(rows) {
    return (rows || [])
      .filter((n) => isHttps(n.image) && isHttps(n.link) && n.title)
      .map((n, idx) => {
        const idNum = Number(n.id);
        const sufixo = idNum || normalizarChave(n.link || n.title).replace(/[^a-z0-9]+/g, "-").slice(0, 18) || idx;
        return {
          slug: `auto-${sufixo}`,
          titulo: limparTexto(n.title),
          resumo: limparTexto(n.summary || ""),
          categoria: n.category || "Notícias",
          data: n.published_at || new Date().toISOString(),
          imagem: n.image.trim(),
          fonte: n.source || "Supabase",
          url: n.link.trim()
        };
      });
  }

  async function buscarDoSupabase() {
    if (!db) return [];
    const { data, error } = await db
      .from("auto_news")
      .select("id,link,title,summary,image,source,category,published_at")
      .order("published_at", { ascending: false })
      .limit(90);

    if (error) throw error;
    return normalizarSupabase(data);
  }

  async function buscarFeedsRSS() {
    const resultados = await Promise.all(
      FEEDS.map(async (feed) => {
        try {
          const endpoint = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
          const res = await fetch(endpoint);
          if (!res.ok) return [];
          const json = await res.json();
          const itens = Array.isArray(json.items) ? json.items : [];

          return itens
            .map((item, idx) => {
              const imagem =
                (isHttps(item.enclosure?.link) && item.enclosure.link) ||
                (isHttps(item.thumbnail) && item.thumbnail) ||
                "./og-imagem.jpg";
              const link = item.link || "";
              const tituloLimpo = limparTexto(item.title);
              if (!tituloLimpo || (!isHttps(link) && !link.startsWith("/"))) return null;

              const baseId = normalizarChave(link || tituloLimpo).replace(/[^a-z0-9]+/g, "-").slice(0, 24);
              return {
                slug: `rss-${feed.fonte.toLowerCase().replace(/\W+/g, "-")}-${baseId || idx}`,
                titulo: tituloLimpo,
                resumo: limparTexto(item.description || "").slice(0, 180),
                categoria: feed.categoria,
                data: item.pubDate || new Date().toISOString(),
                imagem,
                fonte: feed.fonte,
                url: link
              };
            })
            .filter(Boolean);
        } catch {
          return [];
        }
      })
    );

    return resultados.flat().slice(0, 60);
  }

  async function carregar() {
    if (buscando || typeof window.OG?.setAutoNews !== "function") return;
    buscando = true;

    try {
      let itens = [];

      if (db) {
        try {
          itens = await buscarDoSupabase();
        } catch (err) {
          console.warn("Supabase auto_news indisponível, tentando RSS:", err.message || err);
        }
      }

      if (!itens.length) {
        itens = await buscarFeedsRSS();
      }

      const limpos = deduplicarNoticias(itens);
      ultima = Date.now();
      window.OG.setAutoNews(limpos);
    } catch (e) {
      console.warn("Notícias automáticas indisponíveis:", e.message || e);
    } finally {
      buscando = false;
    }
  }

  const seVelho = () => {
    if (!document.hidden && Date.now() - ultima >= INTERVALO) carregar();
  };

  const ligar = () => {
    if (window.OG_DB?.db && !db) {
      db = window.OG_DB.db;
    }
    carregar();
  };

  document.addEventListener("og:db", ligar);
  document.addEventListener("visibilitychange", seVelho);
  setInterval(seVelho, 60000);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => carregar(), { once: true });
  } else {
    carregar();
  }
})();
