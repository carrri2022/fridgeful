export let supabase = null;

export async function initSupabase() {
  if (supabase) return supabase;

  let config = window.FridgefulConfig || {};
  if (!config.url || !config.anonKey) {
    try {
      const response = await fetch('/.netlify/functions/supabase-config', { cache: 'no-store' });
      if (response.ok) config = await response.json();
    } catch (_) {}
  }

  if (!config.url || !config.anonKey || !window.supabase) return null;
  supabase = window.supabase.createClient(config.url, config.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  return supabase;
}
