// Keep the ES2024 Promise helper available on older mobile WebViews too.
export function ensurePromiseResolvers() {
  const promise = Promise as PromiseConstructor & { withResolvers?: unknown };
  if (typeof promise.withResolvers === "function") return;
  Object.defineProperty(promise, "withResolvers", {
    configurable: true,
    writable: true,
    value: function <T>(this: PromiseConstructor) {
      let resolve!: (value: T | PromiseLike<T>) => void,
        reject!: (reason?: unknown) => void;
      const pending = new this<T>((yes, no) => {
        resolve = yes;
        reject = no;
      });
      return { promise: pending, resolve, reject };
    },
  });
}
