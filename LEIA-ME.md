# Órbita Geek: como ativar contas e notícias automáticas

O "servidor" é o **Supabase**: ele guarda as contas (e cuida das senhas) e o banco de dados.
Você não precisa manter uma máquina própria.

## Passo a passo
1. Crie uma conta em https://supabase.com e um **novo projeto**. Se houver a região São Paulo, escolha essa.
2. No painel, abra o **SQL Editor**. Cole todo o conteúdo de `supabase-setup.sql` e clique em **Run**.
   Depois faça o mesmo com `supabase-comunidade.sql`.
3. Copie a **Project URL** e a **Publishable key** (`sb_publishable_...`) para o arquivo `supabase-config.js`.
   - Nunca coloque no site a chave **secret** (`sb_secret_...`) nem a antiga `service_role`.
4. Publique a pasta em um endereço **https** (Netlify, Vercel, Cloudflare Pages, GitHub Pages etc.).
   Abrir o `index.html` com dois cliques não serve para testar o login.
5. Em **Authentication > URL Configuration**, informe o endereço do site em **Site URL** e em **Redirect URLs**.
   Sem isso, os links de confirmação e de nova senha voltam para o lugar errado.
6. **Obrigatório para abrir ao público:** configure um **SMTP próprio** (Brevo, Resend etc.) nas configurações
   de autenticação. Sem ele, o Supabase só envia e-mails para quem é da equipe do projeto.
   Guia: https://supabase.com/docs/guides/auth/auth-smtp
7. Nas configurações de senha, defina o mínimo de **8 caracteres** e mantenha a confirmação de e-mail ligada.
8. Opcional, Google e Discord: ative cada um em **Authentication > Providers** (é preciso criar as credenciais
   no Google e no Discord). Depois, em `supabase-config.js`, use `providers: ["google", "discord"]`.

## Notícias automáticas
Faça depois do passo a passo acima. As notícias só aparecem com o Supabase ligado.

1. No **SQL Editor**, rode `supabase-noticias.sql`.
2. Invente uma senha longa (30 caracteres ou mais, letras e números). Em **Edge Functions > Secrets**, crie o
   segredo `NEWS_CRON_SECRET` com ela. Ela só serve para disparar o coletor.
3. Em **Edge Functions**, clique em **Deploy a new function > Via Editor**. Dê o nome `coletar-noticias`,
   apague o exemplo, cole todo o arquivo `supabase/coletar-noticias/index.ts` e publique.
4. Nos detalhes da função, **desligue a verificação de JWT** (Verify JWT). A função confere a sua senha por conta própria.
5. Abra `supabase-agendar-noticias.sql`, troque o endereço do projeto e a senha (a mesma do passo 2) e rode no
   SQL Editor. A partir daí ele busca notícias a cada 30 minutos. Não guarde a versão preenchida na pasta do site.
6. Para testar na hora, rode sozinho o bloco `select net.http_post(...)` do mesmo arquivo. Espere um minuto e rode:
   ```sql
   select status_code, content, created from net._http_response order by created desc limit 5;
   select source, count(*) from public.auto_news group by source;
   ```

**Confira o relatório (`content`)**, que mostra cada portal: `lidas`, `novas`, `promocoes`, `foraDoTema`,
`semImagem` e `erro`. Os três endereços de feed vêm do diretório Feeder, mas **o conteúdo deles não foi aberto
na preparação do site**, então esta primeira rodada é o teste real.
- `erro: "resposta 403"` (ou parecido): o portal recusou o coletor. Remova ou troque esse portal.
- `nenhum item reconhecido`: o endereço não é um feed RSS/Atom.
- `semImagem` alto: o portal não informa imagem de um jeito que o coletor reconheça.
- `status_code` 401: a senha do agendamento é diferente da do segredo, ou a verificação de JWT continua ligada.
- Se a função estourar o tempo, diminua `MAX_POR_FEED` e `MAX_PAGINAS`.

### Como funciona
- Entram título, resumo curto, imagem, nome do portal e link. O texto completo **não** é copiado: o clique abre a matéria no site de origem.
- A imagem é a que o feed informa ou, na falta dela, a imagem de capa da própria matéria. Sem imagem, a notícia não entra.
  Se a imagem parar de carregar, o card some.
- Um filtro por palavras descarta promoções e, no Tecnoblog e no Canaltech, assuntos fora do universo geek.
  A categoria também é definida por palavras. O filtro pode errar.
- Notícias com mais de 45 dias são apagadas. Para esconder uma, marque `hidden` como `true` na tabela `auto_news`.
- Para trocar portais, edite a lista `FEEDS` no começo da função e publique de novo.
- Quem estiver com o site aberto recebe as novidades a cada 10 minutos.
- As imagens são carregadas direto dos portais. **Crédito e link não são o mesmo que autorização:** antes de divulgar
  (principalmente se houver anúncios), leia os termos de cada portal ou peça permissão. Se algum pedir, remova.
- As páginas individuais do `gerar-paginas.js` são só para as suas matérias.

