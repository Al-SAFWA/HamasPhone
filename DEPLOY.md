# Deploy (owner)

No new environment variables. Do not paste keys into this repo.

## Before you push this branch to the production GitHub project

1. Keep using the existing Cloudflare/Pages or Vercel hook. This tree is static HTML + `assets/`.
2. If the production Supabase project has **not** yet run theme settings, open the SQL editor and run:

   `supabase/migrations/0010_store_theme.sql`

   It is idempotent (`on conflict do nothing`). Public read / staff write follow the existing `site_settings` policies.
3. Optional check in SQL:

   ```sql
   select key, value from public.site_settings where key in ('theme_id', 'custom_theme');
   ```

4. No service_role key belongs in `config.js`. Anon URL/key are injected by your existing `build-config.mjs` / host env.

## Hide leftover Demo products (Test `fake-data` lie)

The live Test flags listed seed SKUs (`Smartphone Pro 128 GB`, `Smartphone Lite 64 GB`, vendor starting with Demo). Preview, then unlist:

```sql
select handle, brand, title, active
from public.restore_products
where handle in ('smartphone-pro-128', 'smartphone-lite-64', 'android-flagship-256')
   or coalesce(brand, '') ~* '^demo[[:space:]]';

update public.restore_products
set active = false
where active = true
  and (
    handle in ('smartphone-pro-128', 'smartphone-lite-64', 'android-flagship-256')
    or coalesce(brand, '') ~* '^demo[[:space:]]'
  );
```

After this JS lands, a remote store also unlists those rows in memory even before the SQL. SQL is what actually updates the database.

## After the production project has the new commit

1. Open the storefront: header uses the saved theme with no white flash (hamas-violet if nothing is saved).
2. Sign in to the dashboard, open **بيانات متجري**, change the Arabic store name to a unique value, click **نشر**, reload the shop — the name must stay (including names that contain «تجربة»).
3. Overview → **Test**: a modal with findings must open (not a silent click).
4. **الهوية والألوان**: pick a ready theme, save, reload the shop in a private window.
5. Optional live smoke (you pass secrets; they are not stored):

   ```bash
   QA_BASE_URL='https://YOUR-STORE' \
   QA_OWNER_EMAIL='you@example.com' \
   QA_OWNER_PASSWORD='…' \
   npm run qa:live --prefix qa
   ```

   The script prints the original store name, writes a temp name, then restores it in `finally`.
