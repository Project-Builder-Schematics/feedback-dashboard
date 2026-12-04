// Node 25+ defines a global `localStorage` accessor that returns undefined without
// --localstorage-file and shadows the jsdom implementation.
if (typeof globalThis.localStorage?.clear !== "function") {
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => (data.has(key) ? data.get(key) : null),
      setItem: (key, value) => void data.set(key, String(value)),
      removeItem: (key) => void data.delete(key),
      clear: () => data.clear(),
    },
  });
}
