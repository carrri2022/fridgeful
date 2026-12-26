# Fridgeful

Less waste. More taste.

Fridgeful is a mobile-first kitchen inventory and recipe discovery prototype.

## Phase 1 setup

1. Create a Supabase project.
2. Run `supabase/migrations/20261226000000_phase1.sql` in the Supabase SQL editor or with the Supabase CLI.
3. In Netlify, set:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
4. Use the public Supabase anon/publishable key only. Never add the service-role key to frontend code or environment variables used by the browser.
5. Deploy to Netlify. The function at `/.netlify/functions/supabase-config` supplies the public browser configuration securely.

For local static preview, create `window.FridgefulConfig` in the browser before `js/app.js` runs, or use:

```js
window.FridgefulConfig = {
  url: "https://your-project.supabase.co",
  anonKey: "your-public-anon-key"
};
```

Do not commit real credentials.

## Implemented in Phase 1

- Supabase email/password authentication
- Persistent browser sessions
- Sign up, sign in, sign out, password reset
- Profile updates and account deletion
- Public-safe Supabase configuration endpoint
- Inventory, recipes, shopping lists, preferences, meal plans, and scan-history schema
- Row Level Security policies for all private user tables
- One-time localStorage migration after sign-in
- Offline/localStorage fallback when Supabase is unavailable

The existing prototype remains usable without Supabase credentials. AI camera, barcode, external recipe APIs, and native iOS features remain planned for later phases.

See [PROJECT_PLAN.md](PROJECT_PLAN.md) for completed work, remaining phases, environment variables, and testing status.
