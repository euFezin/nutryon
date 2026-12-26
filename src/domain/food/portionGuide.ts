import {
  resolveHouseholdMeasureProfile,
  type HouseholdMeasureInput,
  type MeasureProfileId,
} from '@/domain/food/householdMeasures';
import type { FoodUnit } from '@/domain/types';

export type GuideVisualCue =
  | 'palm'
  | 'fist'
  | 'cupped-hand'
  | 'thumb'
  | 'spoon'
  | 'ladle'
  | 'skimmer'
  | 'glass'
  | 'can'
  | 'scoop'
  | 'slice'
  | 'bowl'
  | 'unit';

export interface PortionGuideReference {
  id: string;
  cue: GuideVisualCue;
  title: string;
  amount: number;
  unit: FoodUnit;
  detail: string;
}

export interface CookingConversionNote {
  title: string;
  ratioText: string;
  tip: string;
}

export interface ContextualPortionGuide {
  profile: MeasureProfileId | 'supplement-empty';
  familyTitle: string;
  practicalTip: string;
  references: readonly PortionGuideReference[];
  cookingConversion: CookingConversionNote | null;
}

export interface UtensilReferenceItem {
  id: string;
  cue: GuideVisualCue;
  name: string;
  solidEstimate: string;
  liquidEstimate: string;
}

export const UNIVERSAL_UTENSIL_REFERENCES: readonly UtensilReferenceItem[] = [
  {
    id: 'tsp',
    cue: 'spoon',
    name: 'Colher de chá',
    solidEstimate: '4–5 g',
    liquidEstimate: '5 ml',
  },
  {
    id: 'dessert',
    cue: 'spoon',
    name: 'Colher de sobremesa',
    solidEstimate: '7–15 g',
    liquidEstimate: '10 ml',
  },
  {
    id: 'tbsp-level',
    cue: 'spoon',
    name: 'Colher de sopa (rasa)',
    solidEstimate: '10–15 g',
    liquidEstimate: '15 ml',
  },
  {
    id: 'tbsp-full',
    cue: 'spoon',
    name: 'Colher de sopa (cheia)',
    solidEstimate: '20–30 g',
    liquidEstimate: '15 ml',
  },
  {
    id: 'skimmer',
    cue: 'skimmer',
    name: 'Escumadeira média cheia',
    solidEstimate: '80–110 g',
    liquidEstimate: '—',
  },
  {
    id: 'ladle',
    cue: 'ladle',
    name: 'Concha média cheia',
    solidEstimate: '120–140 g',
    liquidEstimate: '130 ml',
  },
  {
    id: 'american-glass',
    cue: 'glass',
    name: 'Copo americano (Lagoinha)',
    solidEstimate: '—',
    liquidEstimate: '190 ml',
  },
  {
    id: 'requeijao-cup',
    cue: 'glass',
    name: 'Copo de requeijão / Xícara',
    solidEstimate: '—',
    liquidEstimate: '240–250 ml',
  },
  {
    id: 'scoop',
    cue: 'scoop',
    name: 'Scoop padrão (raso)',
    solidEstimate: '30 g',
    liquidEstimate: '—',
  },
] as const;

const CONVERSION_GRAINS: CookingConversionNote = {
  title: 'Cru ↔ Cozido (Grãos)',
  ratioText: '100 g cozido ≈ 40 g cru',
  tip: 'Arroz e grãos absorvem ~2,5× de água na cocção. Se pesou cru, use o item cru ou multiplique por 2,5.',
};

const CONVERSION_BEANS: CookingConversionNote = {
  title: 'Cru ↔ Cozido (Leguminosas)',
  ratioText: '100 g cozido (c/ caldo) ≈ 35–40 g cru',
  tip: 'Feijão, lentilha e grão-de-bico aumentam ~2,5× a 3× de peso após demolho e cozimento.',
};

const CONVERSION_PASTA: CookingConversionNote = {
  title: 'Cru ↔ Cozido (Massas)',
  ratioText: '100 g cozido ≈ 45 g cru',
  tip: 'Massas secas pouco mais que dobram de peso (~2,2×) depois de cozidas al dente.',
};

const CONVERSION_MEAT: CookingConversionNote = {
  title: 'Cru ↔ Pronto (Carnes e Aves)',
  ratioText: '100 g grelhado ≈ 130–140 g cru',
  tip: 'Carnes, frango e peixes perdem ~25–30% de água ao grelhar ou assar. Pese sempre no mesmo estado do item escolhido.',
};

