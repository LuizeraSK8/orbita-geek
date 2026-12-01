-- Órbita Geek — liga a atualização automática (a cada 30 minutos).
-- ANTES de rodar, troque os DOIS valores abaixo.
--   1) o endereço do seu projeto
--   2) a MESMA senha que você colocou no segredo NEWS_CRON_SECRET da função
-- Não salve este arquivo preenchido no site nem em repositório.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare
  endereco text := 'https://SEU-PROJETO.supabase.co';
  senha    text := 'TROQUE-POR-UMA-SENHA-LONGA';
  v uuid;
begin
  if endereco like '%SEU-PROJETO%' or senha like 'TROQUE%' or char_length(senha) < 24 then
    raise exception 'Preencha o endereço do projeto e uma senha com pelo menos 24 caracteres.';
  end if;
  select id into v from vault.secrets where name = 'orbita_project_url';
  if v is null then perform vault.create_secret(rtrim(endereco, '/'), 'orbita_project_url');
  else perform vault.update_secret(v, rtrim(endereco, '/')); end if;
  v := null;
  select id into v from vault.secrets where name = 'orbita_news_secret';
  if v is null then perform vault.create_secret(senha, 'orbita_news_secret');
  else perform vault.update_secret(v, senha); end if;
end $$;

select cron.schedule('orbita-noticias', '*/30 * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'orbita_project_url') || '/functions/v1/coletar-noticias',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'orbita_news_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$job$);

-- Para buscar notícias agora, sem esperar: selecione e rode só o bloco "select net.http_post(...)" acima.
-- Para conferir as respostas:   select status_code, content, created from net._http_response order by created desc limit 5;
-- Para desligar:                select cron.unschedule('orbita-noticias');
