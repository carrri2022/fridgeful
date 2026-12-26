export const handler = async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed.' }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (_) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request body.' }) };
  }

  const question = typeof payload.question === 'string' ? payload.question.slice(0, 1000) : '';
  const inventory = Array.isArray(payload.inventory) ? payload.inventory.slice(0, 100) : [];
  if (!question) return { statusCode: 400, body: JSON.stringify({ error: 'Ask a food question.' }) };

  const geminiKey = process.env.GEMINI_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;
  if (!geminiKey && !openAiKey) {
    const names = inventory.map(item => item.name).filter(Boolean).slice(0, 8);
    return {
      statusCode: 200,
      body: JSON.stringify({
        aiGenerated: false,
        recipes: [{
          title: names.length ? `Kitchen Idea: ${names.slice(0, 3).join(', ')}` : 'Simple Pantry Meal',
          description: 'A starter suggestion generated from your available inventory. Add GEMINI_API_KEY to enable AI-generated recipes.',
          time: 20,
          ingredients: names.slice(0, 5).map(name => ({ name, quantity: null, unit: null })),
          steps: ['Review the ingredients you have.', 'Prepare them safely according to their package directions.', 'Taste and season to preference.']
        }]
      })
    };
  }

  const systemPrompt = 'Act as a food-safety-aware cooking assistant. Return JSON: {"recipes":[{"title":"string","description":"string","time":number,"ingredients":[{"name":"string","quantity":number|null,"unit":"string|null"}],"steps":["string"],"substitutions":[{"from":"string","to":"string"}]}]}. Never invent verified nutritional information. Respect allergies and dietary restrictions from preferences. Do not provide unsafe preparation or storage advice.';
  const userPrompt = JSON.stringify({ question, inventory, preferences: payload.preferences || {} });
  let parsed;

  if (geminiKey) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite')}:generateContent`,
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
    if (!response.ok) return { statusCode: 502, body: JSON.stringify({ error: 'Gemini could not generate recipes. Check the key, quota, and selected model.' }) };
    try {
      parsed = JSON.parse(result.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('') || '{}');
    } catch (_) {
      return { statusCode: 502, body: JSON.stringify({ error: 'Gemini returned an invalid recipe response.' }) };
    }
  } else {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${openAiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: systemPrompt }, {
          role: 'user',
          content: userPrompt
        }],
        max_tokens: 1800
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return { statusCode: 502, body: JSON.stringify({ error: 'The AI kitchen service returned an error.' }) };
    try { parsed = JSON.parse(result.choices?.[0]?.message?.content || '{}'); }
    catch (_) { return { statusCode: 502, body: JSON.stringify({ error: 'The AI response was invalid.' }) }; }
  }

  if (!Array.isArray(parsed.recipes)) return { statusCode: 502, body: JSON.stringify({ error: 'The AI response contained no recipes.' }) };
  return { statusCode: 200, headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify({ aiGenerated: true, recipes: parsed.recipes.slice(0, 6) }) };
};
