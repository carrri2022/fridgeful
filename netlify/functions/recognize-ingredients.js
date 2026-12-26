const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

export const handler = async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed.' }) };
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;
  if (!geminiKey && !openAiKey) {
    return { statusCode: 503, body: JSON.stringify({ error: 'AI recognition is not configured. Add GEMINI_API_KEY in the hosting environment or enter ingredients manually.' }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (_) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request body.' }) };
  }

  if (typeof payload.image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/i.test(payload.image)) {
    return { statusCode: 400, body: JSON.stringify({ error: 'A valid JPEG, PNG, or WebP image is required.' }) };
  }
  if (payload.image.length > 7 * 1024 * 1024) {
    return { statusCode: 413, body: JSON.stringify({ error: 'Image is too large.' }) };
  }

  const location = ['Fridge', 'Freezer', 'Pantry'].includes(payload.storageLocation)
    ? payload.storageLocation
    : 'Fridge';
  let parsed;
  if (geminiKey) {
    const imageParts = payload.image.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
    if (!imageParts) {
      return { statusCode: 400, body: JSON.stringify({ error: 'A supported image format is required.' }) };
    }
    const response = await fetch(
      `${GEMINI_URL}/${encodeURIComponent(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite')}:generateContent`,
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
      return { statusCode: 502, body: JSON.stringify({ error: 'Gemini could not analyze this image. Check the key, quota, and selected model.' }) };
    }
    const content = result.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('');
    try { parsed = JSON.parse(content || '{}'); }
    catch (_) { return { statusCode: 502, body: JSON.stringify({ error: 'Gemini returned an invalid recognition response.' }) }; }
  } else {
    const response = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${openAiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini',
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
      return { statusCode: 502, body: JSON.stringify({ error: 'The AI image service returned an error.' }) };
    }
    try { parsed = JSON.parse(result.choices?.[0]?.message?.content || '{}'); }
    catch (_) { return { statusCode: 502, body: JSON.stringify({ error: 'The AI response was invalid.' }) }; }
  }

  if (!Array.isArray(parsed.ingredients)) {
    return { statusCode: 502, body: JSON.stringify({ error: 'The AI response did not contain ingredient suggestions.' }) };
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
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify({ ingredients })
  };
};
