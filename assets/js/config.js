/* Restore storefront configuration.
   Production: set supabaseUrl + supabaseAnonKey (public key only) and deploy
   the Edge Functions in supabase/functions/. Never put a service_role key here.
   Local demo (development only): set demoEnabled:true and run on localhost.
   On Vercel, SUPABASE_URL/SUPABASE_ANON_KEY can be injected by
   `node scripts/build-config.mjs` — see README.md. */
window.RESTORE_CONFIG = {
  supabaseUrl: "https://pqzmcovcdiodpfwwqzmi.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBxem1jb3ZjZGlvZHBmd3dxem1pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4Mzg4MjQsImV4cCI6MjExMjQxNDgyNH0.hChC3fQCsqAkZKpiQaYREv0QIVk_ovZBgtQQ2DMwjog",
  mode: "auto", // "auto" | "local" | "supabase"
  demoEnabled: false, // DEMO_ALLOWED still requires localhost; production hostnames stay locked
  requireServerOrders: true, // when true + remote: reject orders unless the Edge Function validates them
  createOrderFunction: "create-order",
  createStaffFunction: "admin-create-staff",
  staffTable: "restore_staff",
  siteSettingsTable: "site_settings",
  stateTable: "restore_state",
  ordersTable: "restore_orders",
  abandonedTable: "restore_abandoned",
  auditTable: "restore_audit",
  mediaBucket: "restore-media",
  pollMs: 5000
};
