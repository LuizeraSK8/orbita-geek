-- 1. Criar tabela moderators (caso ainda não exista)
create table if not exists public.moderators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

alter table public.moderators enable row level security;

-- Permitir que o próprio usuário leia se está na tabela moderators
drop policy if exists "moderators_select_own" on public.moderators;
create policy "moderators_select_own"
  on public.moderators
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 2. Inserir ribeiroluissergio94@gmail.com como moderador pelo Auth UID
insert into public.moderators (user_id, email)
select id, email
from auth.users
where lower(email) = lower('ribeiroluissergio94@gmail.com')
on conflict (user_id) do update
  set email = excluded.email;

-- 3. Garantir políticas de INSERT em auto_news e lancamentos para moderadores
alter table public.auto_news enable row level security;
alter table public.lancamentos enable row level security;

drop policy if exists "auto_news_insert_mod" on public.auto_news;
create policy "auto_news_insert_mod"
  on public.auto_news
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.moderators m
      where m.user_id = auth.uid()
    )
    or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'moderator')
    or coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') in ('admin', 'moderator')
  );

drop policy if exists "lancamentos_insert_mod" on public.lancamentos;
create policy "lancamentos_insert_mod"
  on public.lancamentos
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.moderators m
      where m.user_id = auth.uid()
    )
    or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'moderator')
    or coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') in ('admin', 'moderator')
  );
