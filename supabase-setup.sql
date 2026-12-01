-- Órbita Geek — banco de contas. Cole tudo no SQL Editor do Supabase e clique em Run.
-- Pode ser executado mais de uma vez.

-- 1) Perfil PÚBLICO (sem e-mail e sem senha; a senha fica só no Supabase Auth)
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nick        text not null check (nick ~ '^[A-Za-z0-9_]{3,16}$'),
  nick_color  text not null default '#f5b301' check (nick_color ~ '^#[0-9A-Fa-f]{6}$'),
  hero        text not null default 'armadura'
              check (hero in ('armadura','escudo','trovao','furia','vibranium')),
  xp          integer not null default 0 check (xp between 0 and 1000000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists profiles_nick_unico on public.profiles (lower(nick));

-- 2) Dados PRIVADOS do membro (XP, coleção, watchlist, builds, conquistas...)
create table if not exists public.user_data (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb
              check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 1000000),
  updated_at  timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
drop trigger if exists user_data_touch on public.user_data;
create trigger user_data_touch before update on public.user_data
  for each row execute function public.touch_updated_at();

-- 3) Cria perfil e cofre de dados automaticamente a cada nova conta
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  wanted   text := coalesce(new.raw_user_meta_data ->> 'nick', '');
  fallback text := 'heroi_' || substr(replace(new.id::text, '-', ''), 1, 10);
begin
  if wanted !~ '^[A-Za-z0-9_]{3,16}$' then wanted := fallback; end if;
  begin
    insert into public.profiles (id, nick) values (new.id, wanted);
  exception when unique_violation then
    insert into public.profiles (id, nick) values (new.id, fallback)
    on conflict do nothing;
  end;
  insert into public.user_data (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- contas que já existiam antes deste script
insert into public.profiles (id, nick)
  select id, 'heroi_' || substr(replace(id::text, '-', ''), 1, 10) from auth.users
  on conflict do nothing;
insert into public.user_data (user_id) select id from auth.users on conflict do nothing;

-- 4) Segurança: cada membro só altera os próprios dados
alter table public.profiles  enable row level security;
alter table public.user_data enable row level security;

revoke all on public.profiles, public.user_data from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (nick, nick_color, hero, xp) on public.profiles to authenticated;
grant select on public.user_data to authenticated;
grant update (data) on public.user_data to authenticated;

drop policy if exists "perfis publicos" on public.profiles;
create policy "perfis publicos" on public.profiles
  for select to anon, authenticated using (true);
drop policy if exists "edito meu perfil" on public.profiles;
create policy "edito meu perfil" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "leio meus dados" on public.user_data;
create policy "leio meus dados" on public.user_data
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "edito meus dados" on public.user_data;
create policy "edito meus dados" on public.user_data
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 5) O membro pode excluir a própria conta (direito previsto na LGPD)
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
