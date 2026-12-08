import type { IncomingMessage, ServerResponse } from 'node:http';

type ProxyRequest = IncomingMessage & { body?: unknown };

function jsonError(response: ServerResponse, status: number, error: string) {
  response.statusCode = status;
  response.setHeader('content-type', 'application/json; charset=utf-8');
  response.setHeader('cache-control', 'no-store');
  response.end(JSON.stringify({ error }));
}

export default async function handler(request: ProxyRequest, response: ServerResponse) {
  const configuredOrigin = process.env.BACKEND_API_ORIGIN;
  if (!configuredOrigin) {
    jsonError(response, 503, 'The learning service is not configured yet.');
    return;
  }

  let backendOrigin: URL;
  try {
    backendOrigin = new URL(configuredOrigin);
  } catch {
    jsonError(response, 503, 'The learning service is not configured yet.');
    return;
  }
  if (backendOrigin.protocol !== 'https:' || backendOrigin.username || backendOrigin.password) {
    jsonError(response, 503, 'The learning service is not configured yet.');
    return;
  }

  const method = (request.method || 'GET').toUpperCase();
  const upstreamUrl = new URL(request.url || '/api', backendOrigin.origin);
  if (upstreamUrl.origin !== backendOrigin.origin || !upstreamUrl.pathname.startsWith('/api/')) {
    jsonError(response, 400, 'This API request could not be routed.');
    return;
  }

  const headers = new Headers();
  for (const name of ['accept', 'content-type', 'cookie', 'origin']) {
    const value = request.headers[name];
    if (typeof value === 'string') headers.set(name, value);
  }

  const body = method === 'GET' || method === 'HEAD' || request.body === undefined
    ? undefined
    : typeof request.body === 'string'
      ? request.body
      : JSON.stringify(request.body);

  try {
    const upstream = await fetch(upstreamUrl, { method, headers, body });
    response.statusCode = upstream.status;
    response.setHeader('cache-control', 'no-store');
    for (const name of ['content-type', 'retry-after']) {
      const value = upstream.headers.get(name);
      if (value) response.setHeader(name, value);
    }
    const cookies = upstream.headers.getSetCookie();
    if (cookies.length) response.setHeader('set-cookie', cookies);
    response.end(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    console.error('Vercel API proxy request failed:', error instanceof Error ? error.name : 'UnknownError');
    jsonError(response, 502, 'The learning service could not be reached. Please try again shortly.');
  }
}
