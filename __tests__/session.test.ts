import {openSession, operatorOrigin} from '../src/helpers/session';

const originalFetch = globalThis.fetch;
const base = 'https://operator.invalid';
const claims = {
  sub: 'subscriber',
  tenantId: 'tenant',
  planId: 'one',
  serviceNumber: '123456789',
  exp: Math.floor(Date.now() / 1000) + 60,
};
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('operator session uses only identity details returned by the authenticated API', async () => {
  globalThis.fetch = jest
    .fn()
    .mockResolvedValue({ok: true, json: async () => claims});
  const session = await openSession(
    base,
    'operator-token',
    new AbortController().signal,
  );
  expect(session).toEqual({...claims, jwt: 'operator-token'});
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(globalThis.fetch).toHaveBeenCalledWith(
    base + '/api/sdk/session',
    expect.objectContaining({
      headers: {Authorization: 'Bearer operator-token'},
    }),
  );
});

test('expired and unavailable sessions fail closed', async () => {
  globalThis.fetch = jest
    .fn()
    .mockResolvedValueOnce({ok: true, json: async () => ({...claims, exp: 1})})
    .mockResolvedValueOnce({ok: false, status: 401});
  for (let i = 0; i < 2; i++) {
    await expect(
      openSession(base, 'token', new AbortController().signal),
    ).rejects.toThrow();
  }
});

test('debug sign-in obtains a server token before opening a session', async () => {
  globalThis.fetch = jest
    .fn()
    .mockResolvedValueOnce({ok: true, json: async () => ({token: 'demo'})})
    .mockResolvedValueOnce({ok: true, json: async () => claims});
  const session = await openSession(
    base,
    {serviceNumber: claims.serviceNumber, planId: 'one'},
    new AbortController().signal,
  );
  expect(session.jwt).toBe('demo');
  expect(globalThis.fetch).toHaveBeenCalledTimes(2);
});

test('release API overrides accept only HTTPS origins from the host', () => {
  expect(operatorOrigin()).toBe('https://api.miniapps.work');
  expect(operatorOrigin('https://Test.invalid:443/')).toBe('https://test.invalid');
  expect(operatorOrigin('https://test.invalid:8443')).toBe('https://test.invalid:8443');
  for (const invalid of ['', 'http://test.invalid', 'https://test.invalid/path',
    'https://test.invalid?x', 'https://user@test.invalid', 'https://test.invalid:65536']) {
    expect(operatorOrigin(invalid)).toBeNull();
  }
});
