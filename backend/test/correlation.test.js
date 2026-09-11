const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createApp } = require('../src/app');
const { CapsuleStorage } = require('../src/storage');
const {
  calculateCorrelation,
  findCorrelations,
  extractEndpoints,
  extractSourceFiles
} = require('../src/correlation/correlator');

const TEST_DATA_DIR = path.join(__dirname, 'test-correlation-data');

describe('Bug Capsule Dev ↔ Production Correlation Engine', () => {
  const prodCapsule = {
    id: 'prod-capsule-001',
    source: 'production',
    timestamp: 1726050000000,
    error: {
      name: 'TypeError',
      message: 'Cannot read properties of undefined (reading calculateTotal)',
      file: '/var/app/current/dist/checkout.js',
      locations: [
        { file: 'checkout.js', line: 42, functionName: 'processCheckout' }
      ],
      stack: 'TypeError: Cannot read properties of undefined\n    at processCheckout (/var/app/current/dist/checkout.js:42:15)'
    },
    network: [
      { method: 'POST', url: 'https://api.myapp.com/api/checkout', status: 500 }
    ],
    environment: { nodeVersion: '20.0.0', platform: 'linux' }
  };

  const devCapsuleMatching = {
    id: 'dev-capsule-001',
    source: 'development',
    timestamp: 1726048000000,
    error: {
      name: 'TypeError',
      message: 'Cannot read properties of undefined (reading calculateTotal)',
      file: '/Users/developer/projects/myapp/src/checkout.js',
      locations: [
        { file: 'checkout.js', line: 42, functionName: 'processCheckout' }
      ],
      stack: 'TypeError: Cannot read properties of undefined\n    at processCheckout (/Users/developer/projects/myapp/src/checkout.js:42:15)'
    },
    events: [
      {
        type: 'network',
        data: { method: 'POST', url: 'http://localhost:3000/api/checkout', status: 500 }
      }
    ],
    codeContext: [
      { file: '/Users/developer/projects/myapp/src/checkout.js', line: 42, content: 'return cart.calculateTotal();' }
    ],
    gitContext: {
      branch: 'feature/checkout-flow',
      commit: 'a1b2c3d',
      changedFiles: ['src/checkout.js', 'src/cart.js']
    }
  };

  const devCapsuleUnrelated = {
    id: 'dev-capsule-unrelated',
    source: 'development',
    timestamp: 1726040000000,
    error: {
      name: 'ReferenceError',
      message: 'analyticsTracker is not defined',
      file: '/Users/developer/projects/myapp/src/tracking.js'
    },
    events: [
      {
        type: 'network',
        data: { method: 'GET', url: 'http://localhost:3000/api/metrics', status: 404 }
      }
    ]
  };

  test('1. Same error type alone scores < 40 and is filtered out (no false positive)', () => {
    const errorOnlyCand = {
      id: 'dev-error-only',
      source: 'development',
      error: {
        name: 'TypeError',
        message: 'Something completely different failed in auth',
        file: '/Users/dev/auth.js'
      }
    };

    const correlation = calculateCorrelation(prodCapsule, errorOnlyCand);
    assert.strictEqual(correlation.score, 15);
    assert.strictEqual(correlation.confidence, 'none');
    assert.ok(correlation.score < 40);

    // findCorrelations must filter this out
    const result = findCorrelations(prodCapsule, [errorOnlyCand]);
    assert.strictEqual(result.correlations.length, 0);
  });

  test('2. Unrelated bugs have score 0 and no correlation', () => {
    const correlation = calculateCorrelation(prodCapsule, devCapsuleUnrelated);
    assert.strictEqual(correlation.score, 0);
    assert.strictEqual(correlation.confidence, 'none');
    assert.strictEqual(correlation.reasons.length, 0);

    const result = findCorrelations(prodCapsule, [devCapsuleUnrelated]);
    assert.strictEqual(result.correlations.length, 0);
  });

  test('3. Same error type + same endpoint + matching source file yields high confidence with explainable reasons', () => {
    const correlation = calculateCorrelation(prodCapsule, devCapsuleMatching);
    assert.ok(correlation.score >= 80, `Expected score >= 80, got ${correlation.score}`);
    assert.strictEqual(correlation.confidence, 'high');
    assert.ok(correlation.reasons.length >= 3);
    assert.ok(correlation.reasons.some(r => r.includes('TypeError')));
    assert.ok(correlation.reasons.some(r => r.includes('/api/checkout')));
    assert.ok(correlation.reasons.some(r => r.includes('checkout.js')));
  });

  test('4. Multiple weak signals combine deterministically into medium confidence', () => {
    const partialMatch = {
      id: 'dev-partial',
      source: 'development',
      error: {
        name: 'TypeError', // +15
        message: 'Network socket closed unexpectedly'
      },
      events: [
        {
          type: 'network',
          data: { method: 'POST', url: '/api/checkout' } // +25
        }
      ],
      codeContext: [
        { file: 'src/checkout.js' } // +20
      ]
    };
    // 15 + 25 + 20 = 60 (Medium confidence)
    const correlation = calculateCorrelation(prodCapsule, partialMatch);
    assert.strictEqual(correlation.score, 60);
    assert.strictEqual(correlation.confidence, 'medium');
  });

  test('5. Handles missing or sparse fields gracefully without crashing', () => {
    const emptyCapsuleA = { id: 'sparse-1', source: 'production' };
    const emptyCapsuleB = { id: 'sparse-2', source: 'development' };

    const correlation = calculateCorrelation(emptyCapsuleA, emptyCapsuleB);
    assert.strictEqual(correlation.score, 0);
    assert.strictEqual(correlation.confidence, 'none');
    assert.deepStrictEqual(correlation.reasons, []);

    const result = findCorrelations(emptyCapsuleA, [emptyCapsuleB]);
    assert.strictEqual(result.correlations.length, 0);
  });

  test('6. Deterministic scoring: multiple runs produce exact identical results', () => {
    const res1 = calculateCorrelation(prodCapsule, devCapsuleMatching);
    const res2 = calculateCorrelation(prodCapsule, devCapsuleMatching);
    const res3 = calculateCorrelation(prodCapsule, devCapsuleMatching);

    assert.strictEqual(res1.score, res2.score);
    assert.strictEqual(res2.score, res3.score);
    assert.deepStrictEqual(res1.reasons, res2.reasons);
    assert.strictEqual(res1.confidence, res2.confidence);
  });

  test('7. Does NOT expose sensitive authorization headers or tokens', () => {
    const prodWithSecrets = {
      ...prodCapsule,
      id: 'prod-secrets',
      network: [
        {
          method: 'POST',
          url: 'https://api.myapp.com/api/checkout?token=secret-token-12345',
          headers: { authorization: 'Bearer top-secret-token' }
        }
      ]
    };

    const devWithSecrets = {
      ...devCapsuleMatching,
      id: 'dev-secrets',
      network: [
        {
          method: 'POST',
          url: 'http://localhost:3000/api/checkout?token=secret-token-12345',
          headers: { authorization: 'Bearer local-secret-token' }
        }
      ]
    };

    const correlation = calculateCorrelation(prodWithSecrets, devWithSecrets);
    for (const r of correlation.reasons) {
      assert.ok(!r.includes('top-secret-token'));
      assert.ok(!r.includes('secret-token-12345'));
      assert.ok(!r.toLowerCase().includes('authorization'));
    }
  });
});

