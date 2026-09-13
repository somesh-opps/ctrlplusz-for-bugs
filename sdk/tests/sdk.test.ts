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

  it('capture() works as an alias for track()', () => {
    const sdk = makeSdk();
    sdk.init();
    expect(() => sdk.capture('checkout', { item: 'Widget' })).not.toThrow();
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

describe('BugReplay — session management', () => {
  it('session ID exists and is stable', () => {
    const sdk = makeSdk();
    const id = sdk.getSessionId();
    expect(id).toBeTruthy();
    expect(typeof id).toBe('string');

    const id2 = sdk.getSessionId();
    expect(id).toBe(id2);
  });

  it('event session IDs match the main session ID', () => {
    const sdk = makeSdk();
    sdk.init();
    sdk.track('test-event');

    const events = sdk['recorder'].getEvents();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.sessionId === sdk.getSessionId())).toBe(true);
  });

  it('capsule session ID matches the main session ID', async () => {
    let capturedBody: string | null = null;
    mockFetch(
      vi.fn().mockImplementation(async (url: any, init?: any) => {
        capturedBody = init?.body || null;
        return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
      })
    );

    const sdk = makeSdk();
    sdk.init();
    await sdk.flush(new Error('Session Crash'));

    expect(capturedBody).not.toBeNull();
    const capsule = JSON.parse(capturedBody!);

    expect(capsule.sessionId).toBe(sdk.getSessionId());
    expect(capsule.events.every((e: any) => e.sessionId === sdk.getSessionId())).toBe(true);
  });

  it('repeated init preserves the same session ID', () => {
    const sdk = makeSdk();
    const id1 = sdk.getSessionId();

    sdk.init();
    expect(sdk.getSessionId()).toBe(id1);

    sdk.init();
    expect(sdk.getSessionId()).toBe(id1);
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
  let originalAddEventListener: typeof document.addEventListener;
  let addEventListenerSpy: any;

  beforeEach(() => {
    originalAddEventListener = document.addEventListener;
    addEventListenerSpy = vi.spyOn(document, 'addEventListener');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('click creates event with captured metadata', () => {
    const sdk = makeSdk();
    sdk.init();

    const btn = document.createElement('button');
    btn.id = 'checkout-btn';
    btn.className = 'primary-btn';
    btn.textContent = 'Buy Now';
    document.body.appendChild(btn);

    // Simulate a click event with coordinates
    const clickEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      clientX: 150,
      clientY: 250,
    });
    btn.dispatchEvent(clickEvent);

    const capsuleStr = JSON.stringify(sdk['recorder'].getEvents());
    const events = JSON.parse(capsuleStr);

    // Check for the click event (index 0 is init, index 1 is navigation pageload, index 2 is click)
    const clickEvents = events.filter((e: any) => e.type === 'click');
    expect(clickEvents).toHaveLength(1);

    const click = clickEvents[0];
    expect(click.data.tag).toBe('button');
    expect(click.data.id).toBe('checkout-btn');
    expect(click.data.class).toBe('primary-btn');
    expect(click.data.text).toBe('Buy Now');
    expect(click.data.x).toBe(150);
    expect(click.data.y).toBe(250);

    // Core BugEvent properties
    expect(click.id).toBeTruthy();
    expect(click.sessionId).toBe(sdk.getSessionId());
    expect(typeof click.timestamp).toBe('number');

    document.body.removeChild(btn);
  });

  it('long text is truncated', () => {
    const sdk = makeSdk();
    sdk.init();

    const div = document.createElement('div');
    const longText = 'A'.repeat(200);
    div.textContent = longText;
    document.body.appendChild(div);
    div.click();

    const clickEvents = sdk['recorder'].getEvents().filter((e) => e.type === 'click');
    expect(clickEvents).toHaveLength(1);
    expect(clickEvents[0].data.text).toBe('A'.repeat(100)); // MAX_TEXT_LENGTH = 100

    document.body.removeChild(div);
  });

  it('repeated init does not duplicate click events or listeners', () => {
    const sdk = makeSdk();

    sdk.init();
    const callsAfterFirst = addEventListenerSpy.mock.calls.filter(
      (c: any) => c[0] === 'click'
    ).length;
    expect(callsAfterFirst).toBe(1);

    sdk.init(); // second init
    const callsAfterSecond = addEventListenerSpy.mock.calls.filter(
      (c: any) => c[0] === 'click'
    ).length;
    expect(callsAfterSecond).toBe(1); // Still 1

    const btn = document.createElement('button');
    document.body.appendChild(btn);
    btn.click();

    const clickEvents = sdk['recorder'].getEvents().filter((e) => e.type === 'click');
    expect(clickEvents).toHaveLength(1); // Only one event recorded

    document.body.removeChild(btn);
  });
});

describe('BugReplay — navigation capture', () => {
  afterEach(() => {
    // Attempt to restore global history manually if it got left behind by a test failure
    vi.restoreAllMocks();
  });

  it('records initial pageload navigation on init', () => {
    const sdk = makeSdk();
    sdk.init();
    const navEvents = sdk['recorder'].getEvents().filter((e) => e.type === 'navigation');

    expect(navEvents).toHaveLength(1);
    expect(navEvents[0].data.type).toBe('pageload');
    expect(navEvents[0].data.url).toBe(window.location.href);
    expect(navEvents[0].data.title).toBe(document.title);

    // Core BugEvent properties
    expect(navEvents[0].id).toBeTruthy();
    expect(navEvents[0].sessionId).toBe(sdk.getSessionId());
    expect(typeof navEvents[0].timestamp).toBe('number');
  });

  it('history.pushState creates an event and original history works', () => {
    const sdk = makeSdk();
    sdk.init();

    const originalLength = history.length;
    history.pushState({ page: 2 }, 'title 2', '/new-push-path');

    const navEvents = sdk['recorder']
      .getEvents()
      .filter((e) => e.type === 'navigation' && e.data.type === 'pushstate');
    expect(navEvents).toHaveLength(1);
    expect(navEvents[0].data.url).toContain('/new-push-path');

    // Verification that the browser's original method still executed
    expect(window.location.pathname).toBe('/new-push-path');
    expect(history.state).toEqual({ page: 2 });
  });

  it('history.replaceState creates an event and original history works', () => {
    const sdk = makeSdk();
    sdk.init();

    history.replaceState({ page: 3 }, 'title 3', '/new-replace-path');

    const navEvents = sdk['recorder']
      .getEvents()
      .filter((e) => e.type === 'navigation' && e.data.type === 'replacestate');
    expect(navEvents).toHaveLength(1);
    expect(navEvents[0].data.url).toContain('/new-replace-path');

    expect(window.location.pathname).toBe('/new-replace-path');
    expect(history.state).toEqual({ page: 3 });
  });

  it('popstate event creates a navigation record', () => {
    const sdk = makeSdk();
    sdk.init();

    const popEvent = new PopStateEvent('popstate', { state: { page: 1 } });
    window.dispatchEvent(popEvent);

    const navEvents = sdk['recorder']
      .getEvents()
      .filter((e) => e.type === 'navigation' && e.data.type === 'popstate');
    expect(navEvents).toHaveLength(1);
    expect(navEvents[0].data.url).toBe(window.location.href);
  });

  it('repeated init does not duplicate navigation wrappers or events', () => {
    const sdk = makeSdk();
    const originalPush = history.pushState;

    sdk.init();
    const wrappedPush1 = history.pushState;
    expect(wrappedPush1).not.toBe(originalPush);

    sdk.init(); // second init
    const wrappedPush2 = history.pushState;
    expect(wrappedPush2).toBe(wrappedPush1); // No double wrapping

    const navEvents = sdk['recorder']
      .getEvents()
      .filter((e) => e.type === 'navigation' && e.data.type === 'pageload');
    expect(navEvents).toHaveLength(1); // Only 1 pageload event
  });

  it('restore cleans up instrumentation', () => {
    const sdk = makeSdk();
    const originalPush = history.pushState;
    const originalReplace = history.replaceState;

    sdk.init();
    expect(history.pushState).not.toBe(originalPush);

    // Simulate cleanup
    sdk['captureManager'].restore();

    expect(history.pushState).toBe(originalPush);
    expect(history.replaceState).toBe(originalReplace);

    history.pushState({}, '', '/after-restore');
    const navEvents = sdk['recorder']
      .getEvents()
      .filter((e) => e.type === 'navigation' && e.data.type === 'pushstate');
    expect(navEvents).toHaveLength(0); // No event recorded after restore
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
