/* Órbita Geek — notícias automáticas: lê o que o coletor guardou no Supabase */
(() => {
  const INTERVALO = 10 * 60 * 1000;
  let db = null, ultima = 0, buscando = false;

  async function carregar() {
    if (!db || buscando) return;
    buscando = true;
    try {
      const { data, error } = await db.from("auto_news")
        .select("id,link,title,summary,image,source,category,published_at")
        .order("published_at", { ascending: false }).limit(90);
      if (error) throw error;
      ultima = Date.now();
      window.OG.setAutoNews((data || [])
        .filter((n) => /^https:\/\//.test(n.image || "") && /^https:\/\//.test(n.link || ""))
        .map((n) => ({ slug: `auto-${Number(n.id)}`, titulo: n.title, resumo: n.summary || "", categoria: n.category, data: n.published_at, imagem: n.image, fonte: n.source, url: n.link })));
    } catch (e) {
      console.warn("Notícias automáticas indisponíveis:", e.message || e);
    } finally { buscando = false; }
  }
  const seVelho = () => { if (!document.hidden && Date.now() - ultima >= INTERVALO) carregar(); };

  const ligar = () => { if (db || !window.OG_DB?.db) return; db = window.OG_DB.db; carregar(); setInterval(seVelho, 60000); };
  document.addEventListener("og:db", ligar);
  document.addEventListener("visibilitychange", seVelho);
  ligar();
})();
