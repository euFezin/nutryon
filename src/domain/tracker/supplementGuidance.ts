import { normalizeSearchPhrase } from '@/domain/tracker/foodSearch';

export type SupplementGuidanceKind =
  | 'whey'
  | 'albumina'
  | 'hipercalorico'
  | 'protein_bar'
  | 'caseina'
  | 'colageno'
  | 'bcaa'
  | 'glutamina'
  | 'pre_treino'
  | 'creatina'
  | 'generic_supplement';

/**
 * Metadados seguros para pré-preencher o formulário de "Meus alimentos".
 * Por regra de integridade nutricional, NUNCA inclui valores de calorias ou macronutrientes.
 */
export interface SupplementLabelPrefill {
  name: string;
  category: 'Industrializados e suplementos';
  mode: 'perServing';
  servingLabel: string;
  servingGrams: number;
}

export interface SupplementGuidanceInfo {
  kind: SupplementGuidanceKind;
  hasGenericOptions: boolean;
  title: string;
  description: string;
  suggestedPrefill: SupplementLabelPrefill;
}

interface SupplementRule {
  kind: SupplementGuidanceKind;
  pattern: RegExp;
  hasGenericOptions: boolean;
  title: string;
  description: string;
  suggestedPrefill: SupplementLabelPrefill;
}

const SUPPLEMENT_RULES: readonly SupplementRule[] = [
  {
    kind: 'whey',
    pattern:
      /\b(?:whey|wpc|wpi|wph|hydrowhey|hydro\s+whey|iso\s+whey|proteina\s+(?:do\s+)?soro)\b/,
    hasGenericOptions: true,
    title: 'Suplementos variam conforme marca, sabor e formulação',
    description:
      'Você pode usar uma referência genérica de Whey (WPC, WPI ou WPH) por praticidade ou cadastrar seu produto exato em Meus alimentos usando os valores do rótulo.',
    suggestedPrefill: {
      name: 'Whey Protein',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 scoop',
      servingGrams: 30,
    },
  },
  {
    kind: 'albumina',
    pattern: /\b(?:albumina|clara\s+de\s+ovo\s+em\s+po|clara\s+desidratada)\b/,
    hasGenericOptions: true,
    title: 'Albumina varia entre versões puras e saborizadas',
    description:
      'A opção genérica considera albumina pura de clara de ovo. Se o seu produto tiver sabor ou carboidratos adicionados, cadastre-o em Meus alimentos pelo rótulo.',
    suggestedPrefill: {
      name: 'Albumina',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '2 col. sopa',
      servingGrams: 30,
    },
  },
  {
    kind: 'hipercalorico',
    pattern:
      /\b(?:hipercalorico|mass\s+gainer|hiper\s+mass|sinister\s+mass|ganho\s+de\s+massa|massa\s+hipercalorica)\b/,
    hasGenericOptions: true,
    title: 'Hipercalóricos têm grande variação entre marcas',
    description:
      'A referência genérica considera o pó puro (sem leite). Como a proporção de proteína e carboidrato muda muito por fabricante, você pode cadastrar seu produto exato pelo rótulo.',
    suggestedPrefill: {
      name: 'Hipercalórico',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 porção',
      servingGrams: 160,
    },
  },
  {
    kind: 'protein_bar',
    pattern:
      /\b(?:barra\s+(?:de\s+)?proteina|barrinha\s+(?:de\s+)?proteina|protein\s+bar|barra\s+proteica)\b/,
    hasGenericOptions: false,
    title: 'Barras de proteína variam bastante entre marcas e sabores',
    description:
      'As bases TACO e TBCA não trazem barras proteicas comerciais. Cadastre o seu produto em Meus alimentos usando a tabela nutricional da embalagem.',
    suggestedPrefill: {
      name: 'Barra de proteína',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 unidade',
      servingGrams: 45,
    },
  },
  {
    kind: 'caseina',
    pattern: /\bcaseina\b/,
    hasGenericOptions: false,
    title: 'Caseína varia conforme fabricante e sabor',
    description:
      'Não há opção genérica de caseína na biblioteca. Cadastre seu produto em Meus alimentos informando os valores reais do rótulo.',
    suggestedPrefill: {
      name: 'Caseína',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 scoop',
      servingGrams: 30,
    },
  },
  {
    kind: 'colageno',
    pattern: /\bcolageno\b/,
    hasGenericOptions: false,
    title: 'Colágeno varia conforme formulação e adição de carboidratos',
    description:
      'Cadastre o seu colágeno em Meus alimentos com os dados exatos da embalagem para acompanhar calorias e proteínas sem estimativas imprecisas.',
    suggestedPrefill: {
      name: 'Colágeno',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 porção',
      servingGrams: 10,
    },
  },
  {
    kind: 'bcaa',
    pattern: /\bbcaa\b/,
    hasGenericOptions: false,
    title: 'BCAA varia conforme concentração e aditivos do fabricante',
    description:
      'Cadastre seu BCAA em Meus alimentos utilizando a tabela nutricional da embalagem para manter os valores fiéis ao rótulo.',
    suggestedPrefill: {
      name: 'BCAA',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 porção',
      servingGrams: 5,
    },
  },
  {
    kind: 'glutamina',
    pattern: /\bglutamina\b/,
    hasGenericOptions: false,
    title: 'Glutamina varia conforme apresentação e fabricante',
    description:
      'Se desejar registrar sua glutamina no diário, cadastre o produto em Meus alimentos usando as informações da embalagem.',
    suggestedPrefill: {
      name: 'Glutamina',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 dosador',
      servingGrams: 5,
    },
  },
  {
    kind: 'pre_treino',
    pattern: /\b(?:pre\s+treino|pretreino)\b/,
    hasGenericOptions: false,
    title: 'Pré-treinos possuem composições muito diferentes entre marcas',
    description:
      'Versões com carboidratos ou aminoácidos alteram o valor calórico. Cadastre seu pré-treino em Meus alimentos com os dados do rótulo.',
    suggestedPrefill: {
      name: 'Pré-treino',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 dosador',
      servingGrams: 10,
    },
  },
  {
    kind: 'creatina',
    pattern: /\bcreatina\b/,
    hasGenericOptions: false,
    title: 'Creatina pura normalmente não aporta calorias relevantes',
    description:
      'Creatina monoidratada pura costuma declarar 0 kcal e 0 g de macronutrientes. Se o seu produto tiver carboidratos adicionados (ou se quiser registrá-lo), cadastre-o em Meus alimentos pelo rótulo.',
    suggestedPrefill: {
      name: 'Creatina',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 dosador',
      servingGrams: 3,
    },
  },
  {
    kind: 'generic_supplement',
    pattern: /\bsuplementos?\b/,
    hasGenericOptions: true,
    title: 'Suplementos genéricos são estimativas de referência',
    description:
      'Use as referências genéricas por praticidade ou cadastre seu suplemento específico em Meus alimentos usando os dados exatos da embalagem.',
    suggestedPrefill: {
      name: 'Suplemento',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 porção',
      servingGrams: 30,
    },
  },
];