const CONVERSION_TUBER: CookingConversionNote = {
  title: 'Preparo (Tubérculos e Legumes)',
  ratioText: 'Cozido ≈ 95% do cru · Assado/Air Fryer ≈ 75–80%',
  tip: 'Batata e mandioca assadas ou na air fryer concentram calorias por perderem água.',
};

type GuideSpec = Omit<ContextualPortionGuide, 'profile'>;

const GUIDE_BY_PROFILE: Partial<Record<MeasureProfileId | 'supplement-empty', GuideSpec>> = {
  'meat-fish': {
    familyTitle: 'Carnes, aves e peixes',
    practicalTip: 'Considere apenas a palma da mão (sem contar os dedos) na espessura de um baralho.',
    cookingConversion: CONVERSION_MEAT,
    references: [
      {
        id: 'palm-sm',
        cue: 'palm',
        title: 'Palma pequena / fina',
        amount: 90,
        unit: 'g',
        detail: 'Filé mais fino ou menor que a palma (~90 g).',
      },
      {
        id: 'palm-md',
        cue: 'palm',
        title: 'Palma da mão',
        amount: 120,
        unit: 'g',
        detail: 'Bife, filé ou posta média da largura da palma (~120 g).',
      },
      {
        id: 'palm-lg',
        cue: 'palm',
        title: 'Palma cheia / alta',
        amount: 170,
        unit: 'g',
        detail: 'Corte mais espesso ou filé grande de peito (~170 g).',
      },
    ],
  },
  'shredded-meat': {
    familyTitle: 'Carnes desfiadas, moídas ou em conserva',
    practicalTip: '1 lata de atum drenada tem cerca de 115–120 g (equivalente a 1 concha média).',
    cookingConversion: CONVERSION_MEAT,
    references: [
      {
        id: 'shred-tbsp',
        cue: 'spoon',
        title: '1 colher de sopa cheia',
        amount: 25,
        unit: 'g',
        detail: 'Boa para completar tapiocas, sanduíches ou omeletes.',
      },
      {
        id: 'shred-3tbsp',
        cue: 'spoon',
        title: '3 colheres de sopa cheias',
        amount: 75,
        unit: 'g',
        detail: 'Porção leve de proteína no almoço ou jantar.',
      },
      {
        id: 'shred-ladle',
        cue: 'ladle',
        title: '1 concha média / 1 lata drenada',
        amount: 120,
        unit: 'g',
        detail: 'Equivale a 1 bife médio ou 1 lata padrão escorrida.',
      },
    ],
  },
  'burger-patty': {
    familyTitle: 'Hambúrguer (disco) e almôndegas',
    practicalTip: 'Hambúrguer industrial fino pesa ~56 g; artesanal de hamburgueria varia de 130 a 180 g.',
    cookingConversion: CONVERSION_MEAT,
    references: [
      {
        id: 'patty-sm',
        cue: 'unit',
        title: '1 disco fino congelado',
        amount: 56,
        unit: 'g',
        detail: 'Padrão de caixinha tradicional (~56 g).',
      },
      {
        id: 'patty-md',
        cue: 'palm',
        title: '1 disco médio caseiro',
        amount: 90,
        unit: 'g',
        detail: 'Tamanho intermediário (~90 g pronto).',
      },
      {
        id: 'patty-lg',
        cue: 'palm',
        title: '1 disco artesanal alto',
        amount: 150,
        unit: 'g',
        detail: 'Estilo smash duplo ou burger alto (~150 g).',
      },
    ],
  },
  'sausage-frank': {
    familyTitle: 'Salsichas e linguiças',
    practicalTip: '1 salsicha padrão ou 1 gomo médio de linguiça pesa em torno de 50 g.',
    cookingConversion: null,
    references: [
      {
        id: 'saus-1',
        cue: 'unit',
        title: '1 unidade / gomo médio',
        amount: 50,
        unit: 'g',
        detail: 'Equivale a 1 salsicha hot dog ou 1 gomo de toscana.',
      },
      {
        id: 'saus-2',
        cue: 'unit',
        title: '2 unidades / gomos',
        amount: 100,
        unit: 'g',
        detail: 'Porção individual comum em refeições ou churrasco.',
      },
      {
        id: 'saus-3',
        cue: 'unit',
        title: '3 unidades / gomos',
        amount: 150,
        unit: 'g',
        detail: 'Porção reforçada (~150 g).',
      },
    ],
  },
  'nuggets-bite': {
    familyTitle: 'Empanados, camarão e porções em unidades',
    practicalTip: 'Conte por unidades: cada nugget ou camarão grande cozido pesa ~16–20 g.',
    cookingConversion: null,
    references: [
      {
        id: 'bite-4',
        cue: 'cupped-hand',
        title: '4 unidades / mão em concha',
        amount: 70,
        unit: 'g',
        detail: 'Porção leve ou acompanhamento (~70 g).',
      },
      {
        id: 'bite-6',
        cue: 'bowl',
        title: '6 unidades padrão',
        amount: 110,
        unit: 'g',
        detail: 'Porção individual clássica (~110 g).',
      },
      {
        id: 'bite-10',
        cue: 'bowl',
        title: '10 unidades / porção cheia',
        amount: 180,
        unit: 'g',
        detail: 'Porção principal ou compartilhada (~180 g).',
      },
    ],
  },
  'rice-puree': {
    familyTitle: 'Arroz, grãos cozidos e purês',
    practicalTip: '1 punho fechado equivale a ~1 escumadeira média cheia (~110 g) ou 4 colheres de sopa.',
    cookingConversion: CONVERSION_GRAINS,
    references: [
      {
        id: 'rice-tbsp',
        cue: 'spoon',
        title: '1 colher de sopa cheia',
        amount: 25,
        unit: 'g',
        detail: 'Colher bem servida (com montinho suave).',
      },
      {
        id: 'rice-serv',
        cue: 'skimmer',
        title: '1 colher de servir / 2 col. sopa',
        amount: 45,
        unit: 'g',
        detail: 'Colher grande de arroz rasa (~45 g).',
      },
      {
        id: 'rice-fist',
        cue: 'fist',
        title: 'Punho fechado / 1 escumadeira',
        amount: 110,
        unit: 'g',
        detail: 'Equivale a ~1/4 do prato padrão (~110 g).',
      },
    ],
  },
  'beans-broth': {
    familyTitle: 'Feijão, leguminosas e sopas',
    practicalTip: 'Concha rasa traz mais grãos e menos caldo (~85 g); concha cheia padrão soma ~130 g.',
    cookingConversion: CONVERSION_BEANS,
    references: [
      {
        id: 'bean-sm',
        cue: 'ladle',
        title: '1 concha rasa',
        amount: 85,
        unit: 'g',
        detail: 'Aproximadamente 3 colheres de sopa de grãos + caldo.',
      },
      {
        id: 'bean-md',
        cue: 'ladle',
        title: '1 concha média cheia',
        amount: 130,
        unit: 'g',
        detail: 'Medida clássica do prato brasileiro (~130 g).',
      },
      {
        id: 'bean-lg',
        cue: 'bowl',
        title: '1 concha grande / cumbuca P',
        amount: 180,
        unit: 'g',
        detail: 'Porção generosa de feijão ou tigela pequena de sopa.',
      },
    ],
  },
  pasta: {
    familyTitle: 'Massas e macarrão',
    practicalTip: '1 pegador padrão de massa cozida equivale ao volume de 1 punho fechado (~100 g).',
    cookingConversion: CONVERSION_PASTA,
    references: [
      {
        id: 'pasta-fist',
        cue: 'fist',
        title: 'Punho fechado / 1 pegador',
        amount: 100,
        unit: 'g',
        detail: 'Porção de acompanhamento (~100 g cozido).',
      },
      {
        id: 'pasta-skim',
        cue: 'skimmer',
        title: '1 escumadeira cheia',
        amount: 140,
        unit: 'g',
        detail: 'Equivale a ~1,5 punho fechado (~140 g).',
      },
      {
        id: 'pasta-plate',
        cue: 'bowl',
        title: '1 prato raso (prato único)',
        amount: 220,
        unit: 'g',
        detail: 'Porção completa de restaurante (~220 g).',
      },
    ],
  },
  oil: {
    familyTitle: 'Óleos e azeites',
    practicalTip: 'Um fio generoso na frigideira ou salada costuma equivaler a ~1 colher de sobremesa (7 g).',
    cookingConversion: null,
    references: [
      {
        id: 'oil-tsp',
        cue: 'spoon',
        title: '1 colher de chá (fio leve)',
        amount: 4,
        unit: 'g',
        detail: 'Apenas para untar a frigideira (~36 kcal).',
      },
      {
        id: 'oil-des',
        cue: 'spoon',
        title: '1 colher de sobremesa',
        amount: 7,
        unit: 'g',
        detail: 'Fio médio sobre a salada ou refogado (~63 kcal).',
      },
      {
        id: 'oil-tbsp',
        cue: 'thumb',
        title: '1 colher de sopa (ponta do polegar)',
        amount: 10,
        unit: 'g',
        detail: 'Colher cheia de azeite ou óleo (~90 kcal).',
      },
    ],
  },
  'dense-spread': {
    familyTitle: 'Pastas, cremes, manteigas e requeijão',
    practicalTip: 'A ponta do polegar (da última dobra até a ponta) equivale a ~1 colher de sobremesa (15 g).',
    cookingConversion: null,
    references: [
      {
        id: 'spr-tsp',
        cue: 'spoon',
        title: '1 colher de chá cheia (camada fina)',
        amount: 8,
        unit: 'g',
        detail: 'Camada leve em 1 fatia de pão ou torrada.',
      },
      {
        id: 'spr-thumb',
        cue: 'thumb',
        title: 'Ponta do polegar / 1 c. sobremesa',
        amount: 15,
        unit: 'g',
        detail: 'Medida padrão de pasta de amendoim ou requeijão.',
      },
      {
        id: 'spr-tbsp',
        cue: 'spoon',
        title: '1 colher de sopa cheia',
        amount: 28,
        unit: 'g',
        detail: 'Colher generosa com montinho (~28 g).',
      },
    ],
  },
  'whey-scoop': {
    familyTitle: 'Suplementos em pó (Scoop)',
    practicalTip: 'Scoop raso sem compactar ≈ 30 g; scoop cheio/abaulado pode chegar a 35–40 g.',
    cookingConversion: null,
    references: [
      {
        id: 'whey-half',
        cue: 'scoop',
        title: '1/2 scoop (ou 1 c. sopa cheia)',
        amount: 15,
        unit: 'g',
        detail: 'Dose leve para misturar em iogurte ou mingau.',
      },
      {
        id: 'whey-1',
        cue: 'scoop',
        title: '1 scoop padrão (raso)',
        amount: 30,
        unit: 'g',
        detail: 'Dose de referência na maioria dos rótulos (30 g).',
      },
      {
        id: 'whey-15',
        cue: 'scoop',
        title: '1,5 scoop (dose reforçada)',
        amount: 45,
        unit: 'g',
        detail: 'Equivale a ~3 colheres de sopa bem cheias.',
      },
    ],
  },
  'creatine-micro': {
    familyTitle: 'Suplementos concentrados (Creatina / Aminoácidos)',
    practicalTip: 'O mini dosador de creatina equivale a ~3 g; 1 colher de chá rasa tem ~5 g.',
    cookingConversion: null,
    references: [
      {
        id: 'cr-1',
        cue: 'scoop',
        title: '1 dosador padrão',
        amount: 3,
        unit: 'g',
        detail: 'Dose mínima diária mais comum (3 g).',
      },
      {
        id: 'cr-tsp',
        cue: 'spoon',
        title: '1 colher de chá rasa',
        amount: 5,
        unit: 'g',
        detail: 'Dose cheia diária de creatina ou glutamina (5 g).',
      },
      {
        id: 'cr-2',
        cue: 'scoop',
        title: '2 dosadores',
        amount: 6,
        unit: 'g',
        detail: 'Equivale a 2 mini scoops rasos (6 g).',
      },
    ],
  },
  'nuts-seeds': {
    familyTitle: 'Oleaginosas, castanhas e sementes',
    practicalTip: '1 punhado pequeno (mão em concha rasa) equivale a ~30 g — ótimo controle calórico.',
    cookingConversion: null,
    references: [
      {
        id: 'nuts-tbsp',
        cue: 'spoon',
        title: '1 colher de sopa cheia',
        amount: 15,
        unit: 'g',
        detail: 'Cerca de 10 amendoins ou 5–6 castanhas de caju.',
      },
      {
        id: 'nuts-hand',
        cue: 'cupped-hand',
        title: '1 punhado (mão em concha)',
        amount: 30,
        unit: 'g',
        detail: 'Porção diária recomendada (~180 kcal).',
      },
      {
        id: 'nuts-half',
        cue: 'bowl',
        title: '1/2 xícara de chá',
        amount: 65,
        unit: 'g',
        detail: 'Porção grande de petisco (~2 punhados cheios).',
      },
    ],
  },
  'small-fruit': {
    familyTitle: 'Frutas pequenas e frutas secas',
    practicalTip: 'Use a mão em concha ou xícara: 10 morangos ou ~15 uvas pesam cerca de 100 g.',
    cookingConversion: null,
    references: [
      {
        id: 'sf-5',
        cue: 'cupped-hand',
        title: '5 unidades / 1/2 punhado',
        amount: 50,
        unit: 'g',
        detail: 'Ex.: 5 morangos médios ou ~8 uvas.',
      },
      {
        id: 'sf-10',
        cue: 'cupped-hand',
        title: '1 punhado cheio (~10 un)',
        amount: 100,
        unit: 'g',
        detail: 'Porção individual clássica na mão em concha.',
      },
      {
        id: 'sf-cup',
        cue: 'bowl',
        title: '1 xícara cheia',
        amount: 150,
        unit: 'g',
        detail: 'Tigela pequena de morangos, uvas ou frutas vermelhas.',
      },
    ],
  },
  'medium-small-fruit': {
    familyTitle: 'Frutas pequeno-médias (Kiwi, Ameixa, Tangerina)',
    practicalTip: 'Desconsidere cascas grossas ou caroços grandes ao estimar o peso comestível.',
    cookingConversion: null,
    references: [
      {
        id: 'mf-sm',
        cue: 'unit',
        title: '1 unidade pequena',
        amount: 55,
        unit: 'g',
        detail: 'Ex.: 1 ameixa pequena ou 1 limão tahiti.',
      },
      {
        id: 'mf-md',
        cue: 'unit',
        title: '1 unidade média',
        amount: 75,
        unit: 'g',
        detail: 'Ex.: 1 kiwi médio ou 1 mexerica pequena descascada.',
      },
      {
        id: 'mf-2',
        cue: 'fist',
        title: '2 unidades médias',
        amount: 150,
        unit: 'g',
        detail: 'Porção equivalente ao volume de 1 punho fechado.',
      },
    ],
  },
  'common-fruit': {
    familyTitle: 'Frutas inteiras (Banana, Maçã, Pera, Laranja)',
    practicalTip: '1 fruta média inteira tem o tamanho aproximado de 1 punho fechado (~130 g).',
    cookingConversion: null,
    references: [
      {
        id: 'fr-sm',
        cue: 'unit',
        title: '1 unidade pequena',
        amount: 70,
        unit: 'g',
        detail: 'Ex.: 1 banana prata pequena sem casca (~70 g).',
      },
      {
        id: 'fr-md',
        cue: 'fist',
        title: '1 unidade média (punho fechado)',
        amount: 130,
        unit: 'g',
        detail: 'Ex.: 1 maçã, pera ou banana nanica média.',
      },
      {
        id: 'fr-lg',
        cue: 'fist',
        title: '1 unidade grande',
        amount: 180,
        unit: 'g',
        detail: 'Ex.: 1 laranja grande, manga média ou maçã grande.',
      },
    ],
  },
  'vegetable-tuber': {
    familyTitle: 'Legumes, raízes e tubérculos',
    practicalTip: '1 batata média ou 1 escumadeira de legumes cozidos equivale a ~80–110 g.',
    cookingConversion: CONVERSION_TUBER,
    references: [
      {
        id: 'veg-tbsp',
        cue: 'spoon',
        title: '1 colher de sopa cheia',
        amount: 30,
        unit: 'g',
        detail: 'Legumes picados ou cubos cozidos.',
      },
      {
        id: 'veg-skim',
        cue: 'skimmer',
        title: '1 escumadeira média',
        amount: 80,
        unit: 'g',
        detail: 'Equivale a ~3 colheres de sopa ou 4 rodelas médias.',
      },
      {
        id: 'veg-fist',
        cue: 'fist',
        title: 'Punho fechado / 1 unidade média',
        amount: 110,
        unit: 'g',
        detail: 'Ex.: 1 batata inglesa/doce média ou 1 pedaço de mandioca.',
      },
    ],
  },
  'can-bottle-drink': {
    familyTitle: 'Bebidas em lata ou garrafa',
    practicalTip: 'Latas padrão no Brasil têm 350 ml; latinhas sleek/mini têm 269 ml.',
    cookingConversion: null,
    references: [
      {
        id: 'can-glass',
        cue: 'glass',
        title: '1 copo padrão',
        amount: 200,
        unit: 'ml',
        detail: 'Copo comum (ou ~1 copo americano cheio).',
      },
      {
        id: 'can-mini',
        cue: 'can',
        title: '1 latinha mini',
        amount: 269,
        unit: 'ml',
        detail: 'Lata fina de cerveja ou refrigerante (269 ml).',
      },
      {
        id: 'can-std',
        cue: 'can',
        title: '1 lata padrão',
        amount: 350,
        unit: 'ml',
        detail: 'Lata tradicional de refrigerante/cerveja (350 ml).',
      },
    ],
  },
  'liquid-coffee-tea': {
    familyTitle: 'Café, chá e infusões',
    practicalTip: 'Xícara pequena de café tem ~50 ml; copo americano ~190 ml; caneca padrão ~250 ml.',
    cookingConversion: null,
    references: [
      {
        id: 'cof-cup',
        cue: 'glass',
        title: '1 xícara de café (cafezinho)',
        amount: 50,
        unit: 'ml',
        detail: 'Expresso ou cafezinho coado curto (50 ml).',
      },
      {
        id: 'cof-am',
        cue: 'glass',
        title: '1 copo americano',
        amount: 190,
        unit: 'ml',
        detail: 'Copo lagoinha padrão de padaria (190 ml).',
      },
      {
        id: 'cof-mug',
        cue: 'glass',
        title: '1 caneca padrão',
        amount: 250,
        unit: 'ml',
        detail: 'Caneca média de café com leite ou chá (250 ml).',
      },
    ],
  },
  'rtd-dairy-drink': {
    familyTitle: 'Bebidas prontas (Caixinha / Garrafinha)',
    practicalTip: 'Caixinhas individuais costumam ter 200 ml e bebidas proteicas (ex.: YoPRO) têm 250 ml.',
    cookingConversion: null,
    references: [
      {
        id: 'rtd-200',
        cue: 'can',
        title: '1 caixinha individual',
        amount: 200,
        unit: 'ml',
        detail: 'Achocolatado ou bebida láctea padrão (200 ml).',
      },
      {
        id: 'rtd-250',
        cue: 'can',
        title: '1 garrafinha proteica',
        amount: 250,
        unit: 'ml',
        detail: 'Padrão de iogurte/shake proteico pronto (250 ml).',
      },
      {
        id: 'rtd-300',
        cue: 'glass',
        title: '1 copo grande',
        amount: 300,
        unit: 'ml',
        detail: 'Copo alto cheio (300 ml).',
      },
    ],
  },
  'liquid-default': {
    familyTitle: 'Sucos, leite, vitaminas e bebidas',
    practicalTip: 'Copo americano = 190 ml · Copo de requeijão/xícara = 240–250 ml · Caneca = 300 ml.',
    cookingConversion: null,
    references: [
      {
        id: 'liq-190',
        cue: 'glass',
        title: '1 copo americano',
        amount: 190,
        unit: 'ml',
        detail: 'Copo tradicional de vidro até a borda (~190 ml).',
      },
      {
        id: 'liq-240',
        cue: 'glass',
        title: '1 xícara / copo de requeijão',
        amount: 240,
        unit: 'ml',
        detail: 'Medida doméstica mais usada em casa (~240 ml).',
      },
      {
        id: 'liq-300',
        cue: 'glass',
        title: '1 caneca / copo alto',
        amount: 300,
        unit: 'ml',
        detail: 'Copo grande de suco ou vitamina (~300 ml).',
      },
    ],
  },
  'sliced-bread': {
    familyTitle: 'Pães de forma e torradas',
    practicalTip: 'A maioria dos pacotes de pão de forma brasileiro traz fatias de 25 g (2 fatias = 50 g).',
    cookingConversion: null,
    references: [
      {
        id: 'br-thin',
        cue: 'slice',
        title: '1 fatia fina / torrada',
        amount: 20,
        unit: 'g',
        detail: 'Fatia leve ou 2 torradinhas pequenas (~20 g).',
      },
      {
        id: 'br-std',
        cue: 'slice',
        title: '1 fatia padrão',
        amount: 25,
        unit: 'g',
        detail: 'Fatia tradicional de pão de forma (~25 g).',
      },
      {
        id: 'br-2',
        cue: 'slice',
        title: '2 fatias (1 sanduíche)',
        amount: 50,
        unit: 'g',
        detail: 'Porção padrão da tabela nutricional (50 g).',
      },
    ],
  },
  pizza: {
    familyTitle: 'Pizzas',
    practicalTip: 'Em pizza grande de 8 fatias, cada fatia média pesa entre 100 e 120 g (recheadas chegam a 145 g).',
    cookingConversion: null,
    references: [
      {
        id: 'piz-sm',
        cue: 'slice',
        title: '1 fatia pequena / massa fina',
        amount: 80,
        unit: 'g',
        detail: 'Pizza broto/média ou massa bem fina (~80 g).',
      },
      {
        id: 'piz-md',
        cue: 'slice',
        title: '1 fatia média (1/8 grande)',
        amount: 110,
        unit: 'g',
        detail: 'Fatia tradicional de pizzaria (~110 g).',
      },
      {
        id: 'piz-lg',
        cue: 'slice',
        title: '1 fatia grande / borda recheada',
        amount: 145,
        unit: 'g',
        detail: 'Fatia bem recheada ou com catupiry na borda (~145 g).',
      },
    ],
  },
  'chocolate-bar': {
    familyTitle: 'Chocolates em barra',
    practicalTip: 'A porção padrão nos rótulos brasileiros é de 25 g (equivalente a 1 fileira ou ~4 quadradinhos).',
    cookingConversion: null,
    references: [
      {
        id: 'cho-25',
        cue: 'slice',
        title: '1 fileira (4 quadradinhos)',
        amount: 25,
        unit: 'g',
        detail: 'Porção de referência de rótulo (~130 kcal).',
      },
      {
        id: 'cho-45',
        cue: 'slice',
        title: '1/2 barra padrão',
        amount: 45,
        unit: 'g',
        detail: 'Metade de uma barra atual de 80–90 g.',
      },
      {
        id: 'cho-90',
        cue: 'unit',
        title: '1 barra inteira',
        amount: 90,
        unit: 'g',
        detail: 'Barra tradicional completa (~80–90 g).',
      },
    ],
  },
  'acai-icecream': {
    familyTitle: 'Açaí e sorvetes',
    practicalTip: '1 bola padrão de sorvete pesa ~60–100 g; copo médio de açaí (300 ml) pesa ~250 g.',
    cookingConversion: null,
    references: [
      {
        id: 'acai-100',
        cue: 'bowl',
        title: '1 bola cheia / copo P',
        amount: 100,
        unit: 'g',
        detail: 'Porção individual pequena (~100 g).',
      },
      {
        id: 'acai-250',
        cue: 'bowl',
        title: '1 tigela / copo médio',
        amount: 250,
        unit: 'g',
        detail: 'Copo de 300 ml de açaí (~250 g).',
      },
      {
        id: 'acai-400',
        cue: 'bowl',
        title: '1 tigela grande (500 ml)',
        amount: 400,
        unit: 'g',
        detail: 'Copo grande ou tigela completa (~400 g).',
      },
    ],
  },
};

