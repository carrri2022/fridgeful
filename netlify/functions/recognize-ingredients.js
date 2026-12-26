const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

exports.handler = async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed.' }) };
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { statusCode: 503, body: JSON.stringify({ error: 'AI recognition is not configured. Choose a photo and add ingredients manually.' }) };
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
  const response = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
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

  let parsed;
  try {
    parsed = JSON.parse(result.choices?.[0]?.message?.content || '{}');
  } catch (_) {
    return { statusCode: 502, body: JSON.stringify({ error: 'The AI response was invalid.' }) };
  }
  if (!Array.isArray(parsed.ingredients)) {
    return { statusCode: 502, body: JSON.stringify({ error: 'The AI response did not contain ingredient suggestions.' }) };
  }
  const ingredients = parsed.ingredients.slice(0, 30).filter(item =>
    item && typeof item.name === 'string'
  ).map(item => ({
    name: item.name.slice(0, 80),
    quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : null,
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
