-- Órbita Geek — comunidade. Rode DEPOIS do supabase-setup.sql (pode rodar mais de uma vez).

create table if not exists public.moderators (user_id uuid primary key references public.profiles(id) on delete cascade);
create table if not exists public.banned     (user_id uuid primary key references public.profiles(id) on delete cascade);

create or replace function public.is_mod() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.moderators where user_id = auth.uid()) $$;
create or replace function public.can_write() returns boolean language sql stable security definer set search_path = '' as
$$ select auth.uid() is not null and not exists (select 1 from public.banned where user_id = auth.uid()) $$;
create or replace function public.semana_atual() returns text language sql stable set search_path = '' as
$$ select to_char(now() at time zone 'America/Sao_Paulo', 'IYYY-IW') $$;

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 200),
  hidden boolean not null default false, created_at timestamptz not null default now());
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  hidden boolean not null default false, created_at timestamptz not null default now());
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 140),
  hidden boolean not null default false, created_at timestamptz not null default now());
create table if not exists public.reviews (
  id bigint generated always as identity primary key,
  item_id text not null check (item_id ~ '^[a-z0-9-]{1,40}$'),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  score smallint not null check (score between 2 and 10),
  body text not null check (char_length(btrim(body)) between 1 and 180),
  hidden boolean not null default false, created_at timestamptz not null default now(),
  unique (item_id, user_id));
create table if not exists public.post_likes (
  post_id bigint not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (post_id, user_id));
create table if not exists public.reports (
  kind text not null check (kind in ('messages','posts','comments','reviews')),
  target_id bigint not null,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (kind, target_id, user_id));

-- Duelos semanais: o resultado só aparece depois do encerramento
create table if not exists public.polls (
  id text primary key, question text not null,
  options text[] not null check (cardinality(options) between 2 and 6),
  opens_at timestamptz not null, closes_at timestamptz not null check (closes_at > opens_at));
create table if not exists public.votes (
  poll_id text not null references public.polls(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  choice smallint not null, primary key (poll_id, user_id));

-- Desafio Monte seu PC (uma inscrição e um voto por semana)
create table if not exists public.pc_entries (
  week text not null default public.semana_atual(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 5 and 120),
  hidden boolean not null default false, primary key (week, user_id));
create table if not exists public.pc_votes (
  week text not null default public.semana_atual(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  entry_user uuid not null,
  primary key (week, user_id),
  foreign key (week, entry_user) references public.pc_entries(week, user_id) on delete cascade,
  check (entry_user <> user_id));

-- Canais (só aparecem depois de aprovados) e tickets de suporte
create table if not exists public.channels (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 40),
  url text not null check (url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be|twitch\.tv|tiktok\.com)/[^\s"<>]*$' and char_length(url) <= 200),
  focus text not null default '' check (char_length(focus) <= 60),
  schedule text not null default '' check (char_length(schedule) <= 40),
  approved boolean not null default false, created_at timestamptz not null default now());
create table if not exists public.tickets (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 40),
  body text not null check (char_length(btrim(body)) between 5 and 2000),
  status text not null default 'aberto', created_at timestamptz not null default now());

-- Anti-spam no servidor. Argumentos: segundos entre envios, máximo por dia
create or replace function public.limit_rate() returns trigger language plpgsql security definer set search_path = '' as $$
declare last_at timestamptz; today int;
begin
  perform pg_advisory_xact_lock(hashtext(tg_table_name || new.user_id::text));
  execute format('select max(created_at), count(*) from public.%I where user_id = $1 and created_at > now() - interval ''1 day''', tg_table_name)
    into last_at, today using new.user_id;
  if last_at > clock_timestamp() - make_interval(secs => tg_argv[0]::int) or today >= tg_argv[1]::int then
    raise exception 'limite_de_envio';
  end if;
  new.created_at := clock_timestamp();
  return new;
end $$;
do $$
declare r record;
begin
  for r in select * from (values ('messages',3,500),('posts',20,30),('comments',5,150),('channels',30,3),('tickets',30,5)) v(t,s,d) loop
    execute format('drop trigger if exists anti_spam on public.%I', r.t);
    execute format('create trigger anti_spam before insert on public.%I for each row execute function public.limit_rate(%L,%L)', r.t, r.s, r.d);
  end loop;
end $$;

-- 3 denúncias de pessoas diferentes ocultam o conteúdo até a moderação revisar
create or replace function public.auto_hide() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports where kind = new.kind and target_id = new.target_id) >= 3 then
    execute format('update public.%I set hidden = true where id = $1', new.kind) using new.target_id;
  end if;
  return new;
