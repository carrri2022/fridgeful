export function jsonResponse(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers
    }
  });
}

export function createNetlifyHandler(handleRequest) {
  return async event => {
    const method = event.httpMethod || 'GET';
    const url = event.rawUrl || new URL(event.path || '/', 'https://netlify.local').toString();
    const init = {
      method,
      headers: new Headers(event.headers || {})
    };

    if (method !== 'GET' && method !== 'HEAD' && event.body !== undefined && event.body !== null) {
      init.body = event.body;
    }

    const response = await handleRequest(new Request(url, init), process.env);
    return {
      statusCode: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      body: await response.text()
    };
  };
}
