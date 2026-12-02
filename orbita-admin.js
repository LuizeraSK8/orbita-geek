/* Órbita Geek — Painel de Moderador / Admin via Supabase (sem duplicação e com persistência pós-F5) */
(() => {
  const $ = (id) => document.getElementById(id);
  const CACHE_NEWS_KEY = "og_mod_auto_news_cache_v2";
  const CACHE_CAL_KEY = "og_mod_lancamentos_cache_v2";

  const slugify = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || `item-${Date.now()}`;

  const normKey = (v) =>
    String(v || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  const escapeHtml = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const getSupabase = () =>
    window.OG_DB?.db ||
    window.OG_DB?.supabase ||
    window.supabaseClient ||
    window.sb ||
    window.supabase ||
    null;

  function readCache(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeCache(key, items) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.isArray(items) ? items : []));
    } catch (_) {}
  }

  function dedupeItems(items) {
    if (!Array.isArray(items)) return [];
    const seenSlugs = new Set();
    const seenTitles = new Set();
    const out = [];
    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const slug = normKey(item.slug);
      const title = normKey(item.titulo);
      if ((slug && seenSlugs.has(slug)) || (title && seenTitles.has(title))) continue;
      if (slug) seenSlugs.add(slug);
      if (title) seenTitles.add(title);
      out.push(item);
    }
    return out;
  }

  let currentUser = null;
  let isMod = false;
  let dbCalendarItems = readCache(CACHE_CAL_KEY);
  let dbNewsItems = dedupeItems(readCache(CACHE_NEWS_KEY));
  let applyingNow = false;

  async function inspectUserFromSupabase(sb, fallbackUser) {
    let user = fallbackUser || null;
    try {
      if (sb?.auth?.getUser) {
        const { data } = await sb.auth.getUser();
        if (data?.user) user = data.user;
      }
    } catch (_) {}
    return user;
  }

  async function checkModRole(user) {
    if (!user) return { ok: false, reason: "Sem usuário autenticado." };
    const sb = getSupabase();
    if (!sb) return { ok: false, reason: "Cliente Supabase não encontrado na janela." };

    const appRole = String(user.app_metadata?.role || "").toLowerCase();
    const userRole = String(user.user_metadata?.role || "").toLowerCase();
    const roles = []
      .concat(user.app_metadata?.roles || [])
      .concat(user.user_metadata?.roles || [])
      .map((r) => String(r || "").toLowerCase());

    const allowedRoles = ["admin", "moderator", "moderador", "owner", "staff"];
    if (
      allowedRoles.includes(appRole) ||
      allowedRoles.includes(userRole) ||
      roles.some((r) => allowedRoles.includes(r))
    ) {
      return { ok: true, reason: "Permissão via metadata." };
    }

    try {
      const { data, error } = await sb
        .from("moderators")
        .select("*")
        .eq("user_id", user.id)
        .limit(1);

      if (!error && Array.isArray(data) && data.length > 0) {
        return { ok: true, reason: "Encontrado na tabela moderators (user_id)." };
      }

      const altId = await sb
        .from("moderators")
        .select("*")
        .eq("id", user.id)
        .limit(1);
      if (!altId.error && Array.isArray(altId.data) && altId.data.length > 0) {
        return { ok: true, reason: "Encontrado na tabela moderators (id)." };
      }
    } catch (_) {}

    try {
      if (user.email) {
        const byEmail = await sb
          .from("moderators")
          .select("*")
          .ilike("email", user.email)
          .limit(1);
        if (!byEmail.error && Array.isArray(byEmail.data) && byEmail.data.length > 0) {
          return { ok: true, reason: "Encontrado na tabela moderators (email)." };
        }
      }
    } catch (_) {}

    return {
      ok: false,
      reason: `uid=${user.id} | email=${user.email || "-"} | app_role=${appRole || "-"} | user_role=${userRole || "-"}`,
    };
  }

  function isFilmItem(item) {
    const tipo = String(item?.tipo || item?.categoria || "").toLowerCase();
    return tipo.includes("filme") || tipo.includes("cinema") || tipo.includes("movie");
  }

  function dedupeContainerCards(container) {
    if (!container) return;
    const seen = new Set();
    const cards = Array.from(container.querySelectorAll("article.ncard, article.film, .post"));
    for (const card of cards) {
      const titleEl = card.querySelector("h3, h4");
      const key = normKey(titleEl ? titleEl.textContent : card.textContent);
      if (!key) continue;
      if (seen.has(key)) {
        card.remove();
      } else {
        seen.add(key);
      }
    }
  }

  function renderRemoteFilmsIntoTab() {
    const grid = $("films");
    if (!grid) return;

    grid.querySelectorAll('[data-og-mod-film="1"]').forEach((el) => el.remove());

    const fromCalendar = (Array.isArray(dbCalendarItems) ? dbCalendarItems : []).filter(isFilmItem);
    const fromNews = (Array.isArray(dbNewsItems) ? dbNewsItems : []).filter(isFilmItem).map((n) => ({
      id: n.slug || n.titulo,
      titulo: n.titulo,
      tipo: "Filme",
      inicio: n.data || "",
      detalhe: n.resumo || "",
      banner: n.imagem || "./og-imagem.jpg",
      fonteUrl: n.fonteUrl || n.url || "",
    }));

    const combined = [...fromCalendar, ...fromNews];
    const seen = new Set();
    const unique = combined.filter((item) => {
      const key = `${normKey(item.titulo)}|${normKey(item.inicio)}`;
      if (!item.titulo || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    unique.forEach((film, idx) => {
      const card = document.createElement("article");
      card.className = "film tilt";
      card.dataset.ogModFilm = "1";

      const artClass = `c${idx % 5}`;
      const imgUrl = film.banner || "./og-imagem.jpg";
      const dateText = film.inicio ? escapeHtml(film.inicio) : "Em breve";
      const linkHtml = film.fonteUrl
        ? `<a class="btn s sm" href="${escapeHtml(film.fonteUrl)}" target="_blank" rel="noopener noreferrer">Saiba mais</a>`
        : "";

      card.innerHTML = `
        <div class="art poster ${artClass}">
          <span class="new">NOVO</span>
          <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(film.titulo)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0" onerror="this.style.display='none'">
          <span class="date">${dateText}</span>
        </div>
        <div class="pad">
          <span class="tag">${escapeHtml(film.tipo || "Filme")}</span>
          <h3>${escapeHtml(film.titulo)}</h3>
          <p>${escapeHtml(film.detalhe || "")}</p>
          ${linkHtml}
        </div>
      `;
      grid.prepend(card);
    });

    dedupeContainerCards(grid);
  }

  function hasNativeRenderer() {
    return typeof window.OG?.setAutoNews === "function";
  }

  function injectNewsFallbackCards() {
    if (hasNativeRenderer()) {
      document.querySelectorAll('[data-og-mod-news="1"], [data-og-mod-homenews="1"]').forEach((el) => el.remove());
      return;
    }
    if (!Array.isArray(dbNewsItems) || !dbNewsItems.length) return;

    const newsGrid = $("news");
    if (newsGrid) {
      newsGrid.querySelectorAll('[data-og-mod-news="1"]').forEach((el) => el.remove());
      const existingTitles = new Set(
        Array.from(newsGrid.querySelectorAll("h3")).map((el) => normKey(el.textContent))
      );

      [...dbNewsItems].reverse().forEach((n, idx) => {
        const titleKey = normKey(n.titulo);
        if (!titleKey || existingTitles.has(titleKey)) return;
        existingTitles.add(titleKey);

        const card = document.createElement("article");
        card.className = "ncard tilt";
        card.dataset.ogModNews = "1";
        const artClass = `c${idx % 5}`;
        const imgUrl = n.imagem || "./og-imagem.jpg";
        const sourceLabel = n.fonte || n.credito || "Órbita Geek";
        const href = n.fonteUrl || n.url || "";

        card.innerHTML = `
          <div class="art ${artClass}">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(n.titulo)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0" onerror="this.style.display='none'">
          </div>
          <div class="pad">
            <span class="tag">${escapeHtml(n.categoria || "Notícia")}</span>
            <h3>${escapeHtml(n.titulo)}</h3>
            <p>${escapeHtml(n.resumo || "")}</p>
            <span class="nsource">${escapeHtml(sourceLabel)} · ${escapeHtml(n.data || "")}</span>
          </div>
        `;

        if (href) {
          card.addEventListener("click", () => {
            window.open(href, "_blank", "noopener,noreferrer");
          });
        }
        newsGrid.prepend(card);
      });
    }

    const homeNewsGrid = $("homeNews");
    if (homeNewsGrid) {
      homeNewsGrid.querySelectorAll('[data-og-mod-homenews="1"]').forEach((el) => el.remove());
      const existingHomeTitles = new Set(
        Array.from(homeNewsGrid.querySelectorAll("h3")).map((el) => normKey(el.textContent))
      );

      dbNewsItems.slice(0, 3).reverse().forEach((n, idx) => {
        const titleKey = normKey(n.titulo);
        if (!titleKey || existingHomeTitles.has(titleKey)) return;
        existingHomeTitles.add(titleKey);

        const card = document.createElement("article");
        card.className = "ncard tilt";
        card.dataset.ogModHomenews = "1";
        const artClass = `c${idx % 5}`;
        const imgUrl = n.imagem || "./og-imagem.jpg";

        card.innerHTML = `
          <div class="art ${artClass}">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(n.titulo)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0" onerror="this.style.display='none'">
          </div>
          <div class="pad">
            <span class="tag">${escapeHtml(n.categoria || "Notícia")}</span>
            <h3>${escapeHtml(n.titulo)}</h3>
            <p>${escapeHtml(n.resumo || "")}</p>
            <span class="nsource">Órbita Geek · ${escapeHtml(n.data || "")}</span>
          </div>
        `;
        homeNewsGrid.prepend(card);
      });
    }
  }

  function applyNewsEverywhere() {
    if (applyingNow) return;
    applyingNow = true;
    try {
      dbNewsItems = dedupeItems(dbNewsItems);

      if (window.OG_CONTEUDO && Array.isArray(window.OG_CONTEUDO.noticias)) {
        const dbSlugs = new Set(dbNewsItems.map((n) => normKey(n?.slug)).filter(Boolean));
        const dbTitles = new Set(dbNewsItems.map((n) => normKey(n?.titulo)).filter(Boolean));
        const base = dedupeItems(window.OG_CONTEUDO.noticias).filter((n) => {
          const s = normKey(n?.slug);
          const t = normKey(n?.titulo);
          return (s ? !dbSlugs.has(s) : true) && (t ? !dbTitles.has(t) : true);
        });
        window.OG_CONTEUDO.noticias = [...dbNewsItems, ...base];
      }

      if (hasNativeRenderer()) {
        window.OG.setAutoNews(dbNewsItems);
      }

      injectNewsFallbackCards();
      dedupeContainerCards($("news"));
      dedupeContainerCards($("homeNews"));
      renderRemoteFilmsIntoTab();
      renderManageLists();
    } finally {
      applyingNow = false;
    }
  }

  function renderManageLists() {
    const newsListEl = $("ogModManageNews");
    const calListEl = $("ogModManageCal");

    if (newsListEl) {
      if (!dbNewsItems.length) {
        newsListEl.innerHTML = `<p class="muted" style="font-size:.86rem">Nenhuma notícia publicada no Supabase.</p>`;
      } else {
        newsListEl.innerHTML = dbNewsItems
          .map(
            (n) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.25)">
              <div style="min-width:0">
                <strong style="display:block;font-size:.92rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(n.titulo)}</strong>
                <span class="muted" style="font-size:.78rem">${escapeHtml(n.categoria || "Notícia")} · ${escapeHtml(n.data || "")}</span>
              </div>
              <button type="button" class="btn s sm" data-del-news="${escapeHtml(n.slug || "")}" data-del-title="${escapeHtml(n.titulo || "")}" style="flex:none;border-color:#ef4444;color:#fca5a5">Excluir</button>
            </div>
          `
          )
          .join("");
      }
    }

    if (calListEl) {
      if (!dbCalendarItems.length) {
        calListEl.innerHTML = `<p class="muted" style="font-size:.86rem">Nenhum lançamento/filme publicado no Supabase.</p>`;
      } else {
        calListEl.innerHTML = dbCalendarItems
          .map(
            (c) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.25)">
              <div style="min-width:0">
                <strong style="display:block;font-size:.92rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(c.titulo)}</strong>
                <span class="muted" style="font-size:.78rem">${escapeHtml(c.tipo || "Lançamento")} · ${escapeHtml(c.inicio || "")}</span>
              </div>
              <button type="button" class="btn s sm" data-del-cal="${escapeHtml(c.id || "")}" data-del-title="${escapeHtml(c.titulo || "")}" style="flex:none;border-color:#ef4444;color:#fca5a5">Excluir</button>
            </div>
          `
          )
          .join("");
      }
    }
  }

  function mergeCalendar(items) {
    dbCalendarItems = Array.isArray(items) ? items : [];
    writeCache(CACHE_CAL_KEY, dbCalendarItems);
    const base = Array.isArray(window.OG_CONTEUDO?.lancamentos) ? window.OG_CONTEUDO.lancamentos : [];
    const dbIds = new Set(dbCalendarItems.map((i) => normKey(i?.id)).filter(Boolean));
    const filteredBase = base.filter((i) => i && !dbIds.has(normKey(i.id)));
    if (window.OG_CONTEUDO) {
      window.OG_CONTEUDO.lancamentos = [...filteredBase, ...dbCalendarItems];
    }
    renderRemoteFilmsIntoTab();
    renderManageLists();
    document.dispatchEvent(new CustomEvent("og:calendar-updated", { detail: { items: dbCalendarItems } }));
  }

  async function loadRemoteCalendar() {
    const sb = getSupabase();
    if (!sb) return;
    try {
      const { data, error } = await sb
        .from("lancamentos")
        .select("*")
        .order("inicio", { ascending: true });
      if (!error && Array.isArray(data)) {
        mergeCalendar(data);
      }
    } catch (_) {}
  }

  async function loadRemoteNews() {
    const sb = getSupabase();
    if (!sb) return;
    try {
      const { data, error } = await sb
        .from("auto_news")
        .select("*")
        .order("data", { ascending: false })
        .limit(50);
      if (!error && Array.isArray(data)) {
        dbNewsItems = dedupeItems(data);
        writeCache(CACHE_NEWS_KEY, dbNewsItems);
        applyNewsEverywhere();
        document.dispatchEvent(new CustomEvent("og:news-updated", { detail: { items: dbNewsItems } }));
      }
    } catch (_) {}
  }

  function setupNewsWatchers() {
    [1000, 2600, 5200].forEach((delay) => {
      setTimeout(() => {
        if (dbNewsItems.length) applyNewsEverywhere();
        dedupeContainerCards($("news"));
        dedupeContainerCards($("homeNews"));
      }, delay);
    });

    document.addEventListener("click", (e) => {
      if (e.target.closest('[data-go="noticias"], [data-go="inicio"], #nfil button')) {
        setTimeout(() => {
          if (dbNewsItems.length) applyNewsEverywhere();
          dedupeContainerCards($("news"));
          dedupeContainerCards($("homeNews"));
        }, 90);
      }
    });
  }

  function ensurePanelUI() {
    if ($("ogModPanel")) return;

    const container = document.createElement("section");
    container.id = "ogModPanel";
    container.className = "tab";
    container.style.padding = "24px 0";
    container.innerHTML = `
      <div class="card pad" style="max-width:780px;margin:0 auto">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px">
          <div>
            <span class="tag">Painel Moderador</span>
            <h2 style="margin:6px 0 0">Publicar Notícias, Filmes e Lançamentos</h2>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <button type="button" class="btn s sm" id="ogModRecheck">Revalidar permissão</button>
            <button type="button" class="btn s sm" id="ogModLogout" style="display:none">Sair da conta</button>
          </div>
        </div>

        <div id="ogModLoginBox">
          <p class="muted" style="margin-bottom:12px">Entre com sua conta de moderador cadastrada no Supabase para liberar a publicação.</p>
          <form id="ogModLoginForm" style="display:grid;gap:10px">
            <input type="email" id="ogModEmail" placeholder="E-mail de moderador" required style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit">
            <input type="password" id="ogModPass" placeholder="Senha" required style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit">
            <button type="submit" class="btn">Entrar como moderador</button>
          </form>
          <p id="ogModAuthMsg" class="muted" style="margin-top:10px;word-break:break-word"></p>
        </div>

        <div id="ogModEditorBox" style="display:none">
          <p id="ogModUserInfo" class="muted" style="margin-bottom:14px"></p>
          <form id="ogModPublishForm" style="display:grid;gap:12px">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px">
              <label style="display:grid;gap:4px">
                <span>Onde publicar</span>
                <select id="ogPubDestino" style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#121622;color:#fff">
                  <option value="noticia">Notícia (auto_news)</option>
                  <option value="lancamento">Lançamento / Filme / Jogo / Evento</option>
                </select>
              </label>

              <label style="display:grid;gap:4px">
                <span>Categoria / Tipo</span>
                <select id="ogPubTipo" style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#121622;color:#fff">
                  <option value="Filme">Filme</option>
                  <option value="Cinema">Cinema</option>
                  <option value="Games">Games</option>
                  <option value="Séries">Séries</option>
                  <option value="HQs & Mangás">HQs & Mangás</option>
                  <option value="Tecnologia">Tecnologia</option>
                  <option value="Jogo">Jogo</option>
                  <option value="Evento">Evento</option>
                </select>
              </label>

              <label style="display:grid;gap:4px">
                <span>Data / Estreia</span>
                <input type="date" id="ogPubData" required style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit">
              </label>
            </div>

            <label style="display:grid;gap:4px">
              <span>Título</span>
              <input type="text" id="ogPubTitulo" placeholder="Ex.: Novo trailer ou estreia de dezembro" required style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit">
            </label>

            <label style="display:grid;gap:4px">
              <span>Resumo / Detalhe</span>
              <input type="text" id="ogPubResumo" placeholder="Resumo curto que aparece no card" required style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit">
            </label>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
              <label style="display:grid;gap:4px">
                <span>URL da Imagem / Banner (opcional)</span>
                <input type="text" id="ogPubImagem" placeholder="./og-imagem.jpg ou https://..." style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit">
              </label>
              <label style="display:grid;gap:4px">
                <span>Link da Fonte / Matéria (opcional)</span>
                <input type="url" id="ogPubUrl" placeholder="https://..." style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit">
              </label>
            </div>

            <label id="ogPubTextoWrap" style="display:grid;gap:4px">
              <span>Texto completo da notícia (separe parágrafos com linha em branco)</span>
              <textarea id="ogPubTexto" rows="5" placeholder="Escreva os parágrafos da matéria..." style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit"></textarea>
            </label>

            <button type="submit" class="btn" id="ogPubSubmit">Publicar agora</button>
          </form>
          <p id="ogPubStatus" class="muted" style="margin-top:12px"></p>

          <hr style="border:0;border-top:1px solid rgba(255,255,255,.12);margin:24px 0">

          <div style="display:grid;gap:16px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <h3 style="margin:0">Gerenciar / Excluir publicações</h3>
              <button type="button" class="btn s sm" id="ogModRefreshLists">Atualizar listas</button>
            </div>
            <p id="ogDelStatus" class="muted" style="margin:0;font-size:.86rem"></p>

            <div>
              <h4 style="margin:0 0 8px;font-size:.9rem;opacity:.85">Notícias publicadas (auto_news)</h4>
              <div id="ogModManageNews" style="display:grid;gap:8px"></div>
            </div>

            <div>
              <h4 style="margin:0 0 8px;font-size:.9rem;opacity:.85">Lançamentos / Filmes publicados (lancamentos)</h4>
              <div id="ogModManageCal" style="display:grid;gap:8px"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    const main = document.querySelector("main") || document.body;
    main.appendChild(container);

    const today = new Date().toISOString().slice(0, 10);
    if ($("ogPubData")) $("ogPubData").value = today;

    $("ogModRefreshLists")?.addEventListener("click", async () => {
      if ($("ogDelStatus")) $("ogDelStatus").textContent = "Atualizando listas...";
      await loadRemoteNews();
      await loadRemoteCalendar();
      if ($("ogDelStatus")) $("ogDelStatus").textContent = "Listas atualizadas.";
    });

    container.addEventListener("click", async (e) => {
      const delNewsBtn = e.target.closest("[data-del-news]");
      const delCalBtn = e.target.closest("[data-del-cal]");
      if (!delNewsBtn && !delCalBtn) return;

      if (!currentUser || !isMod) {
        if ($("ogDelStatus")) $("ogDelStatus").textContent = "Apenas moderador autenticado pode excluir.";
        return;
      }

      const sb = getSupabase();
      if (!sb) return;

      const title = (delNewsBtn || delCalBtn).getAttribute("data-del-title") || "este item";
      if (!window.confirm(`Tem certeza que deseja excluir "${title}"?`)) return;

      const btn = delNewsBtn || delCalBtn;
      btn.disabled = true;
      if ($("ogDelStatus")) $("ogDelStatus").textContent = `Excluindo "${title}"...`;

      try {
        if (delNewsBtn) {
          const slug = delNewsBtn.getAttribute("data-del-news");
          const query = slug
            ? sb.from("auto_news").delete().eq("slug", slug)
            : sb.from("auto_news").delete().eq("titulo", title);
          const { error } = await query;
          if (error) throw error;
          dbNewsItems = dbNewsItems.filter((item) => (slug ? item.slug !== slug : item.titulo !== title));
          writeCache(CACHE_NEWS_KEY, dbNewsItems);
          await loadRemoteNews();
        } else if (delCalBtn) {
          const id = delCalBtn.getAttribute("data-del-cal");
          const query = id
            ? sb.from("lancamentos").delete().eq("id", id)
            : sb.from("lancamentos").delete().eq("titulo", title);
          const { error } = await query;
          if (error) throw error;
          dbCalendarItems = dbCalendarItems.filter((item) => (id ? item.id !== id : item.titulo !== title));
          writeCache(CACHE_CAL_KEY, dbCalendarItems);
          await loadRemoteCalendar();
        }
        if ($("ogDelStatus")) $("ogDelStatus").textContent = `"${title}" excluído com sucesso!`;
      } catch (err) {
        if ($("ogDelStatus")) {
          $("ogDelStatus").textContent = `Erro ao excluir: ${err.message || err}. Verifique se a política DELETE no Supabase está liberada.`;
        }
      } finally {
        btn.disabled = false;
      }
    });

    $("ogModRecheck")?.addEventListener("click", async () => {
      const sb = getSupabase();
      if (!sb?.auth) return;
      try {
        if (typeof sb.auth.refreshSession === "function") {
          await sb.auth.refreshSession();
        }
      } catch (_) {}
      const user = await inspectUserFromSupabase(sb, currentUser);
      await refreshAuthState(user);
    });

    $("ogModLoginForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const sb = getSupabase();
      if (!sb?.auth) {
        if ($("ogModAuthMsg")) $("ogModAuthMsg").textContent = "Cliente Supabase não encontrado na página.";
        return;
      }
      const email = $("ogModEmail").value.trim();
      const password = $("ogModPass").value;
      if ($("ogModAuthMsg")) $("ogModAuthMsg").textContent = "Entrando...";

      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        if ($("ogModAuthMsg")) $("ogModAuthMsg").textContent = `Erro ao entrar: ${error.message}`;
        return;
      }
      const user = await inspectUserFromSupabase(sb, data.user);
      await refreshAuthState(user);
    });

    $("ogModLogout")?.addEventListener("click", async () => {
      const sb = getSupabase();
      if (sb?.auth) await sb.auth.signOut();
      await refreshAuthState(null);
    });

    $("ogModPublishForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || !isMod) {
        if ($("ogPubStatus")) $("ogPubStatus").textContent = "Apenas conta de moderador autorizada pode publicar.";
        return;
      }
      const sb = getSupabase();
      if (!sb) return;

      const destino = $("ogPubDestino").value;
      const tipo = $("ogPubTipo").value;
      const dataStr = $("ogPubData").value || new Date().toISOString().slice(0, 10);
      const titulo = $("ogPubTitulo").value.trim();
      const resumo = $("ogPubResumo").value.trim();
      const imagem = ($("ogPubImagem").value.trim() || "./og-imagem.jpg");
      const fonteUrl = $("ogPubUrl").value.trim();
      const textoRaw = $("ogPubTexto").value.trim();

      if (!titulo || !resumo) return;

      if ($("ogPubSubmit")) $("ogPubSubmit").disabled = true;
      if ($("ogPubStatus")) $("ogPubStatus").textContent = "Publicando no Supabase...";

      try {
        if (destino === "noticia") {
          const slug = `${slugify(titulo)}-${Date.now().toString(36).slice(-4)}`;
          const paragrafos = textoRaw
            ? textoRaw.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
            : [resumo];

          const payload = {
            slug,
            titulo,
            resumo,
            categoria: tipo,
            data: dataStr,
            autor: currentUser.email || "Moderador",
            imagem,
            credito: "Órbita Geek",
            url: fonteUrl || null,
            fonteUrl: fonteUrl || null,
            fonte: fonteUrl ? new URL(fonteUrl).hostname.replace(/^www\./, "") : "Órbita Geek",
            texto: paragrafos,
          };

          const { error } = await sb.from("auto_news").insert(payload);
          if (error) throw error;

          dbNewsItems = dedupeItems([payload, ...dbNewsItems]);
          writeCache(CACHE_NEWS_KEY, dbNewsItems);
          applyNewsEverywhere();
          await loadRemoteNews();

          if ($("ogPubStatus")) $("ogPubStatus").textContent = "Notícia publicada e salva com sucesso!";
        } else {
          const id = `${slugify(titulo)}-${Date.now().toString(36).slice(-4)}`;
          const payload = {
            id,
            titulo,
            tipo,
            inicio: dataStr,
            detalhe: resumo,
            banner: imagem,
            fonteUrl: fonteUrl || null,
          };

          const { error } = await sb.from("lancamentos").insert(payload);
          if (error) throw error;

          dbCalendarItems = [...dbCalendarItems, payload];
          writeCache(CACHE_CAL_KEY, dbCalendarItems);
          mergeCalendar(dbCalendarItems);
          await loadRemoteCalendar();

          if ($("ogPubStatus")) $("ogPubStatus").textContent = "Lançamento/filme publicado e salvo com sucesso!";
        }

        $("ogModPublishForm").reset();
        if ($("ogPubData")) $("ogPubData").value = new Date().toISOString().slice(0, 10);
      } catch (err) {
        if ($("ogPubStatus")) $("ogPubStatus").textContent = `Falha ao publicar: ${err.message || err}`;
      } finally {
        if ($("ogPubSubmit")) $("ogPubSubmit").disabled = false;
      }
    });
  }

  function ensureNavButton() {
    const nav = $("nav");
    if (!nav || nav.querySelector('[data-go="mod-painel"]')) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.go = "mod-painel";
    btn.title = "Painel de Moderação";
    btn.innerHTML = `<svg class="i" aria-hidden="true"><use href="#i-shield"/></svg><span>Moderador</span>`;
    nav.appendChild(btn);
  }

  function activateModTab() {
    ensurePanelUI();
    document.querySelectorAll(".tab").forEach((s) => s.classList.toggle("on", s.id === "ogModPanel"));
    document.querySelectorAll("nav button[data-go]").forEach((b) => {
      if (b.dataset.go === "mod-painel") b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    $("nav")?.classList.remove("open");
    $("menu")?.setAttribute("aria-expanded", "false");
    document.title = "Painel Moderador — Órbita Geek";
    renderManageLists();
  }

  async function refreshAuthState(user) {
    ensurePanelUI();
    currentUser = user || null;
    const res = currentUser ? await checkModRole(currentUser) : { ok: false, reason: "" };
    isMod = res.ok;

    const loginBox = $("ogModLoginBox");
    const editorBox = $("ogModEditorBox");
    const logoutBtn = $("ogModLogout");

    if (!currentUser) {
      if (loginBox) loginBox.style.display = "block";
      if (editorBox) editorBox.style.display = "none";
      if (logoutBtn) logoutBtn.style.display = "none";
      return;
    }

    if (!isMod) {
      if (loginBox) loginBox.style.display = "block";
      if (editorBox) editorBox.style.display = "none";
      if (logoutBtn) logoutBtn.style.display = "inline-flex";
      if ($("ogModAuthMsg")) {
        $("ogModAuthMsg").textContent =
          `Conta ${currentUser.email} conectada, mas sem permissão de moderador na tabela "moderators" ou metadata. (${res.reason})`;
      }
      return;
    }

    if (loginBox) loginBox.style.display = "none";
    if (editorBox) editorBox.style.display = "block";
    if (logoutBtn) logoutBtn.style.display = "inline-flex";
    if ($("ogModUserInfo")) {
      $("ogModUserInfo").textContent = `Logado como moderador: ${currentUser.email}`;
    }
    renderManageLists();
  }

  function handleHash() {
    if (location.hash === "#/mod-painel") {
      activateModTab();
    } else {
      $("ogModPanel")?.classList.remove("on");
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    ensureNavButton();
    ensurePanelUI();
    setupNewsWatchers();

    if (dbNewsItems.length) applyNewsEverywhere();
    if (dbCalendarItems.length) mergeCalendar(dbCalendarItems);

    document.addEventListener("click", (e) => {
      const btn = e.target.closest('[data-go="mod-painel"]');
      if (btn) {
        e.preventDefault();
        location.hash = "#/mod-painel";
        activateModTab();
      }
    });

    window.addEventListener("hashchange", handleHash);
    handleHash();

    const sb = getSupabase();
    if (sb?.auth) {
      const { data } = await sb.auth.getSession();
      const user = await inspectUserFromSupabase(sb, data?.session?.user || null);
      await refreshAuthState(user);
      sb.auth.onAuthStateChange(async (_event, session) => {
        const u = await inspectUserFromSupabase(sb, session?.user || null);
        await refreshAuthState(u);
      });
    }

    await loadRemoteNews();
    await loadRemoteCalendar();
    renderRemoteFilmsIntoTab();
  });
})();
