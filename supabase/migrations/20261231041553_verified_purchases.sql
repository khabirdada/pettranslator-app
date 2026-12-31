-- One initial paid subscription checkout per Stripe session. Not renewal revenue.
create table public.subscription_checkouts (
  session_id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  recorded_at timestamptz not null default now()
);
create index subscription_checkouts_owner on public.subscription_checkouts(user_id);
alter table public.subscription_checkouts enable row level security;
revoke all on public.subscription_checkouts from public, anon, authenticated;
grant select, insert on public.subscription_checkouts to service_role;

-- Transferred previews have no stored image. Count them separately from uploads.
alter table public.analyses add column guest_preview boolean not null default false;
create unique index one_preview_per_account on public.analyses(user_id) where guest_preview;
