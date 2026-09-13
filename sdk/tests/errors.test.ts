import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ErrorMonitor, normalizeError } from '../src/errors.js';
import type { BugError } from '@ctrlplus/shared';

describe('normalizeError', () => {
  it('normalizes a standard Error object', () => {
    const error = new Error('Standard error message');
    const result = normalizeError(error);

    expect(result.name).toBe('Error');
    expect(result.message).toBe('Standard error message');
    expect(result.stack).toContain('Standard error message');
  });

  it('normalizes an Error with a missing stack', () => {
    const error = new Error('No stack error');
    delete error.stack; // Explicitly remove stack
    const result = normalizeError(error);

    expect(result.name).toBe('Error');
    expect(result.message).toBe('No stack error');
    expect(result.stack).toBeUndefined();
  });

  it('normalizes a string rejection reason safely', () => {
    const result = normalizeError('Just a string error');

    expect(result.name).toBe('Error');
    expect(result.message).toBe('Just a string error');
    expect(result.stack).toBeUndefined();
  });

  it('normalizes an arbitrary object rejection safely', () => {
    const obj = { custom: 'data' };
    const result = normalizeError(obj);

    expect(result.name).toBe('UnknownError');
    expect(result.message).toBe('[object Object]');
    expect(result.stack).toBeUndefined();
  });
});

describe('ErrorMonitor', () => {
  let addEventListenerSpy: any;
  let removeEventListenerSpy: any;
  let mockOnError: any; // Using any to bypass vi.fn() strict typing for the mock
  let monitor: ErrorMonitor;

  beforeEach(() => {
    addEventListenerSpy = vi.spyOn(window, 'addEventListener');
    removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');
    mockOnError = vi.fn();
    monitor = new ErrorMonitor(mockOnError);
  });

  afterEach(() => {
    monitor.restore();
    vi.restoreAllMocks();
  });

  it('captures an ErrorEvent and calls onError safely', async () => {
    monitor.instrument();

    const errorObj = new Error('Test ErrorEvent');
    const event = new ErrorEvent('error', { error: errorObj, message: 'Test ErrorEvent' });
    window.dispatchEvent(event);

    expect(mockOnError).toHaveBeenCalledTimes(1);
    const passedError = mockOnError.mock.calls[0][0] as BugError;
    expect(passedError.message).toBe('Test ErrorEvent');
    expect(passedError.stack).toBeDefined();
  });

  it('captures an unhandledrejection with an Error object', async () => {
    monitor.instrument();

    const errorObj = new Error('Promise Rejected Error');
    const event = new PromiseRejectionEvent('unhandledrejection', {
      reason: errorObj,
      promise: Promise.reject().catch(() => {}),
    });
    window.dispatchEvent(event);

    expect(mockOnError).toHaveBeenCalledTimes(1);
    const passedError = mockOnError.mock.calls[0][0] as BugError;
    expect(passedError.message).toBe('Promise Rejected Error');
    expect(passedError.name).toBe('Error');
  });

  it('captures an unhandledrejection with a string rejection', async () => {
    monitor.instrument();

    const event = new PromiseRejectionEvent('unhandledrejection', {
      reason: 'String rejection',
      promise: Promise.reject().catch(() => {}),
    });
    window.dispatchEvent(event);

    expect(mockOnError).toHaveBeenCalledTimes(1);
    const passedError = mockOnError.mock.calls[0][0] as BugError;
    expect(passedError.message).toBe('String rejection');
    expect(passedError.name).toBe('Error');
    expect(passedError.stack).toBeUndefined();
  });

  it('provides duplicate init protection (no duplicate listeners)', () => {
    monitor.instrument();

    const initialCallCount = addEventListenerSpy.mock.calls.filter(
      (c: any) => c[0] === 'error'
    ).length;
    expect(initialCallCount).toBe(1);

    // Attempt duplicate instrumentation
    monitor.instrument();

    const subsequentCallCount = addEventListenerSpy.mock.calls.filter(
      (c: any) => c[0] === 'error'
    ).length;
    expect(subsequentCallCount).toBe(1); // Should remain 1
  });

  it('gracefully removes listeners on restore()', () => {
    monitor.instrument();
    monitor.restore();

    const errorCalls = removeEventListenerSpy.mock.calls.filter(
      (c: any) => c[0] === 'error'
    ).length;
    const rejectionCalls = removeEventListenerSpy.mock.calls.filter(
      (c: any) => c[0] === 'unhandledrejection'
    ).length;

    expect(errorCalls).toBe(1);
    expect(rejectionCalls).toBe(1);
    expect(monitor.isInstrumented()).toBe(false);
  });
});
