alter table public.pet_profiles add column if not exists photo_path text;
alter table public.profiles add column if not exists onboarding_started_at timestamptz,
  add column if not exists onboarding_claimed_at timestamptz;
-- Billing, tester and onboarding state can only be changed by the backend.
revoke update on public.profiles from public, anon, authenticated;
grant update(email_opt_out) on public.profiles to authenticated;
create table if not exists public.stripe_webhook_events (
  id text primary key, type text not null, received_at timestamptz not null default now()
);
create table if not exists public.pdf_orders (
  analysis_id uuid primary key references public.analyses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id text unique, paid_at timestamptz, payment_id text unique,
  refunded_at timestamptz, attempt uuid not null default gen_random_uuid()
);
create index if not exists pdf_orders_user_idx on public.pdf_orders(user_id);
alter table public.pdf_orders enable row level security;
alter table public.stripe_webhook_events enable row level security;
alter table public.anon_usage_daily enable row level security;
revoke all on public.pdf_orders, public.stripe_webhook_events, public.anon_usage_daily from public, anon, authenticated;
grant select,insert,update,delete on public.pdf_orders, public.stripe_webhook_events, public.anon_usage_daily to service_role;

-- Serialize the small guest budget so parallel requests can't overspend it.
create or replace function public.reserve_guest_photo(fingerprint text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  perform pg_advisory_xact_lock(848421109);
  delete from public.anon_usage_daily where date < today - 1;
  if exists(select 1 from public.anon_usage_daily where date=today and fingerprint_hash=fingerprint)
    or (select count(*) from public.anon_usage_daily where date=today) >= 25 then
    return false;
  end if;
  insert into public.anon_usage_daily(fingerprint_hash,date,analyses_count) values(fingerprint,today,1);
  return true;
end $$;
revoke all on function public.reserve_guest_photo(text) from public,anon,authenticated;
grant execute on function public.reserve_guest_photo(text) to service_role;
