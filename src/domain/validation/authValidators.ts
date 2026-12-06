export const MIN_PASSWORD_LENGTH = 8;
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 120;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function validateName(name: string): string | null {
  const normalized = normalizeName(name);
  if (normalized.length < MIN_NAME_LENGTH) {
    return `Informe um nome com pelo menos ${MIN_NAME_LENGTH} caracteres.`;
  }
  if (normalized.length > MAX_NAME_LENGTH) {
    return `O nome deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`;
  }
  return null;
}

export function validateEmail(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    return 'Informe um endereço de e-mail válido.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  return null;
}

export interface RegistrationValidationInput {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

export function validateRegistrationInput(input: RegistrationValidationInput): string | null {
  const nameError = validateName(input.name);
  if (nameError) return nameError;

  const emailError = validateEmail(input.email);
  if (emailError) return emailError;

  const passwordError = validatePassword(input.password);
  if (passwordError) return passwordError;

  if (input.password !== input.confirmPassword) {
    return 'A confirmação de senha não coincide.';
  }

  if (!input.acceptTerms) {
    return 'Você precisa aceitar os Termos de Uso para criar sua conta.';
  }

  return null;
}
