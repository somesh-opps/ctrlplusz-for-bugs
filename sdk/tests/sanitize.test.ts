import { describe, it, expect } from 'vitest';
import { sanitize } from '../src/sanitize.js';

describe('sanitize', () => {
  it('passes through primitives unchanged', () => {
    expect(sanitize(42)).toBe(42);
    expect(sanitize('hello')).toBe('hello');
    expect(sanitize(true)).toBe(true);
    expect(sanitize(null)).toBe(null);
    expect(sanitize(undefined)).toBe(undefined);
  });

  it('does not mutate the original object', () => {
    const original = { password: 'secret', name: 'Alice' };
    const copy = { ...original };
    sanitize(original);
    expect(original).toEqual(copy);
  });

  it('redacts known sensitive keys', () => {
    const result = sanitize({ password: 'abc123', token: 'xyz' }) as Record<string, unknown>;
    expect(result.password).toBe('[REDACTED]');
    expect(result.token).toBe('[REDACTED]');
  });

  it('redacts apiKey (camelCase and variants)', () => {
    const result = sanitize({ apiKey: 'my-key', api_key: 'other' }) as Record<string, unknown>;
    expect(result.apiKey).toBe('[REDACTED]');
    expect(result.api_key).toBe('[REDACTED]');
  });

  it('redacts authorization and cookie', () => {
    const result = sanitize({
      authorization: 'Bearer abc',
      cookie: 'session=xyz',
    }) as Record<string, unknown>;
    expect(result.authorization).toBe('[REDACTED]');
    expect(result.cookie).toBe('[REDACTED]');
  });

  it('passes through non-sensitive keys', () => {
    const result = sanitize({ name: 'Alice', cartTotal: 99.99 }) as Record<string, unknown>;
    expect(result.name).toBe('Alice');
    expect(result.cartTotal).toBe(99.99);
  });

  it('handles nested sensitive keys', () => {
    const input = {
      user: {
        name: 'Bob',
        auth: { password: 'hunter2', token: 'abc' },
        apiKey: 'my-api-key',
      },
    };
    const result = sanitize(input) as unknown as {
      user: { name: string; auth: string; apiKey: string };
    };
    expect(result.user.name).toBe('Bob');
    // 'auth' is a sensitive key — the whole value is redacted
    expect(result.user.auth).toBe('[REDACTED]');
    // 'apiKey' is a sensitive key
    expect(result.user.apiKey).toBe('[REDACTED]');
  });

  it('handles arrays recursively', () => {
    const input = [{ password: 'x' }, { name: 'Alice' }];
    const result = sanitize(input) as Array<Record<string, unknown>>;
    expect(result[0].password).toBe('[REDACTED]');
    expect(result[1].name).toBe('Alice');
  });

  it('handles circular references safely', () => {
    const obj: Record<string, unknown> = { a: 1 };
    obj.self = obj;
    const result = sanitize(obj) as Record<string, unknown>;
    expect(result.a).toBe(1);
    expect(result.self).toBe('[Circular]');
  });

  it('handles deeply nested objects without throwing', () => {
    let deep: Record<string, unknown> = { value: 'leaf' };
    for (let i = 0; i < 15; i++) {
      deep = { nested: deep };
    }
    expect(() => sanitize(deep)).not.toThrow();
  });
});

describe('sanitize - mixed object explicit requirement', () => {
  it('correctly sanitizes a deeply mixed object of arrays, primitives, and objects', () => {
    const input = {
      id: 1,
      publicData: ['a', 'b', 'c'],
      meta: {
        theme: 'dark',
        secrets: [{ apiKey: '123' }, { Token: '456' }, { harmless: 'data' }],
        nestedConfig: {
          SECRET: '789',
          safe: true,
        },
      },
    };

    const result = sanitize(input) as any;

    expect(result.id).toBe(1);
    expect(result.publicData).toEqual(['a', 'b', 'c']);
    expect(result.meta.theme).toBe('dark');
    expect(result.meta.secrets[0].apiKey).toBe('[REDACTED]');
    expect(result.meta.secrets[1].Token).toBe('[REDACTED]');
    expect(result.meta.secrets[2].harmless).toBe('data');
    expect(result.meta.nestedConfig.SECRET).toBe('[REDACTED]');
    expect(result.meta.nestedConfig.safe).toBe(true);
  });
});
