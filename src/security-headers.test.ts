import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const csp: string = JSON.parse(root('vercel.json')).headers[0].headers.find((h: { key: string }) => h.key === 'Content-Security-Policy').value;
const directive = (name: string) => csp.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) ?? '';

describe('cabeçalhos de segurança do site', () => {
  it('só deixa rodar os programas do próprio site e os que estão no index.html', () => {
    const inline = [...root('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    expect(inline.length).toBeGreaterThan(0);
    const script = directive('script-src');
    expect(script).toContain("'self'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    // mudou o programa do index.html? troque o hash no vercel.json
    for (const code of inline) expect(script).toContain(`'sha256-${createHash('sha256').update(code.replace(/\r\n/g, '\n')).digest('base64')}'`);
  });

  it('o navegador só fala com o próprio site', () => {
    expect(directive('default-src')).toBe("default-src 'self'");
    expect(directive('connect-src')).toBe("connect-src 'self'");
    expect(directive('frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive('form-action')).toBe("form-action 'self'");
  });
});
