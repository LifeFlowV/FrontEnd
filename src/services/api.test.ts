import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, onUnauthorized } from './api';

afterEach(() => vi.unstubAllGlobals());

function respondWith(status: number, body: unknown = {}) {
  vi.stubGlobal('document', { cookie: '' });
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(JSON.stringify(body), { status })));
}

describe('onUnauthorized', () => {
  it('avisa quando a sessão deixa de valer', async () => {
    respondWith(401);
    const listener = vi.fn();
    const stop = onUnauthorized(listener);
    await expect(api('/accounts')).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    await expect(api('/accounts')).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('não trata senha errada no login como sessão encerrada', async () => {
    respondWith(401, { detail: 'E-mail ou senha inválidos.' });
    const listener = vi.fn();
    const stop = onUnauthorized(listener);
    await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({ message: 'E-mail ou senha inválidos.' });
    expect(listener).not.toHaveBeenCalled();
    stop();
  });
});
