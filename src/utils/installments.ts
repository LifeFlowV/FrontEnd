import { formatBRL } from './format';

/** Prévia das parcelas com o mesmo rateio do backend: os centavos que sobram vão para as primeiras. */
export function describeInstallments(total: number | null, parts: number): string | undefined {
  if (total === null || total <= 0 || !Number.isInteger(parts) || parts < 1 || parts > 120) return undefined;
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / parts);
  const extra = cents % parts;
  if (base === 0) return 'Cada parcela precisa ter pelo menos R$ 0,01.';
  if (extra === 0) return `${parts}x de ${formatBRL(base / 100)}`;
  return `${extra}x de ${formatBRL((base + 1) / 100)} e ${parts - extra}x de ${formatBRL(base / 100)}`;
}
