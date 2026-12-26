import { jsonResponse } from './http.js';

export async function kitchenAssistant(request, env) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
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

  const question = typeof payload.question === 'string' ? payload.question.slice(0, 1000) : '';
  const inventory = Array.isArray(payload.inventory) ? payload.inventory.slice(0, 100) : [];
  if (!question) return jsonResponse({ error: 'Ask a food question.' }, 400);

  const geminiKey = env.GEMINI_API_KEY;
  const openAiKey = env.OPENAI_API_KEY;
  if (!geminiKey && !openAiKey) {
    const names = inventory
      .map(item => typeof item?.name === 'string' ? item.name : '')
      .filter(Boolean)
      .slice(0, 8);
    return jsonResponse({
      aiGenerated: false,
      recipes: [{
        title: names.length ? `Kitchen Idea: ${names.slice(0, 3).join(', ')}` : 'Simple Pantry Meal',
        description: 'A starter suggestion generated from your available inventory. Add GEMINI_API_KEY to enable AI-generated recipes.',
        time: 20,
        ingredients: names.slice(0, 5).map(name => ({ name, quantity: null, unit: null })),
        steps: ['Review the ingredients you have.', 'Prepare them safely according to their package directions.', 'Taste and season to preference.']
      }]
    });
  }

  const systemPrompt = 'Act as a food-safety-aware cooking assistant. Return JSON: {"recipes":[{"title":"string","description":"string","time":number,"ingredients":[{"name":"string","quantity":number|null,"unit":"string|null"}],"steps":["string"],"substitutions":[{"from":"string","to":"string"}]}]}. Never invent verified nutritional information. Respect allergies and dietary restrictions from preferences. Do not provide unsafe preparation or storage advice.';
  const userPrompt = JSON.stringify({ question, inventory, preferences: payload.preferences || {} });
  let parsed;

  if (geminiKey) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL || 'gemini-3.5-flash-lite')}:generateContent`,
      {
        method: 'POST',
        headers: { 'x-goog-api-key': geminiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 1800, temperature: 0.4 }
        })
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return jsonResponse({ error: 'Gemini could not generate recipes. Check the key, quota, and selected model.' }, 502);
    }
    try {
      parsed = JSON.parse(result.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('') || '{}');
    } catch {
      return jsonResponse({ error: 'Gemini returned an invalid recipe response.' }, 502);
    }
  } else {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${openAiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.OPENAI_MODEL || 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: systemPrompt }, {
          role: 'user',
          content: userPrompt
        }],
        max_tokens: 1800
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return jsonResponse({ error: 'The AI kitchen service returned an error.' }, 502);
    }
    try {
      parsed = JSON.parse(result.choices?.[0]?.message?.content || '{}');
    } catch {
      return jsonResponse({ error: 'The AI response was invalid.' }, 502);
    }
  }

  if (!Array.isArray(parsed.recipes)) {
    return jsonResponse({ error: 'The AI response contained no recipes.' }, 502);
  }
  return jsonResponse(
    { aiGenerated: true, recipes: parsed.recipes.slice(0, 6) },
    200,
    { 'Cache-Control': 'no-store' }
  );
}
