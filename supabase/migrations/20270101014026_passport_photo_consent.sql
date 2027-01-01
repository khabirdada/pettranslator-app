-- An existing link never opts in. Bind consent to the approved avatar, not
-- just the pet: new uploads get a fresh path and need a fresh share.
alter table public.behavior_passports
  add column if not exists shared_photo_version text;
