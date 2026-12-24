import { afterEach, describe, expect, it, vi } from 'vitest';
import { authService } from './authService';

afterEach(() => vi.unstubAllGlobals());

function respondWith(status: number, body?: unknown) {
  const fetchMock = vi.fn().mockImplementation(async () => new Response(body === undefined ? '' : JSON.stringify(body), { status }));
  vi.stubGlobal('document', { cookie: '' });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const input = { name: 'Ana', email: 'ana@exemplo.com', password: 'senhaSegura1' };
const user = { id: '1', email: input.email, name: input.name, timezone: 'America/Sao_Paulo' };

describe('cadastro', () => {
  it('devolve a conta quando o servidor a cria na hora', async () => {
    respondWith(201, user);
    await expect(authService.register(input)).resolves.toEqual(user);
  });

  it('devolve null quando o servidor pede a confirmação por e-mail', async () => {
    respondWith(202);
    await expect(authService.register(input)).resolves.toBeNull();
  });

  it('confirma com o token do link e a senha', async () => {
    const fetchMock = respondWith(201, user);

    await expect(authService.confirmSignup('abc', 'senhaSegura1')).resolves.toEqual(user);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/register/confirm');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ token: 'abc', password: 'senhaSegura1' });
  });
});