/**
 * Detecta de forma pura e determinística se uma busca do usuário envolve suplementos
 * esportivos para exibir orientação contextual sobre variação entre marcas e atalho de rótulo.
 */
export function detectSupplementGuidance(rawQuery: string): SupplementGuidanceInfo | null {
  const normalized = normalizeSearchPhrase(rawQuery);
  if (!normalized) return null;

  for (const rule of SUPPLEMENT_RULES) {
    if (rule.pattern.test(normalized)) {
      return {
        kind: rule.kind,
        hasGenericOptions: rule.hasGenericOptions,
        title: rule.title,
        description: rule.description,
        suggestedPrefill: { ...rule.suggestedPrefill },
      };
    }
  }

  return null;
}

/**
 * Constrói URL para o formulário de cadastro em "Meus alimentos" pré-preenchendo
 * apenas identificação e porção inicial (calorias e macronutrientes ficam vazios).
 */
export function buildCustomFoodLabelPrefillUrl(
  prefill: SupplementLabelPrefill,
  customNameOverride?: string,
): string {
  const params = new URLSearchParams();
  params.set('tab', 'custom');
  params.set('prefill', (customNameOverride?.trim() || prefill.name).slice(0, 120));
  params.set('category', prefill.category);
  params.set('mode', prefill.mode);
  params.set('servingLabel', prefill.servingLabel);
  params.set('servingGrams', String(prefill.servingGrams));
  return `/alimentos?${params.toString()}`;
}
