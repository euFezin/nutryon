import { describe, expect, it } from 'vitest';
import {
  getAtwaterDiscrepancyWarning,
  validateAndNormalizeCustomFood,
} from '@/domain/tracker/customFoodValidators';

describe('customFoodValidators', () => {
  it('normaliza corretamente alimento informado por porção para base de 100 g', () => {
    const result = validateAndNormalizeCustomFood({
      name: '  Whey   Protein Concentrado ',
      brandOrNotes: 'Baunilha',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 scoop',
      servingGrams: 30,
      kcal: 120,
      proteinG: 24,
      carbsG: 3,
      fatG: 1.5,
      fiberG: 0,
      sodiumMg: 60,
    });

    expect(result.error).toBeNull();
    expect(result.data).toEqual({
      name: 'Whey Protein Concentrado',
      brandOrNotes: 'Baunilha',
      category: 'Industrializados e suplementos',
      servingLabel: '1 scoop',
      servingGrams: 30,
      unit: 'g',
      per100g: {
        kcal: 400,
        proteinG: 80,
        carbsG: 10,
        fatG: 5,
        fiberG: 0,
        sodiumMg: 200,
        sugarG: null,
      },
    });
  });

  it('rejeita porção ausente no modo por porção e valores fora dos limites', () => {
    const missingServing = validateAndNormalizeCustomFood({
      name: 'Barra Proteica',
      category: 'Padaria e lanches',
      mode: 'perServing',
      servingGrams: null,
      kcal: 180,
      proteinG: 15,
      carbsG: 20,
      fatG: 5,
    });
    expect(missingServing.error).toMatch(/peso da porção/i);

    const absurdMacro = validateAndNormalizeCustomFood({
      name: 'Teste Inválido',
      category: 'Outros',
      mode: 'per100g',
      kcal: 400,
      proteinG: 120,
      carbsG: 10,
      fatG: 5,
    });
    expect(absurdMacro.error).toMatch(/100 g/i);
  });

  it('gera aviso informativo quando calorias divergem significativamente de Atwater', () => {
    expect(getAtwaterDiscrepancyWarning(120, 24, 3, 1.5)).toBeNull();
    expect(getAtwaterDiscrepancyWarning(450, 10, 10, 2)).toMatch(/estimado seria/i);
  });
});
