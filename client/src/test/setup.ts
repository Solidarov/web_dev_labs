import '@testing-library/jest-dom/vitest';

// jsdom has no modal <dialog> yet: opening sets `open`, closing fires `close` like a browser
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

// jsdom has no Web Locks: one queue, so the shared token refresh runs one at a time as in a browser
let lockQueue: Promise<unknown> = Promise.resolve();
Object.defineProperty(navigator, 'locks', {
  value: {
    request: (_name: string, callback: () => Promise<unknown>) => {
      const run = lockQueue.then(callback);
      lockQueue = run.catch(() => {});
      return run;
    },
  },
});

// jsdom has no ResizeObserver; Headless UI's popups only use it to follow layout changes
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
