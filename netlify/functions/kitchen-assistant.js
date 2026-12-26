exports.handler = async function handler(event) {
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

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const names = inventory.map(item => item.name).filter(Boolean).slice(0, 8);
    return {
      statusCode: 200,
      body: JSON.stringify({
        aiGenerated: false,
        recipes: [{
          title: names.length ? `Kitchen Idea: ${names.slice(0, 3).join(', ')}` : 'Simple Pantry Meal',
          description: 'A starter suggestion generated from your available inventory. Add AI credentials to enable personalized recipes.',
          time: 20,
          ingredients: names.slice(0, 5).map(name => ({ name, quantity: null, unit: null })),
          steps: ['Review the ingredients you have.', 'Prepare them safely according to their package directions.', 'Taste and season to preference.']
        }]
      })
    };
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [{
        role: 'system',
        content: 'Act as a food-safety-aware cooking assistant. Return JSON: {"recipes":[{"title":"string","description":"string","time":number,"ingredients":[{"name":"string","quantity":number|null,"unit":"string|null"}],"steps":["string"],"substitutions":[{"from":"string","to":"string"}]}]}. Never invent verified nutritional information. Respect allergies and dietary restrictions from preferences. Do not provide unsafe preparation or storage advice.'
      }, {
        role: 'user',
        content: JSON.stringify({ question, inventory, preferences: payload.preferences || {} })
      }],
      max_tokens: 1800
    })
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) return { statusCode: 502, body: JSON.stringify({ error: 'The AI kitchen service returned an error.' }) };
  let parsed;
  try { parsed = JSON.parse(result.choices?.[0]?.message?.content || '{}'); }
  catch (_) { return { statusCode: 502, body: JSON.stringify({ error: 'The AI response was invalid.' }) }; }
  if (!Array.isArray(parsed.recipes)) return { statusCode: 502, body: JSON.stringify({ error: 'The AI response contained no recipes.' }) };
  return { statusCode: 200, headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify({ aiGenerated: true, recipes: parsed.recipes.slice(0, 6) }) };
};