function buildFallbackGuide(
  profile: MeasureProfileId | 'supplement-empty',
  unit: FoodUnit,
): ContextualPortionGuide {
  if (unit === 'ml') {
    return {
      profile,
      ...GUIDE_BY_PROFILE['liquid-default']!,
    };
  }
  return {
    profile,
    familyTitle: 'Referências visuais com a mão',
    practicalTip: 'Use sua própria mão como referência rápida quando estiver sem balança por perto.',
    cookingConversion: null,
    references: [
      {
        id: 'gen-palm',
        cue: 'palm',
        title: 'Palma da mão',
        amount: 120,
        unit: 'g',
        detail: 'Bife, filé ou porção média de proteína (~120 g).',
      },
      {
        id: 'gen-fist',
        cue: 'fist',
        title: 'Punho fechado',
        amount: 110,
        unit: 'g',
        detail: '1 xícara ou escumadeira de arroz, massa ou legumes (~110 g).',
      },
      {
        id: 'gen-thumb',
        cue: 'thumb',
        title: 'Ponta do polegar',
        amount: 15,
        unit: 'g',
        detail: '1 colher de sobremesa/sopa de pastas, azeite ou queijos (~15 g).',
      },
    ],
  };
}

/**
 * Gera um Guia de Medição contextual adaptado à família do alimento selecionado,
 * usando exatamente o mesmo motor de classificação de `suggestHouseholdMeasures`.
 */
