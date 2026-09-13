import { describe, it, expect, beforeEach } from 'vitest';
import { EventRecorder } from '../src/events.js';

describe('EventRecorder', () => {
  let recorder: EventRecorder;
  const SESSION = 'test-session-id';

  beforeEach(() => {
    recorder = new EventRecorder(SESSION, 100);
  });

  it('starts with zero events', () => {
    expect(recorder.getEvents()).toHaveLength(0);
    expect(recorder.length).toBe(0);
  });

  it('records an event with correct shape', () => {
    const evt = recorder.record('click', { tag: 'button' });
    expect(evt.sessionId).toBe(SESSION);
    expect(evt.type).toBe('click');
    expect(evt.data).toEqual({ tag: 'button' });
    expect(typeof evt.id).toBe('string');
    expect(typeof evt.timestamp).toBe('number');
  });

  it('accumulates multiple events', () => {
    recorder.record('click', {});
    recorder.record('navigation', {});
    recorder.record('custom', {});
    expect(recorder.length).toBe(3);
  });

  it('returns a copy from getEvents()', () => {
    recorder.record('click', {});
    const a = recorder.getEvents();
    const b = recorder.getEvents();
    expect(a).not.toBe(b);
    expect(a).toEqual(b);
  });

  it('clears all events', () => {
    recorder.record('click', {});
    recorder.record('click', {});
    recorder.clear();
    expect(recorder.length).toBe(0);
  });

  it('enforces event limit of 100 by dropping oldest', () => {
    const small = new EventRecorder(SESSION, 5);
    for (let i = 0; i < 7; i++) {
      small.record('custom', { i });
    }
    const events = small.getEvents();
    expect(events).toHaveLength(5);
    // First two events (i=0, i=1) should have been dropped
    expect(events[0].data).toEqual({ i: 2 });
    expect(events[4].data).toEqual({ i: 6 });
  });

  it('every event has the same sessionId', () => {
    for (let i = 0; i < 10; i++) {
      recorder.record('custom', { i });
    }
    const events = recorder.getEvents();
    expect(events.every((e) => e.sessionId === SESSION)).toBe(true);
  });

  it('each event has a unique id', () => {
    for (let i = 0; i < 5; i++) recorder.record('click', {});
    const ids = recorder.getEvents().map((e) => e.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(5);
  });
});
