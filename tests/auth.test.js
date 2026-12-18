import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const port = 43179;
const baseUrl = `http://127.0.0.1:${port}`;
const email = `auth-test-${Date.now()}@example.com`;
const password = 'TestPass!2026';
let workDir;
let dbPath;
let server;

before(async () => {
  workDir = await mkdtemp(path.join(tmpdir(), 'forex-auth-test-'));
  dbPath = path.join(workDir, 'test.sqlite');
  server = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      JWT_SECRET: 'automated-test-secret-not-for-production',
      GOOGLE_CLIENT_ID: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stderr = '';
  server.stderr.on('data', chunk => { stderr += chunk.toString(); });
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Test server exited early: ${stderr}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/auth/me`);
      if (response.status === 401) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  server.kill();
  throw new Error(`Test server did not become ready. ${stderr}`);
});

after(async () => {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise(resolve => server.once('exit', resolve));
  }
  if (workDir) await rm(workDir, { recursive: true, force: true });
});

async function post(route, body) {
  const response = await fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { status: response.status, body: await response.json() };
}

test('registration creates a user and stores a bcrypt password hash', async () => {
  const result = await post('/api/auth/register', {
    name: 'Test Trader',
    email,
    password
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.user.email, email);
  assert.ok(result.body.token);
  assert.equal('password' in result.body.user, false);

  const db = new DatabaseSync(dbPath, { readOnly: true });
  const stored = db.prepare('SELECT name, email, password_hash FROM users WHERE email = ?').get(email);
  db.close();

  assert.ok(stored);
  assert.equal(stored.name, 'Test Trader');
  assert.notEqual(stored.password_hash, password);
  assert.match(stored.password_hash, /^\$2[aby]\$/);
});

test('registration rejects a duplicate email', async () => {
  const result = await post('/api/auth/register', {
    name: 'Duplicate Trader',
    email,
    password
  });
  assert.equal(result.status, 400);
  assert.match(result.body.error, /already exists/i);
});

test('registration rejects passwords shorter than eight characters', async () => {
  const result = await post('/api/auth/register', {
    name: 'Short Password',
    email: `short-${Date.now()}@example.com`,
    password: '123'
  });
  assert.equal(result.status, 400);
});

test('login accepts the correct password and rejects an incorrect one', async () => {
  const valid = await post('/api/auth/login', { email, password });
  assert.equal(valid.status, 200);
  assert.ok(valid.body.token);

  const invalid = await post('/api/auth/login', {
    email,
    password: 'WrongPassword!'
  });
  assert.equal(invalid.status, 401);
});

test('authenticated profile endpoint returns the registered account', async () => {
  const login = await post('/api/auth/login', { email, password });
  const response = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${login.body.token}` }
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.user.email, email);
  assert.equal(body.user.name, 'Test Trader');
});

test('profile endpoint rejects requests without a valid token', async () => {
  const response = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(response.status, 401);
});
