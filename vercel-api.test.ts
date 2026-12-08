import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import test from 'node:test';
import handler from './api/[...path].js';

type TestRequest = IncomingMessage & { body?: unknown };
type RecordedResponse = ServerResponse & {
  recordedHeaders: Map<string, string | number | readonly string[]>;
  recordedBody: Buffer;
};

function makeRequest(overrides: Partial<TestRequest> = {}) {
  return {
    method: 'POST',
    url: '/api/auth/login',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      cookie: 'primer_session=existing-session',
      origin: 'https://primer.vercel.app'
    },
    body: { email: 'learner@example.test', password: 'not-a-real-password' },
    ...overrides
  } as TestRequest;
}

function makeResponse() {
  const result = {
    statusCode: 0,
    recordedHeaders: new Map<string, string | number | readonly string[]>(),
    recordedBody: Buffer.alloc(0),
    setHeader(name: string, value: string | number | readonly string[]) {
      this.recordedHeaders.set(name.toLowerCase(), value);
      return this;
    },
    end(body?: string | Buffer) {
      this.recordedBody = body === undefined ? Buffer.alloc(0) : Buffer.from(body);
      return this;
    }
  };
  return result as unknown as RecordedResponse;
}

test('Vercel API proxy requires a configured HTTPS backend', async () => {
  const previousOrigin = process.env.BACKEND_API_ORIGIN;
  delete process.env.BACKEND_API_ORIGIN;
  const response = makeResponse();
  try {
    await handler(makeRequest(), response);
    assert.equal(response.statusCode, 503);
    assert.deepEqual(JSON.parse(response.recordedBody.toString()), {
      error: 'The learning service is not configured yet.'
    });
  } finally {
    if (previousOrigin === undefined) delete process.env.BACKEND_API_ORIGIN;
    else process.env.BACKEND_API_ORIGIN = previousOrigin;
  }
});

test('Vercel API proxy forwards auth requests and session cookies', async () => {
  const previousOrigin = process.env.BACKEND_API_ORIGIN;
  const previousFetch = globalThis.fetch;
  process.env.BACKEND_API_ORIGIN = 'https://primer-api.onrender.com';
  let forwardedUrl = '';
  let forwardedInit: RequestInit | undefined;
  globalThis.fetch = async (input, init) => {
    forwardedUrl = String(input);
    forwardedInit = init;
    return new Response(JSON.stringify({ user: { id: 'test-user' } }), {
      status: 201,
      headers: {
        'content-type': 'application/json',
        'set-cookie': 'primer_session=secure-session; Path=/; HttpOnly; Secure; SameSite=None'
      }
    });
  };

  const response = makeResponse();
  try {
    await handler(makeRequest(), response);
    assert.equal(forwardedUrl, 'https://primer-api.onrender.com/api/auth/login');
    assert.equal(forwardedInit?.method, 'POST');
    assert.equal(forwardedInit?.headers instanceof Headers, true);
    const forwardedHeaders = forwardedInit?.headers as Headers;
    assert.equal(forwardedHeaders.get('cookie'), 'primer_session=existing-session');
    assert.equal(forwardedHeaders.get('origin'), 'https://primer.vercel.app');
    assert.equal(forwardedInit?.body, JSON.stringify({
      email: 'learner@example.test',
      password: 'not-a-real-password'
    }));
    assert.equal(response.statusCode, 201);
    assert.deepEqual(JSON.parse(response.recordedBody.toString()), { user: { id: 'test-user' } });
    assert.match(String(response.recordedHeaders.get('set-cookie')), /HttpOnly/);
    assert.match(String(response.recordedHeaders.get('set-cookie')), /SameSite=None/);
    assert.equal(response.recordedHeaders.get('cache-control'), 'no-store');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousOrigin === undefined) delete process.env.BACKEND_API_ORIGIN;
    else process.env.BACKEND_API_ORIGIN = previousOrigin;
  }
});
