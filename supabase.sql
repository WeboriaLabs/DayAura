-- Run once: Supabase > SQL Editor > New query > paste > Run.
create table public.journals (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null check (pg_column_size(data) < 6000000),
  updated_at timestamptz not null default now()
);
alter table public.journals enable row level security;
revoke all on public.journals from anon;
grant select, insert, update, delete on public.journals to authenticated;
create policy "own journal" on public.journals for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
