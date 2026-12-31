-- Only the owner can read their draft. Public readers get the explicitly
-- approved subset via a short-lived bearer link, never direct table access.
create table public.behavior_passports (
  pet_id uuid primary key references public.pet_profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null check(length(display_name) between 1 and 40),
  greeting text not null check(length(greeting) between 1 and 140),
  pause text not null check(length(pause) between 1 and 140),
  settle text not null check(length(settle) between 1 and 140),
  avoid text not null check(length(avoid)<=140),
  updated_at timestamptz not null default now(),
  share_digest text unique,
  expires_at timestamptz,
  magnet_interest boolean not null default false,
  check((share_digest is null)=(expires_at is null))
);
create index passports_owner on public.behavior_passports(user_id);
alter table public.behavior_passports enable row level security;
revoke all on public.behavior_passports from public,anon,authenticated;
grant select on public.behavior_passports to authenticated;
grant select, insert, update, delete on public.behavior_passports to service_role;
create policy read_passport on public.behavior_passports for select to authenticated using ((select auth.uid())=user_id);
