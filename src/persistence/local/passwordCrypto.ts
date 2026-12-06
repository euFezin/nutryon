import type { PasswordRecord } from '@/domain/types';

/**
 * IMPORTANTE (Autenticação Local — Protótipo v1):
 * Esta implementação deriva chaves com PBKDF2-HMAC-SHA256 e salt individual no navegador
 * via Web Crypto API para evitar armazenamento de senhas em texto puro durante a prototipagem.
 * Ela NÃO substitui autenticação segura em servidor (onde credenciais, sessões assinadas,
 * proteção contra força bruta e isolamento de dados ocorrem fora do dispositivo do cliente).
 */

export const DEFAULT_PBKDF2_ITERATIONS = 100_000;
const SALT_LENGTH_BYTES = 16;
const DERIVED_KEY_BITS = 256;

function getWebCrypto(): Crypto {
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API indisponível neste ambiente.');
  }
  return globalThis.crypto;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEquals(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePbkdf2Bytes(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> {
  const cryptoApi = getWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  const derivedBits = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    DERIVED_KEY_BITS,
  );

  return new Uint8Array(derivedBits);
}

export async function hashPasswordPbkdf2(
  password: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
): Promise<PasswordRecord> {
  const cryptoApi = getWebCrypto();
  const saltBuffer = new ArrayBuffer(SALT_LENGTH_BYTES);
  const salt = new Uint8Array(saltBuffer);
  cryptoApi.getRandomValues(salt);

  const hashBytes = await derivePbkdf2Bytes(password, salt, iterations);

  return {
    algorithm: 'PBKDF2-HMAC-SHA256',
    iterations,
    saltBase64: bytesToBase64(salt),
    hashBase64: bytesToBase64(hashBytes),
  };
}

export async function verifyPasswordPbkdf2(
  password: string,
  record: PasswordRecord,
): Promise<boolean> {
  if (record.algorithm !== 'PBKDF2-HMAC-SHA256' || record.iterations <= 0) {
    return false;
  }

  const salt = base64ToBytes(record.saltBase64);
  const expectedHash = base64ToBytes(record.hashBase64);
  const candidateHash = await derivePbkdf2Bytes(password, salt, record.iterations);

  return constantTimeEquals(candidateHash, expectedHash);
}
