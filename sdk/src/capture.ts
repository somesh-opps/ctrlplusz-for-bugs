// Click and navigation instrumentation

import type { EventRecorder } from './events.js';

const MAX_TEXT_LENGTH = 100;

function getElementText(el: Element): string {
  const tag = el.tagName.toUpperCase();
  // Do not capture form values, passwords, or hidden fields
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return '';
  }
  const text = (el.textContent ?? '').trim().slice(0, MAX_TEXT_LENGTH);
  return text;
}

function getElementDescriptor(el: Element): Record<string, unknown> {
  return {
    tag: el.tagName.toLowerCase(),
    id: el.id || undefined,
    class: el.className || undefined,
    text: getElementText(el),
  };
}

export class CaptureManager {
  private recorder: EventRecorder;
  private clickHandler: ((e: MouseEvent) => void) | null = null;
  private popstateHandler: (() => void) | null = null;
  private instrumented = false;

  private originalPushState: typeof history.pushState | null = null;
  private originalReplaceState: typeof history.replaceState | null = null;

  constructor(recorder: EventRecorder) {
    this.recorder = recorder;
  }

  instrument(): void {
    if (this.instrumented) return;
    if (typeof window === 'undefined') return;

    // Capture initial page load
    this.recorder.record('navigation', {
      url: window.location.href,
      type: 'pageload',
      title: document.title,
    });

    // Click capture
    this.clickHandler = (e: MouseEvent) => {
      try {
        const target = e.target as Element | null;
        if (!target) return;
        this.recorder.record('click', {
          ...getElementDescriptor(target),
          x: e.clientX,
          y: e.clientY,
        });
      } catch {
        // Never let click instrumentation crash the app
      }
    };
    document.addEventListener('click', this.clickHandler, true);

    // Navigation / SPA route changes
    this.popstateHandler = () => {
      try {
        this.recorder.record('navigation', {
          url: window.location.href,
          type: 'popstate',
          title: document.title,
        });
      } catch {
        // safe
      }
    };
    window.addEventListener('popstate', this.popstateHandler);

    // Instrument history.pushState / replaceState for SPA routers
    const self = this;
    this.originalPushState = history.pushState;
    this.originalReplaceState = history.replaceState;

    history.pushState = function (...args) {
      self.originalPushState!.apply(this, args);
      try {
        self.recorder.record('navigation', {
          url: window.location.href,
          type: 'pushstate',
          title: document.title,
        });
      } catch {
        // safe
      }
    };

    history.replaceState = function (...args) {
      self.originalReplaceState!.apply(this, args);
      try {
        self.recorder.record('navigation', {
          url: window.location.href,
          type: 'replacestate',
          title: document.title,
        });
      } catch {
        // safe
      }
    };

    this.instrumented = true;
  }

  restore(): void {
    if (!this.instrumented) return;
    if (typeof document !== 'undefined' && this.clickHandler) {
      document.removeEventListener('click', this.clickHandler, true);
      this.clickHandler = null;
    }
    if (typeof window !== 'undefined' && this.popstateHandler) {
      window.removeEventListener('popstate', this.popstateHandler);
      this.popstateHandler = null;
    }
    if (this.originalPushState) {
      history.pushState = this.originalPushState;
      this.originalPushState = null;
    }
    if (this.originalReplaceState) {
      history.replaceState = this.originalReplaceState;
      this.originalReplaceState = null;
    }
    this.instrumented = false;
  }

  isInstrumented(): boolean {
    return this.instrumented;
  }
}
