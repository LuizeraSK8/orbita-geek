/* Opcional (precisa do Node.js): rode "node gerar-paginas.js" depois de preencher siteUrl ou publicar matérias.
   Cria uma página por matéria (com prévia própria no WhatsApp/Discord), o sitemap.xml
   e coloca o endereço completo na prévia social da página inicial. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = __dirname, box = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(dir, "conteudo.js"), "utf8"), box);
const C = box.window.OG_CONTEUDO, base = (C.siteUrl || "").replace(/\/$/, "");
if (!/^https:\/\//.test(base)) { console.error('Preencha "siteUrl" (https://...) no conteudo.js.'); process.exit(1); }
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const abs = (u) => (/^https:\/\//.test(u) ? u : `${base}/${u.replace(/^\.?\//, "")}`);
const meta = (title, desc, image, url, type) => `<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Órbita Geek">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">`;
const urls = [`${base}/`];
for (const [section, list] of [["noticias", C.noticias], ["opiniao", C.opinioes]]) {
  const out = path.join(dir, section);
  fs.rmSync(out, { recursive: true, force: true });
  for (const a of list || []) {
    if (!/^[a-z0-9-]+$/i.test(a.slug)) throw new Error(`slug inválido: ${a.slug}`);
    fs.mkdirSync(out, { recursive: true });
    const url = `${base}/${section}/${a.slug}.html`;
    fs.writeFileSync(path.join(out, `${a.slug}.html`), `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(a.titulo)} — Órbita Geek</title>
${meta(a.titulo, a.resumo, abs(a.imagem || "og-imagem.jpg"), url, "article")}
<style>body{margin:0;background:#06080e;color:#eef1f7;font:17px/1.65 system-ui,sans-serif}main{max-width:720px;margin:auto;padding:24px 20px}a{color:#f5b301}img{max-width:100%;border-radius:10px}small{color:#8e98ae}</style></head><body><main>
<a href="../index.html#/${section}">← Órbita Geek</a><h1>${esc(a.titulo)}</h1><small>${esc(a.autor || "Órbita Geek")} · ${esc(a.data.split("-").reverse().join("/"))}${a.nota != null ? ` · Nota ${esc(a.nota)}/10` : ""}</small>
${a.imagem ? `<p><img src="${esc(abs(a.imagem))}" alt=""><br><small>${esc(a.credito || "")}</small></p>` : ""}
${(a.texto || []).map((p) => `<p>${esc(p)}</p>`).join("\n")}
${/^https?:\/\//.test(a.fonteUrl || "") ? `<p><a href="${esc(a.fonteUrl)}" rel="noopener noreferrer">Fonte: ${esc(a.fonte || a.fonteUrl)}</a></p>` : ""}
<p><a href="../index.html#/comunidade">Comente com a galera no QG →</a></p></main></body></html>`);
    urls.push(url);
  }
}
fs.writeFileSync(path.join(dir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${esc(u)}</loc></url>`).join("")}</urlset>\n`);
fs.writeFileSync(path.join(dir, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
const index = path.join(dir, "index.html");
const block = `<!-- PREVIA-SOCIAL (atualizado pelo gerar-paginas.js quando siteUrl estiver preenchido) -->\n${meta("Órbita Geek — A comunidade geek reunida", "Games, filmes, séries, Monte seu PC e comunidade.", `${base}/og-imagem.jpg`, `${base}/`, "website").replace(/^<meta name="description"[^\n]*\n/, "")}\n<!-- /PREVIA-SOCIAL -->`;
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace(/<!-- PREVIA-SOCIAL[\s\S]*?<!-- \/PREVIA-SOCIAL -->/, () => block));
console.log(`Pronto: ${urls.length - 1} página(s) de matéria, sitemap.xml e prévia social.`);
