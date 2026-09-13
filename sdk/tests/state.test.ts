import { describe, it, expect, vi } from 'vitest';
import { StateManager } from '../src/state.js';

describe('StateManager', () => {
  it('returns null when no state provider is registered', () => {
    const manager = new StateManager();
    expect(manager.capture()).toBeNull();
  });

  it('registers and reads a state provider successfully', () => {
    const manager = new StateManager();
    const provider = vi.fn(() => ({ cartItems: 3, total: 49.99 }));

    manager.setProvider(provider);
    const result = manager.capture();

    expect(provider).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ cartItems: 3, total: 49.99 });
  });

  it('allows replacing the registered provider', () => {
    const manager = new StateManager();
    const providerA = vi.fn(() => ({ state: 'A' }));
    const providerB = vi.fn(() => ({ state: 'B' }));

    manager.setProvider(providerA);
    manager.setProvider(providerB);

    const result = manager.capture();
    expect(providerA).not.toHaveBeenCalled();
    expect(providerB).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ state: 'B' });
  });

  it('safely handles a provider that throws an exception', () => {
    const manager = new StateManager();
    manager.setProvider(() => {
      throw new Error('Unexpected application state error');
    });

    const result = manager.capture();
    expect(result).toEqual({ _error: 'State provider threw an error' });
  });

  it('sanitizes nested state and avoids mutating the original state', () => {
    const manager = new StateManager();

    const originalState = {
      user: {
        id: 'u123',
        password: 'super-secret', // Should be redacted
        profile: {
          apiKey: 'pk_test_123', // Should be redacted
          theme: 'dark',
        },
      },
    };

    manager.setProvider(() => originalState);
    const captured = manager.capture();

    // Check redaction
    expect(captured).toEqual({
      user: {
        id: 'u123',
        password: '[REDACTED]',
        profile: {
          apiKey: '[REDACTED]',
          theme: 'dark',
        },
      },
    });

    // Check non-mutation of original object
    expect(originalState.user.password).toBe('super-secret');
    expect(originalState.user.profile.apiKey).toBe('pk_test_123');
  });
});
