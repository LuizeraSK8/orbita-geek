/* Órbita Geek — Arena interativa: quiz, palpites, mata-mata, desafio PC, conquistas, contagens, reações e easter egg */
(() => {
  const KEY = "og_extras_v1";
  const S = Object.assign({ quiz: null, guesses: {}, bracket: {}, pc: null, pcVotes: {}, ach: {}, alerts: {}, reacts: {}, egg: null, stats: { quiz: 0, guess: 0, votes: 0, reacts: 0 } }, JSON.parse(localStorage.getItem(KEY) || "{}"));
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const xp = (n, r) => window.OG?.addXP(n, r);
  const toast = (m) => window.OG?.toast(m);
  const $ = (q, el = document) => el.querySelector(q);
  const today = new Date().toLocaleDateString("sv-SE");
  const reward = (k, n, r) => window.OG?.reward(k, n, r);
  const week = (() => { const d = new Date(); const o = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + "-" + Math.ceil(((d - o) / 864e5 + o.getDay() + 1) / 7); })();

  const css = `
  #arena .agrid{display:grid;grid-template-columns:repeat(2,1fr);gap:18px}
  #arena .card{padding:22px}#arena h3{font-family:var(--fd);font-size:1.7rem;letter-spacing:.03em;font-weight:400;margin:0 0 6px}
  .opts{display:grid;gap:8px;margin-top:12px}.opt{text-align:left;background:var(--s2);border:1px solid var(--ln);color:var(--tx);padding:11px 14px;border-radius:10px;cursor:pointer;font:inherit;transition:.2s}
  .opt:hover{border-color:var(--a)}.opt.sel{border-color:var(--a);background:color-mix(in srgb,var(--a) 18%,var(--s2))}
  .bar2{height:8px;border-radius:9px;background:var(--s2);overflow:hidden;margin-top:4px}.bar2 i{display:block;height:100%;background:linear-gradient(90deg,var(--a),var(--a2))}
  .badges{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin-top:12px}
  .bdg{border:1px solid var(--ln);border-radius:12px;padding:12px;text-align:center;background:var(--s2);opacity:.4;filter:grayscale(1)}.bdg.on{opacity:1;filter:none;border-color:var(--a2);box-shadow:0 0 18px -6px var(--a2)}
  .bdg b{display:block;font-size:1.6rem}.bdg small{color:var(--mu);font-size:.72rem}
  .cd{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--ln)}.cd:last-child{border:0}.cd strong{font-family:var(--fd);font-size:1.4rem;color:var(--a2)}
  .reacts{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}.reacts button{background:var(--s2);border:1px solid var(--ln);color:var(--tx);border-radius:999px;padding:4px 10px;cursor:pointer;font-size:.8rem}.reacts button.sel{border-color:var(--a)}
  .duel{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;margin-top:12px}.duel .opt{text-align:center;font-weight:700}
  #ogEgg{position:fixed;z-index:60;font-size:1.8rem;cursor:pointer;animation:eggf 3s ease-in-out infinite;background:none;border:0}
  @keyframes eggf{50%{transform:translateY(-8px) rotate(12deg)}}
  .full{grid-column:1/-1}@media(max-width:900px){#arena .agrid{grid-template-columns:1fr}}`;
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  /* ---------- CONQUISTAS ---------- */
  const ACH = [
    ["quiz1", "🧠", "Autoconhecimento", "Fez o quiz de herói"],
    ["guess3", "🔮", "Vidente", "Palpitou nos 2 filmes"],
    ["vote5", "⚔️", "Juiz da Arena", "5 votos no mata-mata"],
    ["champ", "🏆", "Campeão coroado", "Terminou um mata-mata"],
    ["pc", "🖥️", "Engenheiro", "Enviou build no desafio"],
    ["react10", "🔥", "Reativo", "10 reações em notícias"],
    ["alert", "⏰", "Sempre alerta", "Ativou um lembrete"],
    ["egg", "🥚", "Caçador de Easter Eggs", "Achou o ovo da semana"],
    ["backup", "💾", "Precavido", "Salvou backup do perfil"],
  ];
  function unlock(id) {
    if (S.ach[id]) return; S.ach[id] = today; save();
    const a = ACH.find((x) => x[0] === id); toast(`Conquista: ${a[1]} ${a[2]}!`); xp(25, "Conquista"); renderBadges();
  }
  function renderBadges() {
    const el = $("#ogBadges"); if (!el) return;
    el.innerHTML = ACH.map(([id, ic, n, d]) => `<div class="bdg ${S.ach[id] ? "on" : ""}" title="${d}"><b>${ic}</b>${n}<br><small>${d}</small></div>`).join("");
    $("#ogBadgeCount").textContent = `${Object.keys(S.ach).length}/${ACH.length}`;
  }

  /* ---------- QUIZ: QUAL HERÓI VOCÊ É ---------- */
  const QZ = [
    ["Sexta à noite, você está...", ["Montando um setup novo", "Maratonando filmes", "Jogando online com a galera", "Lendo HQ / teorias"]],
    ["Seu superpoder ideal:", ["Inteligência tecnológica", "Força bruta", "Velocidade", "Controlar o tempo"]],
    ["Seu gênero favorito:", ["Ficção científica", "Ação", "Competitivo / FPS", "Mistério / RPG"]],
    ["Em grupo, você é quem...", ["Planeja tudo", "Protege os amigos", "Puxa a zoeira", "Tem a ideia maluca"]],
  ];
  const HEROES = [
    ["O Gênio de Armadura", "Tecnologia é seu escudo. Você seria o rei do Monte seu PC.", "armadura"],
    ["O Sentinela do Escudo", "Leal e firme, o pilar da comunidade.", "escudo"],
    ["O Raio Veloz", "Reflexos rápidos e energia de sobra para o competitivo.", "trovao"],
    ["O Mestre Místico", "Curioso e estratégico, decifra qualquer teoria.", "vibranium"],
  ];
  let qAns = [];
  function renderQuiz() {
    const el = $("#ogQuiz");
    if (qAns.length >= QZ.length) {
      const c = [0, 0, 0, 0]; qAns.forEach((i) => c[i]++); const h = HEROES[c.indexOf(Math.max(...c))];
      S.quiz = h[0]; S.stats.quiz++; save(); unlock("quiz1");
      reward("quiz-heroi", 20, "Quiz");
      el.innerHTML = `<p class="muted">Seu resultado:</p><h3>${h[0]}</h3><p>${h[1]}</p><div class="row" style="gap:8px;display:flex;flex-wrap:wrap;margin-top:10px"><button class="btn sm" id="qzShare">Compartilhar</button><button class="btn s sm" id="qzSuit">Vestir traje</button><button class="btn s sm" id="qzAgain">Refazer</button></div>`;
      $("#qzShare").onclick = () => { const t = `Fiz o quiz da Órbita Geek e sou ${h[0]}! E você? ${location.href}`; navigator.share ? navigator.share({ text: t }).catch(() => {}) : (navigator.clipboard?.writeText(t), toast("Texto copiado!")); };
      $("#qzSuit").onclick = () => document.querySelector(`[data-hero-pick="${h[2]}"]`)?.click();
      $("#qzAgain").onclick = () => { qAns = []; renderQuiz(); };
      return;
    }
    const [q, os] = QZ[qAns.length];
    el.innerHTML = `<p class="muted">Pergunta ${qAns.length + 1} de ${QZ.length}</p><b>${q}</b><div class="opts">${os.map((o, i) => `<button class="opt" data-i="${i}">${o}</button>`).join("")}</div>`;
    el.querySelectorAll(".opt").forEach((b) => (b.onclick = () => { qAns.push(+b.dataset.i); renderQuiz(); }));
  }

  /* ---------- PALPITES DE NOTA ---------- */
  const GUESS = [["avengers", "Vingadores: Doutor Destino", "Filme"], ["duna3", "Duna: Parte Três", "Filme"]];
  function renderGuesses() {
    $("#ogGuess").innerHTML = GUESS.map(([id, n, t]) => {
      const g = S.guesses[id];
      return `<div class="cd"><div><span class="tag">${t}</span> <b>${n}</b></div>${g != null ? `<strong>${Number(g)}</strong>` : `<span style="display:flex;gap:6px;align-items:center"><input type="range" min="0" max="100" value="80" data-g="${id}" aria-label="Nota para ${n}"><output>80</output><button class="btn sm" data-gs="${id}">Cravar</button></span>`}</div>`;
    }).join("");
    document.querySelectorAll("[data-g]").forEach((r) => (r.oninput = () => (r.nextElementSibling.textContent = r.value)));
    document.querySelectorAll("[data-gs]").forEach((b) => (b.onclick = () => {
      S.guesses[b.dataset.gs] = +$(`[data-g="${b.dataset.gs}"]`).value; save(); reward(`palpite:${b.dataset.gs}`, 10, "Palpite");
      if (GUESS.every(([id]) => S.guesses[id] != null)) unlock("guess3"); renderGuesses();
    }));
  }

  /* ---------- MATA-MATA DIÁRIO ---------- */
  const BRACKETS = [
    ["Melhor vilão", ["Thanos", "Coringa", "Darth Vader", "Loki", "Voldemort", "Sauron", "Magneto", "Agente Smith"]],
    ["Melhor jogo da década", ["Elden Ring", "God of War", "Zelda: TOTK", "Baldur's Gate 3", "Red Dead 2", "The Last of Us", "Hades", "Cyberpunk 2077"]],
    ["Melhor anime", ["One Piece", "Naruto", "Attack on Titan", "Dragon Ball", "Jujutsu Kaisen", "Fullmetal Alchemist", "Death Note", "Demon Slayer"]],
  ];
  function renderBracket() {
    const idx = Math.floor(Date.now() / 864e5) % BRACKETS.length; const [title, list] = BRACKETS[idx];
    const b = S.bracket[today] || (S.bracket = { [today]: { round: list.slice(), next: [], i: 0 } })[today];
    const el = $("#ogBracket");
    if (b.champ) { el.innerHTML = `<p class="muted">${title} — seu campeão de hoje:</p><h3>🏆 ${b.champ}</h3><p class="muted">Volte amanhã para uma nova batalha.</p>`; return; }
    const a = b.round[b.i], c = b.round[b.i + 1];
    const label = b.round.length === 8 ? "Quartas" : b.round.length === 4 ? "Semifinal" : "Final";
    el.innerHTML = `<p class="muted">${title} · ${label}</p><div class="duel"><button class="opt" data-w="${a}">${a}</button><b>VS</b><button class="opt" data-w="${c}">${c}</button></div>`;
    el.querySelectorAll("[data-w]").forEach((x) => (x.onclick = () => {
      b.next.push(x.dataset.w); b.i += 2; S.stats.votes++; reward(`mata:${today}:${S.stats.votes % 7}`, 5, "Voto");
      if (b.i >= b.round.length) { if (b.next.length === 1) { b.champ = b.next[0]; unlock("champ"); } else { b.round = b.next; b.next = []; b.i = 0; } }
      if (S.stats.votes >= 5) unlock("vote5"); save(); renderBracket();
    }));
  }

  /* ---------- CONTAGENS REGRESSIVAS (vêm do calendário) ---------- */
  const events = () => (window.OG_CONTEUDO?.lancamentos || []).filter((x) => window.OG.when(x.inicio) > Date.now()).slice(0, 4);
  function renderCountdowns() {
    $("#ogCd").innerHTML = events().map((x) => {
      const ms = window.OG.when(x.inicio) - Date.now();
      return `<div class="cd"><div><b>${window.OG.esc(x.titulo)}</b><br><strong>${Math.floor(ms / 864e5)}d ${Math.floor((ms % 864e5) / 36e5)}h ${Math.floor((ms % 36e5) / 6e4)}m</strong></div><button class="btn ${S.alerts[x.id] ? "s" : ""} sm" data-al="${x.id}">${S.alerts[x.id] ? "🔔 Lembrete ativo" : "Me avise"}</button></div>`;
    }).join("") || `<p class="muted">Novas datas em breve.</p>`;
    document.querySelectorAll("[data-al]").forEach((b) => (b.onclick = async () => {
      const id = b.dataset.al; S.alerts[id] = !S.alerts[id]; save();
      if (S.alerts[id]) { unlock("alert"); if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission(); toast("Aviso quando você abrir o site. Para o celular, use + Agenda em Lançamentos."); }
      renderCountdowns();
    }));
  }
  function checkAlerts() {
    (window.OG_CONTEUDO?.lancamentos || []).forEach((x) => {
      if (S.alerts[x.id] && S.alerts[x.id] !== "done" && window.OG.when(x.inicio) <= Date.now()) {
        S.alerts[x.id] = "done"; save(); toast(`⏰ ${x.titulo} chegou!`);
        if ("Notification" in window && Notification.permission === "granted") new Notification("Órbita Geek", { body: `${x.titulo} chegou!` });
      }
    });
  }

  /* ---------- REAÇÕES NAS NOTÍCIAS (sua reação, sem números inventados) ---------- */
  const EMO = ["🔥", "😱", "😂", "💀"];
  function addReactions() {
    document.querySelectorAll("#news .ncard").forEach((card) => {
      if (card.querySelector(".reacts")) return;
      const id = card.dataset.slug;
      const box = document.createElement("div"); box.className = "reacts"; box.style.padding = "0 14px 14px";
      const draw = () => (box.innerHTML = EMO.map((e) => `<button class="${S.reacts[id] === e ? "sel" : ""}" data-e="${e}" aria-label="Reagir ${e}">${e}</button>`).join(""));
      draw();
      box.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-e]"); if (!b) return;
        S.reacts[id] = S.reacts[id] === b.dataset.e ? null : b.dataset.e;
        if (S.reacts[id]) reward(`reacao:${id}`, 2, "Reação");
        if (Object.values(S.reacts).filter(Boolean).length >= 10) unlock("react10");
        save(); draw();
      });
      card.appendChild(box);
    });
  }

  /* ---------- EASTER EGG DA SEMANA ---------- */
  function placeEgg() {
    if (S.egg === week) return;
    const seed = [...week].reduce((a, c) => a + c.charCodeAt(0), 0);
    const tabs = ["noticias", "filmes", "ofertas", "canais", "comunidade", "suporte"];
    const tab = tabs[seed % tabs.length];
    const egg = document.createElement("button"); egg.id = "ogEgg"; egg.textContent = "🥚"; egg.setAttribute("aria-label", "Easter egg escondido");
    egg.style.right = 20 + (seed % 60) + "px"; egg.style.bottom = 80 + (seed % 200) + "px"; egg.hidden = true;
    egg.onclick = () => { S.egg = week; save(); reward(`ovo:${week}`, 50, "Easter egg"); unlock("egg"); egg.remove(); toast("🥚 Você achou o Easter egg da semana!"); };
    document.body.appendChild(egg);
    const sync = () => (egg.hidden = !document.getElementById(tab)?.classList.contains("on"));
    new MutationObserver(sync).observe(document.getElementById(tab), { attributes: true, attributeFilter: ["class"] }); sync();
    S.eggHint = tab;
  }

  /* ---------- BACKUP DO PERFIL ---------- */
  // nunca exporta nem importa o token de login ou o controle de sincronização
  const isBackupKey = (k) => /^(orbita_|og_)/.test(k) && !/^orbita_(owner|sync_|session|cloud_)/.test(k);
  function exportProfile() {
    const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!isBackupKey(k)) continue; data[k] = localStorage.getItem(k); }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" })); a.download = "orbita-geek-perfil.json"; a.click();
    unlock("backup");
  }
  function importProfile(file) {
    file.text().then((t) => { const d = JSON.parse(t); Object.entries(d).filter(([k]) => isBackupKey(k)).forEach(([k, v]) => localStorage.setItem(k, v)); toast("Perfil restaurado!"); setTimeout(() => location.reload(), 700); }).catch(() => toast("Arquivo inválido"));
  }

  /* ---------- MONTA A ARENA ---------- */
  function build() {
    const sec = document.getElementById("arena"); if (!sec) return;
    sec.innerHTML = `
    <div class="head" style="margin-top:0"><div><span class="eyebrow">Arena interativa</span><h2 id="h-arena">Arena Órbita</h2><p class="muted">Quizzes, palpites, batalhas e desafios. Tudo rende XP e conquistas.</p></div><span class="live">Conquistas <b id="ogBadgeCount">0/9</b></span></div>
    <div class="agrid">
      <div class="card"><h3>🧠 Qual herói você é?</h3><div id="ogQuiz"></div></div>
      <div class="card"><h3>⚔️ Mata-mata do dia</h3><div id="ogBracket"></div></div>
      <div class="card"><h3>🔮 Palpite de nota</h3><p class="muted">Crave a nota que você acha que vai sair nas críticas.</p><div id="ogGuess"></div></div>
      <div class="card"><h3>⏰ Contagem regressiva</h3><div id="ogCd"></div></div>
      <div class="card full"><h3>🖥️ Desafio Monte seu PC</h3><div id="ogPC"></div></div>
      <div class="card full"><h3>🏅 Suas conquistas</h3><p class="muted">Dica: tem um 🥚 escondido em alguma aba do site nesta semana.</p><div class="badges" id="ogBadges"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn s sm" id="ogExp">💾 Baixar backup do perfil</button><label class="btn s sm" style="cursor:pointer">📂 Restaurar backup<input type="file" accept="application/json" id="ogImp" hidden></label></div>
        <p class="muted" style="font-size:.78rem;margin-top:8px">Sem conta, seu progresso fica só neste navegador. Entre na sua conta para salvá-lo na nuvem.</p></div>
    </div>`;
    $("#ogExp").onclick = exportProfile; $("#ogImp").onchange = (e) => e.target.files[0] && importProfile(e.target.files[0]);
    renderQuiz(); renderBracket(); renderGuesses(); renderCountdowns(); renderBadges();
    document.addEventListener("og:pc-entry", () => unlock("pc"));
    setInterval(() => { renderCountdowns(); checkAlerts(); }, 60000); checkAlerts();
    document.addEventListener("og:news", addReactions); addReactions();
    placeEgg();
    // atalho na home
    const exp = document.querySelector(".explore");
    if (exp && !exp.querySelector('[data-go="arena"]')) exp.insertAdjacentHTML("beforeend", `<button class="card exp tilt rv in" data-go="arena"><svg class="i"><use href="#i-star"/></svg><b>Arena</b><small>Quiz, mata-mata e desafios</small></button>`);
  }
  document.addEventListener("DOMContentLoaded", build);
})();
