# Fridgeful

Less waste. More taste.

Fridgeful is a mobile-first kitchen inventory and recipe discovery prototype.

## Free hosted demo

The project is configured for Netlify static hosting and serverless functions.

1. Sign in at [Netlify](https://app.netlify.com/) with GitHub.
2. Choose **Add new project → Import an existing project** and select `carrri2022/fridgeful`.
3. Deploy the `main` branch. Build settings are in `netlify.toml` (`publish = "."`; no build command is needed).
4. In Netlify project environment variables, add:
   - `SUPABASE_URL`: your Supabase project URL
   - `SUPABASE_ANON_KEY`: the public/publishable Supabase API key
5. Redeploy after adding variables.
6. In Supabase **Authentication → URL Configuration**, set the Site URL to the Netlify URL, and add that URL to allowed redirect URLs. Keep `http://localhost:4173/**` there for local tests.

The Phase 1 migrations are already applied to the selected Supabase project (`tootticker`). The local browser config is ignored by Git; production gets its public Supabase config from the Netlify function.

Use only the public/publishable key. Never add the Supabase service-role/secret key to Netlify browser-facing variables or source code.

### AI and cost limits

- Netlify and Supabase currently offer free plans with usage limits; review their live pricing pages and keep automatic paid usage disabled.
- Without an AI key, the kitchen assistant returns a non-AI inventory-based suggestion. Camera recognition requires `GEMINI_API_KEY` or the optional `OPENAI_API_KEY`.
- Gemini's free tier may work for personal testing, subject to quota, eligibility, and terms. Set `GEMINI_API_KEY` in Netlify to enable it; OpenAI API usage may cost money.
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

- Camera/photo ingredient review uses `/.netlify/functions/recognize-ingredients`
- Gemini is the preferred AI provider when `GEMINI_API_KEY` is set; the key is read only by Netlify Functions
- Barcode scanning uses html5-qrcode and Open Food Facts
- The recipe engine uses normalized names and compatible quantity units
- The kitchen assistant uses `/.netlify/functions/kitchen-assistant`
- The assistant returns an inventory-based starter suggestion when no AI key is set; camera recognition needs a Gemini or OpenAI key
- Supabase credentials are configured through the Netlify function in the hosted demo

Gemini's unpaid tier has model and rate limits, and Google may use unpaid-tier prompts and images to improve services. See the current [pricing](https://ai.google.dev/gemini-api/docs/pricing) and [terms](https://ai.google.dev/gemini-api/terms); do not upload private or sensitive photos.

## iOS

Capacitor configuration is in `capacitor.config.json`. Follow [IOS_SETUP.md](IOS_SETUP.md) to add and open the iOS project on macOS.
