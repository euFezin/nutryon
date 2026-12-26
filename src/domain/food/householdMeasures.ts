import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import type { FoodSource, FoodUnit } from '@/domain/types';

export interface HouseholdMeasureOption {
  id: string;
  label: string;
  amount: number;
  unit: FoodUnit;
}

export interface HouseholdMeasureInput {
  id?: string;
  name: string;
  category?: string | null;
  source?: FoodSource;
  unit?: FoodUnit | null;
  preparation?: string | null;
}

export type MeasureProfileId =
  | 'liquid-coffee-tea'
  | 'wine-distilled'
  | 'can-bottle-drink'
  | 'rtd-dairy-drink'
  | 'fermented-mini-drink'
  | 'liquid-default'
  | 'oil'
  | 'dense-spread'
  | 'sauce-condiment'
  | 'seasoning-herb'
  | 'sugar-cocoa'
  | 'creatine-micro'
  | 'whey-scoop'
  | 'light-powder'
  | 'granola-cereal'
  | 'farofa'
  | 'protein-cereal-bar'
  | 'chocolate-bar'
  | 'candy-bonbon'
  | 'pudding-dessert'
  | 'acai-icecream'
  | 'popsicle'
  | 'nuts-seeds'
  | 'chips-popcorn'
  | 'egg'
  | 'cheese-bread'
  | 'french-bread'
  | 'sliced-bread'
  | 'bread'
  | 'cake'
  | 'biscuit'
  | 'pie'
  | 'pizza'
  | 'sandwich-burger'
  | 'savory-snack'
  | 'yogurt'
  | 'cold-cuts'
  | 'creamy-grated-cheese'
  | 'cheese'
  | 'pasta'
  | 'rice-puree'
  | 'beans-broth'
  | 'ready-dish'
  | 'sausage-frank'
  | 'burger-patty'
  | 'nuggets-bite'
  | 'shredded-meat'
  | 'meat-fish'
  | 'large-fruit'
  | 'small-fruit'
  | 'medium-small-fruit'
  | 'common-fruit'
  | 'leafy-greens'
  | 'vegetable-tuber'
  | 'generic';

