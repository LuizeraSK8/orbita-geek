with open("orbita-admin.js", "r", encoding="utf-8") as f:
    src = f.read()

old_block = """    const newsGrid = $("news");
    if (newsGrid) {
      newsGrid.querySelectorAll('[data-og-mod-news="1"]').forEach((el) => el.remove());
      const existingTitles = new Set(
        Array.from(newsGrid.querySelectorAll("h3")).map((el) => el.textContent.trim().toLowerCase())
      );

      [...dbNewsItems].reverse().forEach((n, idx) => {
        const titleNorm = String(n.titulo || "").trim().toLowerCase();
        if (!titleNorm || existingTitles.has(titleNorm)) return;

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
        Array.from(homeNewsGrid.querySelectorAll("h3")).map((el) => el.textContent.trim().toLowerCase())
      );

      dbNewsItems.slice(0, 3).reverse().forEach((n, idx) => {
        const titleNorm = String(n.titulo || "").trim().toLowerCase();
        if (!titleNorm || existingHomeTitles.has(titleNorm)) return;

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
    }"""

new_block = """    const seenKeys = new Set();
    const uniqueItems = [];
    for (const n of dbNewsItems) {
      const titleNorm = String(n?.titulo || "").trim().toLowerCase().replace(/\\s+/g, " ");
      const slugNorm = String(n?.slug || "").trim().toLowerCase();
      const key = slugNorm || titleNorm;
      if (!titleNorm || (key && seenKeys.has(key))) continue;
      if (key) seenKeys.add(key);
      uniqueItems.push(n);
    }

    const newsGrid = $("news");
    if (newsGrid) {
      newsGrid.querySelectorAll('[data-og-mod-news="1"]').forEach((el) => el.remove());
      const existingTitles = new Set(
        Array.from(newsGrid.querySelectorAll("h3")).map((el) =>
          el.textContent.trim().toLowerCase().replace(/\\s+/g, " ")
        )
      );

      [...uniqueItems].reverse().forEach((n, idx) => {
        const titleNorm = String(n.titulo || "").trim().toLowerCase().replace(/\\s+/g, " ");
        if (!titleNorm || existingTitles.has(titleNorm)) return;
        existingTitles.add(titleNorm);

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
        Array.from(homeNewsGrid.querySelectorAll("h3")).map((el) =>
          el.textContent.trim().toLowerCase().replace(/\\s+/g, " ")
        )
      );

      uniqueItems.slice(0, 3).reverse().forEach((n, idx) => {
        const titleNorm = String(n.titulo || "").trim().toLowerCase().replace(/\\s+/g, " ");
        if (!titleNorm || existingHomeTitles.has(titleNorm)) return;
        existingHomeTitles.add(titleNorm);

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
    }"""

assert old_block in src, "old_block not found"
fixed = src.replace(old_block, new_block, 1)

old_timers = """    // Reaplica após o leitor de RSS terminar (evita que o RSS sobrescreva as notícias do Supabase)
    [800, 2200, 4500].forEach((delay) => {
      setTimeout(() => {
        if (dbNewsItems.length) applyNewsEverywhere();
      }, delay);
    });"""

new_timers = """    // Reaplica uma vez após o leitor de RSS terminar
    setTimeout(() => {
      if (dbNewsItems.length) applyNewsEverywhere();
    }, 1500);"""

assert old_timers in fixed, "old_timers not found"
fixed = fixed.replace(old_timers, new_timers, 1)

with open("orbita-admin-corrigido.js", "w", encoding="utf-8") as f:
    f.write(fixed)

print("Saved orbita-admin-corrigido.js, length:", len(fixed))
