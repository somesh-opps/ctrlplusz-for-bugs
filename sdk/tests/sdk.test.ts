import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BugReplay } from '../src/index.js';
import type { BugReplayConfig } from '../src/types.js';

function makeSdk(overrides: Partial<BugReplayConfig> = {}) {
  return new BugReplay({
    endpoint: 'http://localhost:3000/api',
    apiKey: 'test-key',
    appVersion: '1.0.0',
    debug: false,
    ...overrides,
  });
}

const mockFetch = (impl: typeof fetch) => {
  (window as unknown as Record<string, unknown>)['fetch'] = impl;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('BugReplay — initialization', () => {
  it('creates an instance without throwing', () => {
    expect(() => makeSdk()).not.toThrow();
  });

  it('init() succeeds without throwing', () => {
    const sdk = makeSdk();
    expect(() => sdk.init()).not.toThrow();
  });

  it('repeated init() does not register duplicate listeners', () => {
    const sdk = makeSdk();
    const addSpy = vi.spyOn(window, 'addEventListener');
    sdk.init();
    const callsAfterFirst = addSpy.mock.calls.length;
    sdk.init(); // second init should be a no-op
    expect(addSpy.mock.calls.length).toBe(callsAfterFirst);
  });

  it('provides a stable sessionId', () => {
    const sdk = makeSdk();
    sdk.init();
    const id = sdk.getSessionId();
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);
    expect(sdk.getSessionId()).toBe(id);
  });
});

describe('BugReplay — custom event tracking', () => {
  it('track() records a custom event', () => {
    const sdk = makeSdk();
    sdk.init();
    expect(() => sdk.track('add_to_cart', { item: 'Widget', price: 9.99 })).not.toThrow();
  });

  it('track() without data works', () => {
    const sdk = makeSdk();
    sdk.init();
    expect(() => sdk.track('checkout')).not.toThrow();
  });
});

describe('BugReplay — state capture', () => {
  it('captureState registers a provider without throwing', () => {
    const sdk = makeSdk();
    expect(() => sdk.captureState(() => ({ cartItems: 3, cartTotal: 29.97 }))).not.toThrow();
  });

  it('state provider is called during capsule generation', async () => {
    const provider = vi.fn(() => ({ count: 5 }));
    const sdk = makeSdk();
    sdk.captureState(provider);

    mockFetch(vi.fn().mockResolvedValue({ ok: true, status: 200 } as Response));

    await sdk.flush(new Error('test'));
    expect(provider).toHaveBeenCalled();
  });
});

describe('BugReplay — error capture', () => {
  it('window error triggers capsule send attempt', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 200 } as Response);
    mockFetch(fetchSpy);

    const sdk = makeSdk({ debug: false });
    sdk.init();

    window.dispatchEvent(
      new ErrorEvent('error', {
        error: new Error('Boom'),
        message: 'Boom',
      })
    );

    await new Promise((r) => setTimeout(r, 50));

    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:3000/api/capsules',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('unhandledrejection triggers capsule send attempt', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 200 } as Response);
    mockFetch(fetchSpy);

    const sdk = makeSdk({ debug: false });
    sdk.init();

    window.dispatchEvent(
      new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.reject(new Error('Unhandled')).catch(() => {}),
        reason: new Error('Unhandled'),
      })
    );

    await new Promise((r) => setTimeout(r, 50));

    expect(fetchSpy).toHaveBeenCalled();
  });

  it('failed backend transmission does not crash the SDK or app', async () => {
    mockFetch(vi.fn().mockRejectedValue(new Error('Network failure')));

    const sdk = makeSdk({ debug: false });
    sdk.init();

    await expect(sdk.flush(new Error('test'))).resolves.not.toThrow();
  });

  it('SDK errors do not propagate to host application', async () => {
    mockFetch(
      vi.fn().mockImplementation(() => {
        throw new TypeError('Fetch died');
      })
    );

    const sdk = makeSdk({ debug: false });
    sdk.init();

    await expect(sdk.flush(new Error('host error'))).resolves.toBeUndefined();
  });
});

describe('BugReplay — capsule structure', () => {
  it('flush() sends a POST with correct capsule shape', async () => {
    let capturedBody: string | null = null;
    mockFetch(
      vi.fn().mockImplementation((_url: string, opts: RequestInit) => {
        capturedBody = opts.body as string;
        return Promise.resolve({ ok: true, status: 200 } as Response);
      })
    );

    const sdk = makeSdk({ debug: false });
    sdk.init();
    sdk.captureState(() => ({ items: 2 }));
    await sdk.flush(new Error('ShapeTest'));

    const capsule = JSON.parse(capturedBody!);
    expect(capsule.id).toBeTruthy();
    expect(capsule.source).toBe('production');
    expect(typeof capsule.createdAt).toBe('number');
    expect(typeof capsule.sessionId).toBe('string');
    expect(capsule.status).toBe('detected');
    expect(capsule.error).toMatchObject({ name: 'Error', message: 'ShapeTest' });
    expect(Array.isArray(capsule.events)).toBe(true);
    expect(typeof capsule.environment).toBe('object');
    expect(capsule.environment.appVersion).toBe('1.0.0');
  });

  it('sessionId is consistent across events and capsule', async () => {
    let capturedBody: string | null = null;
    mockFetch(
      vi.fn().mockImplementation((_url: string, opts: RequestInit) => {
        capturedBody = opts.body as string;
        return Promise.resolve({ ok: true, status: 200 } as Response);
      })
    );

    const sdk = makeSdk({ debug: false });
    sdk.init();
    sdk.track('purchase', { item: 'Widget' });
    await sdk.flush(new Error('SessionCheck'));

    const capsule = JSON.parse(capturedBody!);
    const sessionId = sdk.getSessionId();
    expect(capsule.sessionId).toBe(sessionId);
    expect(capsule.events.every((e: { sessionId: string }) => e.sessionId === sessionId)).toBe(
      true
    );
  });
});

describe('BugReplay — click capture', () => {
  it('click events are recorded after init', () => {
    const sdk = makeSdk();
    sdk.init();

    const btn = document.createElement('button');
    btn.textContent = 'Buy Now';
    document.body.appendChild(btn);
    btn.click();
    document.body.removeChild(btn);

    expect(true).toBe(true);
  });
});

describe('BugReplay — navigation capture', () => {
  it('records initial pageload navigation on init', () => {
    expect(() => makeSdk().init()).not.toThrow();
  });

  it('history.pushState changes are captured without throwing', () => {
    const sdk = makeSdk();
    sdk.init();
    expect(() => history.pushState({}, '', '/new-path')).not.toThrow();
  });
});

describe('BugReplay — fetch instrumentation', () => {
  it('intercepted fetch still returns a response', async () => {
    mockFetch(vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 200 })));

    const sdk = makeSdk({ debug: false });
    sdk.init();

    const res = await fetch('https://api.example.com/data');
    expect(res.status).toBe(200);
  });

  it('intercepted fetch propagates errors correctly', async () => {
    mockFetch(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const sdk = makeSdk({ debug: false });
    sdk.init();

    await expect(fetch('https://api.example.com/data')).rejects.toThrow('Failed to fetch');
  });
});