## Monte seu PC (`pecas.js`)
- Os **preços são estimativas, sem consulta a lojas**. Atualize em `pecas.js` e preencha `precosRevisadosEm`.
- Processadores e placas de vídeo são modelos reais. Placas-mãe, memórias, coolers, fontes e gabinetes são categorias genéricas.
- Consumo e medidas são valores de referência, e o catálogo não foi conferido nos sites dos fabricantes.
  Confira as peças mais usadas antes de divulgar. Lançamentos recentes podem estar faltando.
- Para adicionar uma peça, copie uma linha, use um `id` novo e preencha todos os campos.
- Depois de editar, aumente o número em `pecas.js?v=1` no `index.html`.
- A "faixa" de 1 a 5 das placas de vídeo é uma classificação aproximada, não um teste. Ela substituiu os números de FPS,
  que não vinham de testes reais.

## Efeito de raio (`orbita-raio.js`)
Aparece ao passar o mouse ou navegar pelo teclado em abas e botões. No celular, dá um choque rápido no toque.
Com a opção "reduzir movimento" do aparelho, o raio fica parado. As cores acompanham o traje escolhido.
Para aplicar em outro elemento, acrescente a classe `raio` nele.

## Teste antes de divulgar
- Crie uma conta e confirme o e-mail (use um e-mail de fora da equipe do projeto).
- Ganhe XP, espere alguns segundos e entre com a mesma conta em outro aparelho.
- Teste "Esqueci minha senha", "Sair da conta" e "Excluir minha conta".

## Vire moderador (faça logo depois de criar sua conta)
No SQL Editor, troque `SeuNick` e execute:
```sql
insert into public.moderators select id from public.profiles where nick = 'SeuNick';
```
Atualize a página. Como moderador você pode:
- ocultar, reexibir e apagar mensagens, publicações, comentários e avaliações;
- apagar builds do desafio;
- aprovar canais (aba Canais) e ver e resolver tickets (aba Suporte).

Três denúncias de pessoas diferentes ocultam um conteúdo automaticamente. O site não avisa sobre
denúncias nem tickets novos, então confira com frequência (tabelas `reports` e `tickets`).

Para impedir um membro de publicar:
```sql
insert into public.banned select id from public.profiles where nick = 'NickDoMembro';
```

## Duelo da semana
Já há quatro duelos de dezembro. Eles abrem na segunda e mostram o resultado na sexta ao meio-dia.
Para criar o próximo:
```sql
insert into public.polls values ('2027-01', 'Sua pergunta?', array['Opção A','Opção B'],
  '2027-01-04 00:00-03', '2027-01-08 12:00-03');
```

## Publicar conteúdo (`conteudo.js`)
- **Suas notícias e opiniões:** copie o modelo comentado no arquivo. Use um `slug` diferente em cada matéria.
  Notícia sem imagem não aparece.
- **Calendário:** edite `lancamentos` e sempre informe a fonte. As datas foram consultadas em 1º/12/2026.
- **Redes, contato, domínio, podcast e playlist:** preencha os campos no começo do arquivo.
- **Mascotes:** nomes e histórias são sugestões; troque como quiser.
- Uma vírgula ou aspa faltando quebra o arquivo. Teste antes de publicar.
- Depois de mudar o arquivo, aumente o número em `conteudo.js?v=1` no `index.html`.

## Domínio e prévia no WhatsApp/Discord
1. Registre um domínio e conecte-o à sua hospedagem.
2. Preencha `siteUrl` em `conteudo.js`.
3. Com o Node.js instalado, rode `node gerar-paginas.js` na pasta e publique tudo de novo.
   Rode outra vez sempre que publicar ou alterar matérias.

Ele cria uma página para cada matéria, o `sitemap.xml`, o `robots.txt` e completa a prévia da página
inicial. Sem esse passo, as matérias já têm link próprio dentro do site, mas sem prévia individual.
As abas (`#/filmes` etc.) usam a prévia geral.

## Privacidade (obrigatório antes de abrir ao público)
Complete os trechos marcados em `privacidade.html` e revise o texto de acordo com a LGPD.

## O que vai para a nuvem
Progresso pessoal: nick, cor, traje, XP, missões, leituras salvas, watchlist, builds, desafio diário e Arena.
- O progresso de visitante vai junto ao **criar** uma conta. Ao entrar em uma conta que já tem dados,
  valem os dados da nuvem.
- Se dois aparelhos mudarem os dados ao mesmo tempo, vale o que gravou primeiro.
- Reações nas notícias, mata-mata e palpites são pessoais; não há contagem entre membros.
- Os lembretes "Me avise" só aparecem com o site aberto. Para aviso no celular, use "+ Agenda".

## Limites atuais
- O XP é calculado no navegador, então alguém com conhecimento técnico pode alterar o próprio XP.
  **Não dê prêmios com base no ranking** sem antes levar esse cálculo para o servidor.
- O chat se atualiza a cada 5 segundos. Com muitos acessos, acompanhe o consumo do seu plano.
- Não há filtro automático de palavrões ou links; a moderação depende de denúncias e de você.
- Confira no site do Supabase os limites atuais do plano gratuito.
- Os posters da aba Filmes continuam sendo artes desenhadas pelo site; as imagens reais valem para as notícias.
