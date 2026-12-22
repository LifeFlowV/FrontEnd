export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

/** Só repete leituras após falhas de rede/indisponibilidade temporária. Mutations não usam esta regra. */
export function shouldRetryTransientApiError(failureCount: number, error: unknown): boolean {
  // Render Free levou ~185s para iniciar nesta instância; a janela cobre essa partida a frio.
  return failureCount < 16 && error instanceof ApiError && [0, 502, 503, 504].includes(error.status);
}

export function transientApiRetryDelay(attemptIndex: number): number {
  return Math.min(2000 * 2 ** attemptIndex, 15000);
}

function readCookie(name: string): string | undefined {
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.split('=')[1];
}

const unauthorizedListeners = new Set<() => void>();

/** Chamado quando o servidor recusa a sessão (expirou ou foi encerrada em outro aparelho). */
export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => void unauthorizedListeners.delete(listener);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

/** Cliente HTTP único. Envia o token CSRF (cookie XSRF-TOKEN) nas requisições que alteram dados. */
export async function api<T>(path: string, { method = 'GET', body }: RequestOptions = {}): Promise<T> {
  // APK de demonstração: responde com dados fictícios no aparelho. Fora desse build o trecho é removido.
  if (import.meta.env.VITE_DEMO === 'true') {
    const { demoRequest } = await import('../demo/server');
    return (await demoRequest(path, method, body)) as T;
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') {
    const token = readCookie('XSRF-TOKEN');
    if (token) headers['X-XSRF-TOKEN'] = decodeURIComponent(token);
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.');
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') unauthorizedListeners.forEach((listener) => listener());
    const fallback =
      response.status === 403
        ? 'Sua sessão de segurança expirou. Recarregue a página e tente novamente.'
        : 'Algo deu errado. Tente novamente em instantes.';
    throw new ApiError(response.status, data?.detail ?? fallback, data?.errors);
  }
  return data as T;
}
