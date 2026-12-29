import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import app from '../src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let server;
let baseUrl;

test('start API test server', async () => {
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test('GET /api/health returns an OK status without connecting to MongoDB', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('all protected resource routes reject requests without a token', async () => {
  for (const route of ['/api/auth/me', '/api/courses', '/api/tasks', '/api/sessions', '/api/schedule', '/api/insights']) {
    const response = await fetch(`${baseUrl}${route}`);
    assert.equal(response.status, 401, `${route} should require auth`);
    assert.deepEqual(await response.json(), { message: 'Not authenticated' });
  }
});

test('malformed JSON body returns a 400 JSON error', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad json',
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(typeof body.message, 'string');
});

test('POST /api/auth/register and /login reject missing fields with 400', async () => {
  const reg = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'a@b.com' }),
  });
  assert.equal(reg.status, 400);

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'a@b.com' }),
  });
  assert.equal(login.status, 400);

  const verify = await fetch(`${baseUrl}/api/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(verify.status, 400);

  const resend = await fetch(`${baseUrl}/api/auth/resend-verification`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(resend.status, 400);
  const resendBody = await resend.json();
  assert.ok(Array.isArray(resendBody.errors));
  assert.ok(resendBody.errors.length > 0);

  const badEmail = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: 'secret' }),
  });
  assert.equal(badEmail.status, 400);
  const badEmailBody = await badEmail.json();
  assert.equal(badEmailBody.errors[0].field, 'email');

  const shortPwd = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Ada', email: 'ada@example.com', password: '123' }),
  });
  assert.equal(shortPwd.status, 400);
  const shortPwdBody = await shortPwd.json();
  assert.equal(shortPwdBody.errors[0].field, 'password');
});

test('server Dockerfile is plain text and not RTF', () => {
  const dockerfile = fs.readFileSync(path.join(__dirname, '..', 'Dockerfile'), 'utf8');
  assert.equal(dockerfile.startsWith('{\\rtf'), false);
  assert.match(dockerfile, /^FROM node:/m);
  assert.match(dockerfile, /^CMD /m);
});

test('stop API test server', async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});
