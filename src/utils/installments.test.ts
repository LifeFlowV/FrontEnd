import { describe, expect, it } from 'vitest';
import { describeInstallments } from './installments';

const plain = (s?: string) => s?.replace(/\u00a0/g, ' ');

describe('describeInstallments', () => {
  it('põe os centavos que sobram nas primeiras parcelas', () => {
    expect(plain(describeInstallments(100, 3))).toBe('1x de R$ 33,34 e 2x de R$ 33,33');
  });
  it('mostra um valor só quando a divisão é exata', () => {
    expect(plain(describeInstallments(90, 3))).toBe('3x de R$ 30,00');
  });
  it('não perde um centavo por arredondamento de ponto flutuante', () => {
    expect(plain(describeInstallments(1.15, 5))).toBe('5x de R$ 0,23');
  });
  it('avisa quando alguma parcela ficaria zerada', () => {
    expect(describeInstallments(0.01, 2)).toContain('pelo menos');
  });
  it('não mostra prévia para entrada incompleta', () => {
    expect(describeInstallments(null, 3)).toBeUndefined();
    expect(describeInstallments(10, 0)).toBeUndefined();
  });
});
