-- Insere o UID diretamente na tabela public.moderators (sem coluna email)
insert into public.moderators (user_id)
values ('fe0945a3-35ac-4d9b-be52-7b5d0a6ac877')
on conflict (user_id) do nothing;

alter table public.moderators enable row level security;

drop policy if exists "moderators_select_own" on public.moderators;
create policy "moderators_select_own"
  on public.moderators
  for select
  to authenticated
  using (auth.uid() = user_id);