end $$;
drop trigger if exists oculta_denunciado on public.reports;
create trigger oculta_denunciado after insert on public.reports for each row execute function public.auto_hide();

-- Permissões: tudo fechado, liberando só o necessário
do $$
declare t text;
begin
  foreach t in array array['moderators','banned','messages','posts','comments','reviews','post_likes','reports','polls','votes','pc_entries','pc_votes','channels','tickets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  -- conteúdo moderável: ler, escrever o próprio, apagar o próprio (ou moderador), moderador oculta
  foreach t in array array['messages','posts','comments','reviews'] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant delete on public.%I to authenticated', t);
    execute format('grant update (hidden) on public.%I to authenticated', t);
    execute format('drop policy if exists ler on public.%I', t);
    execute format('create policy ler on public.%I for select using (not hidden or user_id = auth.uid() or public.is_mod())', t);
    execute format('drop policy if exists criar on public.%I', t);
    execute format('create policy criar on public.%I for insert to authenticated with check (user_id = auth.uid() and public.can_write())', t);
    execute format('drop policy if exists apagar on public.%I', t);
    execute format('create policy apagar on public.%I for delete to authenticated using (user_id = auth.uid() or public.is_mod())', t);
    execute format('drop policy if exists moderar on public.%I', t);
    execute format('create policy moderar on public.%I for update to authenticated using (public.is_mod()) with check (public.is_mod())', t);
  end loop;
end $$;
grant insert (body) on public.messages, public.posts to authenticated;
grant insert (post_id, body) on public.comments to authenticated;
grant insert (item_id, score, body) on public.reviews to authenticated;

grant select, delete on public.post_likes to authenticated;
grant insert (post_id) on public.post_likes to authenticated;
drop policy if exists meus on public.post_likes;
create policy meus on public.post_likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_write());

grant insert (kind, target_id) on public.reports to authenticated;
grant select on public.reports to authenticated;
drop policy if exists denunciar on public.reports;
create policy denunciar on public.reports for insert to authenticated with check (user_id = auth.uid() and public.can_write());
drop policy if exists ver on public.reports;
create policy ver on public.reports for select to authenticated using (public.is_mod());

grant select on public.polls to anon, authenticated;
drop policy if exists ler on public.polls;
create policy ler on public.polls for select using (true);

grant select on public.votes to authenticated;
grant insert (poll_id, choice), update (choice) on public.votes to authenticated;
drop policy if exists meu_voto on public.votes;
create policy meu_voto on public.votes for select to authenticated using (user_id = auth.uid());
drop policy if exists votar on public.votes;
create policy votar on public.votes for insert to authenticated with check (user_id = auth.uid() and public.can_write()
  and exists (select 1 from public.polls p where p.id = poll_id and now() >= p.opens_at and now() < p.closes_at and choice >= 0 and choice < cardinality(p.options)));
drop policy if exists trocar on public.votes;
create policy trocar on public.votes for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_write()
  and exists (select 1 from public.polls p where p.id = poll_id and now() >= p.opens_at and now() < p.closes_at and choice >= 0 and choice < cardinality(p.options)));

grant select on public.pc_entries to anon, authenticated;
grant insert (body), delete, update (hidden) on public.pc_entries to authenticated;
drop policy if exists ler on public.pc_entries;
create policy ler on public.pc_entries for select using (not hidden or user_id = auth.uid() or public.is_mod());
drop policy if exists criar on public.pc_entries;
create policy criar on public.pc_entries for insert to authenticated with check (user_id = auth.uid() and week = public.semana_atual() and public.can_write());
drop policy if exists apagar on public.pc_entries;
create policy apagar on public.pc_entries for delete to authenticated using (user_id = auth.uid() or public.is_mod());
drop policy if exists moderar on public.pc_entries;
create policy moderar on public.pc_entries for update to authenticated using (public.is_mod()) with check (public.is_mod());

