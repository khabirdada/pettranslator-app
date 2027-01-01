-- Article views contain no account ID, IP, referrer, or pet information.
create table public.blog_article_views (
  id uuid primary key,
  article_slug text not null check (article_slug ~ '^[a-z0-9-]{1,160}$'),
  variant text not null check (variant in ('base','a','b')),
  viewed_at timestamptz not null default now()
);
create index blog_article_views_time on public.blog_article_views(viewed_at);
alter table public.blog_sticky_clicks add column view_id uuid,
  add column variant text not null default 'legacy' check (variant in ('legacy','base','a','b'));
create index blog_sticky_view on public.blog_sticky_clicks(view_id) where view_id is not null;

create table public.blog_checkout_attempts (
  session_id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null,
  expires_at timestamptz not null,
  outcome text not null default 'open' check (outcome in ('open','expired','complete')),
  check (expires_at > started_at)
);
create index blog_checkout_owner on public.blog_checkout_attempts(user_id);
create index blog_unresolved on public.blog_checkout_attempts(expires_at) where outcome='open';
alter table public.blog_article_views enable row level security;
alter table public.blog_checkout_attempts enable row level security;
revoke all on public.blog_article_views, public.blog_checkout_attempts from public, anon, authenticated;
grant select,insert on public.blog_article_views to service_role;
grant select,insert,update on public.blog_checkout_attempts to service_role;

-- Count each signed-up account once per milestone, even if they retry or skip steps.
-- Views and clicks may arrive out of order. A click also proves the page was seen.
create function public.blog_funnel(p_days integer)
returns table(article_slug text,variant text,views bigint,clicked_views bigint,clicks bigint,
  signups bigint,analyzed bigint,checkouts bigint,abandoned bigint,paid bigint)
language sql stable security invoker set search_path = '' as $$
with bounds as (
 select case p_days when 7 then now()-interval '168 hours' when 30 then now()-interval '720 hours'
   else '-infinity'::timestamptz end as since
), exposures as (
 select v.article_slug,v.variant,v.id,v.viewed_at as at_time,false as clicked
 from public.blog_article_views v
 union all
 select c.article_slug,c.variant,c.view_id,c.clicked_at,true
 from public.blog_sticky_clicks c where c.view_id is not null
), pages as (
 select e.article_slug,e.variant,e.id,bool_or(e.clicked) clicked
 from exposures e group by e.article_slug,e.variant,e.id
 having min(e.at_time)>=(select since from bounds)
), traffic as (
 select p.article_slug,p.variant,count(*) views,count(*) filter(where p.clicked) clicked_views
 from pages p group by 1,2
), conversions as (
 select c.article_slug,c.variant,c.signup_at,
   exists(select from public.analyses a where a.user_id=c.user_id and a.status='complete'
     and a.guest_preview=false and a.completed_at>=c.signup_at) analyzed,
   exists(select from public.subscription_checkouts s where s.user_id=c.user_id
     and s.amount_cents>0 and s.recorded_at>=c.signup_at) paid,
   attempt.started,attempt.expired
 from public.blog_sticky_clicks c
 left join lateral (
   select count(*)>0 started, bool_and(t.outcome='expired') expired
   from public.blog_checkout_attempts t where t.user_id=c.user_id and t.started_at>=date_trunc('second',c.signup_at)
 ) attempt on true
 where c.clicked_at>=(select since from bounds)
), funnel as (
 select c.article_slug,c.variant,count(*) clicks,count(c.signup_at) signups,
   count(*) filter(where c.analyzed) analyzed, count(*) filter(where c.started or c.paid) checkouts,
   count(*) filter(where c.expired and not c.paid) abandoned,count(*) filter(where c.paid) paid
 from conversions c group by 1,2
)
select coalesce(t.article_slug,f.article_slug),coalesce(t.variant,f.variant),
 coalesce(t.views,0),coalesce(t.clicked_views,0),coalesce(f.clicks,0),coalesce(f.signups,0),
 coalesce(f.analyzed,0),coalesce(f.checkouts,0),coalesce(f.abandoned,0),coalesce(f.paid,0)
from traffic t full join funnel f using(article_slug,variant)
$$;
revoke all on function public.blog_funnel(integer) from public, anon, authenticated;
grant execute on function public.blog_funnel(integer) to service_role;
