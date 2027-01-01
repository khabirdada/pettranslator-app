create table public.blog_sticky_clicks (
  id uuid primary key default gen_random_uuid(),
  article_slug text not null check (article_slug ~ '^[a-z0-9-]{1,160}$'),
  clicked_at timestamptz not null default now(),
  user_id uuid unique references public.profiles(id) on delete set null,
  signup_at timestamptz,
  check (signup_at is null or signup_at between clicked_at and clicked_at + interval '720 hours'),
  check (user_id is null or signup_at is not null)
);
alter table public.blog_sticky_clicks enable row level security;
revoke all on public.blog_sticky_clicks from public, anon, authenticated;
grant select, insert, update on public.blog_sticky_clicks to service_role;

-- Aggregate by click cohort. A subscriber contributes once even after a second checkout.
create view public.blog_conversion_totals with (security_invoker = true) as
with events as (
  select c.article_slug, c.clicked_at, c.signup_at,
    exists(select 1 from public.subscription_checkouts s
      where s.user_id=c.user_id and s.amount_cents>0 and s.recorded_at >= c.signup_at) as paid
  from public.blog_sticky_clicks c
)
select article_slug, count(*) as clicks, count(signup_at) as signups, count(*) filter (where paid) as paid,
  count(*) filter (where clicked_at >= now()-interval '720 hours') as clicks30,
  count(signup_at) filter (where clicked_at >= now()-interval '720 hours') as signups30,
  count(*) filter (where paid and clicked_at >= now()-interval '720 hours') as paid30,
  count(*) filter (where clicked_at >= now()-interval '168 hours') as clicks7,
  count(signup_at) filter (where clicked_at >= now()-interval '168 hours') as signups7,
  count(*) filter (where paid and clicked_at >= now()-interval '168 hours') as paid7
from events group by article_slug;
revoke all on public.blog_conversion_totals from public, anon, authenticated;
grant select on public.blog_conversion_totals to service_role;
