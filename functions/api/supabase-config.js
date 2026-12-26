import { getSupabaseConfig } from '../../serverless/supabase-config.js';

export function onRequest(context) {
  return getSupabaseConfig(context.request, context.env);
}
