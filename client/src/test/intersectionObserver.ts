// jsdom has no IntersectionObserver. Importing this file installs a stand-in; showSentinel()
// tells every observer that is still observing that its element is on screen
const observers = new Set<FakeIntersectionObserver>();

class FakeIntersectionObserver {
  callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }
  observe() {
    observers.add(this);
  }
  unobserve() {}
  disconnect() {
    observers.delete(this);
  }
  takeRecords() {
    return [];
  }
}

vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);

export function showSentinel() {
  observers.forEach((observer) =>
    observer.callback(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      observer as unknown as IntersectionObserver,
    ),
  );
}
