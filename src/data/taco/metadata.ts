export const TACO_METADATA = {
  title: 'Tabela Brasileira de Composição de Alimentos (TACO)',
  edition: '4ª edição revisada e ampliada (2011)',
  institution: 'NEPA — Núcleo de Estudos e Pesquisas em Alimentação / UNICAMP',
  officialUrl: 'https://www.nepa.unicamp.br/arquivo/uploads/taco-4a-edicao/taco-4a-edicao-2/',
  portalUrl: 'https://www.nepa.unicamp.br/',
  sourceFileSha256: 'A66B8EC528DAEABC63BC2B015FC9BD8C6D76B941C2FC0ED93A4311D449302D14',
  basePortionGrams: 100,
  totalFoods: 597,
  missingValuePolicy:
    'Valores marcados como NA ou * na planilha oficial são preservados como null (exibidos como "—"); valores marcados como Tr são preservados como "Tr" (exibidos como "Traços"). Nenhum dado ausente é estimado ou preenchido artificialmente.',
} as const;
