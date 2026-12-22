import { describe, expect, it } from 'vitest';
import { newPasswordSchema, resetTokenFromHash } from './password';

describe('newPasswordSchema', () => {
  it('aceita uma senha com letras e números', () => {
    expect(newPasswordSchema.safeParse('senhaSegura1').success).toBe(true);
  });
  it.each(['curta1', 'somenteletras', '12345678', `${'a'.repeat(72)}1`, `${'á'.repeat(40)}a1`])('recusa %s', (value) => {
    expect(newPasswordSchema.safeParse(value).success).toBe(false);
  });
});

describe('resetTokenFromHash', () => {
  it('lê o token do fragmento', () => {
    expect(resetTokenFromHash('#token=abc-123_X')).toBe('abc-123_X');
  });
  it.each(['', '#', '#token=', '#outra=1'])('devolve nulo para "%s"', (hash) => {
    expect(resetTokenFromHash(hash)).toBeNull();
  });
});
