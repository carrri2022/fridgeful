import { jsonResponse } from './http.js';

export function getSupabaseConfig(_request, env) {
  const url = env.SUPABASE_URL;
  const anonKey = env.SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return jsonResponse({ error: 'Supabase is not configured.' }, 503);
  }

  return jsonResponse({ url, anonKey }, 200, { 'Cache-Control': 'no-store' });
}