describe('GET /api/capsules/:id/correlations API Endpoint', () => {
  let server;
  let baseUrl;
  let store;

  beforeEach(async () => {
    if (fs.existsSync(TEST_DATA_DIR)) {
      fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(TEST_DATA_DIR, { recursive: true });

    store = new CapsuleStorage(TEST_DATA_DIR);
    const { app } = createApp({ store });

    server = http.createServer(app);
    await new Promise(resolve => server.listen(0, resolve));
    const port = server.address().port;
    baseUrl = `http://localhost:${port}`;
  });

  afterEach(async () => {
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }
    if (fs.existsSync(TEST_DATA_DIR)) {
      fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
    }
  });

  test('1. GET /api/capsules/:id/correlations returns candidate related capsules with score, confidence, and reasons', async () => {
    const prodCapsule = {
      id: 'prod-checkout-bug',
      source: 'production',
      error: {
        name: 'TypeError',
        message: 'Cannot read properties of undefined (reading items)',
        file: '/app/checkout.js'
      },
      network: [{ method: 'POST', url: 'https://api.prod.com/api/checkout' }]
    };

    const devCapsule = {
      id: 'dev-checkout-bug',
      source: 'development',
      error: {
        name: 'TypeError',
        message: 'Cannot read properties of undefined (reading items)',
        file: '/Users/dev/checkout.js'
      },
      events: [{ type: 'network', data: { method: 'POST', url: 'http://localhost:3000/api/checkout' } }]
    };

    const unrelatedCapsule = {
      id: 'unrelated-bug',
      source: 'development',
      error: { name: 'SyntaxError', message: 'Unexpected token <' }
    };

    store.saveCapsule(prodCapsule);
    store.saveCapsule(devCapsule);
    store.saveCapsule(unrelatedCapsule);

    const res = await fetch(`${baseUrl}/api/capsules/prod-checkout-bug/correlations`);
    assert.strictEqual(res.status, 200);

    const data = await res.json();
    assert.strictEqual(data.capsuleId, 'prod-checkout-bug');
    assert.ok(Array.isArray(data.correlations));
    assert.strictEqual(data.correlations.length, 1);

    const corr = data.correlations[0];
    assert.strictEqual(corr.capsuleId, 'dev-checkout-bug');
    assert.strictEqual(corr.source, 'development');
    assert.ok(corr.score >= 80, `Expected score >= 80, got ${corr.score}`);
    assert.strictEqual(corr.confidence, 'high');
    assert.ok(Array.isArray(corr.reasons));
    assert.ok(corr.reasons.length > 0);
  });

  test('2. GET /api/capsules/:id/correlations returns 404 for non-existent capsule', async () => {
    const res = await fetch(`${baseUrl}/api/capsules/non-existent-id/correlations`);
    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.strictEqual(data.success, false);
    assert.ok(data.error.includes('not found'));
  });

  test('3. Bidirectional correlation: Development capsule finds related Production bug', async () => {
    const prodCapsule = {
      id: 'prod-auth-bug',
      source: 'production',
      error: {
        name: 'AuthError',
        message: 'Token expired during session refresh',
        file: '/dist/auth/session.js'
      },
      network: [{ method: 'POST', url: '/api/auth/refresh' }]
    };

    const devCapsule = {
      id: 'dev-auth-bug',
      source: 'development',
      error: {
        name: 'AuthError',
        message: 'Token expired during session refresh',
        file: '/src/auth/session.js'
      },
      events: [{ type: 'network', data: { method: 'POST', url: '/api/auth/refresh' } }]
    };

    store.saveCapsule(prodCapsule);
    store.saveCapsule(devCapsule);

    const res = await fetch(`${baseUrl}/api/capsules/dev-auth-bug/correlations`);
    assert.strictEqual(res.status, 200);

    const data = await res.json();
    assert.strictEqual(data.capsuleId, 'dev-auth-bug');
    assert.strictEqual(data.correlations.length, 1);
    assert.strictEqual(data.correlations[0].capsuleId, 'prod-auth-bug');
    assert.strictEqual(data.correlations[0].source, 'production');
    assert.strictEqual(data.correlations[0].confidence, 'high');
  });
});
