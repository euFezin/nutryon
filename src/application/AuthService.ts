import { toPublicUser, type PublicUser, type User } from '@/domain/types';
import {
  normalizeEmail,
  normalizeName,
  validateEmail,
  validateName,
  validatePassword,
  validateRegistrationInput,
} from '@/domain/validation/authValidators';
import type { PersistenceRepositories } from '@/persistence/contracts';
import {
  DEFAULT_PBKDF2_ITERATIONS,
  hashPasswordPbkdf2,
  verifyPasswordPbkdf2,
} from '@/persistence/local/passwordCrypto';

export type AuthErrorCode =
  | 'INVALID_INPUT'
  | 'EMAIL_IN_USE'
  | 'INVALID_CREDENTIALS'
  | 'USER_NOT_FOUND';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
  persistAcrossRestarts: boolean;
}

export interface LoginInput {
  email: string;
  password: string;
  persistAcrossRestarts: boolean;
}

export interface UpdateAccountInput {
  userId: string;
  name: string;
  email: string;
}

export interface ChangePasswordInput {
  userId: string;
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface DeleteAccountInput {
  userId: string;
  currentPassword: string;
}

export interface AuthServiceOptions {
  pbkdf2Iterations?: number;
}

export class AuthService {
  private readonly repositories: PersistenceRepositories;
  private readonly pbkdf2Iterations: number;

  constructor(repositories: PersistenceRepositories, options: AuthServiceOptions = {}) {
    this.repositories = repositories;
    this.pbkdf2Iterations = options.pbkdf2Iterations ?? DEFAULT_PBKDF2_ITERATIONS;
  }

  async getCurrentUser(): Promise<PublicUser | null> {
    const session = await this.repositories.session.getSession();
    if (!session) return null;

    const user = await this.repositories.users.findById(session.userId);
    if (!user) {
      await this.repositories.session.clearSession();
      return null;
    }

    return toPublicUser(user);
  }

  async getSessionInfo(): Promise<{ persistAcrossRestarts: boolean } | null> {
    const session = await this.repositories.session.getSession();
    if (!session) return null;
    return { persistAcrossRestarts: session.persistAcrossRestarts };
  }

  async getRememberSessionDefault(): Promise<boolean> {
    const prefs = await this.repositories.preferences.getPreferences();
    return prefs.rememberSessionDefault;
  }

  private async saveRememberSessionDefault(persistAcrossRestarts: boolean): Promise<void> {
    const current = await this.repositories.preferences.getPreferences();
    await this.repositories.preferences.savePreferences({
      ...current,
      rememberSessionDefault: persistAcrossRestarts,
    });
  }

