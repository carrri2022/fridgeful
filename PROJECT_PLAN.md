# Fridgeful Project Plan

## Current status

- Current development phase: Live Supabase testing configured; final demo authentication testing remains
- Existing prototype preserved as a mobile-first localStorage fallback
- Core implementation uses vanilla HTML, CSS, JavaScript modules, Supabase, and Cloudflare Pages Functions
- Netlify remains the published fallback until the Cloudflare deployment is verified

## Completed

### Phase 1: Supabase and cloud inventory

- Supabase email/password sign-up, sign-in, sign-out, password reset
- Persistent browser authentication sessions
- Profile update and account deletion
- Public Supabase configuration endpoint
- PostgreSQL tables for profiles, ingredients, saved recipes, shopping lists, preferences, and scan history
- Row Level Security policies for private user data
- Database indexes
- One-time localStorage migration
- Cloud inventory and shopping-list synchronization
- Offline fallback and authentication error messages

### Live Supabase setup

- Supabase CLI installed locally
- Repository linked to project `tootticker`
- Project ref: `cucjojpscvmyxiwichnb`
- Applied migration `20261226000000_phase1.sql`
- Applied role grant migration `20261226000001_phase1_grants.sql`
- Email/password authentication enabled
- Local-only browser configuration added under ignored `js/local-config.js`
- Remote migration state verified
- Netlify site `fridgeful-wfzi` remains live; its free-plan production deploys are paused
- Cloudflare Pages routes and configuration are implemented in the repository; Cloudflare account connection, secrets, and cutover remain
- Supabase Site URL and Netlify/local redirect URLs are configured; add the Cloudflare URL after deployment

## Database migrations

| Migration | Status |
| --- | --- |
| `20261226000000_phase1.sql` | Implemented; must be applied to the Supabase project |

## Required environment variables

| Variable | Purpose | Location |
| --- | --- | --- |
| `SUPABASE_URL` | Supabase project URL | Cloudflare Pages or Netlify environment |
| `SUPABASE_ANON_KEY` | Public browser-safe anon key | Cloudflare Pages or Netlify environment |
| `GEMINI_API_KEY` | Preferred server-side AI vision and recipe generation | Cloudflare Pages secret or Netlify environment |
| `GEMINI_MODEL` | Optional Gemini model override (default: `gemini-3.5-flash-lite`) | Cloudflare Pages or Netlify environment |
| `OPENAI_API_KEY` | Optional alternative AI provider | Cloudflare Pages secret or Netlify environment |

Never expose service-role or AI secret keys in browser code.

## Phase implementation

### Phase 2: AI camera

- Browser camera and photo-library workflows
- Client image size and format validation
- Image compression before upload
- Secure server-side AI vision endpoint for Cloudflare Pages and Netlify
- Editable reviewed ingredient results
- No automatic inventory changes

### Phase 3: Barcode

- Browser camera barcode scanner with html5-qrcode
- Manual barcode fallback
- Open Food Facts public product lookup
- Editable product confirmation

### Phase 4: Recipe intelligence

- Ingredient normalization and aliases
- Compatible unit conversion
- Quantity-aware recipe matching
- Ready, Almost There, and Use Soon categories
- AI kitchen assistant with server-side credentials
- Structured AI recipe validation
- Missing-ingredient shopping integration

### Phase 5: iOS

- Capacitor package and configuration
- iOS setup and release instructions
- Camera, photo, notification dependencies
- Safe-area-compatible layout

## Remaining work before live launch

- Live Supabase project configuration and migration execution
- Server-side Supabase auth verification for protected APIs
- Native Xcode permissions and release signing
- External AI and recipe API credentials
- Expanded browser and device testing

## Known limitations

- Supabase credentials are not configured in this repository
- The SQL migration must be applied manually to Supabase
- Camera and barcode controls are informational placeholders until their server integrations are built
- Starter recipe matching still uses name-only matching and does not verify quantities
- Supabase and Cloudflare CLI tools are not installed in the current environment
- Node.js is not installed in the current environment, so JavaScript syntax validation is not available through Node

## Testing results

- Static page and asset serving verified with a local HTTP server
- Git whitespace validation passed
- Secret-key scan found no service-role or AI secret key
- Live Supabase authentication and SQL migration require project credentials

## Deployment requirements

1. Create/configure Supabase project
2. Apply the Phase 1 migration
3. Enable email/password authentication
4. Connect the repository to Cloudflare Pages and configure production variables/secrets
5. Deploy and verify static assets, Supabase auth, and all three API functions
6. Add the Cloudflare Pages hostname to Supabase auth redirects; keep Netlify as fallback until cutover is verified
