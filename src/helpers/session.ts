// The trusted native host may supply a deployment origin. Never accept this from
// a module, notification, deep link or subscriber-provided text.
export function operatorOrigin(value?: string): string | null {
  if (value === undefined) return 'https://api.miniapps.work';
  if (typeof value !== 'string') return null;
  const match = /^https:\/\/([a-z0-9.-]+)(?::([0-9]{1,5}))?\/?$/i.exec(value);
  if (!match || match[1].split('.').some(part => !part || part.startsWith('-') || part.endsWith('-'))) return null;
  const port = Number(match[2] ?? 443);
  if (!port || port > 65535) return null;
  return 'https://' + match[1].toLowerCase() + (port === 443 ? '' : ':' + port);
}

export interface Session {
  jwt: string;
  sub: string;
  tenantId: string;
  serviceNumber: string;
  planId: string;
  exp: number;
}

export async function openSession(
  baseUrl: string,
  credentials: string | {serviceNumber: string; planId: string},
  signal: AbortSignal,
): Promise<Session> {
  if (signal.aborted) throw new Error('Session cancelled');
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort);
  const timeout = setTimeout(abort, 12000);
  try {
    let jwt: string;
    if (typeof credentials === 'string') {
      jwt = credentials;
    } else {
      if (!__DEV__) throw new Error('A subscriber token is required');
      const login = await fetch(baseUrl + '/api/sdk/demo-session', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(credentials),
        signal: controller.signal,
      });
      if (!login.ok) throw new Error('Demo sign-in failed');
      jwt = (await login.json()).token;
    }
    if (!jwt) throw new Error('Missing subscriber token');
    const response = await fetch(baseUrl + '/api/sdk/session', {
      headers: {Authorization: 'Bearer ' + jwt},
      signal: controller.signal,
    });
    if (controller.signal.aborted || !response.ok)
      throw new Error('Invalid subscriber session');
    const {sub, tenantId, serviceNumber, planId, exp} = await response.json();
    if (
      ![sub, tenantId, serviceNumber, planId].every(
        s => typeof s === 'string' && s.trim(),
      ) ||
      !Number.isSafeInteger(exp) ||
      exp * 1000 <= Date.now()
    ) {
      throw new Error('Missing or expired session details');
    }
    return {jwt, sub, tenantId, serviceNumber, planId, exp};
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}
