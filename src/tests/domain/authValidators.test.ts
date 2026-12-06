import { describe, expect, it } from 'vitest';
import {
  normalizeEmail,
  normalizeName,
  validateEmail,
  validateName,
  validatePassword,
  validateRegistrationInput,
} from '@/domain/validation/authValidators';

describe('authValidators', () => {
  it('normaliza nome e e-mail corretamente', () => {
    expect(normalizeEmail('  Usuario@Exemplo.COM  ')).toBe('usuario@exemplo.com');
    expect(normalizeName('  Ana   Maria   Silva ')).toBe('Ana Maria Silva');
  });

  it('valida nome, e-mail e senha com mensagens claras', () => {
    expect(validateName('A')).not.toBeNull();
    expect(validateName('Ana')).toBeNull();

    expect(validateEmail('invalido')).not.toBeNull();
    expect(validateEmail('ana@nutryon.app')).toBeNull();

    expect(validatePassword('1234567')).not.toBeNull();
    expect(validatePassword('12345678')).toBeNull();
  });

  it('exige confirmação de senha igual e aceite dos Termos de Uso no cadastro', () => {
    expect(
      validateRegistrationInput({
        name: 'Fernando',
        email: 'fernando@nutryon.app',
        password: 'SenhaSegura123',
        confirmPassword: 'OutraSenha123',
        acceptTerms: true,
      }),
    ).toMatch(/confirmação/i);

    expect(
      validateRegistrationInput({
        name: 'Fernando',
        email: 'fernando@nutryon.app',
        password: 'SenhaSegura123',
        confirmPassword: 'SenhaSegura123',
        acceptTerms: false,
      }),
    ).toMatch(/Termos de Uso/i);

    expect(
      validateRegistrationInput({
        name: 'Fernando',
        email: 'fernando@nutryon.app',
        password: 'SenhaSegura123',
        confirmPassword: 'SenhaSegura123',
        acceptTerms: true,
      }),
    ).toBeNull();
  });
});
