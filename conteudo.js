/* ============================================================
   ÓRBITA GEEK — SEU CONTEÚDO
   Este é o arquivo que você edita no dia a dia. Guia no LEIA-ME.md.
   Tudo que estiver vazio aparece no site como "em breve".
   ============================================================ */
window.OG_CONTEUDO = {
  siteUrl: "",      // seu domínio, ex.: "https://orbitageek.com.br"
  contato: "",      // e-mail público de contato
  redes: { instagram: "", discord: "", youtube: "", tiktok: "" }, // links completos
  podcastSpotify: "",   // link "embed" do Spotify
  playlistYouTube: "",  // link "embed" da sua playlist

  /* SLIDES DO CARROSSEL DE BOAS-VINDAS (na aba QG / Início) */
  heroSlides: [
    {
      badge: "QG da Comunidade",
      title: "Chat, Mural e Duelo da Semana",
      desc: "Troque ideia com a galera, publique no mural e vote nos duelos que movimentam a Órbita.",
      image: "./og-imagem.jpg",
      cta: "Abrir Comunidade",
      action: { type: "tab", value: "comunidade", subtab: "c-qg" }
    },
    {
      badge: "Desafio PC",
      title: "Monte o melhor PC gamer até R$ 5.000",
      desc: "Inscreva sua build da semana, vote nas melhores configurações e suba na disputa.",
      image: "./og-imagem.jpg",
      cta: "Ir para a Arena",
      action: { type: "tab", value: "arena" }
    },
    {
      badge: "Radar Pop & Games",
      title: "CCXP26, estreias e últimas notícias",
      desc: "Acompanhe os eventos e lançamentos de dezembro e avalie os títulos assim que estrearem.",
      image: "./og-imagem.jpg",
      cta: "Ver Notícias",
      action: { type: "tab", value: "noticias" }
    },
    {
      badge: "Criadores",
      title: "Divulgue seu canal na Órbita",
      desc: "Envie seu canal do YouTube, Twitch ou TikTok para aprovação e faça parte da vitrine.",
      image: "./og-imagem.jpg",
      cta: "Explorar Canais",
      action: { type: "tab", value: "canais" }
    }
  ],

  /* NOTÍCIAS INICIAIS (aparecem mesmo sem linhas na tabela auto_news do Supabase) */
  noticias: [
    {
      slug: "ccxp26-contagem-reta-sao-paulo-expo",
      titulo: "CCXP26 entra na reta final no São Paulo Expo",
      resumo: "De 3 a 6 de dezembro, o evento reúne painéis, estúdios e ativações de games, filmes e séries em São Paulo.",
      categoria: "Cinema",
      data: "2026-12-01",
      autor: "Luizera",
      imagem: "./og-imagem.jpg",
      credito: "Órbita Geek",
      fonte: "CCXP",
      fonteUrl: "https://ccxp.com.br/",
      texto: [
        "A contagem regressiva para a CCXP26 já está no radar da comunidade. Entre os dias 3 e 6 de dezembro, o São Paulo Expo recebe fãs de cinema, séries, HQs e games.",
        "Se você vai acompanhar de casa ou presencialmente, vale ficar de olho nos anúncios de trailers, bastidores e novidades da cultura pop ao longo do fim de semana."
      ]
    },
    {
      slug: "vingadores-doutor-destino-e-duna-3-dezembro",
      titulo: "Dezembro promete nos cinemas: Vingadores: Doutor Destino e Duna: Parte Três",
      resumo: "As duas grandes estreias chegam em dias consecutivos em dezembro e já movimentam apostas e debates entre os fãs.",
      categoria: "Cinema",
      data: "2026-12-01",
      autor: "Luizera",
      imagem: "./og-imagem.jpg",
      credito: "Órbita Geek",
      fonte: "Disney / Omelete",
      fonteUrl: "https://imprensa.disney.com.br/novidades/a-marvel-studios-apresenta-o-trailer-e-o-p%C3%B4ster-finais-de-vingadores-doutor-destino",
      texto: [
        "Dezembro chega pesado para quem acompanha cinema: Vingadores: Doutor Destino estreia no Brasil em 16 de dezembro e Duna: Parte Três chega logo na sequência, em 17 de dezembro.",
        "Já dá para marcar na watchlist, preparar as teorias no QG e acompanhar a contagem regressiva na aba de filmes."
      ]
    },
    {
      slug: "the-game-awards-2026-e-lancamentos-de-dezembro",
      titulo: "The Game Awards 2026 lidera o radar gamer de dezembro",
      resumo: "Premiação acontece em 10 de dezembro em meio a lançamentos como Dragon Quest Monsters: Withered World e Petit Planet.",
      categoria: "Games",
      data: "2026-12-01",
      autor: "Luizera",
      imagem: "./og-imagem.jpg",
      credito: "Órbita Geek",
      fonte: "The Game Awards",
      fonteUrl: "https://thegameawards.com/news/tga-returns-december-10-2026",
      texto: [
        "Além das estreias de dezembro nos PCs e consoles, o The Game Awards 2026 acontece no dia 10 de dezembro às 21h30 (horário de Brasília).",
        "É o momento de acompanhar os vencedores do ano, trailers inéditos e o que promete dominar os próximos meses no PC e nos consoles."
      ]
    },
    {
      slug: "gta-6-atualizacao-ps5-xbox-e-expansoes-laterais",
      titulo: "GTA 6 recebe grande atualização nos consoles e mira expansões mais rápidas",
      resumo: "Patch corrige bugs de campanha, troca de personagens e visuais, enquanto rumores apontam foco em expansões laterais.",
      categoria: "Games",
      data: "2026-12-01",
      autor: "Luizera",
      imagem: "./og-imagem.jpg",
      credito: "Órbita Geek",
      fonte: "Veja / Pure Xbox",
      fonteUrl: "https://veja.abril.com.br/tecnologia/saiba-o-que-muda-em-gta-6-apos-grande-atualizacao-para-o-ps5-e-xbox-series/",
      texto: [
        "GTA 6 recebeu atualização relevante no PS5 e Xbox Series X|S, corrigindo travamentos na troca de personagens, missões e falhas visuais como reflexos e pop-in de objetos.",
        "Nos bastidores, relatórios apontam que a base técnica do jogo foi pensada para permitir expansões single-player mais ágeis no futuro."
      ]
    },
    {
      slug: "nvidia-dlss-5-rtx-50-e-cronograma-arquitetura-rubin",
      titulo: "DLSS 5 avança na série RTX 50 enquanto vazamentos citam arquitetura Rubin",
      resumo: "Novo modelo do DLSS promete maior eficiência e menor uso de VRAM nas RTX 50, ao mesmo tempo que surgem rumores sobre a linha RTX 60.",
      categoria: "Tecnologia",
      data: "2026-12-01",
      autor: "Luizera",
      imagem: "./og-imagem.jpg",
      credito: "Órbita Geek",
      fonte: "Shattered / Última Ficha",
      fonteUrl: "https://shattered.io/dlss-5-supported-cards-rtx-5090-vs-rtx-4090-2x-faster-model-dec-1/",
      texto: [
        "O DLSS 5 segue focado inicialmente nas placas GeForce RTX 50, trazendo ganhos de eficiência e redução de consumo de VRAM em jogos compatíveis.",
        "Para quem acompanha hardware e otimização no PC, também circulam informações sobre o cronograma da arquitetura Rubin para a próxima geração."
      ]
    },
    {
      slug: "arc-raiders-pve-permanente-e-salto-de-hardware-no-pc",
      titulo: "ARC Raiders ganha modo PvE permanente e o radar do salto de hardware no PC",
      resumo: "Comunidade celebra alternativa PvE em ARC Raiders, enquanto o mercado de PC acompanha exigências maiores de VRAM, RAM e SSD.",
      categoria: "Games",
      data: "2026-12-01",
      autor: "Luizera",
      imagem: "./og-imagem.jpg",
      credito: "Órbita Geek",
      fonte: "Push Square / Terabyte",
      fonteUrl: "https://www.pushsquare.com/news/2026/12",
      texto: [
        "ARC Raiders confirmou a chegada de opção PvE permanente após testes bem recebidos pelos jogadores que buscavam menos confronto direto PvPvE.",
        "Enquanto isso, o cenário de PC reforça que placas com mais VRAM, 16 GB+ de RAM e SSD rápido fazem diferença real nos títulos mais recentes."
      ]
    },
    {
      slug: "estreias-de-dezembro-no-cinema-e-streaming",
      titulo: "Cinema e streaming fecham o ano com blockbusters e estreias aguardadas",
      resumo: "Além de Vingadores e Duna nos cinemas, dezembro traz séries e novidades para maratonar até a virada do ano.",
      categoria: "Séries",
      data: "2026-12-01",
      autor: "Luizera",
      imagem: "./og-imagem.jpg",
      credito: "Órbita Geek",
      fonte: "Blex Media",
      fonteUrl: "https://blexmedia.com/december-2026-watchlist-whats-premiering-before-the-year-ends/",
      texto: [
        "Dezembro reúne grandes estreias tanto nas salas de cinema quanto nos serviços de streaming e TV.",
        "Vale separar os títulos para acompanhar entre as sessões de live e os debates da comunidade."
      ]
    }
  ],

  /* OPINIÃO DO LUIZERA — mesmo modelo; "nota" (0 a 10) é opcional */
  opinioes: [],

  /* CALENDÁRIO — datas conferidas em 1º/12/2026. Confira antes de divulgar: elas podem mudar. */
  lancamentos: [
    { id: "ccxp26", titulo: "CCXP26", tipo: "Evento", inicio: "2026-12-03T12:00:00-03:00", fim: "2026-12-06T20:00:00-03:00", detalhe: "3 a 6 de dezembro · São Paulo Expo", banner: "./og-imagem.jpg", fonteUrl: "https://ccxp.com.br/" },
    { id: "dqm", titulo: "Dragon Quest Monsters: Withered World", tipo: "Jogo", inicio: "2026-12-03", detalhe: "Data internacional · PC e consoles", banner: "./og-imagem.jpg", fonteUrl: "https://www.gamesradar.com/video-game-release-dates/" },
    { id: "petit-planet", titulo: "Petit Planet", tipo: "Jogo", inicio: "2026-12-04", detalhe: "Data internacional · PC e celular", banner: "./og-imagem.jpg", fonteUrl: "https://screenrant.com/december-2026-video-games-releases-schedule-lineup/" },
    { id: "tga26", titulo: "The Game Awards 2026", tipo: "Evento", inicio: "2026-12-10T21:30:00-03:00", detalhe: "21h30 de Brasília · transmissão online", banner: "./og-imagem.jpg", fonteUrl: "https://thegameawards.com/news/tga-returns-december-10-2026" },
    { id: "doomsday", titulo: "Vingadores: Doutor Destino", tipo: "Filme", inicio: "2026-12-16", detalhe: "Estreia nos cinemas do Brasil", banner: "./og-imagem.jpg", fonteUrl: "https://imprensa.disney.com.br/novidades/a-marvel-studios-apresenta-o-trailer-e-o-p%C3%B4ster-finais-de-vingadores-doutor-destino" },
    { id: "duna3", titulo: "Duna: Parte Três", tipo: "Filme", inicio: "2026-12-17", detalhe: "Estreia nos cinemas do Brasil", banner: "./og-imagem.jpg", fonteUrl: "https://www.omelete.com.br/filmes/denis-villeneuve-reage-estreia-simultanea-duna-parte-3-vingadores-doutor-destino" },
  ],

  /* Títulos que os membros podem avaliar (a avaliação abre na data de estreia) */
  catalogo: [
    { id: "gta6", tipo: "Jogo", titulo: "GTA VI", estreia: "2026-11-19", poster: "./og-imagem.jpg" },
    { id: "doomsday", tipo: "Filme", titulo: "Vingadores: Doutor Destino", estreia: "2026-12-16", poster: "./og-imagem.jpg" },
    { id: "duna3", tipo: "Filme", titulo: "Duna: Parte Três", estreia: "2026-12-17", poster: "./og-imagem.jpg" },
  ],

  /* Mascotes originais (pode trocar nomes e histórias). "nivel" = quando aparece no cartão do membro */
  mascotes: [
    { id: "foguete", nome: "Joyfoguete", nivel: 1, historia: "Um controle que ganhou propulsão própria. Leva os recrutas na primeira volta pela Órbita." },
    { id: "vigia", nome: "Vigia", nivel: 150, historia: "Passa a noite nos telhados e avisa quando um lançamento está chegando." },
    { id: "cometa", nome: "Nova Cometa", nivel: 350, historia: "A mais rápida da equipe. Sempre chega primeiro à sessão de estreia." },
    { id: "propulsor", nome: "Pino-7", nivel: 700, historia: "Robô de oficina que monta PCs e nunca erra o socket." },
    { id: "arcana", nome: "Íris Arcana", nivel: 1200, historia: "Guardiã das teorias. Enxerga a pista escondida em cada trailer." },
  ],
};
