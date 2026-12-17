export type ToastPreferenceMode = 'normal' | 'short' | 'actions_only';

export type InterfaceMode = 'standard' | 'simplified';

export type SimplifiedFocusMacro = 'protein' | 'carbs' | 'fat';

export interface UserUiPreferences {
  toastMode?: ToastPreferenceMode;
  interfaceMode?: InterfaceMode;
  simplifiedFocusMacro?: SimplifiedFocusMacro;
  householdMeasuresEnabled?: boolean;
  simplifiedHouseholdMeasuresEnabled?: boolean;
  includeStepsInSummary?: boolean;
}

export interface ResolvedUserUiPreferences {
  toastMode: ToastPreferenceMode;
  interfaceMode: InterfaceMode;
  simplifiedFocusMacro: SimplifiedFocusMacro;
  householdMeasuresEnabled: boolean;
  simplifiedHouseholdMeasuresEnabled: boolean;
  includeStepsInSummary: boolean;
}

export const DEFAULT_USER_UI_PREFERENCES: ResolvedUserUiPreferences = {
  toastMode: 'normal',
  interfaceMode: 'standard',
  simplifiedFocusMacro: 'protein',
  householdMeasuresEnabled: false,
  simplifiedHouseholdMeasuresEnabled: true,
  includeStepsInSummary: true,
};

export function resolveUserUiPreferences(
  raw?: UserUiPreferences | null,
): ResolvedUserUiPreferences {
  const interfaceMode: InterfaceMode =
    raw?.interfaceMode === 'simplified'
      ? 'simplified'
      : DEFAULT_USER_UI_PREFERENCES.interfaceMode;

  return {
    toastMode:
      raw?.toastMode === 'short' || raw?.toastMode === 'actions_only'
        ? raw.toastMode
        : DEFAULT_USER_UI_PREFERENCES.toastMode,
    interfaceMode,
    simplifiedFocusMacro:
      raw?.simplifiedFocusMacro === 'carbs' || raw?.simplifiedFocusMacro === 'fat'
        ? raw.simplifiedFocusMacro
        : DEFAULT_USER_UI_PREFERENCES.simplifiedFocusMacro,
    householdMeasuresEnabled:
      typeof raw?.householdMeasuresEnabled === 'boolean'
        ? raw.householdMeasuresEnabled
        : DEFAULT_USER_UI_PREFERENCES.householdMeasuresEnabled,
    simplifiedHouseholdMeasuresEnabled:
      typeof raw?.simplifiedHouseholdMeasuresEnabled === 'boolean'
        ? raw.simplifiedHouseholdMeasuresEnabled
        : DEFAULT_USER_UI_PREFERENCES.simplifiedHouseholdMeasuresEnabled,
    includeStepsInSummary:
      typeof raw?.includeStepsInSummary === 'boolean'
        ? raw.includeStepsInSummary
        : DEFAULT_USER_UI_PREFERENCES.includeStepsInSummary,
  };
}
