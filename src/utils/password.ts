import { z } from 'zod';

/** Mesma regra do servidor. O limite de 72 é em bytes: letras acentuadas e emojis contam mais de um. */
export const newPasswordSchema = z
  .string()
  .min(8, 'A senha deve ter ao menos 8 caracteres.')
  .max(72, 'A senha deve ter no máximo 72 caracteres.')
  .regex(/^(?=.*[A-Za-z])(?=.*\d).*$/, 'A senha deve ter ao menos uma letra e um número.')
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Senha muito longa. Letras acentuadas e emojis contam mais; use uma senha um pouco menor.');

export const passwordHint = 'Mínimo de 8 caracteres, com letras e números.';

/** O link do e-mail traz o token no fragmento (#token=...), que não é enviado ao servidor do site. */
export function resetTokenFromHash(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, '')).get('token') || null;
}
