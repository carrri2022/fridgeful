# Fridgeful

Less waste. More taste.

Fridgeful is a mobile-first kitchen inventory and recipe discovery prototype.

## Free hosted demo

The target host is Cloudflare Pages with Pages Functions. Cloudflare setup and cutover are not complete yet; the existing Netlify deployment remains the fallback until the Pages deployment is tested.

1. In the Cloudflare dashboard, choose **Workers & Pages → Create → Pages → Connect to Git** and import `carrri2022/fridgeful`.
2. Use project name `fridgeful`, the `main` production branch, no build command, and `.` as the build output directory. These settings are also recorded in `wrangler.toml`.
3. In the Pages project’s production variables and secrets, add:
   - `SUPABASE_URL`: your Supabase project URL
   - `SUPABASE_ANON_KEY`: the public/publishable Supabase API key
   - `GEMINI_API_KEY`: the server-only Gemini secret
   - `GEMINI_MODEL`: optional; defaults to `gemini-3.5-flash-lite`
   - `OPENAI_API_KEY`, `OPENAI_MODEL`, and `OPENAI_VISION_MODEL`: optional OpenAI alternatives
4. Redeploy after adding variables or secrets. Preview values are optional and can be set separately.
5. After Cloudflare assigns the `*.pages.dev` hostname, set it as the Site URL in Supabase **Authentication → URL Configuration** and add `https://<project>.pages.dev/**` to allowed redirects. Keep the Netlify URL allowed during cutover and retain `http://localhost:4173/**` and `http://127.0.0.1:4173/**` for local tests.

The Phase 1 migrations are already applied to the selected Supabase project (`tootticker`). The local browser config is ignored by Git; hosted versions get public Supabase config from the `/api/supabase-config` function.

Use only the public/publishable Supabase key. Never add the Supabase service-role/secret key to browser-facing variables or source code. Keep AI provider keys in Cloudflare secrets (or Netlify secrets for the fallback).

### AI and cost limits

- Cloudflare Pages and Supabase have free-plan limits; review their live pricing pages. Gemini API usage has separate provider quotas and terms.
- Without an AI key, the kitchen assistant returns a non-AI inventory-based suggestion. Camera recognition requires `GEMINI_API_KEY` or the optional `OPENAI_API_KEY`.
- Gemini's free tier may work for personal testing, subject to quota, eligibility, and terms. Set `GEMINI_API_KEY` as a server-side secret to enable it; OpenAI API usage may cost money.
- Barcode scanning and Open Food Facts lookup do not require an API key.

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

The existing prototype remains usable locally without Supabase credentials.

See [PROJECT_PLAN.md](PROJECT_PLAN.md) for completed work, remaining phases, environment variables, and testing status.

## Demo functionality

- Camera/photo ingredient review uses `/api/recognize-ingredients`
- Gemini is the preferred AI provider when `GEMINI_API_KEY` is set; the key is read only by server-side functions
- Barcode scanning uses html5-qrcode and Open Food Facts
- The recipe engine uses normalized names and compatible quantity units
- The kitchen assistant uses `/api/kitchen-assistant`
- The assistant returns an inventory-based starter suggestion when no AI key is set; camera recognition needs a Gemini or OpenAI key
- Supabase credentials are returned by the `/api/supabase-config` function

Gemini's unpaid tier has model and rate limits, and Google may use unpaid-tier prompts and images to improve services. See the current [pricing](https://ai.google.dev/gemini-api/docs/pricing) and [terms](https://ai.google.dev/gemini-api/terms); do not upload private or sensitive photos.

## iOS

Capacitor configuration is in `capacitor.config.json`. Follow [IOS_SETUP.md](IOS_SETUP.md) to add and open the iOS project on macOS.