function isLegacySupplementFood(food: HouseholdMeasureInput): boolean {
  return food.source === 'supplement' || Boolean(food.id && food.id.startsWith('supp-'));
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const RAW_REGEX = /\bcru[ao]?s?\b/;

/**
 * Identifica se o alimento está em estado cru (útil para avisar que o peso após preparo varia).
 */
export function isRawFoodItem(food: HouseholdMeasureInput): boolean {
  if (food.preparation && RAW_REGEX.test(normalize(food.preparation))) {
    return true;
  }
  return RAW_REGEX.test(normalize(food.name));
}

/**
 * Remove cláusulas secundárias de preparo, negação e sabor (ex.: "c/ óleo", "s/ açúcar",
 * "em óleo", "sabor queijo") para que nunca sequestrem o perfil real do alimento.
 */
function stripSecondaryClauses(name: string): string {
  return name
    .replace(/\([^)]*\)/g, ' ')
    .replace(
      /\b[cs]\s*\/\s*(oleo(?:\s+de\s+\w+)?|azeite(?:\s+de\s+\w+)?|acucar|sal|manteiga|margarina|gordura|casca|pele|osso|molho(?:\s+de\s+\w+)?|leite(?:\s+\w+)?|cebola|alho)\b/g,
      ' ',
    )
    .replace(
      /\b(sem|com)\s+(oleo(?:\s+de\s+\w+)?|azeite(?:\s+de\s+\w+)?|acucar|sal|adicao\s+de\s+acucar|manteiga|margarina|gordura|casca|pele|osso)\b/g,
      ' ',
    )
    .replace(/\b(em\s+oleo|frit[oa]\s+em\s+oleo|preparad[oa]\s+(?:com|sem)\s+oleo)\b/g, ' ')
    .replace(/\bazeite\s+e\s+ervas\b/g, ' ')
    .replace(/\bsabor\s+.*$/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildOptions(
  unit: FoodUnit,
  entries: ReadonlyArray<[string, string, number]>,
): HouseholdMeasureOption[] {
  return entries.map(([id, label, amount]) => ({ id, label, amount, unit }));
}

// === Padrões de líquidos (unit === 'ml') ===
const COFFEE_TEA_REGEX = /\b(cafe|cha|mate|infusao|expresso|espresso|cappuccino|machiatto|macchiato|latte)\b/;
const WINE_DISTILLED_REGEX = /\b(vinho|espumante|champanhe|champagne|prosecco|sidra|sangria|licor|whisky|whiskey|vodka|gin|rum|cachaca|aguardente|tequila|conhaque)\b/;
const CAN_BOTTLE_DRINK_REGEX =
  /\b(refrigerante|coca[\s-]*cola|pepsi|fanta|guarana|sprite|schweppes|soda|tonica|h2oh|energetico|red bull|monster|reign|cerveja|chopp|isotonico|gatorade|powerade)\b/;
const FERMENTED_MINI_DRINK_REGEX = /\b(yakult|chamyto|leite fermentado|fermentado lacteo)\b/;
const RTD_DAIRY_DRINK_REGEX =
  /\b(yopro|yo pro|bebida lactea|bebida proteica|whey.*pronto|shake proteico|achocolatado liquido|achocolatado pronto|toddynho|nescau pronto|iogurte liquido|pirakids|piracanjuba whey|itambé pro|itambe pro|danone pro|verde campo|natural whey)\b/;

// === Padrões de sólidos (unit === 'g') ===
const CREATINE_MICRO_REGEX = /\b(creatina|glutamina|beta[\s-]*alanina|bcaa|taurina|arginina|cafeina em po|pre[\s-]*treino)\b/;
const WHEY_SCOOP_REGEX =
  /\b(whey|proteina\s+(isolada|concentrada|hidrolisada|vegana|de\s+ervilha|de\s+arroz|de\s+soja|em\s+po)|albumina|caseina|hipercalorico|massa\s+muscular|colageno|blend\s+proteico)\b/;
const PROTEIN_CEREAL_BAR_REGEX =
  /\b(barra\s+de\s+(proteina|cereal|cereais|frutas|nuts|castanha|sementes)|barrinha|cereais,\s*barra|protein\s+bar|cereal\s+bar|crisp\s+bar|bold\b|nutry|trio\s+barra)\b/;
const CHOCOLATE_BAR_REGEX =
  /\b(chocolate|bombom\s+tablete|kit\s*kat|kitkat|bis\b|snickers|twix|prestigio|chokito|talento|diamante negro|laka|alpino|milka|suflair|baton|charge|lollo|sensacao|galak|ouro branco|sonho de valsa|ferrero|kinder|cacau\s+\d+%)\b/;
const CANDY_BONBON_REGEX =
  /\b(bombom|trufa|brigadeiro|beijinho|cajuzinho|pacoca|pe[\s-]*de[\s-]*moleque|cocada|quindim|maria\s*mole|marmelada|goiabada|bananada|pessegada|doce\s+de\s+(abobora|banana|figo|mamao|cidra|batata|coco|caju)|bala\b|balas\b|pirulito|goma\b|marshmallow|suspiro|torrone|rapadura|alcacuz|chiclete|drops|mentos|fini|haribo|pacoquita)\b/;
const PUDDING_DESSERT_REGEX =
  /\b(pudim|mousse|flan|manjar|gelatina|pave|tiramisu|cheesecake|petit\s+gateau|brownie|churros|rabanada|sonho\b|panetone|chocotone|colomba|arroz\s+doce|curau|pamonha|canjica|sobremesa\s+lactea|chandelle|danette)\b/;
const ACAI_ICECREAM_REGEX =
  /\b(acai|sorvete|gelato|sundae|mcflurry|mccolosso|casquinha|milk\s*shake\s+massa|frozen\s+yogurt)\b/;
const POPSICLE_REGEX = /\b(picole|paleta\s+mexicana|magnum|eskimo|tablitos|cornetto|kibon\s+fruttare)\b/;
const NUTS_SEEDS_REGEX =
  /\b(amendoim|castanha|amendoa|amendoas|nozes|noz\b|pistache|avela|avelas|macadamia|pinhao|baru|semente\s+de\s+(girassol|abobora)|mix\s+de\s+(castanhas|nuts|oleaginosas))\b/;
const CHIPS_POPCORN_REGEX =
  /\b(pipoca|salgadinho|yokitos|chips|mcfritas|fries|batata\s+palha|batata\s+frita\s+palito|batata\s+palito|doritos|cheetos|ruffles|pringles|fandangos|torcida|baconzitos|cebolitos|stiksy|amendoim\s+japones|snack\s+de\s+(milho|trigo|arroz|batata)|extrusado|nachos|tortilla\s+chips)\b/;
const PIZZA_REGEX = /\bpizzas?\b/;
const SANDWICH_BURGER_REGEX =
  /\b(sanduiche|hot\s+pocket|big\s+mac|whopper|cheeseburger|hamburger|burger\b|chicken\s+jr|brabo\s+\w+|x[\s-]*burger|x[\s-]*burguer|x[\s-]*salada|x[\s-]*bacon|x[\s-]*egg|x[\s-]*tudo|x[\s-]*frango|mcchicken|mcfish|quarterao|cheddar\s+mcmelt|big\s+tasty|mcnifico|rodeio|stacker|clubhouse|beirute|bauru|misto\s+quente|cachorro[\s-]*quente|hot\s*dog|burrito|quesadilla|taco\s+recheado|wrap\s+de|shawarma|kebab|sub\s+de|girabox)\b/;
const SAVORY_SNACK_REGEX =
  /\b(coxinha(?!\s+da\s+asa)|pastel|pasteis|esfiha|esfirra|sfiha|kibe|minikibe|quibe|risole|risoles|enroladinho|bolinho\s+de\s+(bacalhau|carne|queijo|aipim|mandioca|arroz|feijoada)|bolovo|acaraje|croquete|fogazza|calzone|joelho|cigarrete|pao\s+de\s+batata|breadstick|biscoito\s+salgado\s+recheado)\b/;
const SAUCE_CONDIMENT_REGEX =
  /\b(ketchup|catchup|mostarda(?!.*folha)|shoyu|molho\s+ingles|barbecue|molho|vinagrete|pesto|tabasco|extrato\s+de\s+tomate|polpa\s+de\s+tomate|passata|cuxa|tucupi|chimichurri|tar[eê]|teriyaki|miss[oô])\b/;
const SEASONING_HERB_REGEX =
  /\b(sal\s*,?\s*(refinado|marinho|grosso|rosa|dietetico)|flor\s+de\s+sal|pimenta\s+do\s+reino|oregano|canela\s+em\s+po|curcuma|curry|acafrao|paprica|cominho|noz[\s-]*moscada|tempero|caldo\s+em\s+cubo|alho\s+em\s+po|cebola\s+em\s+po|fermento|bicarbonato|gengibre\s+em\s+po|colorau|baunilha,\s*extrato)\b/;
const GRANOLA_CEREAL_REGEX =
  /\b(granola|muesli|cereal\s+matinal|corn\s+flakes|sucrilhos|nessfit|nesfit\s+cereal|choco\s+krispis|froot\s+loops|snow\s+flakes|all[\s-]*bran|flocos\s+de\s+milho|flocos\s+de\s+arroz)\b/;
const FAROFA_REGEX = /\bfarofa\b/;
const READY_DISH_REGEX =
  /\b(feijoada|escondidinho|strogonoff|estrogonofe|baiao\s+de\s+dois|bobo\s+de|moqueca|vatapa|caruru|dobradinha|galinhada|paella|risoto|salpicao|maionese\s+de\s+batata|arroz\s+carreteiro|arroz\s+a\s+grega|tropeiro|tutu\s+de\s+feijao|virado\s+a\s+paulista|vaca\s+atolada|fricasse|parmegiana|barreado|manicoba|quibebe|sarapatel|tabule|tacaca|prato\s+pronto)\b/;

const OIL_HEAD_REGEX = /^(azeite|oleo|banha)\b/;
const DENSE_SPREAD_REGEX =
  /\b(requeijao|homus|hummus|babaganuche|babaganoush|pasta\s+de\s+(amendoim|alho|grao)|manteiga|margarina|tablete\s+culinario|maionese(?!\s+de\s+batata)|doce\s+de\s+leite|creme\s+de\s+ricota|cream\s+cheese|mel\b|melado|geleia|tahine|nutella|creme\s+de\s+avela|pat[eê]|catupiry|leite\s*,?\s*condensado|creme\s+de\s+leite|nata|chantily|chantilly)\b/;
const LIGHT_POWDER_REGEX =
  /\b(aveia|farinha|linhaca|chia|farelo|gergelim|cacau\s+em\s+po|cacau,\s*po|leite.*em\s+po|leite,\s*po|cafe.*po|capuccino.*po|cappuccino.*po|missoshiru.*po|refresco.*em\s+po|cha.*folha|amendoim.*po|psyllium|levedura|amido|fuba|polvilho|tapioca|goma\s+de\s+tapioca|proteina\s+texturizada)\b/;
const SUGAR_COCOA_REGEX =
  /\b(acucar|achocolatado|nescau|toddy|ovomatine|ovomaltine|mascavo|demerara|cristal|xilitol|eritritol|adocante\s+em\s+po|chocolate\s+em\s+po)\b/;
const RICE_PUREE_REGEX =
  /\b(arroz|pure|cuscuz|quinoa|polenta|mingau|bulgur|trigo\s+para\s+kibe|trigo\s+sarraceno|amaranto|cevada|painco|angu|pirao)\b/;
const BEANS_BROTH_REGEX =
  /\b(feijao|lentilha|grao[\s-]*de[\s-]*bico|ervilha|soja\s+cozida|sopa|caldo|canja|creme\s+de\s+(abobora|ervilha|legumes|mandioquinha|milho|cebola)|fava|tremo[cç]o)\b/;
const PASTA_REGEX =
  /\b(macarrao|espaguete|penne|talharim|fusilli|lasanha|nhoque|massa|ravioli|capeletti|canelone|yakisoba|lamen|miojo|rondelli|fetuccine|fettuccine|spaghetti|rigatoni|mac\s*[&'n]+\s*cheese)\b/;
const SAUSAGE_FRANK_REGEX = /\b(salsicha|linguica|ling[uü]ica|paio|chourico|calabresa|toscana)\b/;
const BURGER_PATTY_REGEX = /\b(hamburguer|almondega|kafta|polpetone)\b/;
const NUGGETS_BITE_REGEX =
  /\b(mcnuggets|nuggets|tekitos|empanadissimo|empanado|chicken\s+crispy|burger\s+bites|pop\s+fritas|hut\s+wings|coxinha\s+da\s+asa|meio\s+da\s+asa|asa\s+de\s+frango|drumet|tulipa|camarao|lula|polvo|marisco|mexilhao|ostra|coracao\s+de\s+frango|frango,\s*coracao|bacon|torresmo|salamitos|iscas?\s+empanadas)\b/;
const SHREDDED_MEAT_REGEX =
  /\b(desfiad[oa]|moid[oa]|cubos|picad[oa]|picadinho|iscas?|carne\s+seca|carne\s+de\s+panela|bolonhesa|atum.*lata|atum.*agua|atum.*conserva|sardinha.*lata|sardinha.*conserva|frango.*desfiado|ragu)\b/;
const MEAT_FISH_REGEX =
  /\b(frango|peito|coxa|coxxao|sobrecoxa|file|filezinho|sassami|supreme|mignoneto|bife|biffao|biffinho|posta|alcatra|patinho|mignon|picanha|contrafile|acem|coxao|musculo|maminha|fraldinha|costela|lombo|pernil|bisteca|suino|porco|carne|bovina|bovino|peixe|salmao|tilapia|merluza|bacalhau|atum|sardinha|pescada|figado|peru|chester|tender|pato|cordeiro|cupim|baco|lingua|rabo\s+salgado|pe\s+salgado|orelha\s+salgada)\b/;
const EGG_REGEX = /\b(ovo|ovos|omelete|clara\s+de\s+ovo|gema)\b/;
const CHEESE_BREAD_REGEX = /\bpao\s+de\s+queijo\b/;
const FRENCH_BREAD_REGEX = /\b(pao(?:,\s*trigo,)?\s+frances|pao\s+de\s+sal|cacetinho)\b/;
const SLICED_LOAF_BREAD_REGEX =
  /\b(pao\s+de\s+forma|pao(?:,\s*trigo,)?\s+integral|pao\s+de\s+centeio|pao\s+de\s+aveia|fatiad[oa]|torrada(?!\s*,?\s*salgad)|torradinha|cereale\s+toast|toast)\b/;
const BREAD_REGEX =
  /\b(pao|paes|bisnaguinha|baguete|brioche|ciabatta|croissant|wrap|pita|sirio|focaccia|panini|bagel|waffle|panqueca|crepioca)\b/;
const COLD_CUTS_REGEX =
  /\b(presunto|peito\s+de\s+peru|blanquet|salame|salaminho|mortadela|copa|lombo\s+canadense|apresuntado|levissimo|jamon|frios|roast\s+beef|pastrami|peito\s+de\s+frango\s+defumado)\b/;
const CREAMY_GRATED_CHEESE_REGEX =
  /\b(cottage|ricota(?!\s+fresca\s+fatia)|parmesao|ralado|fondue|queijo\s+cremoso|queijo\s+fundido|polenguinho)\b/;
const CHEESE_REGEX =
  /\b(queijo|mussarela|mucarela|prato|minas|cheddar|provolone|gorgonzola|gouda|brie|emmental|gruyere|coalho|b[uú]fala|canastra|reino)\b/;
const LARGE_SLICED_FRUIT_REGEX = /\b(mamao|melancia|melao|abacaxi|jaca)\b/;
const SMALL_FRUIT_REGEX =
  /\b(morango|uva\b|uvas\b|uva\s+passa|acerola|jabuticaba|cereja|mirtilo|blueberry|amora|framboesa|azeitona|tomate\s+cereja|tomatinho|damasco\s+seco|tamara|cranberry|pitanga|caj[aá]|siriguela|litchi|lichia|physalis|grozelha|groselha|ameixa\s+seca)\b/;
const MEDIUM_SMALL_FRUIT_REGEX =
  /\b(kiwi|ameixa(?!\s+seca)|tangerina|mexerica|bergamota|ponkan|limao|figo|carambola|maracuja|goiaba|caju|caqui|pessego|nectarina|rom[aã]|pitaya|pequi)\b/;
const COMMON_FRUIT_REGEX =
  /\b(banana|maca|pera|laranja|manga|abacate|coco|graviola|pinha|ata|atem[oó]ia|fruta[\s-]*do[\s-]*conde|cupuacu|bacuri|jenipapo|jambo|sapoti|um[bú]u)\b/;
const LEAFY_GREENS_REGEX =
  /\b(alface|rucula|agriao|espinafre|couve(?!\s*-?\s*flor)|repolho|acelga|chicoria|escarola|radicchio|salada|folha|mostarda.*folha|broto|taioba|bertalha|almeirao|serralha)\b/;
const VEGETABLE_TUBER_REGEX =
  /\b(batata|mandioca|aipim|macaxeira|inhame|cara|cenoura|beterraba|brocolis|couve[\s-]*flor|abobora|jerimum|abobrinha|chuchu|tomate|pepino|vagem|milho|berinjela|quiabo|jilo|pimentao|cebola|palmito|aspargo|rabanete|nabo|maxixe|legume|legumes|cogumelo|champignon|shimeji|shiitake|alcachofra|mandioquinha|baroa|batata[\s-]*doce)\b/;

const MEASURE_PROFILES: Readonly<Record<MeasureProfileId, ReadonlyArray<[string, string, number]>>> = {
  'liquid-coffee-tea': [
    ['coffee-cup', '1 xícara de café', 50],
    ['american-glass', '1 copo americano', 190],
    ['mug', '1 caneca', 250],
  ],
  'wine-distilled': [
    ['wine-sm', '1 taça pequena', 120],
    ['wine-std', '1 taça padrão', 150],
    ['wine-lg', '1 taça cheia', 200],
  ],
  'can-bottle-drink': [
    ['drink-glass', '1 copo', 200],
    ['drink-minican', '1 latinha', 269],
    ['drink-can', '1 lata', 350],
    ['drink-bottle', '1 garrafa', 600],
  ],
  'fermented-mini-drink': [
    ['ferm-1', '1 frasco', 80],
    ['ferm-2', '2 frascos', 160],
    ['ferm-cup', '1 copo', 200],
  ],
  'rtd-dairy-drink': [
    ['rtd-box', '1 caixinha', 200],
    ['rtd-bottle', '1 garrafinha', 250],
    ['rtd-glass', '1 copo grande', 300],
  ],
  'liquid-default': [
    ['american-glass', '1 copo americano', 190],
    ['tea-cup', '1 xícara de chá', 240],
    ['mug', '1 caneca', 300],
    ['bottle', '1 garrafinha', 500],
  ],
  oil: [
    ['teaspoon', '1 colher de chá', 4],
    ['dessert-spoon', '1 colher de sobremesa', 7],
    ['tablespoon', '1 colher de sopa', 10],
  ],
  'dense-spread': [
    ['teaspoon-full', '1 colher de chá cheia', 8],
    ['dessert-spoon', '1 colher de sobremesa', 15],
    ['tablespoon-full', '1 colher de sopa cheia', 28],
  ],
  'sauce-condiment': [
    ['sauce-sachet', '1 sachê / c. sobremesa', 10],
    ['sauce-tbsp', '1 colher de sopa', 20],
    ['sauce-ladle', '3 colheres / concha P', 60],
  ],
  'seasoning-herb': [
    ['pinch', '1 pitada / 1/2 c. chá', 2],
    ['teaspoon', '1 colher de chá', 5],
    ['tablespoon', '1 colher de sopa', 10],
  ],
  'sugar-cocoa': [
    ['teaspoon', '1 colher de chá', 5],
    ['tablespoon-level', '1 colher de sopa rasa', 12],
    ['tablespoon-full', '1 colher de sopa cheia', 20],
  ],
  'creatine-micro': [
    ['micro-scoop', '1 dosador', 3],
    ['micro-tsp', '1 colher de chá', 5],
    ['micro-double', '2 dosadores', 6],
  ],
  'whey-scoop': [
    ['scoop-half', '1/2 scoop', 15],
    ['scoop-1', '1 scoop', 30],
    ['scoop-1-5', '1,5 scoop', 45],
    ['scoop-2', '2 scoops', 60],
  ],
  'light-powder': [
    ['dessert-spoon', '1 colher de sobremesa', 6],
    ['tablespoon-full', '1 colher de sopa cheia', 10],
    ['two-tablespoons', '2 colheres de sopa', 20],
  ],
  'granola-cereal': [
    ['cereal-tbsp', '2 colheres de sopa', 20],
    ['cereal-half-cup', '1/2 xícara', 40],
    ['cereal-cup', '1 xícara', 65],
  ],
  farofa: [
    ['farofa-1', '1 colher de sopa cheia', 20],
    ['farofa-2', '2 colheres de sopa', 40],
    ['farofa-4', '4 colheres de sopa', 75],
  ],
  'protein-cereal-bar': [
    ['bar-half', '1/2 barra', 22],
    ['bar-std', '1 barra padrão', 45],
    ['bar-lg', '1 barra grande', 60],
  ],
  'chocolate-bar': [
    ['choco-row', '1 fileira (4 quad.)', 25],
    ['choco-half', '1/2 barra', 45],
    ['choco-full', '1 barra', 90],
  ],
  'candy-bonbon': [
    ['candy-1', '1 unidade', 20],
    ['candy-2', '2 unidades', 40],
    ['candy-3', '3 unidades', 60],
  ],
  'pudding-dessert': [
    ['dessert-sm', '1 porção pequena', 80],
    ['dessert-md', '1 fatia / taça média', 120],
    ['dessert-lg', '1 porção grande', 160],
  ],
  'acai-icecream': [
    ['acai-sm', '1 bola / copo P', 100],
    ['acai-md', '1 tigela média', 250],
    ['acai-lg', '1 tigela grande', 400],
  ],
  popsicle: [
    ['pop-sm', '1 picolé fino', 55],
    ['pop-std', '1 picolé padrão', 65],
    ['pop-lg', '1 paleta', 110],
  ],
  'nuts-seeds': [
    ['nuts-tbsp', '1 colher de sopa', 15],
    ['nuts-handful', '1 punhado', 30],
    ['nuts-half-cup', '1/2 xícara', 65],
  ],
  'chips-popcorn': [
    ['chips-cup', '1 xícara / punhado', 25],
    ['chips-pack', '1 pacote individual', 45],
    ['chips-bowl', '1 tigela média', 75],
  ],
  egg: [
    ['egg-sm', '1 unidade pequena', 45],
    ['egg-md', '1 unidade média', 50],
    ['egg-lg', '1 unidade grande', 60],
  ],
  'cheese-bread': [
    ['cheese-bread-sm', '1 unidade pequena', 20],
    ['cheese-bread-md', '1 unidade média', 40],
    ['cheese-bread-lg', '1 unidade grande', 60],
  ],
  'french-bread': [
    ['french-roll-half', '1/2 pão francês', 25],
    ['french-roll', '1 pão francês', 50],
    ['french-roll-lg', '1 unidade grande', 65],
  ],
  'sliced-bread': [
    ['slice-thin', '1 fatia fina', 20],
    ['slice-loaf', '1 fatia padrão', 25],
    ['two-slices', '2 fatias', 50],
  ],
  bread: [
    ['bread-sm', '1 unidade pequena', 30],
    ['bread-md', '1 unidade média', 50],
    ['bread-lg', '1 unidade grande', 70],
  ],
  cake: [
    ['cake-slice-thin', '1 fatia fina', 40],
    ['cake-slice-md', '1 fatia média', 60],
    ['cake-slice-lg', '1 fatia grande', 90],
  ],
  biscuit: [
    ['biscuit-2', '2 unidades', 12],
    ['biscuit-4', '4 unidades', 24],
    ['biscuit-6', '6 unidades', 36],
  ],
  pie: [
    ['pie-slice-sm', '1 fatia pequena', 80],
    ['pie-slice-md', '1 fatia média', 120],
    ['pie-slice-lg', '1 fatia grande', 160],
  ],
  pizza: [
    ['pizza-sm', '1 fatia pequena', 80],
    ['pizza-md', '1 fatia média', 110],
    ['pizza-lg', '1 fatia grande', 145],
  ],
  'sandwich-burger': [
    ['sand-half', '1/2 unidade', 100],
    ['sand-md', '1 unidade padrão', 190],
    ['sand-lg', '1 unidade grande', 260],
  ],
  'savory-snack': [
    ['savory-sm', '1 unidade pequena', 50],
    ['savory-md', '1 unidade média', 95],
    ['savory-lg', '1 unidade grande', 140],
  ],
  yogurt: [
    ['yogurt-pot-sm', '1 pote pequeno', 100],
    ['yogurt-pot', '1 pote', 170],
    ['yogurt-cup', '1 copo', 200],
  ],
  'cold-cuts': [
    ['coldcut-thin', '1 fatia fina', 15],
    ['coldcut-md', '1 fatia média', 25],
    ['coldcut-two', '2 fatias', 40],
  ],
  'creamy-grated-cheese': [
    ['cgr-1', '1 colher de sopa', 20],
    ['cgr-2', '2 colheres de sopa', 40],
    ['cgr-3', '3 colheres de sopa', 60],
  ],
  cheese: [
    ['cheese-thin', '1 fatia fina', 15],
    ['cheese-std', '1 fatia padrão', 20],
    ['cheese-med', '1 fatia média', 30],
  ],
  pasta: [
    ['tongs', '1 pegador médio', 100],
    ['skimmer', '1 escumadeira cheia', 140],
    ['plate', '1 prato raso', 220],
  ],
  'rice-puree': [
    ['tablespoon-full', '1 colher de sopa cheia', 25],
    ['serving-spoon', '1 colher de servir', 45],
    ['skimmer-full', '1 escumadeira média cheia', 110],
  ],
  'beans-broth': [
    ['ladle-shallow', '1 concha rasa', 85],
    ['ladle-medium', '1 concha média cheia', 130],
    ['ladle-large', '1 concha grande', 180],
  ],
  'ready-dish': [
    ['dish-sm', '1 porção pequena', 140],
    ['dish-md', '1 prato médio', 250],
    ['dish-lg', '1 prato cheio', 350],
  ],
  'sausage-frank': [
    ['sausage-1', '1 unidade / gomo', 50],
    ['sausage-2', '2 unidades', 100],
    ['sausage-3', '3 unidades', 150],
  ],
  'burger-patty': [
    ['patty-sm', '1 disco fino', 56],
    ['patty-md', '1 disco médio', 90],
    ['patty-lg', '1 disco artesanal', 150],
  ],
  'nuggets-bite': [
    ['bite-4', '4 unidades', 70],
    ['bite-6', '6 unidades', 110],
    ['bite-10', '10 unidades', 180],
  ],
  'shredded-meat': [
    ['tablespoon-full', '1 colher de sopa cheia', 25],
    ['three-tablespoons', '3 colheres de sopa', 75],
    ['ladle-medium', '1 concha média', 120],
  ],
  'meat-fish': [
    ['fillet-sm', '1 filé pequeno', 90],
    ['steak-md', '1 bife médio / palma da mão', 120],
    ['steak-lg', '1 bife grande', 170],
  ],
  'large-fruit': [
    ['slice-thin', '1 fatia fina', 100],
    ['slice-medium', '1 fatia média', 170],
    ['bowl-cubes', '1 tigela em cubos', 150],
  ],
  'small-fruit': [
    ['sfruit-5', '5 unidades', 50],
    ['sfruit-handful', '1 punhado (10 un)', 100],
    ['sfruit-cup', '1 xícara', 150],
  ],
  'medium-small-fruit': [
    ['mfruit-sm', '1 unidade pequena', 55],
    ['mfruit-md', '1 unidade média', 75],
    ['mfruit-2', '2 unidades', 150],
  ],
  'common-fruit': [
    ['fruit-sm', '1 unidade pequena', 70],
    ['fruit-md', '1 unidade média', 130],
    ['fruit-lg', '1 unidade grande', 180],
  ],
  'leafy-greens': [
    ['leaves-3', '3 folhas médias', 25],
    ['saucer-full', '1 pires cheio', 40],
    ['dessert-plate', '1 prato de sobremesa', 70],
  ],
  'vegetable-tuber': [
    ['tablespoon-full', '1 colher de sopa cheia', 30],
    ['skimmer-medium', '1 escumadeira média', 80],
    ['unit-medium', '1 unidade / pedaço médio', 110],
  ],
  generic: [
    ['tablespoon', '1 colher de sopa', 20],
    ['portion-sm', '1 porção pequena', 80],
    ['portion-md', '1 porção média', 140],
    ['portion-lg', '1 porção grande', 220],
  ],
};

const BREAD_FRENCH_SUBTYPE_REGEX = /\b(frances|de sal|cacetinho)\b/;
const BREAD_SLICED_SUBTYPE_REGEX =
  /\b(forma|integral|centeio|aveia|graos|multigraos|australiano|fatiad[oa]|torrad[oa])\b/;

function resolveBreadProfile(name: string): MeasureProfileId {
  if (BREAD_FRENCH_SUBTYPE_REGEX.test(name)) return 'french-bread';
  if (BREAD_SLICED_SUBTYPE_REGEX.test(name)) return 'sliced-bread';
  return 'bread';
}

/**
 * Regras de precedência estrita pelo substantivo principal (cabeça) do nome do alimento.
 * Avaliadas ANTES da cascata por ingrediente para que sabores/recheios/preparos
 * nunca sobreponham o formato real do alimento.
 */
const HEAD_NOUN_RULES: ReadonlyArray<[RegExp, MeasureProfileId | ((name: string) => MeasureProfileId)]> = [
  [/^pao\s+de\s+queijo\b/, 'cheese-bread'],
  [/^pao\s+de\s+batata\b/, 'bread'],
  [/^(pao|paes)\b/, resolveBreadProfile],
  [/^(torradas?|torrada|cereale\s+toast)\b/, 'sliced-bread'],
  [/^(bisnaguinhas?|baguete|brioche|ciabatta|croissant|wrap|pita|waffle|panqueca|crepioca)\b/, 'bread'],
  [/^bolos?\b/, 'cake'],
  [/^(biscoitos?|bolachas?|cookies?|crackers?|wafer)\b/, 'biscuit'],
  [/^(tortas?|quiche|empadas?|empadao)\b/, 'pie'],
  [/^pizzas?\b/, 'pizza'],
  [/^(sanduiches?|cachorro[\s-]*quente|hot\s*dog|beirute|bauru|misto\s+quente|burrito|quesadilla)\b/, 'sandwich-burger'],
  [/^(coxinhas?|paste[il]s?|esfihas?|esfirras?|kibes?|quibes?|risoles?|enroladinhos?|croquetes?|bolinhos?\s+de|fogazza|calzone)\b/, 'savory-snack'],
  [/^(pipoca|salgadinhos?|batata\s+palha|batata\s+chips|batata\s+frita|batata\s+palito|doritos|cheetos|ruffles|pringles|fandangos|torcida)\b/, 'chips-popcorn'],
  [/^(acai|sorvetes?|gelato|sundae|mcflurry)\b/, 'acai-icecream'],
  [/^(picoles?|paleta\s+mexicana|magnum)\b/, 'popsicle'],
  [/^(barrinhas?|barra\s+de|cereais,\s*barra)\b/, 'protein-cereal-bar'],
  [/^(chocolates?|kit\s*kat|kitkat|bis\b|snickers|twix|prestigio|chokito|talento|diamante\s+negro|laka|alpino|milka|suflair|baton)\b/, 'chocolate-bar'],
  [/^(bombons?|trufas?|brigadeiros?|beijinhos?|pacocas?|pacoquita|pe[\s-]*de[\s-]*moleque|cocadas?|quindim|maria\s*mole|marmelada|goiabada|bananada|balas?|pirulito|marshmallow|suspiro|rapadura)\b/, 'candy-bonbon'],
  [/^(pudim|mousse|flan|manjar|gelatina|pave|tiramisu|cheesecake|brownie|churros|rabanada|panetone|chocotone|arroz\s+doce|curau|pamonha|canjica|sobremesa)\b/, 'pudding-dessert'],
  [/^(amendoim|castanhas?|amendoas?|nozes|noz\b|pistache|avelas?|macadamia|pinhao|sementes?\s+de)\b/, 'nuts-seeds'],
  [/^(creatina|glutamina|beta[\s-]*alanina|bcaa)\b/, 'creatine-micro'],
  [/^(whey|albumina|caseina|hipercalorico|colageno)\b/, 'whey-scoop'],
  [/^(granola|muesli|cereal\s+matinal|sucrilhos|corn\s+flakes|flocos\s+de\s+milho)\b/, 'granola-cereal'],
  [/^farofa\b/, 'farofa'],
  [/^(azeite|oleo|banha)\b/, 'oil'],
  [/^(ketchup|catchup|shoyu|barbecue|molhos?|vinagrete|pesto|extrato\s+de\s+tomate|polpa\s+de\s+tomate|cuxa|tucupi)\b/, 'sauce-condiment'],
  [/^(sopas?|caldo|canja|creme\s+de\s+(abobora|ervilha|legumes|mandioquinha))\b/, 'beans-broth'],
  [/^(iogurtes?|coalhada|skyr|danoninho|activia)\b/, 'yogurt'],
  [
    /^(macarrao|espaguete|penne|talharim|fusilli|lasanha|nhoque|massa|ravioli|capeletti|canelone|yakisoba|lamen|miojo)\b/,
    'pasta',
  ],
  [/^(arroz(?!\s+doce)|cuscuz|pure|polenta|mingau|quinoa)\b/, 'rice-puree'],
  [/^(feijao|lentilha|grao\s*-?\s*de\s*-?\s*bico|ervilha)\b/, 'beans-broth'],
  [/^(feijoada|escondidinho|strogonoff|estrogonofe|risoto|baiao|bobo|moqueca|vatapa|dobradinha|galinhada|paella|salpicao|fricasse|tutu)\b/, 'ready-dish'],
  [/^(salsichas?|linguicas?|ling[uü]icas?|paio|chourico)\b/, 'sausage-frank'],
  [/^(hamburgueres?|hamburguer|almondegas?|kafta)\b/, 'burger-patty'],
  [/^(nuggets|empanadissimo|empanado|camarao|camaroes|lula|polvo|bacon|torresmo|salamitos)\b/, 'nuggets-bite'],
];

function resolveHeadNounProfile(cleanName: string): MeasureProfileId | null {
  for (const [pattern, target] of HEAD_NOUN_RULES) {
    if (pattern.test(cleanName)) {
      return typeof target === 'function' ? target(cleanName) : target;
    }
  }
  return null;
}

/** Cascata calibrada por tipo/ingrediente, operando sobre o nome sanitizado. */
function resolveIngredientProfile(cleanName: string, category: string): MeasureProfileId {
  if (OIL_HEAD_REGEX.test(cleanName)) {
    return 'oil';
  }
  if (category.includes('gorduras e oleos')) {
    if (/\b(manteiga|margarina|creme|maionese)\b/.test(cleanName)) return 'dense-spread';
    return 'oil';
  }

  if (CREATINE_MICRO_REGEX.test(cleanName)) return 'creatine-micro';
  if (WHEY_SCOOP_REGEX.test(cleanName)) return 'whey-scoop';
  if (PROTEIN_CEREAL_BAR_REGEX.test(cleanName)) return 'protein-cereal-bar';
  if (POPSICLE_REGEX.test(cleanName)) return 'popsicle';
  if (ACAI_ICECREAM_REGEX.test(cleanName)) return 'acai-icecream';
  if (PIZZA_REGEX.test(cleanName)) return 'pizza';
  if (SANDWICH_BURGER_REGEX.test(cleanName)) return 'sandwich-burger';
  if (SAVORY_SNACK_REGEX.test(cleanName)) return 'savory-snack';
  if (CHIPS_POPCORN_REGEX.test(cleanName)) return 'chips-popcorn';
  if (PUDDING_DESSERT_REGEX.test(cleanName)) return 'pudding-dessert';
  if (CANDY_BONBON_REGEX.test(cleanName)) return 'candy-bonbon';
  if (CHOCOLATE_BAR_REGEX.test(cleanName)) return 'chocolate-bar';
  if (DENSE_SPREAD_REGEX.test(cleanName)) return 'dense-spread';
  if (SAUCE_CONDIMENT_REGEX.test(cleanName)) return 'sauce-condiment';
  if (SEASONING_HERB_REGEX.test(cleanName)) return 'seasoning-herb';
  if (GRANOLA_CEREAL_REGEX.test(cleanName)) return 'granola-cereal';
  if (FAROFA_REGEX.test(cleanName)) return 'farofa';
  if (READY_DISH_REGEX.test(cleanName)) return 'ready-dish';
  if (NUTS_SEEDS_REGEX.test(cleanName)) return 'nuts-seeds';
  if (SUGAR_COCOA_REGEX.test(cleanName)) return 'sugar-cocoa';
  if (LIGHT_POWDER_REGEX.test(cleanName)) return 'light-powder';
  if (EGG_REGEX.test(cleanName) || category === 'ovos e derivados') return 'egg';
  if (CHEESE_BREAD_REGEX.test(cleanName)) return 'cheese-bread';
  if (FRENCH_BREAD_REGEX.test(cleanName) || (/\bpao\b/.test(cleanName) && /\bfrances\b/.test(cleanName))) {
    return 'french-bread';
  }
  if (SLICED_LOAF_BREAD_REGEX.test(cleanName)) return 'sliced-bread';
  if (BREAD_REGEX.test(cleanName)) return 'bread';
  if (/\b(biscoitos?|bolachas?|cookies?|crackers?|wafer|amanteigado|choco\s+biscuit|cereale\b)\b/.test(cleanName)) return 'biscuit';
  if (/\b(bolos?|chocolomba|roll\s+ao\s+leite)\b/.test(cleanName)) return 'cake';
  if (/\b(tortas?|quiche|empadas?|empadao)\b/.test(cleanName)) return 'pie';
  if (/\b(iogurtes?|coalhada|skyr|danoninho|activia|yopro\s+pouch)\b/.test(cleanName)) return 'yogurt';
  if (COLD_CUTS_REGEX.test(cleanName)) return 'cold-cuts';
  if (CREAMY_GRATED_CHEESE_REGEX.test(cleanName)) return 'creamy-grated-cheese';
  if (CHEESE_REGEX.test(cleanName)) return 'cheese';
  if (PASTA_REGEX.test(cleanName)) return 'pasta';
  if (RICE_PUREE_REGEX.test(cleanName)) return 'rice-puree';
  if (BEANS_BROTH_REGEX.test(cleanName)) return 'beans-broth';

  if (SAUSAGE_FRANK_REGEX.test(cleanName)) return 'sausage-frank';
  if (BURGER_PATTY_REGEX.test(cleanName)) return 'burger-patty';
  if (NUGGETS_BITE_REGEX.test(cleanName)) return 'nuggets-bite';
  if (SHREDDED_MEAT_REGEX.test(cleanName)) return 'shredded-meat';

  const isMeatCategory =
    category.includes('carnes') || category.includes('pescados') || category.includes('aves');
  if (MEAT_FISH_REGEX.test(cleanName) || isMeatCategory) return 'meat-fish';

  if (LARGE_SLICED_FRUIT_REGEX.test(cleanName)) return 'large-fruit';
  if (SMALL_FRUIT_REGEX.test(cleanName)) return 'small-fruit';
  if (MEDIUM_SMALL_FRUIT_REGEX.test(cleanName)) return 'medium-small-fruit';
  if (COMMON_FRUIT_REGEX.test(cleanName) || category.includes('frutas')) return 'common-fruit';

  if (LEAFY_GREENS_REGEX.test(cleanName)) return 'leafy-greens';
  if (
    VEGETABLE_TUBER_REGEX.test(cleanName) ||
    category.includes('verduras') ||
    category.includes('hortalicas') ||
    category.includes('vegetais')
  ) {
    return 'vegetable-tuber';
  }

  // Fallbacks seguros por categoria (quando o nome não deu match específico)
  if (category.includes('leguminosas')) return 'beans-broth';
  if (category.includes('sementes') || category.includes('oleaginosas')) return 'nuts-seeds';
  if (category.includes('produtos acucarados') || category.includes('doces')) return 'candy-bonbon';
  if (category.includes('fast food') || category.includes('lanches e pizzas')) return 'sandwich-burger';
  if (category.includes('sobremesas e sorvetes')) return 'acai-icecream';
  if (category.includes('leite e derivados')) return 'yogurt';
  if (category.includes('suplementos')) return 'whey-scoop';

  return 'generic';
}

const SECONDARY_INGREDIENT_SPLIT_REGEX = /\s+(?:com|recheado|recheada|coberto|coberta|ao\s+molho)\s+/;

function resolveLeadingSegmentProfile(cleanName: string, category: string): MeasureProfileId {
  const [leading] = cleanName.split(SECONDARY_INGREDIENT_SPLIT_REGEX);
  if (leading && leading !== cleanName) {
    // Avalia o segmento principal SEM fallback de categoria para evitar erro em nomes curtos
    const leadingProfile = resolveIngredientProfile(leading, '');
    if (leadingProfile !== 'generic') {
      return leadingProfile;
    }
  }
  return resolveIngredientProfile(cleanName, category);
}

/**
 * Resolve o identificador de perfil de medida caseira de um alimento (fonte única de verdade
 * compartilhada entre `suggestHouseholdMeasures` e o Guia de Medição contextual).
 */
export function resolveHouseholdMeasureProfile(
  food: HouseholdMeasureInput,
): MeasureProfileId | 'supplement-empty' {
  if (isLegacySupplementFood(food)) {
    return 'supplement-empty';
  }

  const unit = resolveFoodUnit(food);
  const rawName = normalize(food.name);
  const cleanName = stripSecondaryClauses(rawName);
  const category = food.category ? normalize(food.category) : '';

  if (unit === 'ml') {
    if (COFFEE_TEA_REGEX.test(rawName)) return 'liquid-coffee-tea';
    if (WINE_DISTILLED_REGEX.test(rawName)) return 'wine-distilled';
    if (FERMENTED_MINI_DRINK_REGEX.test(rawName)) return 'fermented-mini-drink';
    if (RTD_DAIRY_DRINK_REGEX.test(rawName)) return 'rtd-dairy-drink';
    if (CAN_BOTTLE_DRINK_REGEX.test(rawName)) return 'can-bottle-drink';
    return 'liquid-default';
  }

  return (
    resolveHeadNounProfile(cleanName) ??
    resolveHeadNounProfile(rawName) ??
    resolveLeadingSegmentProfile(cleanName, category)
  );
}

/**
 * Sugere 3 a 4 medidas caseiras calibradas (base Pinheiro / TBCA / IBGE-POF / rotulagem Brasil)
 * de acordo com nome, categoria e unidade do alimento.
 *
 * Precedência: (1) suplementos legados `supp-*` retornam `[]`; (2) líquidos em `ml`;
 * (3) substantivo principal do nome (`HEAD_NOUN_RULES`); (4) cascata sanitizada por tipo/ingrediente.
 */
export function suggestHouseholdMeasures(food: HouseholdMeasureInput): HouseholdMeasureOption[] {
  const profile = resolveHouseholdMeasureProfile(food);
  if (profile === 'supplement-empty') {
    return [];
  }
  const unit: FoodUnit = profile.startsWith('liquid-') ||
    profile === 'wine-distilled' ||
    profile === 'can-bottle-drink' ||
    profile === 'fermented-mini-drink' ||
    profile === 'rtd-dairy-drink'
      ? 'ml'
      : 'g';
  return buildOptions(unit, MEASURE_PROFILES[profile]);
}

const SUMMARY_MULTIPLIERS = [1, 2, 3, 0.5, 1.5, 4, 2.5, 5, 6, 8, 10] as const;

const PLURAL_HEAD_MAP: ReadonlyArray<[RegExp, string]> = [
  [/^colher\b/i, 'colheres'],
  [/^xícara\b/i, 'xícaras'],
  [/^copo\b/i, 'copos'],
  [/^caneca\b/i, 'canecas'],
  [/^taça\b/i, 'taças'],
  [/^lata\b/i, 'latas'],
  [/^latinha\b/i, 'latinhas'],
  [/^caixinha\b/i, 'caixinhas'],
  [/^frasco\b/i, 'frascos'],
  [/^concha\b/i, 'conchas'],
  [/^fatia\b/i, 'fatias'],
  [/^unidade\b/i, 'unidades'],
  [/^disco\b/i, 'discos'],
  [/^barra\b/i, 'barras'],
  [/^fileira\b/i, 'fileiras'],
  [/^scoop\b/i, 'scoops'],
  [/^dosador\b/i, 'dosadores'],
  [/^punhado\b/i, 'punhados'],
  [/^pacote\b/i, 'pacotes'],
  [/^picolé\b/i, 'picolés'],
  [/^paleta\b/i, 'paletas'],
  [/^sachê\b/i, 'sachês'],
  [/^pitada\b/i, 'pitadas'],
  [/^bola\b/i, 'bolas'],
  [/^filé\b/i, 'filés'],
  [/^bife\b/i, 'bifes'],
  [/^escumadeira\b/i, 'escumadeiras'],
  [/^pegador\b/i, 'pegadores'],
  [/^pão\b/i, 'pães'],
  [/^prato\b/i, 'pratos'],
  [/^garrafa\b/i, 'garrafas'],
  [/^garrafinha\b/i, 'garrafinhas'],
  [/^tigela\b/i, 'tigelas'],
  [/^porção\b/i, 'porções'],
];

function formatMultiplierLabel(label: string, multiplier: number): string {
  const clean = label.replace(/^1\s+/, '').trim();
  if (multiplier === 1) {
    return label;
  }
  if (multiplier === 0.5) {
    return `1/2 ${clean}`;
  }

  let pluralized = clean;
  for (const [pattern, replacement] of PLURAL_HEAD_MAP) {
    if (pattern.test(pluralized)) {
      pluralized = pluralized.replace(pattern, replacement);
      break;
    }
  }
  const formattedMult = Number.isInteger(multiplier)
    ? String(multiplier)
    : multiplier.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `${formattedMult} ${pluralized}`;
}

/**
 * Converte uma quantidade em g/ml já registrada em uma legenda amigável de medida caseira
 * (ex.: "1 escumadeira média cheia (110 g)" ou "2 colheres de sopa cheia (50 g)").
 * Para suplementos legados (`source === 'supplement'`), retorna apenas "{grams} {unit}".
 */
export function formatHouseholdMeasureSummary(
  food: HouseholdMeasureInput,
  grams: number,
): string {
  const unit = resolveFoodUnit(food);
  const roundedGrams = Math.round(grams * 10) / 10;
  const gramsLabel = `${roundedGrams.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unit}`;

  if (isLegacySupplementFood(food) || !Number.isFinite(grams) || grams <= 0) {
    return gramsLabel;
  }

  const options = suggestHouseholdMeasures(food);
  if (options.length === 0) {
    return gramsLabel;
  }

  let best: { label: string; errorRatio: number; penalty: number } | null = null;

  for (const option of options) {
    for (const mult of SUMMARY_MULTIPLIERS) {
      const target = option.amount * mult;
      const errorRatio = Math.abs(target - grams) / grams;
      if (errorRatio > 0.14) continue;
      // Prefere correspondência exata, depois multiplicador 1x, depois inteiros pequenos
      const penalty =
        errorRatio * 100 +
        (mult === 1 ? 0 : Number.isInteger(mult) ? 2 + mult * 0.2 : 5 + mult * 0.3);

      if (!best || penalty < best.penalty) {
        best = {
          label: formatMultiplierLabel(option.label, mult),
          errorRatio,
          penalty,
        };
      }
    }
  }

  if (!best) {
    return gramsLabel;
  }

  return `${best.label} (${gramsLabel})`;
}
