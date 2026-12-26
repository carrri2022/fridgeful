# Fridgeful Project Plan

## Current status

- Current development phase: Live Supabase testing configured; final demo authentication testing remains
- Existing prototype preserved as a mobile-first localStorage fallback
- Core implementation uses vanilla HTML, CSS, JavaScript modules, Supabase, and Netlify

## Completed

### Phase 1: Supabase and cloud inventory

- Supabase email/password sign-up, sign-in, sign-out, password reset
- Persistent browser authentication sessions
- Profile update and account deletion
- Public Supabase configuration Netlify function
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
- Netlify deploy configuration present; hosting account connection and environment variables remain user setup steps

## Database migrations

| Migration | Status |
| --- | --- |
| `20261226000000_phase1.sql` | Implemented; must be applied to the Supabase project |

## Required environment variables

| Variable | Purpose | Location |
| --- | --- | --- |
| `SUPABASE_URL` | Supabase project URL | Netlify environment |
| `SUPABASE_ANON_KEY` | Public browser-safe anon key | Netlify environment |
| `GEMINI_API_KEY` | Preferred server-side AI vision and recipe generation | Netlify environment |
| `GEMINI_MODEL` | Optional Gemini model override (default: `gemini-3.5-flash-lite`) | Netlify environment |
| `OPENAI_API_KEY` | Optional alternative AI provider | Netlify environment |

Never expose service-role or AI secret keys in browser code.

## Phase implementation

### Phase 2: AI camera

- Browser camera and photo-library workflows
- Client image size and format validation
- Image compression before upload
- Secure Netlify AI vision endpoint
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
- Supabase and Netlify CLI tools are not installed in the current environment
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
4. Configure Netlify environment variables
5. Deploy the static application and functions
6. Configure protected redirect settings and confirm email templates
