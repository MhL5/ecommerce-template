/**
 * Stands in for `next/headers` `cookies()` outside a request: one jar per test
 * file, emptied before each test. Set `cart_token` here to act as a Guest.
 */
const cookieJar = new Map<string, string>();

const cookieStore = {
  get: (name: string) =>
    cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined,
  set: (name: string, value: string) => {
    cookieJar.set(name, value);
  },
  delete: (name: string) => {
    cookieJar.delete(name);
  },
};

export { cookieJar, cookieStore };
