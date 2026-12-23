import { describe, expect, it, vi } from 'vitest';
import { syncAll } from './googleService';

const part = (sent: number, pending: boolean) => ({ imported: 1, sent, updated: 0, removed: 0, failed: 0, pending });

describe('syncAll', () => {
  it('repete enquanto o servidor avisar que falta e soma o que foi feito', async () => {
    const step = vi.fn().mockResolvedValueOnce(part(5, true)).mockResolvedValueOnce(part(2, false));

    await expect(syncAll(step)).resolves.toMatchObject({ imported: 2, sent: 7, pending: false });
    expect(step).toHaveBeenCalledTimes(2);
  });

  it('para depois de dez rodadas', async () => {
    const step = vi.fn().mockResolvedValue(part(1, true));

    await expect(syncAll(step)).resolves.toMatchObject({ sent: 10, pending: true });
    expect(step).toHaveBeenCalledTimes(10);
  });
});
