import { jsonResponse } from './http.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

export async function recognizeIngredients(request, env) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const geminiKey = env.GEMINI_API_KEY;
  const openAiKey = env.OPENAI_API_KEY;
  if (!geminiKey && !openAiKey) {
    return jsonResponse({
      error: 'AI recognition is not configured. Add GEMINI_API_KEY in the hosting environment or enter ingredients manually.'
    }, 503);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  if (typeof payload.image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/i.test(payload.image)) {
    return jsonResponse({ error: 'A valid JPEG, PNG, or WebP image is required.' }, 400);
  }
  if (payload.image.length > 7 * 1024 * 1024) {
    return jsonResponse({ error: 'Image is too large.' }, 413);
  }

  const location = ['Fridge', 'Freezer', 'Pantry'].includes(payload.storageLocation)
    ? payload.storageLocation
    : 'Fridge';
  let parsed;
  if (geminiKey) {
    const imageParts = payload.image.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
    if (!imageParts) {
      return jsonResponse({ error: 'A supported image format is required.' }, 400);
    }
    const response = await fetch(
      `${GEMINI_URL}/${encodeURIComponent(env.GEMINI_MODEL || 'gemini-3.5-flash-lite')}:generateContent`,
      {
        method: 'POST',
        headers: { 'x-goog-api-key': geminiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: 'Identify visible food ingredients. Return JSON only: {"ingredients":[{"name":"string","quantity":number|null,"unit":"string","category":"string","confidence":number,"location":"Fridge|Freezer|Pantry","uncertain":boolean}]}. Never invent expiration dates. Use null quantity when not identifiable.'
            }]
          },
          contents: [{
            role: 'user',
            parts: [
              { text: `The photo is intended for the ${location}.` },
              { inlineData: { mimeType: imageParts[1], data: imageParts[2] } }
            ]
          }],
          generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 700, temperature: 0.1 }
        })
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return jsonResponse({ error: 'Gemini could not analyze this image. Check the key, quota, and selected model.' }, 502);
    }
    const content = result.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('');
    try {
      parsed = JSON.parse(content || '{}');
    } catch {
      return jsonResponse({ error: 'Gemini returned an invalid recognition response.' }, 502);
    }
  } else {
    const response = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${openAiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.OPENAI_VISION_MODEL || 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [{
          role: 'system',
          content: 'Identify visible food ingredients. Return JSON only: {"ingredients":[{"name":"string","quantity":number|null,"unit":"string","category":"string","confidence":number,"location":"Fridge|Freezer|Pantry","uncertain":boolean}]}. Never invent expiration dates. Use null quantity when not identifiable.'
        }, {
          role: 'user',
          content: [
            { type: 'text', text: `The photo is intended for the ${location}.` },
            { type: 'image_url', image_url: { url: payload.image, detail: 'low' } }
          ]
        }],
        max_tokens: 700
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return jsonResponse({ error: 'The AI image service returned an error.' }, 502);
    }
    try {
      parsed = JSON.parse(result.choices?.[0]?.message?.content || '{}');
    } catch {
      return jsonResponse({ error: 'The AI response was invalid.' }, 502);
    }
  }

  if (!Array.isArray(parsed.ingredients)) {
    return jsonResponse({ error: 'The AI response did not contain ingredient suggestions.' }, 502);
  }

  const ingredients = parsed.ingredients.slice(0, 30).filter(item =>
    item && typeof item.name === 'string'
  ).map(item => ({
    name: item.name.slice(0, 80),
    quantity: item.quantity !== null && item.quantity !== undefined && Number.isFinite(Number(item.quantity))
      ? Number(item.quantity)
      : null,
    unit: typeof item.unit === 'string' ? item.unit.slice(0, 20) : 'pcs',
    category: typeof item.category === 'string' ? item.category.slice(0, 40) : '',
    confidence: typeof item.confidence === 'number' ? item.confidence : null,
    location: ['Fridge', 'Freezer', 'Pantry'].includes(item.location) ? item.location : location,
    uncertain: Boolean(item.uncertain)
  }));

  return jsonResponse({ ingredients }, 200, { 'Cache-Control': 'no-store' });
}
