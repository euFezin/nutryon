import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PBKDF2_ITERATIONS,
  hashPasswordPbkdf2,
  verifyPasswordPbkdf2,
} from '@/persistence/local/passwordCrypto';

describe('passwordCrypto (PBKDF2-HMAC-SHA256)', () => {
  it('deriva hash com salt aleatório individual por senha', async () => {
    const first = await hashPasswordPbkdf2('SenhaForte123!', 1_000);
    const second = await hashPasswordPbkdf2('SenhaForte123!', 1_000);

    expect(first.algorithm).toBe('PBKDF2-HMAC-SHA256');
    expect(first.iterations).toBe(1_000);
    expect(first.saltBase64).not.toBe(second.saltBase64);
    expect(first.hashBase64).not.toBe(second.hashBase64);
  });

  it('valida senha correta e rejeita senha incorreta', async () => {
    const record = await hashPasswordPbkdf2('Nutryon#2026', 1_000);

    await expect(verifyPasswordPbkdf2('Nutryon#2026', record)).resolves.toBe(true);
    await expect(verifyPasswordPbkdf2('Nutryon#2025', record)).resolves.toBe(false);
    await expect(verifyPasswordPbkdf2('', record)).resolves.toBe(false);
  });

  it('utiliza 100.000 iterações por padrão', async () => {
    const record = await hashPasswordPbkdf2('PadraoSeguro');
    expect(record.iterations).toBe(DEFAULT_PBKDF2_ITERATIONS);
    expect(DEFAULT_PBKDF2_ITERATIONS).toBe(100_000);
    await expect(verifyPasswordPbkdf2('PadraoSeguro', record)).resolves.toBe(true);
  });

  it('rejeita registros com contagem inválida de iterações', async () => {
    const record = await hashPasswordPbkdf2('Teste', 1_000);
    await expect(verifyPasswordPbkdf2('Teste', { ...record, iterations: 0 })).resolves.toBe(false);
  });
});
