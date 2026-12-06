import { describe, expect, it } from 'vitest';
import {
  validateSleepHours,
  validateSteps,
  validateWaterMl,
  validateWaterSuggestionMl,
} from '@/domain/tracker/habitValidators';

describe('habitValidators', () => {
  it('valida consumo de água e sugestão configurável', () => {
    expect(validateWaterMl(0)).toBeNull();
    expect(validateWaterMl(2500)).toBeNull();
    expect(validateWaterMl(-10)).not.toBeNull();
    expect(validateWaterMl(25000)).not.toBeNull();

    expect(validateWaterSuggestionMl(2200)).toBeNull();
    expect(validateWaterSuggestionMl(200)).not.toBeNull();
    expect(validateWaterSuggestionMl(12000)).not.toBeNull();
  });

  it('valida horas de sono (incluindo null) e contagem de passos', () => {
    expect(validateSleepHours(null)).toBeNull();
    expect(validateSleepHours(7.5)).toBeNull();
    expect(validateSleepHours(-1)).not.toBeNull();
    expect(validateSleepHours(25)).not.toBeNull();

    expect(validateSteps(0)).toBeNull();
    expect(validateSteps(12000)).toBeNull();
    expect(validateSteps(-5)).not.toBeNull();
    expect(validateSteps(500000)).not.toBeNull();
  });
});