  async register(input: RegisterInput): Promise<PublicUser> {
    const validationError = validateRegistrationInput(input);
    if (validationError) {
      throw new AuthError('INVALID_INPUT', validationError);
    }

    const email = normalizeEmail(input.email);
    const existing = await this.repositories.users.findByEmail(email);
    if (existing) {
      throw new AuthError('EMAIL_IN_USE', 'Este e-mail já está cadastrado neste navegador.');
    }

    const now = new Date().toISOString();
    const password = await hashPasswordPbkdf2(input.password, this.pbkdf2Iterations);

    const newUser: User = {
      id: crypto.randomUUID(),
      name: normalizeName(input.name),
      email,
      password,
      termsAcceptedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    await this.repositories.users.create(newUser);
    await this.repositories.session.saveSession({
      userId: newUser.id,
      persistAcrossRestarts: input.persistAcrossRestarts,
      createdAt: now,
    });
    await this.saveRememberSessionDefault(input.persistAcrossRestarts);

    return toPublicUser(newUser);
  }

  async login(input: LoginInput): Promise<PublicUser> {
    const email = normalizeEmail(input.email);
    if (!email || !input.password) {
      throw new AuthError('INVALID_INPUT', 'Informe seu e-mail e sua senha.');
    }

    const user = await this.repositories.users.findByEmail(email);
    if (!user) {
      throw new AuthError('INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
    }

    const validPassword = await verifyPasswordPbkdf2(input.password, user.password);
    if (!validPassword) {
      throw new AuthError('INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
    }

    await this.repositories.session.saveSession({
      userId: user.id,
      persistAcrossRestarts: input.persistAcrossRestarts,
      createdAt: new Date().toISOString(),
    });
    await this.saveRememberSessionDefault(input.persistAcrossRestarts);

    return toPublicUser(user);
  }

  async logout(): Promise<void> {
    await this.repositories.session.clearSession();
  }

  async updateAccount(input: UpdateAccountInput): Promise<PublicUser> {
    const nameError = validateName(input.name);
    if (nameError) {
      throw new AuthError('INVALID_INPUT', nameError);
    }

    const emailError = validateEmail(input.email);
    if (emailError) {
      throw new AuthError('INVALID_INPUT', emailError);
    }

    const user = await this.repositories.users.findById(input.userId);
    if (!user) {
      throw new AuthError('USER_NOT_FOUND', 'Usuário não encontrado.');
    }

    const normalizedEmail = normalizeEmail(input.email);
    const conflict = await this.repositories.users.findByEmail(normalizedEmail);
    if (conflict && conflict.id !== user.id) {
      throw new AuthError('EMAIL_IN_USE', 'Este e-mail já está em uso por outra conta.');
    }

    const updated: User = {
      ...user,
      name: normalizeName(input.name),
      email: normalizedEmail,
      updatedAt: new Date().toISOString(),
    };

    await this.repositories.users.update(updated);
    return toPublicUser(updated);
  }

  async changePassword(input: ChangePasswordInput): Promise<void> {
    const user = await this.repositories.users.findById(input.userId);
    if (!user) {
      throw new AuthError('USER_NOT_FOUND', 'Usuário não encontrado.');
    }

    const currentValid = await verifyPasswordPbkdf2(input.currentPassword, user.password);
    if (!currentValid) {
      throw new AuthError('INVALID_CREDENTIALS', 'A senha atual está incorreta.');
    }

    const newPasswordError = validatePassword(input.newPassword);
    if (newPasswordError) {
      throw new AuthError('INVALID_INPUT', newPasswordError);
    }

    if (input.newPassword !== input.confirmNewPassword) {
      throw new AuthError('INVALID_INPUT', 'A confirmação da nova senha não coincide.');
    }

    const nextPassword = await hashPasswordPbkdf2(input.newPassword, this.pbkdf2Iterations);
    const updated: User = {
      ...user,
      password: nextPassword,
      updatedAt: new Date().toISOString(),
    };

    await this.repositories.users.update(updated);
  }

  async deleteAccount(input: DeleteAccountInput): Promise<void> {
    const user = await this.repositories.users.findById(input.userId);
    if (!user) {
      throw new AuthError('USER_NOT_FOUND', 'Usuário não encontrado.');
    }

    const currentValid = await verifyPasswordPbkdf2(input.currentPassword, user.password);
    if (!currentValid) {
      throw new AuthError(
        'INVALID_CREDENTIALS',
        'Senha incorreta. Sua conta não foi excluída.',
      );
    }

    // Exclusão em cascata de todos os registros pertencentes ao usuário
    await this.repositories.profilePlans.deleteAllByUserId(user.id);
    await this.repositories.dailyHabits.deleteAllByUserId(user.id);
    await this.repositories.mealLogs.deleteAllByUserId(user.id);
    await this.repositories.weightEntries.deleteAllByUserId(user.id);
    await this.repositories.customFoods.deleteAllByUserId(user.id);
    await this.repositories.savedMeals.deleteAllByUserId(user.id);
    await this.repositories.exerciseEntries.deleteAllByUserId(user.id);
    await this.repositories.customExercises.deleteAllByUserId(user.id);
    await this.repositories.users.delete(user.id);
    await this.repositories.session.clearSession();

    const prefs = await this.repositories.preferences.getPreferences();
    let prefsChanged = false;
    const nextPrefs = { ...prefs };

    if (prefs.waterSuggestionByUser && user.id in prefs.waterSuggestionByUser) {
      const rest = { ...prefs.waterSuggestionByUser };
      delete rest[user.id];
      nextPrefs.waterSuggestionByUser = rest;
      prefsChanged = true;
    }

    if (prefs.habitGoalsByUser && user.id in prefs.habitGoalsByUser) {
      const rest = { ...prefs.habitGoalsByUser };
      delete rest[user.id];
      nextPrefs.habitGoalsByUser = rest;
      prefsChanged = true;
    }

    if (prefs.exerciseWeeklyDaysByUser && user.id in prefs.exerciseWeeklyDaysByUser) {
      const rest = { ...prefs.exerciseWeeklyDaysByUser };
      delete rest[user.id];
      nextPrefs.exerciseWeeklyDaysByUser = rest;
      prefsChanged = true;
    }

    if (prefs.nutritionQualityGoalsByUser && user.id in prefs.nutritionQualityGoalsByUser) {
      const rest = { ...prefs.nutritionQualityGoalsByUser };
      delete rest[user.id];
      nextPrefs.nutritionQualityGoalsByUser = rest;
      prefsChanged = true;
    }

    if (prefs.weightGoalsByUser && user.id in prefs.weightGoalsByUser) {
      const rest = { ...prefs.weightGoalsByUser };
      delete rest[user.id];
      nextPrefs.weightGoalsByUser = rest;
      prefsChanged = true;
    }

    if (prefs.favoriteFoodsByUser && user.id in prefs.favoriteFoodsByUser) {
      const rest = { ...prefs.favoriteFoodsByUser };
      delete rest[user.id];
      nextPrefs.favoriteFoodsByUser = rest;
      prefsChanged = true;
    }

    if (prefs.uiPreferencesByUser && user.id in prefs.uiPreferencesByUser) {
      const rest = { ...prefs.uiPreferencesByUser };
      delete rest[user.id];
      nextPrefs.uiPreferencesByUser = rest;
      prefsChanged = true;
    }

    if (prefsChanged) {
      await this.repositories.preferences.savePreferences(nextPrefs);
    }
  }
}
