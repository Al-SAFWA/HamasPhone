-- Restore migration 0010: storefront theme (theme_id + custom_theme).
-- Idempotent. Public may read visible rows. Staff may write.

insert into public.site_settings (key, value, is_visible) values
  ('theme_id', '"hamas-violet"'::jsonb, true),
  ('custom_theme', '{}'::jsonb, true)
on conflict (key) do nothing;
