import { describe, expect, it } from 'vitest';
import {
  calculateBmr,
  calculateMetabolicMetrics,
  calculateSuggestedWaterMl,
  calculateTdee,
  validateMetabolicInput,
} from '@/domain/metabolic/calculator';

describe('metabolic/calculator (Mifflin-St Jeor)', () => {
  it('calcula TMB exatamente pela fórmula de Mifflin-St Jeor para homens e mulheres', () => {
    // Homem: 10*80 + 6.25*180 - 5*30 + 5 = 800 + 1125 - 150 + 5 = 1780
    expect(calculateBmr('male', 80, 180, 30)).toBe(1780);

    // Mulher: 10*60 + 6.25*165 - 5*28 - 161 = 600 + 1031.25 - 140 - 161 = 1330.25 -> 1330
    expect(calculateBmr('female', 60, 165, 28)).toBe(1330);
  });

  it('calcula TDEE e sugestão inicial configurável de água (múltiplo de 50 ml)', () => {
    expect(calculateTdee(1780, 'sedentary')).toBe(2136);
    expect(calculateTdee(1780, 'moderate')).toBe(2759);
    expect(calculateTdee(1780, 'very_active')).toBe(3382);

    // 75 * 35 = 2625 -> arredonda para 2650 ml
    expect(calculateSuggestedWaterMl(75)).toBe(2650);
    // 60 * 35 = 2100 -> 2100 ml
    expect(calculateSuggestedWaterMl(60)).toBe(2100);
  });

  it('retorna métricas completas válidas e rejeita valores fora dos limites fisiológicos', () => {
    const metrics = calculateMetabolicMetrics({
      sex: 'male',
      ageYears: 30,
      weightKg: 80,
      heightCm: 180,
      activityLevel: 'moderate',
    });

    expect(metrics).toEqual({
      bmrKcal: 1780,
      tdeeKcal: 2759,
      maintenanceCalories: 2759,
      activityFactor: 1.55,
      suggestedWaterMl: 2800,
    });

    expect(
      validateMetabolicInput({
        sex: 'male',
        ageYears: 10,
        weightKg: 80,
        heightCm: 180,
        activityLevel: 'moderate',
      }),
    ).toMatch(/idade/i);

    expect(
      validateMetabolicInput({
        sex: 'female',
        ageYears: 25,
        weightKg: 20,
        heightCm: 165,
        activityLevel: 'light',
      }),
    ).toMatch(/peso/i);

    expect(
      validateMetabolicInput({
        sex: 'female',
        ageYears: 25,
        weightKg: 60,
        heightCm: 80,
        activityLevel: 'light',
      }),
    ).toMatch(/altura/i);
  });
});
