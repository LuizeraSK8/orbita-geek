// Órbita Geek — coletor automático de notícias (Supabase Edge Function "coletar-noticias").
// Lê os feeds RSS/Atom abaixo e guarda título, resumo curto, imagem real, fonte e link original.
// Notícia sem imagem não é publicada. Guia de instalação no LEIA-ME.md.

declare const Deno: any;

// ===== SEUS PORTAIS (pode adicionar ou remover) =====
// hosts: domínios em que o coletor pode abrir a matéria para buscar a imagem de capa
// soGeek: true = em portal de assuntos gerais, só entra o que for do universo geek/tech
export const FEEDS = [
  { fonte: "IGN Brasil", url: "https://br.ign.com/feed.xml", categoria: "Games", hosts: ["ign.com"], soGeek: false },
  { fonte: "Tecnoblog", url: "https://tecnoblog.net/feed/", categoria: "Tecnologia", hosts: ["tecnoblog.net"], soGeek: true },
  { fonte: "Canaltech", url: "https://canaltech.com.br/rss/", categoria: "Tecnologia", hosts: ["canaltech.com.br"], soGeek: true },
];
const MAX_POR_FEED = 20;      // matérias analisadas por portal a cada rodada
const MAX_PAGINAS = 18;       // páginas abertas por rodada (só quando o feed não traz imagem)
const DIAS_GUARDADOS = 45;    // notícias mais antigas são apagadas
const UA = "OrbitaGeekBot/1.0 (leitor de RSS)";

