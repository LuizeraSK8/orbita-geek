/* Órbita Geek — comunidade real (Supabase): chat, mural, duelo, ranking, avaliações, desafio PC, canais e suporte.
   Todo texto de usuário passa por esc() antes de entrar na página. As permissões são garantidas pelo banco. */
(() => {
  const $ = (id) => document.getElementById(id);
  const C = window.OG_CONTEUDO || {};
  let db = null, me = null, mod = false, tab = "", sub = "c-qg", failed = false;
  const OG = () => window.OG;
  const esc = (v) => OG().esc(v);
  // indica a chave estrangeira pelo nome, para não haver ambiguidade entre tabelas
  const who = (table) => `author:profiles!${table}_user_id_fkey(nick,nick_color)`;

  const friendly = (e) => {
    const t = `${e?.code} ${e?.message}`;
    if (/limite_de_envio/.test(t)) return "Calma! Aguarde um pouco antes de enviar de novo (há também um limite diário).";
    if (/23505/.test(t)) return "Você já enviou isso.";
    if (/42501|row-level/.test(t)) return "Ação não permitida.";
    if (/23514/.test(t)) return "Confira o tamanho e o formato do texto.";
    return "Não consegui concluir. Tente novamente.";
  };
  const run = async (query) => { const { data, error } = await query; if (error) throw error; return data; };
  const act = async (fn) => { try { await fn(); return true; } catch (e) { console.warn(e); OG().toast(friendly(e), "warn"); return false; } };
  const needLogin = () => { if (me) return false; OG().toast("Entre na sua conta para participar.", "warn"); window.OG_DB?.openLogin(); return true; };
  const gate = (text) => !db
    ? `<p class="muted gate"><b>Em breve.</b> ${failed ? "Não foi possível conectar ao servidor." : "A comunidade abre assim que as contas forem ativadas."}</p>`
    : !me ? `<p class="muted gate">${text} <button type="button" class="btn sm" data-login>Entrar</button></p>` : "";

  const author = (row) => `<button type="button" class="nick" data-member="${esc(row.author?.nick)}" style="color:${/^#[0-9a-f]{6}$/i.test(row.author?.nick_color) ? row.author.nick_color : "#fff"}">${esc(row.author?.nick || "membro")}</button>`;
  const tools = (kind, row) => `<span class="tools">${row.hidden ? `<span class="tag ghost">oculto</span>` : ""}
    ${me && row.user_id !== me.id ? `<button type="button" data-report="${kind}:${row.id}">Denunciar</button>` : ""}
    ${me && (row.user_id === me.id || mod) ? `<button type="button" data-del="${kind}:${row.id}">Apagar</button>` : ""}
    ${mod ? `<button type="button" data-hide="${kind}:${row.id}:${row.hidden ? 0 : 1}">${row.hidden ? "Reexibir" : "Ocultar"}</button>` : ""}</span>`;

  /* ---------- CHAT ---------- */
  let lastChat = "";
  async function chat() {
    $("chatGate").innerHTML = gate("Entre para conversar.");
    $("fChat").hidden = !me;
    if (!db) { $("msgs").innerHTML = ""; return; }
    const rows = await run(db.from("messages").select(`id,body,hidden,user_id,${who("messages")}`).order("id", { ascending: false }).limit(60));
    const html = rows.reverse().map((m) => `<div class="msg ${me?.id === m.user_id ? "me" : ""}">${author(m)}<span>${esc(m.body)}</span>${tools("messages", m)}</div>`).join("") || `<p class="muted">Ninguém falou ainda. Puxe o primeiro assunto!</p>`;
    if (html === lastChat && $("msgs").childElementCount) return;
    const box = $("msgs"), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60 || !lastChat;
    lastChat = html; box.innerHTML = html; if (atEnd) box.scrollTop = box.scrollHeight;
  }

  /* ---------- MURAL ---------- */
  async function wall() {
    $("wallGate").innerHTML = gate("Entre para publicar e comentar.");
    $("fPost").hidden = !me;
    if (!db) { $("posts").innerHTML = ""; return; }
    const posts = await run(db.from("posts").select(`id,body,hidden,user_id,created_at,${who("posts")},comments(id,body,hidden,user_id,${who("comments")})`).order("id", { ascending: false }).limit(20));
    const ids = posts.map((p) => p.id);
    const counts = ids.length ? await run(db.rpc("like_counts", { ids })) : [];
    const mine = me && ids.length ? await run(db.from("post_likes").select("post_id").in("post_id", ids)) : [];
    $("posts").innerHTML = posts.map((p) => {
      const liked = mine.some((l) => l.post_id === p.id);
      return `<article class="post"><div>${author(p)} <small class="muted">· ${new Date(p.created_at).toLocaleDateString("pt-BR")}</small></div><p>${esc(p.body)}</p>
        <div class="pa"><button type="button" class="lk ${liked ? "on" : ""}" data-like="${p.id}" data-on="${liked ? 1 : 0}"><svg class="i"><use href="#i-heart"/></svg>${Number(counts.find((c) => c.post_id === p.id)?.total || 0)}</button>${tools("posts", p)}</div>
        ${(p.comments || []).sort((a, b) => a.id - b.id).map((c) => `<div class="cm">${author(c)}: ${esc(c.body)} ${tools("comments", c)}</div>`).join("")}
        ${me ? `<form class="cform" data-comment="${p.id}"><input maxlength="140" placeholder="Comentar..." aria-label="Comentário"><button class="btn s sm">Enviar</button></form>` : ""}</article>`;
    }).join("") || `<p class="muted">O mural está esperando a primeira publicação.</p>`;
  }

  /* ---------- DUELO DA SEMANA ---------- */
  async function duel() {
    if (!db) { $("duel").innerHTML = gate(""); $("homeDuel").innerHTML = `<p class="muted">Votação semanal em breve.</p>`; return; }
    const polls = await run(db.from("polls").select("*").lte("opens_at", new Date().toISOString()).order("opens_at", { ascending: false }).limit(2));
    const blocks = await Promise.all(polls.map(async (p) => {
      const closed = new Date(p.closes_at) <= new Date();
      const total = Number(await run(db.rpc("poll_total", { p: p.id })));
      const results = closed || mod ? await run(db.rpc("poll_results", { p: p.id })) : [];
      const my = me ? (await run(db.from("votes").select("choice").eq("poll_id", p.id)))[0]?.choice : undefined;
      const end = new Date(p.closes_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      return `<div class="duelbox"><h3>${esc(p.question)}</h3>${p.options.map((o, i) => {
        const v = Number(results.find((r) => r.choice === i)?.total || 0), pct = total ? Math.round((v / total) * 100) : 0;
        return `<button type="button" class="opt ${my === i ? "on" : ""}" ${closed ? "disabled" : `data-vote="${p.id}:${i}" data-had="${my === undefined ? 0 : 1}"`}><i style="width:${closed ? pct : 0}%"></i><span>${esc(o)}${my === i ? " ✓" : ""}</span><b>${closed ? `${pct}%` : ""}</b></button>`;
      }).join("")}<p class="muted" style="font-size:.8rem;margin-top:8px">${total} voto(s) · ${closed ? "Encerrado: este é o resultado." : `Resultado em ${end}.`}</p></div>`;
    }));
    $("duel").innerHTML = (me ? "" : gate("Entre para votar.")) + (blocks.join("") || `<p class="muted">Novo duelo em breve.</p>`);
    $("homeDuel").innerHTML = polls[0] ? `<p>${esc(polls[0].question)}</p><button type="button" class="btn sm" data-duel style="margin-top:10px">${new Date(polls[0].closes_at) > new Date() ? "Votar agora" : "Ver resultado"}</button>` : `<p class="muted">Novo duelo em breve.</p>`;
  }

  /* ---------- RANKING E PERFIL PÚBLICO ---------- */
  async function ranking() {
    if (!db) { $("rank").innerHTML = gate(""); return; }
    const rows = await run(db.from("profiles").select("id,nick,nick_color,xp").gt("xp", 0).order("xp", { ascending: false }).limit(50));
    $("rank").innerHTML = rows.map((u, i) => `<li class="${me?.id === u.id ? "me" : ""}"><span class="pos">${i + 1}</span><b>${author({ author: u })} <small class="muted">· ${OG().rank(u.xp)}</small></b><span class="tag">${Number(u.xp)} XP</span></li>`).join("") || `<li class="muted">O ranking começa com o primeiro membro que ganhar XP.</li>`;
  }
  const openBox = () => { $("memberModal").hidden = false; $("memberModal").style.display = "grid"; };
  const closeBox = () => { $("memberModal").hidden = true; $("memberModal").style.display = "none"; if (/membro\//.test(location.hash)) history.replaceState(null, "", "#/comunidade"); };
  let pendingMember = "";
  async function member(nick) {
    if (!db) { pendingMember = nick; return; }
    await act(async () => {
      const found = await run(db.from("profiles").select("id,nick,nick_color,hero,xp,created_at").ilike("nick", nick.replace(/_/g, "\\_")).limit(1));
      const u = found[0];
      if (!u) return OG().toast("Membro não encontrado.", "warn");
      const reviews = await run(db.from("reviews").select("item_id,score,body").eq("user_id", u.id).eq("hidden", false).order("id", { ascending: false }).limit(4));
      $("memberBody").innerHTML = `<span class="eyebrow">Dossiê público</span><div style="display:flex;gap:14px;align-items:center;margin-top:12px"><canvas data-mascote="${OG().mascotFor(u.xp).id}" width="130" height="100"></canvas><div><h3 style="font-size:1.8rem">${esc(u.nick)}</h3><p class="muted">${OG().rank(u.xp)} · ${Number(u.xp)} XP · Traje: ${esc(u.hero)}</p></div></div>
        <h3 style="margin-top:14px">Últimas avaliações</h3>${reviews.map((r) => `<p class="cm"><b>${esc((C.catalogo || []).find((c) => c.id === r.item_id)?.titulo || r.item_id)}</b> (${r.score}/10): ${esc(r.body)}</p>`).join("") || `<p class="muted">Nenhuma ainda.</p>`}
        <button type="button" class="btn sm" id="shareMember" style="margin-top:14px">Compartilhar perfil</button>`;
      $("shareMember").onclick = () => OG().share(`${u.nick} na Órbita Geek`, `${location.origin}${location.pathname}#membro/${u.nick}`);
      OG().paintMascots($("memberBody")); openBox();
    });
  }

  /* ---------- AVALIAÇÕES DOS MEMBROS ---------- */
  async function reviews() {
    const rows = db ? await run(db.from("reviews").select(`id,item_id,score,body,hidden,user_id,${who("reviews")}`).order("id", { ascending: false }).limit(300)) : [];
    $("reviews").innerHTML = (C.catalogo || []).map((item) => {
      const list = rows.filter((r) => r.item_id === item.id), visible = list.filter((r) => !r.hidden);
      const avg = visible.length ? (visible.reduce((s, r) => s + r.score, 0) / visible.length).toFixed(1) : null;
      const open = OG().when(item.estreia) <= new Date(), mine = me && list.some((r) => r.user_id === me.id);
      return `<article class="card pad"><span class="tag">${esc(item.tipo)}</span><h3 style="margin-top:8px">${esc(item.titulo)}</h3>
        <p style="color:var(--a2);font-weight:700;font-size:.85rem">${avg ? `Média da Órbita: ${avg}/10 (${visible.length})` : "Sem avaliações ainda"}</p>
        ${!open ? `<p class="muted gate">As avaliações abrem na estreia, em ${OG().fmtDate(item.estreia)}.</p>` : gate("Entre para avaliar.") || (mine ? "" : `<form data-review="${esc(item.id)}"><div style="display:flex;gap:6px;margin-top:8px"><select name="score" aria-label="Nota" style="width:auto">${[10, 9, 8, 7, 6, 5, 4, 3, 2].map((n) => `<option>${n}</option>`).join("")}</select><input name="body" maxlength="180" placeholder="Mini-review sem spoiler" required></div><button class="btn sm w" style="margin-top:8px">Avaliar</button></form>`)}
        ${list.slice(0, 3).map((r) => `<div class="cm">${author(r)} (${r.score}/10): ${esc(r.body)} ${tools("reviews", r)}</div>`).join("")}</article>`;
    }).join("");
  }

  /* ---------- DESAFIO MONTE SEU PC ---------- */
  async function pcChallenge() {
    const el = $("ogPC"); if (!el) return;
    if (!db) { el.innerHTML = gate(""); return; }
    const week = await run(db.rpc("semana_atual"));
    const entries = await run(db.from("pc_entries").select(`body,hidden,user_id,${who("pc_entries")}`).eq("week", week).limit(50));
    const totals = await run(db.rpc("pc_totals"));
    const my = me ? (await run(db.from("pc_votes").select("entry_user").eq("week", week)))[0]?.entry_user : null;
    const score = (id) => Number(totals.find((t) => t.entry_user === id)?.total || 0);
    el.innerHTML = `<p class="muted">Tema: <b>melhor PC gamer até R$ 5.000</b>. Uma inscrição e um voto por semana.</p>
      ${entries.sort((a, b) => score(b.user_id) - score(a.user_id)).map((e) => `<div class="cd"><div style="flex:1">${author(e)}<br><small class="muted">${esc(e.body)}</small></div>${me && e.user_id !== me.id ? `<button type="button" class="btn s sm" data-pcvote="${e.user_id}">${my === e.user_id ? "Seu voto ✓" : "Votar"} · ${score(e.user_id)}</button>` : `<strong>${score(e.user_id)}</strong>`}${me && (mod || e.user_id === me.id) ? `<button type="button" class="btn s sm" data-pcdel="${e.user_id}">Apagar</button>` : ""}</div>`).join("") || `<p class="muted">Seja a primeira build da semana.</p>`}
      ${gate("Entre para participar.") || (entries.some((e) => e.user_id === me.id) ? "" : `<form id="fPC" class="inrow"><input id="pcIn" maxlength="120" placeholder="Ex.: Ryzen 5 5600 + RTX 4060" aria-label="Sua build"><button class="btn sm">Inscrever</button></form>`)}`;
  }

  /* ---------- CANAIS E SUPORTE ---------- */
  async function channels() {
    $("canalGate").innerHTML = gate("Entre para enviar seu canal.");
    $("canalBtn").disabled = !me;
    const rows = db ? await run(db.from("channels").select(`id,name,url,focus,schedule,approved,user_id,${who("channels")}`).order("id", { ascending: false }).limit(60)) : [];
    $("channels").innerHTML = rows.map((c) => `<article class="card pad chan"><div class="av">${esc(c.name.slice(0, 2).toUpperCase())}</div><div><span class="tag">${c.approved ? "Comunidade" : "Aguardando aprovação"}</span><h3>${esc(c.name)}</h3><p class="muted">${esc([c.focus, c.schedule].filter(Boolean).join(" · "))}</p>
      ${/^https:\/\//.test(c.url) ? `<a class="btn s sm" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer nofollow ugc">Visitar canal</a>` : ""}
      ${mod ? `<button type="button" class="btn s sm" data-approve="${c.id}:${c.approved ? 0 : 1}">${c.approved ? "Suspender" : "Aprovar"}</button>` : ""}
      ${me && (mod || c.user_id === me.id) ? `<button type="button" class="btn s sm" data-del="channels:${c.id}">Apagar</button>` : ""}</div></article>`).join("") || `<p class="muted">Os canais aprovados aparecem aqui. O seu pode ser o primeiro.</p>`;
  }
  async function support() {
    $("ticketGate").innerHTML = gate("Entre para abrir um ticket.") + (C.contato ? `<p class="muted gate">Ou escreva para <a href="mailto:${esc(C.contato)}">${esc(C.contato)}</a>.</p>` : "");
    $("ticketBtn").disabled = !me;
    if (!db || !me) { $("tickets").innerHTML = ""; return; }
    const rows = await run(db.from("tickets").select(`id,subject,body,status,created_at,user_id,${who("tickets")}`).order("id", { ascending: false }).limit(30));
    $("tickets").innerHTML = rows.length ? `<h3 style="margin-top:16px">${mod ? "Tickets (moderação)" : "Meus tickets"}</h3>${rows.map((t) => `<div class="cm"><b>#${t.id} ${esc(t.subject)}</b> · ${esc(t.status)}${mod ? ` · ${author(t)}` : ""}<br>${esc(t.body)} ${mod && t.status === "aberto" ? `<button type="button" class="btn s sm" data-solve="${t.id}">Resolver</button>` : ""}</div>`).join("")}` : "";
  }

  /* ---------- ATUALIZAÇÃO ---------- */
  const safe = (fn) => fn().catch((e) => console.warn("Órbita comunidade:", e));
  function refresh() {
    if (tab === "comunidade") [chat, wall, duel, ranking].forEach(safe);
    if (tab === "inicio") safe(duel);
    if (tab === "filmes") safe(reviews);
    if (tab === "arena") safe(pcChallenge);
    if (tab === "canais") safe(channels);
    if (tab === "suporte") safe(support);
  }

  function setup() {
    document.querySelectorAll(".ctabs [data-ct]").forEach((b) => b.addEventListener("click", () => {
      sub = b.dataset.ct;
      document.querySelectorAll(".ctabs [data-ct]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      document.querySelectorAll(".cpanel").forEach((p) => (p.hidden = p.id !== sub));
      refresh();
    }));
    $("closeMember").addEventListener("click", closeBox);
    $("memberModal").addEventListener("click", (e) => { if (e.target === $("memberModal")) closeBox(); });

    const submit = (form, fn) => $(form).addEventListener("submit", async (e) => { e.preventDefault(); if (!needLogin()) await act(fn); });
    submit("fChat", async () => { const body = $("chat").value.trim(); if (!body) return; await run(db.from("messages").insert({ body })); $("chat").value = ""; OG().mission("chat"); await chat(); });
    submit("fPost", async () => { const body = $("post").value.trim(); if (!body) return; await run(db.from("posts").insert({ body })); $("post").value = ""; OG().reward(`post:${new Date().toDateString()}`, 10, "Publicação no mural"); await wall(); });
    submit("fCanal", async () => {
      const v = (id) => $(id).value.trim();
      const note = (ok, t) => { $("cMsg").className = `fmsg ${ok ? "ok" : "bad"}`; $("cMsg").textContent = t; };
      if (v("cn").length < 2 || !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|twitch\.tv|tiktok\.com)\//.test(v("cu"))) return note(false, "Informe o nome e um link https do YouTube, Twitch ou TikTok.");
      await run(db.from("channels").insert({ name: v("cn"), url: v("cu"), focus: v("cf"), schedule: v("ch") }));
      $("fCanal").reset(); note(true, "Recebido! Seu canal aparece para todos depois da aprovação."); await channels();
    });
    submit("fTicket", async () => {
      const body = $("tk").value.trim(), note = (ok, t) => { $("tkM").className = `fmsg ${ok ? "ok" : "bad"}`; $("tkM").textContent = t; };
      if (body.length < 5) return note(false, "Conte um pouco mais sobre o que aconteceu.");
      await run(db.from("tickets").insert({ subject: $("tkA").value, body }));
      $("tk").value = ""; note(true, "Ticket salvo. Acompanhe o status abaixo."); await support();
    });

    document.addEventListener("submit", async (e) => {
      const f = e.target;
      if (!f.dataset.comment && !f.dataset.review && f.id !== "fPC") return;
      e.preventDefault(); if (needLogin()) return;
      await act(async () => {
        if (f.dataset.comment) { const body = f.querySelector("input").value.trim(); if (!body) return; await run(db.from("comments").insert({ post_id: Number(f.dataset.comment), body })); await wall(); }
        else if (f.dataset.review) { await run(db.from("reviews").insert({ item_id: f.dataset.review, score: Number(f.elements.score.value), body: f.elements.body.value.trim() })); OG().reward(`review:${f.dataset.review}`, 15, "Avaliação publicada"); await reviews(); }
        else { await run(db.from("pc_entries").insert({ body: $("pcIn").value.trim() })); OG().reward("desafio-pc", 20, "Desafio PC"); document.dispatchEvent(new Event("og:pc-entry")); await pcChallenge(); }
      });
    });

    document.addEventListener("click", async (e) => {
      const el = e.target.closest("[data-login],[data-duel],[data-member],[data-report],[data-del],[data-hide],[data-like],[data-vote],[data-pcvote],[data-pcdel],[data-approve],[data-solve]");
      if (!el) return;
      const d = el.dataset;
      if ("login" in d) return window.OG_DB?.openLogin();
      if ("duel" in d) { OG().go("comunidade"); return document.querySelector('[data-ct="c-poll"]').click(); }
      if (d.member) return member(d.member);
      if (needLogin()) return;
      if (d.del && !confirm("Apagar este conteúdo?")) return;
      if (d.report && !confirm("Denunciar este conteúdo à moderação?")) return;
      const ok = await act(async () => {
        if (d.report) { const [kind, id] = d.report.split(":"); await run(db.from("reports").insert({ kind, target_id: Number(id) })); OG().toast("Denúncia registrada. Obrigado!"); }
        if (d.del) { const [t, id] = d.del.split(":"); await run(db.from(t).delete().eq("id", Number(id))); }
        if (d.hide) { const [t, id, v] = d.hide.split(":"); await run(db.from(t).update({ hidden: v === "1" }).eq("id", Number(id))); }
        if (d.like) { if (d.on === "1") await run(db.from("post_likes").delete().eq("post_id", Number(d.like)).eq("user_id", me.id)); else await run(db.from("post_likes").insert({ post_id: Number(d.like) })); }
        if (d.vote) {
          const [poll_id, c] = d.vote.split(":"), choice = Number(c);
          if (d.had === "1") await run(db.from("votes").update({ choice }).eq("poll_id", poll_id).eq("user_id", me.id));
          else await run(db.from("votes").insert({ poll_id, choice }));
          OG().mission("voto"); OG().toast("Voto registrado!");
        }
        if (d.pcvote) {
          const week = await run(db.rpc("semana_atual"));
          await run(db.from("pc_votes").delete().eq("week", week).eq("user_id", me.id));
          await run(db.from("pc_votes").insert({ entry_user: d.pcvote }));
        }
        if (d.pcdel && confirm("Apagar esta build?")) { const week = await run(db.rpc("semana_atual")); await run(db.from("pc_entries").delete().eq("week", week).eq("user_id", d.pcdel)); }
        if (d.approve) { const [id, v] = d.approve.split(":"); await run(db.from("channels").update({ approved: v === "1" }).eq("id", Number(id))); }
        if (d.solve) await run(db.from("tickets").update({ status: "resolvido" }).eq("id", Number(d.solve)));
      });
      if (ok) refresh();
    });

    setInterval(() => { if (db && tab === "comunidade" && sub === "c-qg" && !document.hidden) safe(chat); }, 5000);
  }

  document.addEventListener("og:tab", (e) => { tab = e.detail; refresh(); });
  document.addEventListener("og:member", (e) => member(e.detail));
  document.addEventListener("og:db", async () => {
    db = window.OG_DB?.db || null; failed = Boolean(window.OG_DB?.failed); refresh();
    if (db && pendingMember) { const n = pendingMember; pendingMember = ""; member(n); }
  });
  document.addEventListener("og:auth", async () => {
    me = window.OG_DB?.user || null; mod = false; lastChat = "";
    if (me) { const { data } = await db.rpc("is_mod"); mod = data === true; }
    refresh();
  });
  document.addEventListener("DOMContentLoaded", setup);
})();
