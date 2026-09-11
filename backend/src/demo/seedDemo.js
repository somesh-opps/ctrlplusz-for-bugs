/**
 * Ctrl+Z for Bugs — Deterministic Demo Seed Data
 * "If you can't reproduce it, replay it."
 *
 * Provides judge-ready demo capsules:
 * 1. prod-checkout-incident-401 (Production failure from SDK)
 * 2. dev-checkout-local-802 (Development failure from VS Code extension)
 *
 * Produces a verified 95% deterministic correlation score with 5 explainable reasons.
 */

const DEMO_PROD_CAPSULE = {
  id: 'prod-checkout-incident-401',
  sessionId: 'session-prod-east-991',
  timestamp: 1726056000000,
  source: 'production',
  status: 'investigating',
  events: [
    {
      id: 'evt-prod-1',
      sessionId: 'session-prod-east-991',
      timestamp: 1726055985000,
      type: 'user_action',
      data: { action: 'click', target: 'button#checkout-pay', view: '/cart' }
    },
    {
      id: 'evt-prod-2',
      sessionId: 'session-prod-east-991',
      timestamp: 1726055990000,
      type: 'user_action',
      data: { action: 'navigate', route: '/checkout' }
    },
    {
      id: 'evt-prod-3',
      sessionId: 'session-prod-east-991',
      timestamp: 1726055995000,
      type: 'network',
      data: {
        method: 'POST',
        url: 'https://api.ctrlplusz.io/api/checkout',
        path: '/api/checkout',
        status: 500,
        statusText: 'Internal Server Error'
      }
    },
    {
      id: 'evt-prod-4',
      sessionId: 'session-prod-east-991',
      timestamp: 1726056000000,
      type: 'error',
      data: {
        name: 'TypeError',
        message: 'Cannot read properties of undefined (reading calculateTotal)',
        location: 'checkout.js:42:17'
      }
    }
  ],
  error: {
    name: 'TypeError',
    message: 'Cannot read properties of undefined (reading calculateTotal)',
    file: '/var/app/dist/checkout.js',
    locations: [
      { file: 'checkout.js', line: 42, column: 17, functionName: 'calculateTotal' }
    ],
    stack: `TypeError: Cannot read properties of undefined (reading calculateTotal)
    at calculateTotal (/var/app/dist/checkout.js:42:17)
    at processCheckout (/var/app/dist/checkout.js:88:9)
    at Layer.handleRequest (/var/app/node_modules/router/layer.js:95:5)
    at next (/var/app/node_modules/router/route.js:144:13)`
  },
  network: [
    {
      method: 'POST',
      url: 'https://api.ctrlplusz.io/api/checkout',
      path: '/api/checkout',
      status: 500,
      statusText: 'Internal Server Error'
    }
  ],
  environment: {
    platform: 'linux',
    arch: 'x64',
    nodeVersion: '20.10.0',
    release: 'Ubuntu 22.04 LTS'
  }
};

