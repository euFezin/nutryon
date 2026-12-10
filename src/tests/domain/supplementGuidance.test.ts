import { describe, expect, it } from 'vitest';
import {
  buildCustomFoodLabelPrefillUrl,
  detectSupplementGuidance,
} from '@/domain/tracker/supplementGuidance';

describe('supplementGuidance (Etapa 3A — 1.9.0)', () => {
  it('detecta consultas de suplementos com opções genéricas e retorna metadados seguros sem macros', () => {
    const whey = detectSupplementGuidance('whey concentrado');
    expect(whey).not.toBeNull();
    expect(whey?.kind).toBe('whey');
    expect(whey?.hasGenericOptions).toBe(true);
    expect(whey?.suggestedPrefill).toEqual({
      name: 'Whey Protein',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 scoop',
      servingGrams: 30,
    });

    const wpi = detectSupplementGuidance('WPI');
    expect(wpi?.kind).toBe('whey');
    expect(wpi?.hasGenericOptions).toBe(true);

    const albumina = detectSupplementGuidance('albumina');
    expect(albumina?.kind).toBe('albumina');
    expect(albumina?.hasGenericOptions).toBe(true);
    expect(albumina?.suggestedPrefill.servingGrams).toBe(30);

    const hiper = detectSupplementGuidance('hipercalórico');
    expect(hiper?.kind).toBe('hipercalorico');
    expect(hiper?.hasGenericOptions).toBe(true);
    expect(hiper?.suggestedPrefill.servingGrams).toBe(160);

    const massGainer = detectSupplementGuidance('mass gainer');
    expect(massGainer?.kind).toBe('hipercalorico');
  });

  it('detecta suplementos sem referência genérica orientando cadastro pelo rótulo', () => {
    const bar = detectSupplementGuidance('barra de proteína');
    expect(bar?.kind).toBe('protein_bar');
    expect(bar?.hasGenericOptions).toBe(false);

    const bcaa = detectSupplementGuidance('bcaa');
    expect(bcaa?.kind).toBe('bcaa');
    expect(bcaa?.hasGenericOptions).toBe(false);

    const creatina = detectSupplementGuidance('creatina');
    expect(creatina?.kind).toBe('creatina');
    expect(creatina?.hasGenericOptions).toBe(false);
    expect(creatina?.description).toContain('0 kcal');

    expect(detectSupplementGuidance('caseína')?.kind).toBe('caseina');
    expect(detectSupplementGuidance('colágeno')?.kind).toBe('colageno');
    expect(detectSupplementGuidance('glutamina')?.kind).toBe('glutamina');
    expect(detectSupplementGuidance('pré-treino')?.kind).toBe('pre_treino');
  });

  it('não dispara falsos positivos em alimentos cotidianos', () => {
    const regularFoods = [
      '',
      'arroz branco',
      'pão francês',
      'peito de frango',
      'massa de tomate',
      'macarrão cozido',
      'ovo cozido',
      'banana prata',
      'leite integral',
      'batata doce',
    ];
    for (const term of regularFoods) {
      expect(detectSupplementGuidance(term)).toBeNull();
    }
  });

  it('constrói URL de pré-preenchimento apenas com identificação e porção (sem calorias ou macros)', () => {
    const guidance = detectSupplementGuidance('whey')!;
    const url = buildCustomFoodLabelPrefillUrl(guidance.suggestedPrefill, 'Whey Growth Morango');

    const [, queryString] = url.split('?');
    const params = new URLSearchParams(queryString);
    expect(url.startsWith('/alimentos?')).toBe(true);
    expect(params.get('tab')).toBe('custom');
    expect(params.get('prefill')).toBe('Whey Growth Morango');
    expect(params.get('category')).toBe('Industrializados e suplementos');
    expect(params.get('mode')).toBe('perServing');
    expect(params.get('servingLabel')).toBe('1 scoop');
    expect(params.get('servingGrams')).toBe('30');
    expect(params.has('kcal')).toBe(false);
    expect(params.has('proteinG')).toBe(false);
    expect(params.has('carbsG')).toBe(false);
    expect(params.has('fatG')).toBe(false);
  });
});
