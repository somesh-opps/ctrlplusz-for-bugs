import { describe, it, expect, vi, afterEach } from 'vitest';
import { BugReplay } from '../src/index.js';
import type { BugCapsule } from '@ctrlplus/shared';

function mockFetch(impl: any) {
  const spy = vi.spyOn(globalThis, 'fetch');
  if (impl) spy.mockImplementation(impl);
  return spy;
}

describe('BugReplay — End-to-End Integration Pipeline', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('completes the full production failure pipeline successfully', async () => {
    let capturedPayload: BugCapsule | null = null;
    let originalFetch = globalThis.fetch;

    // Mock fetch specifically to capture the final API call
    mockFetch(
      vi.fn().mockImplementation(async (url: any, init?: any) => {
        // If it's the capsule endpoint, intercept it
        if (url && typeof url === 'string' && url.includes('/capsules')) {
          capturedPayload = JSON.parse(init?.body || '{}');
          return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
        }
        // Otherwise mock a normal application fetch request
        return Promise.resolve(new Response('{"data":"mock"}', { status: 200 }));
      })
    );

    // 1. SDK init
    const sdk = new BugReplay({
      endpoint: 'https://api.bugreplay.dev/v1',
      apiKey: 'test-production-key',
      appVersion: '2.0.0',
      debug: false,
    });

    // 5. State setup
    sdk.captureState(() => ({
      cart: ['item_1'],
      token: 'secret-xyz-123',
    }));

    sdk.init();

    // 2. Capture browser activity (Navigation via pushState)
    history.pushState({ page: 'checkout' }, 'Checkout', '/checkout');

    // 3. User interaction (Click)
    const btn = document.createElement('button');
    btn.id = 'purchase-btn';
    btn.textContent = 'Complete Purchase';
    document.body.appendChild(btn);
    btn.click();
    document.body.removeChild(btn);

    // 4. Network request (App doing a standard fetch)
    try {
      await fetch('/api/purchase', { method: 'POST' });
    } catch {}

    // 6. Application error (Simulate an unhandled rejection)
    window.dispatchEvent(
      new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.reject(new Error('Payment gateway timeout')).catch(() => {}),
        reason: new Error('Payment gateway timeout'),
      })
    );

    // Give promises time to flush (handleError is async)
    await new Promise((r) => setTimeout(r, 100));

    // 7. Collect current evidence, Sanitize, BugCapsule, POST /api/capsules
    // All done implicitly by the error monitor and handleError sequence!

    expect(capturedPayload).not.toBeNull();
    const capsule = capturedPayload!;

    // Make sure:
    // - source = production
    expect(capsule.source).toBe('production');

    // - status = detected
    expect(capsule.status).toBe('detected');

    // - all events have same sessionId
    // - capsule sessionId matches event sessionIds
    expect(capsule.sessionId).toBe(sdk.getSessionId());
    expect(capsule.events.every((e: any) => e.sessionId === capsule.sessionId)).toBe(true);

    // - state is sanitized
    expect(capsule.state).toBeDefined();
    expect((capsule.state as any).cart).toEqual(['item_1']);
    expect((capsule.state as any).token).toBe('[REDACTED]');

    // - network data is included
    expect(capsule.network!.length).toBeGreaterThan(0);
    const purchaseReq = capsule.network!.find((n: any) => n.url.includes('/api/purchase'));
    expect(purchaseReq).toBeDefined();
    expect(purchaseReq?.method).toBe('POST');
    expect(purchaseReq?.status).toBe(200);

    // - environment is included
    expect(capsule.environment.appVersion).toBe('2.0.0');

    // - error is included
    expect(capsule.error.message).toBe('Payment gateway timeout');

    // Verify events includes both click and navigation
    const clickEvent = capsule.events.find((e: any) => e.type === 'click');
    expect(clickEvent).toBeDefined();
    expect(clickEvent?.data.id).toBe('purchase-btn');

    const navEvent = capsule.events.find(
      (e: any) => e.type === 'navigation' && e.data.type === 'pushstate'
    );
    expect(navEvent).toBeDefined();
    expect(navEvent?.data.url).toContain('/checkout');
  });

  it('transmission failure cannot crash the app', async () => {
    // 8. transmission failure cannot crash the app
    mockFetch(vi.fn().mockRejectedValue(new Error('DNS Failure')));

    const sdk = new BugReplay({ endpoint: 'http://test', apiKey: 'test', appVersion: '1.0.0' });
    sdk.init();

    // Throw an error
    let hostCrashed = false;
    try {
      window.dispatchEvent(new ErrorEvent('error', { error: new Error('Silent Crash') }));
      await new Promise((r) => setTimeout(r, 50));
    } catch {
      hostCrashed = true;
    }

    expect(hostCrashed).toBe(false);
  });

  it('repeated init does not duplicate listeners', () => {
    const sdk = new BugReplay({ endpoint: 'http://test', apiKey: 'test', appVersion: '1.0.0' });
    sdk.init();

    const initialEvents = sdk['recorder'].getEvents().length;

    sdk.init();
    sdk.init();

    expect(sdk['recorder'].getEvents().length).toBe(initialEvents);
  });
});
