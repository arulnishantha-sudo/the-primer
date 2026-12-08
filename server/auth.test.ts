import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

const lanOrigin = 'http://192.168.31.176:5173';
const localhostOrigin = 'http://localhost:5173';
const sessionSecret = 'auth-integration-test-session-secret-0123456789';

async function availablePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  const { port } = address;
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function startServer(port: number, databasePath: string) {
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), DATABASE_PATH: databasePath, SESSION_SECRET: sessionSecret, NODE_ENV: 'development' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  child.stdout?.on('data', (chunk: Buffer) => { output += chunk.toString(); });
  child.stderr?.on('data', (chunk: Buffer) => { output += chunk.toString(); });
  const baseUrl = `http://127.0.0.1:${port}`;

  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) throw new Error(`Test backend exited before becoming healthy: ${output}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return { child, baseUrl, output: () => output };
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  child.kill();
  throw new Error(`Test backend did not become healthy: ${output}`);
}

async function stopServer(child: ChildProcess) {
  if (child.exitCode !== null) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}

function cookieFrom(response: Response) {
  const setCookie = response.headers.get('set-cookie');
  assert(setCookie, 'expected an authentication cookie');
  return setCookie.split(';', 1)[0];
}

test('authentication, database health, CORS, and persistent sessions', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'primer-auth-'));
  const databasePath = path.join(directory, 'primer.sqlite');
  const port = await availablePort();
  let server = await startServer(port, databasePath);

  try {
    const health = await fetch(`${server.baseUrl}/api/health`);
    assert.deepEqual(await health.json(), { status: 'ok', database: 'connected' });

    for (const origin of [lanOrigin, localhostOrigin]) {
      const preflight = await fetch(`${server.baseUrl}/api/auth/login`, {
        method: 'OPTIONS',
        headers: {
          origin,
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'content-type'
        }
      });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
      assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
    }

    const email = `primer-${randomUUID()}@example.test`;
    const password = 'Test-only-password-123!';
    const register = await fetch(`${server.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: lanOrigin },
      body: JSON.stringify({ email, password, name: 'Auth Test Learner', grade: 'Middle school' })
    });
    assert.equal(register.status, 201);
    assert.equal(register.headers.get('access-control-allow-origin'), lanOrigin);
    assert.equal(register.headers.get('access-control-allow-credentials'), 'true');
    assert.match(register.headers.get('set-cookie') || '', /HttpOnly/i);
    assert.match(register.headers.get('set-cookie') || '', /SameSite=Strict/i);
    const registerCookie = cookieFrom(register);
    const registeredUser = (await register.json() as { user: { email: string } }).user;
    assert.equal(registeredUser.email, email);
    assert.deepEqual(await (await fetch(`${server.baseUrl}/api/auth/me`, {
      headers: { cookie: registerCookie }
    })).json(), { user: registeredUser });
    assert.equal((await fetch(`${server.baseUrl}/api/progress`, {
      headers: { cookie: registerCookie }
    })).status, 200);

    const protectedBeforeSignIn = await fetch(`${server.baseUrl}/api/progress`);
    assert.equal(protectedBeforeSignIn.status, 401);

    const incorrectPassword = await fetch(`${server.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'Definitely-wrong-password-123!' })
    });
    assert.equal(incorrectPassword.status, 401);
    assert.match((await incorrectPassword.json() as { error: string }).error, /do not match/i);

    const login = await fetch(`${server.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: lanOrigin },
      body: JSON.stringify({ email, password })
    });
    assert.equal(login.status, 200);
    const loginCookie = cookieFrom(login);
    assert.deepEqual(await (await fetch(`${server.baseUrl}/api/auth/me`, {
      headers: { cookie: loginCookie }
    })).json(), { user: registeredUser });
    assert.equal((await fetch(`${server.baseUrl}/api/progress`, {
      headers: { cookie: loginCookie }
    })).status, 200);

    await stopServer(server.child);
    server = await startServer(port, databasePath);
    const afterRestart = await fetch(`${server.baseUrl}/api/auth/me`, {
      headers: { cookie: loginCookie }
    });
    assert.equal(afterRestart.status, 200);
    assert.deepEqual(await afterRestart.json(), { user: registeredUser });

    const logout = await fetch(`${server.baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: loginCookie },
    });
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie') || '', /primer_session=;/);
    assert.deepEqual(await (await fetch(`${server.baseUrl}/api/auth/me`)).json(), { user: null });
    assert.equal((await fetch(`${server.baseUrl}/api/progress`)).status, 401);
  } finally {
    await stopServer(server.child);
    await rm(directory, { recursive: true, force: true });
  }
});
