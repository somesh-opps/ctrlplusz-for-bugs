const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { createApp } = require('../src/app');
const { CapsuleStorage } = require('../src/storage');
const { validateBugCapsule } = require('../src/validator');

describe('Fusionix Backend API & Storage', () => {
  const testDataDir = path.join(__dirname, 'test-data');
  let server;
  let port;
  let baseUrl;
  let storage;

  before(async () => {
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
    storage = new CapsuleStorage(testDataDir);
    const { app } = createApp(storage);

    server = http.createServer(app);
    await new Promise(resolve => server.listen(0, resolve));
    port = server.address().port;
    baseUrl = `http://localhost:${port}`;
  });

  after(async () => {
    await new Promise(resolve => server.close(resolve));
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
  });

  test('1. Validation - rejects invalid and accepts valid capsules', () => {
    const validCapsule = {
      id: 'fusionix-123',
      timestamp: Date.now(),
      source: 'development',
      terminal: { name: 'zsh', command: 'node test.js', output: 'error' },
      error: { name: 'TypeError', message: 'test error', stack: 'stack', locations: [] },
      lifecycle: { status: 'detected' }
    };
    assert.strictEqual(validateBugCapsule(validCapsule).valid, true);

    const missingId = { ...validCapsule };
    delete missingId.id;
    assert.strictEqual(validateBugCapsule(missingId).valid, false);

    const missingTerminal = { ...validCapsule };
    delete missingTerminal.terminal;
    assert.strictEqual(validateBugCapsule(missingTerminal).valid, false);

    assert.strictEqual(validateBugCapsule(null).valid, false);
    assert.strictEqual(validateBugCapsule('string').valid, false);
  });

  test('2. Health Check - GET /health returns ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.status, 'ok');
    assert.strictEqual(data.service, 'fusionix-backend');
  });

  test('3. POST /api/bug-capsules - stores valid capsule', async () => {
    const sampleCapsule = {
      id: 'fusionix-test-001',
      timestamp: Date.now(),
      source: 'development',
      terminal: {
        name: 'zsh',
        command: 'node -e "throw new TypeError(\'test\')"',
        output: 'TypeError: test\n    at [eval]:1:7'
      },
      error: {
        name: 'TypeError',
        message: 'test',
        stack: 'TypeError: test',
        locations: [{ file: '[eval]', line: 1, column: 7 }]
      },
      lifecycle: {
        status: 'detected'
      }
    };

    const res = await fetch(`${baseUrl}/api/bug-capsules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sampleCapsule)
    });

    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.id, 'fusionix-test-001');
  });

  test('4. POST /api/bug-capsules - rejects malformed capsule with HTTP 400', async () => {
    const malformed = {
      id: 'incomplete-capsule'
    };

    const res = await fetch(`${baseUrl}/api/bug-capsules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(malformed)
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.success, false);
    assert.ok(data.error.includes('Missing or invalid'));
  });

  test('5. GET /api/bug-capsules - returns list of capsules', async () => {
    const res = await fetch(`${baseUrl}/api/bug-capsules`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data));
    assert.strictEqual(data.length, 1);
    assert.strictEqual(data[0].id, 'fusionix-test-001');
  });

  test('6. GET /api/bug-capsules/:id - returns matching capsule or 404', async () => {
    // Existing ID
    const foundRes = await fetch(`${baseUrl}/api/bug-capsules/fusionix-test-001`);
    assert.strictEqual(foundRes.status, 200);
    const foundData = await foundRes.json();
    assert.strictEqual(foundData.id, 'fusionix-test-001');
    assert.strictEqual(foundData.error.name, 'TypeError');

    // Non-existent ID
    const notFoundRes = await fetch(`${baseUrl}/api/bug-capsules/non-existent-id`);
    assert.strictEqual(notFoundRes.status, 404);
    const notFoundData = await notFoundRes.json();
    assert.strictEqual(notFoundData.success, false);
  });

  test('7. Persistence - reloads stored capsules from disk', () => {
    const reloadedStorage = new CapsuleStorage(testDataDir);
    const capsules = reloadedStorage.getAllCapsules();
    assert.strictEqual(capsules.length, 1);
    assert.strictEqual(capsules[0].id, 'fusionix-test-001');
  });

  test('8. POST /api/capsules - stores shared BugCapsule with x-api-key', async () => {
    const sharedCapsule = {
      id: 'capsule-shared-001',
      sessionId: 'dev-session-test-01',
      timestamp: Date.now(),
      source: 'development',
      status: 'investigating',
      error: {
        name: 'ReferenceError',
        message: 'x is not defined',
        stack: 'ReferenceError: x is not defined'
      },
      events: [
        {
          id: 'evt-1',
          sessionId: 'dev-session-test-01',
          timestamp: Date.now(),
          type: 'terminal_command',
          data: { command: 'node index.js' }
        }
      ],
      environment: {
        platform: 'darwin',
        arch: 'arm64'
      }
    };

    const res = await fetch(`${baseUrl}/api/capsules`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'test-secret-key-123'
      },
      body: JSON.stringify(sharedCapsule)
    });

    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.id, 'capsule-shared-001');
  });

  test('9. GET /api/capsules - retrieves shared capsules list', async () => {
    const res = await fetch(`${baseUrl}/api/capsules`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data));
    assert.strictEqual(data.length, 2);
  });

  test('10. GET /api/capsules/:id - retrieves shared capsule by ID', async () => {
    const res = await fetch(`${baseUrl}/api/capsules/capsule-shared-001`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.id, 'capsule-shared-001');
    assert.strictEqual(data.sessionId, 'dev-session-test-01');
    assert.strictEqual(data.source, 'development');
    assert.strictEqual(data.status, 'investigating');
  });
});
