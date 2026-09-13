// Recursive sanitization — redacts sensitive keys, handles circular refs

const SENSITIVE_KEYS = new Set([
  'password',
  'passwd',
  'token',
  'apikey',
  'apikey',
  'authorization',
  'cookie',
  'secret',
  'credential',
  'credentials',
  'auth',
  'ssn',
  'cvv',
  'cardnumber',
]);

const MAX_DEPTH = 10;

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEYS.has(key.toLowerCase().replace(/[-_]/g, ''));
}

function sanitizeValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (depth > MAX_DEPTH) return '[MAX_DEPTH]';

  if (value === null || value === undefined) return value;

  if (typeof value !== 'object' && typeof value !== 'function') {
    return value;
  }

  if (typeof value === 'function') return '[Function]';

  if (seen.has(value as object)) return '[Circular]';
  seen.add(value as object);

  if (Array.isArray(value)) {
    const result = value.map((item) => sanitizeValue(item, depth + 1, seen));
    seen.delete(value as object);
    return result;
  }

  const obj = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(obj)) {
    result[key] = isSensitiveKey(key) ? '[REDACTED]' : sanitizeValue(obj[key], depth + 1, seen);
  }
  seen.delete(value as object);
  return result;
}

/**
 * Returns a sanitized deep copy of the input. Never mutates the original.
 */
export function sanitize<T>(input: T): T {
  return sanitizeValue(input, 0, new WeakSet()) as T;
}
