import { createContext } from 'react';
import type {
  ChangePasswordInput,
  DeleteAccountInput,
  LoginInput,
  RegisterInput,
  UpdateAccountInput,
} from '@/application/AuthService';
import type { PublicUser } from '@/domain/types';

export interface AuthContextValue {
  user: PublicUser | null;
  isLoading: boolean;
  persistAcrossRestarts: boolean;
  rememberSessionDefault: boolean;
  register: (input: RegisterInput) => Promise<PublicUser>;
  login: (input: LoginInput) => Promise<PublicUser>;
  logout: (onAfterClear?: () => void) => Promise<void>;
  updateAccount: (input: Omit<UpdateAccountInput, 'userId'>) => Promise<PublicUser>;
  changePassword: (input: Omit<ChangePasswordInput, 'userId'>) => Promise<void>;
  deleteAccount: (input: Omit<DeleteAccountInput, 'userId'>) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
