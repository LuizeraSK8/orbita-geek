/* Órbita Geek — contas no servidor (Supabase Auth) e sincronização do progresso */
(() => {
  const SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  // Progresso pessoal que vai para a nuvem
  const KEYS = ["orbita_nick", "orbita_nick_color", "orbita_hero", "orbita_xp", "orbita_missions",
    "orbita_saved_news", "orbita_watchlist", "orbita_builds", "orbita_poll_vote",
    "orbita_quiz_done", "og_extras_v1"];
  // O que é apagado do aparelho ao sair da conta
  const LOCAL_ONLY = ["orbita_owner", "orbita_sync_hash", "orbita_sync_rev"];

  const $ = (id) => document.getElementById(id);
  const cfg = window.OG_SUPABASE || {};
  const configured = /^https?:\/\//.test(cfg.url || "") && Boolean(cfg.publishableKey);

  let db = null, user = null, mode = "login", ready = false, busy = false, reloading = false, lastNickError = "";

  const get = (k) => localStorage.getItem(k);
  const set = (k, v) => localStorage.setItem(k, v);
  const snapshot = (src = get) => {
    const out = {};
    KEYS.forEach((k) => { const v = src(k); if (v !== null && v !== undefined) out[k] = v; });
    return out;
  };
  const sig = (obj) => JSON.stringify(snapshot((k) => obj[k]));
  const toast = (m, t) => window.OG?.toast(m, t);
  const msg = (text, ok = false) => {
    const el = $("authMsg"); if (!el) return;
    el.className = `fmsg ${ok ? "ok" : "bad"}`; el.textContent = text;
  };
  const here = () => location.origin + location.pathname;

  function translate(error) {
    const t = String(error?.message || error || "");
    if (/invalid login credentials/i.test(t)) return "E-mail ou senha incorretos.";
    if (/email not confirmed/i.test(t)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
    if (/already (been )?registered/i.test(t)) return "Esse e-mail já tem conta. Use Entrar.";
    if (/not authorized/i.test(t)) return "O envio de e-mails do site ainda não foi configurado.";
    if (/rate limit|too many|security purposes/i.test(t)) return "Muitas tentativas. Aguarde um pouco e tente de novo.";
    if (/password/i.test(t)) return "Senha recusada: use uma senha mais forte, com 8 caracteres ou mais.";
    if (/fetch|network/i.test(t)) return "Sem conexão com o servidor.";
    return "Não foi possível concluir. " + t;
  }

  function reload() { reloading = true; location.reload(); }

  function wipeLocal() { [...KEYS, ...LOCAL_ONLY].forEach((k) => localStorage.removeItem(k)); }

  function applyCloud(data, rev) {
    KEYS.forEach((k) => (typeof data[k] === "string" ? set(k, data[k]) : localStorage.removeItem(k)));
    set("orbita_owner", user.id);
    set("orbita_sync_rev", rev);
    set("orbita_sync_hash", sig(data));
  }

  const fetchCloud = async () => {
    const { data, error } = await db.from("user_data").select("data, updated_at").eq("user_id", user.id).single();
    if (error) throw error;
    return data;
  };

  async function pushProfile() {
    const nick = get("orbita_nick") || "";
    const fields = {
      hero: get("orbita_hero") || "armadura",
      nick_color: get("orbita_nick_color") || "#f5b301",
      xp: Math.min(1000000, Math.max(0, parseInt(get("orbita_xp") || "0", 10) || 0)),
    };
    if (/^[A-Za-z0-9_]{3,16}$/.test(nick) && nick !== "Recruta") fields.nick = nick;
    let { error } = await db.from("profiles").update(fields).eq("id", user.id);
    if (error?.code === "23505") { // nick já usado por outro membro
      if (lastNickError !== nick) { lastNickError = nick; toast("Esse nick já é de outro membro. Escolha outro no perfil.", "warn"); }
      delete fields.nick;
      ({ error } = await db.from("profiles").update(fields).eq("id", user.id));
    }
    if (error) throw error;
  }

  // Grava na nuvem apenas se ninguém (outro aparelho) gravou depois da nossa última leitura
  async function push() {
    const snap = snapshot();
    await pushProfile();
    const { data, error } = await db.from("user_data").update({ data: snap })
      .eq("user_id", user.id).eq("updated_at", get("orbita_sync_rev")).select("updated_at");
    if (error) throw error;
    if (!data.length) {
      const cloud = await fetchCloud();
      applyCloud(cloud.data, cloud.updated_at);
      reload();
      return;
    }
    set("orbita_sync_rev", data[0].updated_at);
    set("orbita_sync_hash", sig(snap));
  }

  async function syncIfChanged() {
    if (!user || !ready || busy || reloading) return true;
    if (sig(snapshot()) === get("orbita_sync_hash")) return true;
    busy = true;
    try { await push(); return true; }
    catch (e) { console.warn("Órbita: falha ao sincronizar", e); return false; }
    finally { busy = false; }
  }

  async function onLogin() {
    const cloud = await fetchCloud();
    const owner = get("orbita_owner");
    const cloudEmpty = !Object.keys(cloud.data).length;

    if (cloudEmpty) {
      // Conta nova: leva o progresso feito como visitante (nunca o de outra conta)
      if (owner && owner !== user.id) wipeLocal();
      const { data: profile, error } = await db.from("profiles").select("nick").eq("id", user.id).single();
      if (error) throw error;
      const nickChanged = get("orbita_nick") !== profile.nick;
      set("orbita_nick", profile.nick);
      set("orbita_owner", user.id);
      set("orbita_sync_rev", cloud.updated_at);
      await push();
      ready = true;
      if (nickChanged) reload();
      return;
    }

    const sameOwner = owner === user.id;
    if (sameOwner && get("orbita_sync_rev") === cloud.updated_at) { ready = true; await syncIfChanged(); return; }

    // A nuvem é mais nova (ou o aparelho tinha dados de outra pessoa)
    if (!sameOwner) wipeLocal();
    const different = sig(snapshot()) !== sig(cloud.data);
    applyCloud(cloud.data, cloud.updated_at);
    ready = true;
    if (different) reload();
  }

  async function logout() {
    const saved = await syncIfChanged();
    if (reloading) return;
    if (!saved && !confirm("Não consegui salvar as últimas mudanças na nuvem. Sair mesmo assim?")) return;
    ready = false;
    await db.auth.signOut({ scope: "local" });
    wipeLocal();
    reload();
  }

  async function deleteAccount() {
    if (!confirm("Excluir sua conta e todos os dados salvos? Isso não pode ser desfeito.")) return;
    const { error } = await db.rpc("delete_my_account");
    if (error) return msg(translate(error));
    ready = false;
    await db.auth.signOut({ scope: "local" });
    wipeLocal();
    reload();
  }

  /* ---------- Janela de login ---------- */
  const openModal = () => { const m = $("authModal"); m.hidden = false; m.style.display = "grid"; };
  const closeModal = () => { const m = $("authModal"); m.hidden = true; m.style.display = "none"; };

  function setMode(next) {
    mode = next;
    const signedIn = mode === "account", signup = mode === "signup", reset = mode === "newpass";
    $("authTitle").textContent = signedIn ? "Sua conta" : reset ? "Criar nova senha" : "Entrar ou criar conta";
    $("authTabs").hidden = signedIn || reset;
    $("authForm").hidden = signedIn;
    $("accountBox").hidden = !signedIn;
    $("nickRow").hidden = !signup;
    $("emailRow").hidden = reset;
    $("authEmail").disabled = reset;
    $("authNick").disabled = !signup;
    $("forgotPass").hidden = mode !== "login";
    $("socialRow").hidden = signedIn || reset || !(cfg.providers || []).length;
    $("tabLogin").setAttribute("aria-pressed", String(mode === "login"));
    $("tabSignup").setAttribute("aria-pressed", String(signup));
    $("authPass").autocomplete = signup || reset ? "new-password" : "current-password";
    $("authPass").minLength = signup || reset ? 8 : 6;
    $("authSubmit").textContent = signup ? "Criar conta" : reset ? "Salvar nova senha" : "Entrar";
    if ($("signupBenefits")) $("signupBenefits").hidden = !signup;
    if ($("authLead")) {
      $("authLead").textContent = signup
        ? "Crie sua conta gratuita e leve seu progresso atual direto para a Órbita."
        : reset
          ? "Escolha uma senha forte para proteger sua conta."
          : "Entre no QG para salvar seu XP, builds e conquistas na nuvem.";
    }
    if (signup) {
      const curHero = get("orbita_hero") || document.body.dataset.hero || "armadura";
      document.querySelectorAll("#authSuits .auth-suit").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.suit === curHero)));
    }
    if (signedIn) $("accountEmail").textContent = user?.email || "";
    msg("", true);
  }

  async function submit(e) {
    e.preventDefault();
    if (!db) return;
    const email = $("authEmail").value.trim();
    const password = $("authPass").value;
    const nick = $("authNick").value.trim();
    if (mode !== "newpass" && !/^\S+@\S+\.\S+$/.test(email)) return msg("Informe um e-mail válido.");
    if (password.length < (mode === "login" ? 6 : 8)) return msg(`A senha precisa de ao menos ${mode === "login" ? 6 : 8} caracteres.`);
    if (mode === "signup" && !/^[A-Za-z0-9_]{3,16}$/.test(nick)) return msg("Nick: de 3 a 16 letras, números ou _.");
    $("authSubmit").disabled = true;
    msg("Aguarde...", true);
    try {
      if (mode === "newpass") {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw error;
        $("authPass").value = "";
        setMode("account"); msg("Senha alterada!", true);
      } else if (mode === "signup") {
        const pattern = nick.replace(/_/g, "\\_");
        const taken = await db.from("profiles").select("id").ilike("nick", pattern).limit(1);
        if (taken.error) throw taken.error;
        if (taken.data.length) return msg("Esse nick já está em uso.");
        const { data, error } = await db.auth.signUp({ email, password, options: { data: { nick }, emailRedirectTo: here() } });
        if (error) throw error;
        $("authPass").value = "";
        if (!data.session) msg("Quase lá! Abra o link de confirmação enviado ao seu e-mail. Se você já tem conta, use Entrar.", true);
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        $("authPass").value = "";
      }
    } catch (err) { msg(translate(err)); }
    finally { $("authSubmit").disabled = false; }
  }

  async function forgot() {
    const email = $("authEmail").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return msg("Digite seu e-mail acima e clique de novo.");
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: here() });
    if (error) return msg(translate(error));
    msg("Se houver uma conta com esse e-mail, você receberá o link de recuperação.", true);
  }

  async function social(provider) {
    const { error } = await db.auth.signInWithOAuth({ provider, options: { redirectTo: here() } });
    if (error) msg(translate(error));
  }

  const loadSDK = () => new Promise((resolve, reject) => {
    if (window.supabase?.createClient) return resolve();
    const s = document.createElement("script");
    s.src = SDK; s.onload = resolve; s.onerror = () => reject(new Error("network"));
    document.head.appendChild(s);
  });

  async function init() {
    const bar = document.querySelector(".header-tools");
    if (!bar || !$("authModal")) return;
    localStorage.removeItem("orbita_session"); // restos do login antigo (simulado)
    localStorage.removeItem("orbita_cloud_profile");

    const openBtn = document.createElement("button");
    openBtn.type = "button"; openBtn.className = "btn s"; openBtn.id = "openAuth"; openBtn.textContent = "Entrar";
    bar.append(openBtn);
    openBtn.addEventListener("click", () => { setMode(user ? "account" : "login"); if (!configured) showOffline(); openModal(); });
    $("closeAuth").addEventListener("click", closeModal);
    $("authModal").addEventListener("click", (e) => { if (e.target === $("authModal")) closeModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("authModal").hidden) closeModal(); });
    $("tabLogin").addEventListener("click", () => setMode("login"));
    $("tabSignup").addEventListener("click", () => setMode("signup"));
    $("authForm").addEventListener("submit", submit);
    document.querySelectorAll("#authSuits .auth-suit").forEach((b) => {
      b.addEventListener("click", () => {
        const hero = b.dataset.suit;
        set("orbita_hero", hero);
        document.body.dataset.hero = hero;
        document.querySelectorAll("#authSuits .auth-suit").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        document.querySelector(`[data-hero-pick="${hero}"]`)?.click();
      });
    });
    setMode("login");

    const showOffline = (text = "As contas ainda não foram ativadas neste site. Seu progresso segue salvo neste navegador.") => {
      $("authSubmit").disabled = true; $("forgotPass").hidden = true; $("socialRow").hidden = true; msg(text);
    };
    // ponte usada pela comunidade
    const bridge = { db: null, failed: false, get user() { return user; }, openLogin: () => openBtn.click() };
    window.OG_DB = bridge;
    const announce = (name) => document.dispatchEvent(new Event(name));
    if (!configured) return announce("og:db");

    try {
      await loadSDK();
      db = window.supabase.createClient(cfg.url, cfg.publishableKey);
      bridge.db = db; announce("og:db");
    } catch (_) {
      bridge.failed = true; announce("og:db");
      openBtn.addEventListener("click", () => showOffline("Não foi possível conectar ao servidor. Recarregue a página."));
      return;
    }

    $("forgotPass").addEventListener("click", forgot);
    $("loginGoogle").addEventListener("click", () => social("google"));
    $("loginDiscord").addEventListener("click", () => social("discord"));
    $("loginGoogle").hidden = !(cfg.providers || []).includes("google");
    $("loginDiscord").hidden = !(cfg.providers || []).includes("discord");
    $("logoutBtn").addEventListener("click", logout);
    $("deleteBtn").addEventListener("click", deleteAccount);

    let handledUser = null;
    db.auth.onAuthStateChange((event, session) => {
      // setTimeout evita travar o SDK ao chamar o banco de dentro deste aviso
      setTimeout(async () => {
        user = session?.user || null;
        openBtn.textContent = user ? "Minha conta" : "Entrar";
        announce("og:auth");
        if (event === "PASSWORD_RECOVERY") { setMode("newpass"); openModal(); }
        if (!user) { handledUser = null; ready = false; return; }
        if (handledUser === user.id) return;
        handledUser = user.id;
        try {
          await onLogin();
          if (!reloading && mode !== "newpass" && !$("authModal").hidden) { closeModal(); toast("Conectado! Progresso salvo na nuvem.", "lvl"); }
        } catch (e) {
          console.warn("Órbita: falha ao carregar a conta", e);
          handledUser = null;
          toast("Entrou, mas não consegui carregar seus dados. Recarregue a página.", "warn");
        }
      }, 0);
    });

    setInterval(syncIfChanged, 4000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") syncIfChanged(); });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