export function resolvePortionGuide(food: HouseholdMeasureInput): ContextualPortionGuide {
  const profile = resolveHouseholdMeasureProfile(food);
  const direct = GUIDE_BY_PROFILE[profile];
  if (direct) {
    return { profile, ...direct };
  }

  // Reaproveita guias próximos para famílias irmãs
  if (profile === 'wine-distilled' || profile === 'fermented-mini-drink') {
    return { profile, ...GUIDE_BY_PROFILE['rtd-dairy-drink']! };
  }
  if (profile === 'french-bread' || profile === 'bread' || profile === 'cheese-bread' || profile === 'cake' || profile === 'pie') {
    return { profile, ...GUIDE_BY_PROFILE['sliced-bread']! };
  }
  if (profile === 'sauce-condiment' || profile === 'creamy-grated-cheese') {
    return { profile, ...GUIDE_BY_PROFILE['dense-spread']! };
  }
  if (profile === 'light-powder' || profile === 'sugar-cocoa' || profile === 'granola-cereal' || profile === 'farofa' || profile === 'seasoning-herb') {
    return {
      profile,
      familyTitle: 'Pós, grãos secos e farinhas',
      practicalTip: 'Colher de sopa rasa vs cheia pode dobrar o peso — prefira nivelar quando buscar precisão.',
      cookingConversion: null,
      references: [
        {
          id: 'pow-tsp',
          cue: 'spoon',
          title: '1 colher de sobremesa',
          amount: 6,
          unit: 'g',
          detail: 'Aveia, chia, linhaça ou farinha leve (~6 g).',
        },
        {
          id: 'pow-tbsp',
          cue: 'spoon',
          title: '1 colher de sopa cheia',
          amount: 12,
          unit: 'g',
          detail: 'Medida clássica para aveia, achocolatado ou açúcar (~10–12 g).',
        },
        {
          id: 'pow-2tbsp',
          cue: 'cupped-hand',
          title: '2 a 3 colheres de sopa',
          amount: 30,
          unit: 'g',
          detail: 'Porção padrão de granola, farofa ou aveia (~30 g).',
        },
      ],
    };
  }
  if (profile === 'chips-popcorn' || profile === 'biscuit' || profile === 'protein-cereal-bar' || profile === 'candy-bonbon') {
    return {
      profile,
      familyTitle: 'Snacks, biscoitos, barras e doces',
      practicalTip: 'Confira sempre a porção individual da embalagem; 1 mão em concha rasa ≈ 25–30 g de snacks.',
      cookingConversion: null,
      references: [
        {
          id: 'snk-sm',
          cue: 'cupped-hand',
          title: '1 punhado leve / 3–4 biscoitos',
          amount: 25,
          unit: 'g',
          detail: 'Porção controlada de snack ou biscoito (~25 g).',
        },
        {
          id: 'snk-md',
          cue: 'unit',
          title: '1 pacote individual / 1 barra',
          amount: 45,
          unit: 'g',
          detail: 'Equivale a 1 barra de proteína ou pacote individual (~45 g).',
        },
        {
          id: 'snk-lg',
          cue: 'bowl',
          title: '1 tigela média',
          amount: 75,
          unit: 'g',
          detail: 'Porção maior de pipoca ou chips (~75 g).',
        },
      ],
    };
  }
  if (profile === 'sandwich-burger' || profile === 'savory-snack' || profile === 'ready-dish' || profile === 'pudding-dessert') {
    return {
      profile,
      familyTitle: 'Lanches, salgados e pratos prontos',
      practicalTip: 'Salgados de lanchonete variam bastante: mini (~30 g), padrão (~95 g) e grande (~140 g).',
      cookingConversion: null,
      references: [
        {
          id: 'meal-sm',
          cue: 'fist',
          title: '1 salgado / porção pequena',
          amount: 95,
          unit: 'g',
          detail: 'Coxinha, esfiha ou pastel médio (~95 g).',
        },
        {
          id: 'meal-md',
          cue: 'bowl',
          title: '1 lanche / prato médio',
          amount: 190,
          unit: 'g',
          detail: 'Sanduíche padrão ou porção média (~190 g).',
        },
        {
          id: 'meal-lg',
          cue: 'bowl',
          title: '1 prato cheio / lanche grande',
          amount: 280,
          unit: 'g',
          detail: 'Prato completo ou burger grande (~280 g).',
        },
      ],
    };
  }

  const isLiquid =
    profile === 'liquid-coffee-tea' ||
    profile === 'can-bottle-drink' ||
    profile === 'rtd-dairy-drink' ||
    profile === 'liquid-default';

  return buildFallbackGuide(profile, isLiquid ? 'ml' : 'g');
}
