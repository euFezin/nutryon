export interface PasswordRecord {
  algorithm: 'PBKDF2-HMAC-SHA256';
  iterations: number;
  saltBase64: string;
  hashBase64: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password: PasswordRecord;
  termsAcceptedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type PublicUser = Omit<User, 'password'>;

export interface AuthSession {
  userId: string;
  persistAcrossRestarts: boolean;
  createdAt: string;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    termsAcceptedAt: user.termsAcceptedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
