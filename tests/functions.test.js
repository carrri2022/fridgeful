import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetlifyHandler, jsonResponse } from '../serverless/http.js';
import { onRequest as getSupabaseConfig } from '../functions/api/supabase-config.js';
import { onRequest as runKitchenAssistant } from '../functions/api/kitchen-assistant.js';
import { onRequest as recognizeIngredients } from '../functions/api/recognize-ingredients.js';

test('Cloudflare Supabase config endpoint returns only public config', async () => {
  const response = await getSupabaseConfig({
    request: new Request('https://fridgeful.test/api/supabase-config'),
    env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'public-key' }
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    url: 'https://example.supabase.co',
    anonKey: 'public-key'
  });
});

test('Cloudflare kitchen endpoint preserves the no-key inventory fallback', async () => {
  const response = await runKitchenAssistant({
    request: new Request('https://fridgeful.test/api/kitchen-assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What can I cook?',
        inventory: [{ name: 'Beans' }, null, { name: 7 }]
      })
    }),
    env: {}
  });

  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.aiGenerated, false);
  assert.equal(payload.recipes[0].title, 'Kitchen Idea: Beans');
});

test('Cloudflare recognition endpoint rejects requests without an AI key', async () => {
  const response = await recognizeIngredients({
    request: new Request('https://fridgeful.test/api/recognize-ingredients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: 'data:image/jpeg;base64,abc' })
    }),
    env: {}
  });

  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /GEMINI_API_KEY/);
});

test('Netlify adapter preserves the shared request and response behavior', async () => {
  const handler = createNetlifyHandler(async request => {
    const payload = await request.json();
    return jsonResponse({ method: request.method, value: payload.value });
  });
  const response = await handler({
    httpMethod: 'POST',
    path: '/.netlify/functions/test',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value: 'ok' })
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), { method: 'POST', value: 'ok' });
});
