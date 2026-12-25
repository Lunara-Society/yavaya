/**
 * Loaded before a job that a test runs in its own process: nothing leaves this machine. The offices of prices and of
 * earthquakes are other people's, and slow; a test that waits for them fails on the day that they are, not when we are wrong.
 */
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const { hostname } = new URL(input instanceof Request ? input.url : String(input));
  if (hostname === 'localhost' || hostname === '127.0.0.1') return real(input, init);
  throw new TypeError(`no internet in tests: ${hostname}`);
};