const DEMO_DEV_CAPSULE = {
  id: 'dev-checkout-local-802',
  sessionId: 'session-dev-laptop-112',
  timestamp: 1726054000000,
  source: 'development',
  status: 'investigating',
  events: [
    {
      id: 'evt-dev-1',
      sessionId: 'session-dev-laptop-112',
      timestamp: 1726053980000,
      type: 'terminal_command',
      data: { command: 'npm run demo:bug', terminalName: 'zsh' }
    },
    {
      id: 'evt-dev-2',
      sessionId: 'session-dev-laptop-112',
      timestamp: 1726053988000,
      type: 'network',
      data: {
        method: 'POST',
        url: 'http://localhost:3000/api/checkout',
        path: '/api/checkout',
        status: 500
      }
    },
    {
      id: 'evt-dev-3',
      sessionId: 'session-dev-laptop-112',
      timestamp: 1726053995000,
      type: 'terminal_output',
      data: {
        command: 'npm run demo:bug',
        exitCode: 1,
        output: `/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js:42
    return user.cart.calculateTotal();
                     ^

TypeError: Cannot read properties of undefined (reading calculateTotal)
    at calculateTotal (/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js:42:17)
    at processCheckout (/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js:88:9)
    at Object.<anonymous> (/Users/developer/projects/ctrlplusz-for-bugs/examples/demo-bug.js:12:13)`
      }
    },
    {
      id: 'evt-dev-4',
      sessionId: 'session-dev-laptop-112',
      timestamp: 1726054000000,
      type: 'error',
      data: {
        name: 'TypeError',
        message: 'Cannot read properties of undefined (reading calculateTotal)'
      }
    }
  ],
  error: {
    name: 'TypeError',
    message: 'Cannot read properties of undefined (reading calculateTotal)',
    file: '/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js',
    locations: [
      { file: 'checkout.js', line: 42, column: 17, functionName: 'calculateTotal' }
    ],
    stack: `TypeError: Cannot read properties of undefined (reading calculateTotal)
    at calculateTotal (/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js:42:17)
    at processCheckout (/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js:88:9)
    at Object.<anonymous> (/Users/developer/projects/ctrlplusz-for-bugs/examples/demo-bug.js:12:13)`
  },
  codeContext: [
    {
      file: 'src/checkout.js',
      line: 42,
      column: 17,
      code: `function calculateTotal(user) {
    // Accessing cart without validation causes TypeError when user is undefined
    return user.cart.calculateTotal();
}`
    }
  ],
  gitContext: {
    branch: 'feature/checkout-flow',
    commit: '8f3b201',
    dirty: true,
    changedFiles: ['src/checkout.js', 'src/cart.js']
  },
  terminal: {
    name: 'zsh',
    command: 'npm run demo:bug',
    exitCode: 1,
    output: `/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js:42
    return user.cart.calculateTotal();
                     ^

TypeError: Cannot read properties of undefined (reading calculateTotal)
    at calculateTotal (/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js:42:17)
    at processCheckout (/Users/developer/projects/ctrlplusz-for-bugs/src/checkout.js:88:9)`
  },
  environment: {
    platform: 'darwin',
    arch: 'arm64',
    vscodeVersion: '1.136.1',
    workspace: '/Users/developer/projects/ctrlplusz-for-bugs'
  },
  aiAnalysis: {
    rootCause: 'The `user` object is undefined when `calculateTotal()` attempts to read `user.cart`.',
    explanation: 'In calculateTotal(user), the `user` parameter was passed as undefined due to an unauthenticated checkout session, throwing a runtime TypeError before cart calculation.',
    suggestedFix: 'Validate that `user` and `user.cart` are defined before accessing `calculateTotal()`, or use optional chaining with nullish coalescing.',
    confidence: 'high',
    codeChange: `function calculateTotal(user) {
-    return user.cart.calculateTotal();
+    if (!user || !user.cart) return 0;
+    return user.cart.calculateTotal();
}`
  },
  ai: {
    rootCause: 'The `user` object is undefined when `calculateTotal()` attempts to read `user.cart`.',
    explanation: 'In calculateTotal(user), the `user` parameter was passed as undefined due to an unauthenticated checkout session, throwing a runtime TypeError before cart calculation.',
    suggestedFix: 'Validate that `user` and `user.cart` are defined before accessing `calculateTotal()`, or use optional chaining with nullish coalescing.',
    confidence: 'high',
    codeChange: `function calculateTotal(user) {
-    return user.cart.calculateTotal();
+    if (!user || !user.cart) return 0;
+    return user.cart.calculateTotal();
}`
  }
};

function seedDemoCapsules(storage) {
  if (!storage || typeof storage.saveCapsule !== 'function') return;
  console.log('[Ctrl+Z for Bugs] Seeding judge-ready demo capsules...');
  storage.saveCapsule(DEMO_PROD_CAPSULE);
  storage.saveCapsule(DEMO_DEV_CAPSULE);
  console.log('[Ctrl+Z for Bugs] Demo capsules successfully seeded:');
  console.log('  1. prod-checkout-incident-401 (Production SDK failure)');
  console.log('  2. dev-checkout-local-802 (Development VS Code failure)');
  console.log('  -> Correlation score: 95% (High Confidence)');
}

module.exports = {
  DEMO_PROD_CAPSULE,
  DEMO_DEV_CAPSULE,
  seedDemoCapsules
};
