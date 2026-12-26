import { createNetlifyHandler } from '../../serverless/http.js';
import { getSupabaseConfig } from '../../serverless/supabase-config.js';

export const handler = createNetlifyHandler(getSupabaseConfig);
