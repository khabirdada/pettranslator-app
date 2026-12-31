-- 0005's ADD COLUMN IF NOT EXISTS left the original interval-based check in place.
alter table public.profiles drop constraint if exists profiles_subscription_tier_check;
update public.profiles set subscription_tier = 'premium'
where subscription_tier in ('premium_monthly','premium_annual');
alter table public.profiles alter column subscription_tier set default 'free',
  add constraint profiles_subscription_tier_check check (subscription_tier in ('free','premium','pro'));
