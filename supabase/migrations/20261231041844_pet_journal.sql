create table public.pet_journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pet_id uuid not null references public.pet_profiles(id) on delete cascade,
  analysis_id uuid references public.analyses(id) on delete set null,
  created_at timestamptz not null default now(),
  situation text not null check (length(situation)<=200),
  observation text not null check (length(observation) between 1 and 500),
  response text not null check (length(response)<=300),
  outcome text not null check(outcome in ('noted','better','same','different','no_repeat','not_seen')),
  remind_at timestamptz,
  claimed_at timestamptz
);
create index journal_pet_date on public.pet_journal(pet_id,created_at desc);
create index journal_owner on public.pet_journal(user_id);
create index journal_report on public.pet_journal(analysis_id);
create index journal_due on public.pet_journal(remind_at) where remind_at is not null and claimed_at is null;
alter table public.pet_journal enable row level security;
revoke all on public.pet_journal from public,anon,authenticated;
grant select,delete on public.pet_journal to authenticated;
grant select, insert, update, delete on public.pet_journal to service_role;
create policy read_journal on public.pet_journal for select to authenticated using ((select auth.uid())=user_id);
create policy delete_journal on public.pet_journal for delete to authenticated using ((select auth.uid())=user_id);