/* ---------- texto ---------- */
const NOMES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»", deg: "°", ordm: "º", ordf: "ª",
  aacute: "á", agrave: "à", acirc: "â", atilde: "ã", eacute: "é", ecirc: "ê", iacute: "í", oacute: "ó",
  ocirc: "ô", otilde: "õ", uacute: "ú", uuml: "ü", ccedil: "ç", Aacute: "Á", Agrave: "À", Acirc: "Â",
  Atilde: "Ã", Eacute: "É", Ecirc: "Ê", Iacute: "Í", Oacute: "Ó", Ocirc: "Ô", Otilde: "Õ", Uacute: "Ú", Ccedil: "Ç",
};
export function decodificar(s: string): string {
  return String(s ?? "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (tudo, e) => {
    if (e[0] !== "#") return NOMES[e] ?? tudo;
    const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
  });
}
const semCdata = (s: string) => String(s ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
// HTML guardado dentro do XML pode vir escapado (&lt;p&gt;) ou em CDATA
const htmlDe = (bruto: string) => (/<!\[CDATA\[/.test(bruto) ? semCdata(bruto) : decodificar(bruto));
export function textoPuro(bruto: string): string {
  return decodificar(htmlDe(bruto).replace(/<(script|style|figure)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ").trim();
}
function cortar(s: string, max: number): string {
  if (s.length <= max) return s;
  const parte = s.slice(0, max - 1);
  return `${parte.slice(0, parte.lastIndexOf(" ") > max * 0.6 ? parte.lastIndexOf(" ") : parte.length).replace(/[\s,.;:–-]+$/, "")}…`;
}
const simples = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* ---------- XML ---------- */
const tag = (bloco: string, nome: string): string =>
  bloco.match(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}\\s*>`, "i"))?.[1] ?? "";
function atributos(marca: string): Record<string, string> {
  const o: Record<string, string> = {};
  for (const m of marca.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o[m[1].toLowerCase()] = decodificar(m[2] ?? m[3] ?? "");
  return o;
}
const marcas = (bloco: string, nome: string) => [...bloco.matchAll(new RegExp(`<${nome}\\b[^>]*>`, "gi"))].map((m) => atributos(m[0]));

export function urlSegura(u: string, base?: string): string {
  try {
    const x = new URL(String(u).trim(), base);
    if (x.protocol === "http:") x.protocol = "https:";
    if (x.protocol !== "https:" || x.username || x.password || x.port) return "";
    return x.href.length <= 1000 ? x.href : "";
  } catch (_) { return ""; }
}
const IMAGEM_RUIM = /gravatar|\/emoji|smilies|feedburner|doubleclick|pixel|spacer|1x1|blank\.|placeholder|avatar|logo|sprite|\.svg(\?|$)|\.gif(\?|$)/i;
function imagemValida(u: string, base: string, largura?: string): string {
  const s = urlSegura(u, base);
  if (!s || IMAGEM_RUIM.test(s) || (largura && Number(largura) > 0 && Number(largura) < 200)) return "";
  return s;
}

// ordem: media:content (a maior) → enclosure → imagem no corpo → miniatura
export function imagemDoItem(bloco: string, base: string): string {
  const media = marcas(bloco, "media:content")
    .filter((a) => a.url && (a.medium === "image" || /^image\//.test(a.type || "") || (!a.medium && !a.type && /\.(jpe?g|png|webp|avif)(\?|$)/i.test(a.url))))
    .sort((a, b) => Number(b.width || 0) - Number(a.width || 0));
  for (const a of media) { const s = imagemValida(a.url, base, a.width); if (s) return s; }
  for (const a of marcas(bloco, "enclosure")) { if (/^image\//.test(a.type || "")) { const s = imagemValida(a.url, base); if (s) return s; } }
  for (const nome of ["content:encoded", "content", "description", "summary"]) {
    for (const m of htmlDe(tag(bloco, nome)).matchAll(/<img\b[^>]*>/gi)) {
      const a = atributos(m[0]);
      const s = imagemValida(a["data-src"] || a.src || "", base, a.width); if (s) return s;
    }
  }
  for (const a of marcas(bloco, "media:thumbnail")) { const s = imagemValida(a.url || "", base, a.width); if (s) return s; }
  return "";
}

// imagem de capa que o próprio portal declara para a matéria (og:image / twitter:image)
export function imagemDaPagina(html: string, base: string): string {
  const metas = marcas(html, "meta");
  for (const chave of ["og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"]) {
    const m = metas.find((a) => (a.property || a.name || "").toLowerCase() === chave);
    const s = m ? imagemValida(m.content || "", base) : "";
    if (s) return s;
  }
  return "";
}

export function lerFeed(xml: string, base: string) {
  const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  return blocos.map((b) => {
    const links = marcas(b, "link");
    const atom = links.find((a) => a.href && (!a.rel || a.rel === "alternate"));
    const guid = decodificar(semCdata(tag(b, "guid"))).trim();
    const link = urlSegura(decodificar(semCdata(tag(b, "link"))).trim() || atom?.href || (/^https?:/.test(guid) ? guid : "") || "x:", base);
    const quando = new Date(textoPuro(tag(b, "pubDate") || tag(b, "published") || tag(b, "dc:date") || tag(b, "updated")));
    const categorias = [...b.matchAll(/<category\b[^>]*?(?:\/>|>([\s\S]*?)<\/category>)/gi)]
      .map((m) => textoPuro(m[1] || atributos(m[0]).term || ""));
    const resumo = textoPuro(tag(b, "description") || tag(b, "summary") || tag(b, "content:encoded") || tag(b, "content"))
      .replace(/\s*(O post|The post) .*(apareceu primeiro|appeared first).*$/i, "")
      .replace(/\s*(Leia mais|Continue lendo|Read more)\s*(\.\.\.|…)?\s*$/i, "");
    return {
      titulo: cortar(textoPuro(tag(b, "title")), 200), resumo: cortar(resumo, 220), link,
      publicado: isNaN(+quando) ? null : quando, categorias, imagem: imagemDoItem(b, link || base),
    };
  }).filter((i) => i.titulo && i.link);
}

/* ---------- filtros e categorias ---------- */
const PROMO = /\b(ofertas?|promoc(ao|oes)|cupo(m|ns)|descontos?|black friday|cyber ?monday|cashback|frete gratis|menor preco|imperdive(l|is)|barat(o|a|os|as|inho|inha)|liquidacao|queima de estoque|prime day)\b|(por|abaixo de|a partir de|menos de)( apenas)? r\$|r\$ ?[\d.,]+ (no|na) (amazon|mercado livre|kabum|magalu|shopee|aliexpress)|\/(ofertas?|achados|promocoes|cupons)(\/|-)/i;
export const ehPromocao = (titulo: string, link: string) => PROMO.test(simples(`${titulo} ${link}`));

const REGRAS: [string, RegExp][] = [
  ["HQs & Mangás", /\b(manga|mangas|manhwa|hqs?|quadrinhos?|gibis?|anime|animes|crunchyroll|shonen)\b/],
  ["Games", /\b(games?|gamer|gaming|jogos?|videogames?|ps[45]|playstation|xbox|nintendo|switch 2|steam deck|steam|gta|minecraft|fortnite|zelda|pokemon|game pass|dlc|gameplay|esports?)\b/],
  ["Séries", /\b(series?|temporadas?|episodios?|seriado)\b/],
  ["Cinema", /\b(filmes?|cinemas?|bilheteria|estreia|trailer|teaser|longa|oscar|marvel studios)\b/],
  ["Tecnologia", /\b(hardware|processador(es)?|placas? de video|gpus?|cpus?|notebooks?|pcs?|smartphones?|celular(es)?|iphone|android|galaxy|nvidia|amd|intel|ryzen|geforce|radeon|windows|linux|apple|google|samsung|chips?|ssd|monitor|console|realidade virtual|robos?|inteligencia artificial|ia|chatgpt|apps?|software)\b/],
];
const GERAL_GEEK = /\b(marvel|dc comics|star wars|netflix|prime video|disney\+?|hbo|nerd|geek|super-?herois?)\b/;
const FORA = /\b(eleic(ao|oes)|eleitoral|vacinas?|imposto|inss|fgts|loteria|mega-sena|horoscopo|concurso publico|dieta|emagrec\w*)\b/;

export function classificar(item: { titulo: string; categorias: string[]; link: string }, feed: { categoria: string; soGeek: boolean }): string | null {
  const titulo = simples(item.titulo);
  const resto = simples(`${item.categorias.join(" ")} ${new URL(item.link).pathname.replace(/[/-]+/g, " ")}`);
  if (feed.soGeek && FORA.test(titulo)) return null;
  // o título manda; categorias do portal e endereço servem de apoio
  const achou = REGRAS.find(([, r]) => r.test(titulo)) ?? REGRAS.find(([, r]) => r.test(resto));
  if (achou) return achou[0];
  if (!feed.soGeek || GERAL_GEEK.test(`${titulo} ${resto}`)) return feed.categoria;
  return null;
}

/* ---------- rede ---------- */
const doPortal = (url: string, hosts: string[]) => {
  const h = new URL(url).hostname;
  return hosts.some((d) => h === d || h.endsWith(`.${d}`));
};
// só abre endereços https dos domínios do portal, inclusive depois de redirecionamentos
async function baixar(url: string, hosts: string[], limite: number, buscar: typeof fetch): Promise<string> {
  let atual = url;
  for (let salto = 0; salto < 4; salto++) {
    if (!urlSegura(atual) || !doPortal(atual, hosts)) throw new Error("endereço fora do portal");
    const r = await buscar(atual, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": UA, Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html" } });
    if (r.status >= 300 && r.status < 400) { atual = urlSegura(r.headers.get("location") || "", atual); continue; }
    if (!r.ok) throw new Error(`resposta ${r.status}`);
    const leitor = r.body!.getReader(), partes: Uint8Array[] = [];
    let total = 0;
    while (total < limite) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); total += value.length; }
    await leitor.cancel().catch(() => {});
    const bytes = new Uint8Array(total); let p = 0;
    for (const x of partes) { bytes.set(x, p); p += x.length; }
    const inicio = new TextDecoder("latin1").decode(bytes.slice(0, 200));
    const charset = r.headers.get("content-type")?.match(/charset=["']?([\w-]+)/i)?.[1] || inicio.match(/encoding=["']([\w-]+)["']/i)?.[1] || "utf-8";
    try { return new TextDecoder(charset).decode(bytes); } catch (_) { return new TextDecoder().decode(bytes); }
  }
  throw new Error("redirecionamentos demais");
}

export async function coletar(jaSalvos: Set<string>, buscar: typeof fetch = fetch, feeds = FEEDS, agora = new Date()) {
  const novas: Record<string, string>[] = [], relatorio: Record<string, unknown>[] = [];
  const limiteData = agora.getTime() - DIAS_GUARDADOS * 864e5;
  let paginas = 0;
  for (const feed of feeds) {
    const r = { fonte: feed.fonte, lidas: 0, novas: 0, promocoes: 0, foraDoTema: 0, semImagem: 0, erro: "" };
    relatorio.push(r);
    try {
      const itens = lerFeed(await baixar(feed.url, feed.hosts.concat(new URL(feed.url).hostname), 4_000_000, buscar), feed.url);
      r.lidas = itens.length;
      if (!itens.length) r.erro = "nenhum item reconhecido no feed";
      for (const item of itens.slice(0, MAX_POR_FEED)) {
        if (jaSalvos.has(item.link) || (item.publicado && item.publicado.getTime() < limiteData)) continue;
        if (ehPromocao(item.titulo, item.link)) { r.promocoes++; continue; }
        const categoria = classificar(item, feed);
        if (!categoria) { r.foraDoTema++; continue; }
        let imagem = item.imagem;
        if (!imagem && paginas < MAX_PAGINAS && doPortal(item.link, feed.hosts)) {
          paginas++;
          imagem = await baixar(item.link, feed.hosts, 600_000, buscar).then((h) => imagemDaPagina(h, item.link), () => "");
        }
        if (!imagem) { r.semImagem++; continue; }
        jaSalvos.add(item.link);
        const data = item.publicado && item.publicado <= agora ? item.publicado : agora;
        novas.push({ link: item.link, title: item.titulo, summary: item.resumo, image: imagem, source: feed.fonte, category: categoria, published_at: data.toISOString() });
        r.novas++;
      }
    } catch (e) { r.erro = String((e as Error).message || e); }
  }
  return { novas, relatorio };
}

/* ---------- servidor ---------- */
function chaveDoServidor(): string {
  try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); const v = k.default || Object.values(k)[0]; if (v) return String(v); } catch (_) { /* usa a antiga */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}
function iguais(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return d === 0;
}
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

export async function atender(req: Request, buscar: typeof fetch = fetch): Promise<Response> {
  const senha = Deno.env.get("NEWS_CRON_SECRET") || "";
  if (senha.length < 24) return json({ erro: "Crie o segredo NEWS_CRON_SECRET com pelo menos 24 caracteres." }, 500);
  if (req.method !== "POST" || !iguais(req.headers.get("x-cron-secret") || "", senha)) return json({ erro: "não autorizado" }, 401);
  const base = Deno.env.get("SUPABASE_URL"), chave = chaveDoServidor();
  if (!base || !chave) return json({ erro: "configuração do servidor incompleta" }, 500);
  const banco = async (caminho: string, opcoes: RequestInit = {}) => {
    const headers: Record<string, string> = { apikey: chave, "Content-Type": "application/json", ...(opcoes.headers as Record<string, string>) };
    if (!chave.startsWith("sb_")) headers.Authorization = `Bearer ${chave}`;
    const r = await buscar(`${base}/rest/v1/${caminho}`, { ...opcoes, headers });
    if (!r.ok) throw new Error(`banco respondeu ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return r;
  };
  try {
    const salvos = await (await banco("auto_news?select=link&order=published_at.desc&limit=1000")).json();
    const { novas, relatorio } = await coletar(new Set<string>(salvos.map((x: { link: string }) => x.link)), buscar);
    if (novas.length) await banco("auto_news?on_conflict=link", { method: "POST", body: JSON.stringify(novas), headers: { Prefer: "resolution=ignore-duplicates,return=minimal" } });
    const velho = new Date(Date.now() - DIAS_GUARDADOS * 864e5).toISOString();
    await banco(`auto_news?published_at=lt.${velho}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    console.log(JSON.stringify(relatorio));
    return json({ salvas: novas.length, portais: relatorio });
  } catch (e) {
    console.error(e);
    return json({ erro: String((e as Error).message || e) }, 500);
  }
}

if (typeof Deno !== "undefined" && Deno.serve) Deno.serve((req: Request) => atender(req));