grant select, delete on public.pc_votes to authenticated;
grant insert (entry_user) on public.pc_votes to authenticated;
drop policy if exists meu_voto on public.pc_votes;
create policy meu_voto on public.pc_votes for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and week = public.semana_atual() and public.can_write());

grant select on public.channels to anon, authenticated;
grant insert (name, url, focus, schedule), delete, update (approved) on public.channels to authenticated;
drop policy if exists ler on public.channels;
create policy ler on public.channels for select using (approved or user_id = auth.uid() or public.is_mod());
drop policy if exists criar on public.channels;
create policy criar on public.channels for insert to authenticated with check (user_id = auth.uid() and public.can_write());
drop policy if exists apagar on public.channels;
create policy apagar on public.channels for delete to authenticated using (user_id = auth.uid() or public.is_mod());
drop policy if exists moderar on public.channels;
create policy moderar on public.channels for update to authenticated using (public.is_mod()) with check (public.is_mod());

grant select on public.tickets to authenticated;
grant insert (subject, body), update (status) on public.tickets to authenticated;
drop policy if exists ler on public.tickets;
create policy ler on public.tickets for select to authenticated using (user_id = auth.uid() or public.is_mod());
drop policy if exists criar on public.tickets;
create policy criar on public.tickets for insert to authenticated with check (user_id = auth.uid() and public.can_write());
drop policy if exists moderar on public.tickets;
create policy moderar on public.tickets for update to authenticated using (public.is_mod()) with check (public.is_mod());

-- Totais sem expor quem votou ou curtiu
create or replace function public.poll_results(p text) returns table (choice smallint, total bigint)
language sql stable security definer set search_path = '' as $$
  select v.choice, count(*) from public.votes v join public.polls q on q.id = v.poll_id
  where v.poll_id = p and (now() >= q.closes_at or public.is_mod()) group by v.choice $$;
create or replace function public.poll_total(p text) returns bigint language sql stable security definer set search_path = '' as
$$ select count(*) from public.votes where poll_id = p $$;
create or replace function public.like_counts(ids bigint[]) returns table (post_id bigint, total bigint)
language sql stable security definer set search_path = '' as
$$ select l.post_id, count(*) from public.post_likes l join public.posts p on p.id = l.post_id
   where l.post_id = any(ids) and not p.hidden group by l.post_id $$;
create or replace function public.pc_totals() returns table (entry_user uuid, total bigint)
language sql stable security definer set search_path = '' as
$$ select v.entry_user, count(*) from public.pc_votes v where v.week = public.semana_atual() group by v.entry_user $$;
grant execute on function public.is_mod(), public.can_write(), public.semana_atual(), public.poll_results(text),
  public.poll_total(text), public.like_counts(bigint[]), public.pc_totals() to anon, authenticated;

-- Duelos de dezembro: abrem na segunda e encerram na sexta ao meio-dia (horário de Brasília)
insert into public.polls (id, question, options, opens_at, closes_at) values
 ('2026-49','Duelo da semana: o que mais anima você em dezembro?', array['CCXP26','The Game Awards','Estreias no cinema'], '2026-11-30 00:00-03','2026-12-04 12:00-03'),
 ('2026-50','Duelo da semana: como você prefere jogar?', array['PC','Console'], '2026-12-07 00:00-03','2026-12-11 12:00-03'),
 ('2026-51','Duelo da semana: qual você vê primeiro?', array['Vingadores: Doutor Destino','Duna: Parte Três'], '2026-12-14 00:00-03','2026-12-18 12:00-03'),
 ('2026-52','Duelo da semana: maratona de fim de ano', array['Filmes','Séries','Animes','Jogos'], '2026-12-21 00:00-03','2026-12-25 12:00-03')
on conflict (id) do nothing;
