# Regras Nutricionais, Fórmulas e Fontes — Nutryon

Este documento registra todas as fórmulas, critérios e fontes oficiais utilizadas pelo Nutryon. O sistema opera **100% por regras determinísticas transparentes**, sem Inteligência Artificial, e possui caráter **informativo e educacional**, não substituindo acompanhamento individualizado por nutricionista ou médico.

---

## 1. Taxa Metabólica Basal (TMB)

O Nutryon utiliza a equação preditiva de **Mifflin-St Jeor (1990)**, amplamente validada na prática clínica e nutricional para adultos saudáveis:

- **Sexo masculino:**
  $$\text{TMB} = (10 \times \text{peso}_{\text{kg}}) + (6{,}25 \times \text{altura}_{\text{cm}}) - (5 \times \text{idade}_{\text{anos}}) + 5$$

- **Sexo feminino:**
  $$\text{TMB} = (10 \times \text{peso}_{\text{kg}}) + (6{,}25 \times \text{altura}_{\text{cm}}) - (5 \times \text{idade}_{\text{anos}}) - 161$$

**Fonte:** Mifflin MD, St Jeor ST, Hill LA, Scott BJ, Daugherty SA, Koh YO. *A new predictive equation for resting energy expenditure in healthy individuals*. Am J Clin Nutr. 1990;51(2):241-247.

---

## 2. Gasto Energético Total Diário (TDEE)

O TDEE é obtido multiplicando a TMB pelo fator de nível de atividade física (NAF):

| Nível de Atividade | Fator | Descrição de Referência |
|---|---|---|
| Sedentário (`sedentary`) | `1.2` | Pouco ou nenhum exercício estruturado; rotina majoritariamente sentada |
| Leve (`light`) | `1.375` | Exercício leve ou caminhadas 1 a 3 dias/semana |
| Moderado (`moderate`) | `1.55` | Exercício moderado 3 a 5 dias/semana |
| Intenso (`active`) | `1.725` | Exercício intenso 6 a 7 dias/semana |
| Muito intenso (`very_active`) | `1.9` | Treinos intensos diários combinados a trabalho físico exigente |

---

## 3. Recomendações Calóricas por Objetivo e Limites de Segurança

Os ajustes percentuais sobre o TDEE são aplicados conforme o objetivo escolhido:

| Objetivo | Estratégia | Ajuste sobre TDEE | Critério |
|---|---|---|---|
| **Emagrecimento (Cutting)** | Cutting Controlado | `-15%` (`0.85 × TDEE`) | Déficit sustentável que reduz perda de massa magra |
| **Emagrecimento (Cutting)** | Cutting Moderado | `-20%` (`0.80 × TDEE`) | Déficit mais acentuado, exigindo maior atenção à aderência |
| **Manutenção** | Manutenção | `0%` (`1.00 × TDEE`) | Equilíbrio energético para estabilização de peso |
| **Ganho de Massa (Bulking)** | Lean Bulk | `+10%` (`1.10 × TDEE`) | Superávit controlado para minimizar acúmulo de gordura |
| **Ganho de Massa (Bulking)** | Bulking Clássico | `+15%` (`1.15 × TDEE`) | Superávit mais amplo para foco em ganho de peso/força |

### Pisos calóricos e limites de segurança
Para evitar recomendações metabolicamente extremas:
- **Piso calórico mínimo sugerido:** `1.200 kcal/dia` para sexo feminino e `1.500 kcal/dia` para sexo masculino (ou, se a TMB for inferior em casos específicos, nunca abaixo de `max(TMB, piso)` quando em déficit, exibindo aviso claro ao usuário caso o piso seja acionado).
- **Proteção de carboidratos:** os carboidratos são calculados pelo saldo calórico restante após proteína e gordura, com ajuste proporcional de segurança caso o valor fique abaixo de `50 g/dia`, evitando valores negativos ou incompatíveis.

---

## 4. Distribuição de Macronutrientes

Fatores de conversão energética padrão (Sistema Atwater):
- **Proteínas:** `4 kcal/g`
- **Carboidratos:** `4 kcal/g`
- **Gorduras (Lipídios):** `9 kcal/g`

Critérios por objetivo (referências de nutrição esportiva — ISSN / ACSM):
- **Proteínas:**
  - *Cutting:* `2,0 g/kg` de peso corporal (preservação de massa magra em déficit calórico).
  - *Manutenção:* `1,8 g/kg` de peso corporal.
  - *Bulking:* `1,8 g/kg` (Lean Bulk) a `2,0 g/kg` (Bulking Clássico).
  - *Teto de proteção:* quando o peso corporal é elevado, proteínas não ultrapassam `35%` das calorias totais para manter equilíbrio com os demais macronutrientes.
- **Gorduras (Lipídios):**
  - *Cutting:* `0,7 g/kg` (mínimo fisiológico de `20%` das calorias totais).
  - *Manutenção e Bulking:* `0,8 g/kg` a `0,9 g/kg` (mantido dentro da faixa de `20%` a `30%` das calorias totais).
- **Carboidratos:**
  - Calculados com as calorias restantes: `(caloriasAlvo - (proteína × 4 + gordura × 9)) / 4`.

**Fontes de referência:**
- Jäger R et al. *International Society of Sports Nutrition Position Stand: protein and exercise*. J Int Soc Sports Nutr. 2017;14:20.
- Thomas DT, Erdman KA, Burke LM. *Position of the Academy of Nutrition and Dietetics, Dietitians of Canada, and the American College of Sports Medicine: Nutrition and Athletic Performance*. J Acad Nutr Diet. 2016;116(3):501-528.

---

## 5. Hidratação (Sugestão Configurável)

O Nutryon pode exibir uma **sugestão inicial de referência** de ingestão hídrica baseada em `35 ml × peso (kg)` (arredondada para múltiplos de 50 ml), sempre editável pelo usuário.

> **Importante:** Esse valor é estritamente uma **sugestão configurável de referência geral**, e **não** constitui prescrição médica ou nutricional. Necessidades hídricas variam conforme clima, intensidade de sudorese, condições clínicas e orientação profissional.

---

## 6. Base Nutricional — Tabela TACO (4ª Edição)

- **Fonte oficial:** *Tabela Brasileira de Composição de Alimentos (TACO)*, 4ª edição revisada e ampliada — Núcleo de Estudos e Pesquisas em Alimentação (NEPA), Universidade Estadual de Campinas (UNICAMP), Campinas, 2011.
- **Origem verificável do dataset local (`src/data/taco/taco-foods.json`):** convertido diretamente da planilha oficial distribuída pelo portal do NEPA/UNICAMP (`https://www.nepa.unicamp.br/arquivo/uploads/taco-4a-edicao/taco-4a-edicao-2/`), com **597 alimentos** em **15 grupos alimentares** (`SHA-256` da planilha original: `A66B8EC528DAEABC63BC2B015FC9BD8C6D76B941C2FC0ED93A4311D449302D14`).
- **Unidade base:** todos os registros armazenam valores por **100 gramas da porção comestível**.
- **Cálculo proporcional:** para uma porção informada de $g$ gramas:
  $$\text{valor}_{\text{porção}} = \text{valor}_{100\text{g}} \times \frac{g}{100}$$
- **Integridade de valores ausentes:**
  - `'Tr'` (traços) na TACO é preservado como `'Tr'` e exibido como *"Traços"* (contribuindo `0` para somas numéricas com indicação visual clara).
  - `'NA'` (não aplicável) ou `'*'` (não disponível) são preservados como `null` e exibidos como `"—"`, **nunca** inventados ou substituídos por valores estimados.
- **Desambiguação:** cada alimento mantém sua descrição completa oficial (incluindo estado e preparo, como *cru*, *cozido*, *grelhado*, *assado*) e sua categoria TACO.

### 6.1. Segunda Fonte Oficial — TBCA/USP (Versão 7.2) e Tratamento de Valores Energéticos Ausentes
- **Fonte oficial complementar:** *Tabela Brasileira de Composição de Alimentos (TBCA)*, versão 7.2 — Universidade de São Paulo (USP) / Faculdade de Ciências Farmacêuticas (FCF) / Food Research Center (FoRC) (`https://www.tbca.net.br/`).
- **Dataset curado local (`src/data/tbca/tbca-foods.json`):** **2.389 alimentos** em **15 categorias**, preservando códigos canônicos (`BRC...`) e ampliando a disponibilidade de alimentos cotidianos e preparados (ex.: arroz polido cozido, leites fluidos UHT integral/semidesnatado/desnatado, iogurtes, carnes, ovos, tapioca e acompanhamentos), sem alterar nem sobrescrever a TACO 4ª edição.
- **Identificação de origem:** todo alimento exibido no catálogo ou registrado no diário/modelos indica explicitamente sua fonte (`TACO #código`, `TBCA BRC...`, `Genérico · Estimativa` ou `Personalizado`).
- **Tratamento explícito de energia ausente (`resolveFoodEnergy` em `src/domain/tracker/tacoCalculator.ts`):**
  1. **`official`:** utiliza o valor energético numérico oficial da fonte.
  2. **`atwater_calculated`:** quando `kcal` estiver ausente (`null` ou `'Tr'`) mas houver macronutrientes numéricos (`proteína`, `carboidratos` ou `gorduras`), calcula a estimativa energética pelo **Sistema Atwater (`4·P + 4·C + 9·G`)**, identificando explicitamente na interface que o valor é **Calculado (Atwater)** e não um valor energético oficial da fonte.
  3. **`not_applicable`:** itens legitimamente não calóricos marcados como `NA` na TACO (`#516 Sal, dietético` e `#517 Sal, grosso`).
  4. **`unavailable_in_source`:** registros marcados como `*` (*"Análises serão reavaliadas"*) na TACO 4ª edição sem energia nem macronutrientes (`#450 Iogurte, sabor abacaxi`, `#457 Leite, de vaca, desnatado, UHT`, `#458 Leite, de vaca, integral`, `#591 Coco, verde, cru`). O sistema **impede o registro silencioso com `0 kcal`**, sinaliza a indisponibilidade na fonte e oferece atalho direto para o equivalente oficial na **TBCA/USP** ou cadastro em **Meus alimentos**.

### 6.2. Apresentação Não Destrutiva e Ranqueamento Contextual de Preparo (`v1.7.1` / `v1.9.0`)
- **Preservação absoluta das bases oficiais:** os arquivos `taco-foods.json` (`597` registros) e `tbca-foods.json` (`2.389` registros) nunca são modificados. Toda limpeza de ruído estatístico/taxonômico (`foodPresentation.ts`) e indexação lexical (`foodSearch.ts`) ocorre de forma não destrutiva na camada de apresentação e busca, preservando `originalName` integralmente no detalhe.
- **Correspondência por fronteira de palavra/prefixo:** a busca exige correspondência por palavra completa ou início de token (evitando ruídos de substring interna como `"mel"` retornando `"vermelho"`), com normalização de gênero culinário (`cozida`→`cozido`, `moída`→`moído`, `crua`→`cru`) e mapa fechado de sinônimos cotidianos PT-BR inequívocos (`arroz branco` → `arroz tipo 1`/`polido`; `aipim`/`macaxeira` ↔ `mandioca`; `mexerica`/`bergamota` ↔ `tangerina`; `jerimum` ↔ `abóbora`; `café preto`/`coado`/`passado` → `café infusão`; `filé de frango` → `frango peito`).
- **Priorização contextual de preparo:** alimentos em grupos de cocção habitual (carnes, pescados, ovos, leguminosas, grãos/massas e tubérculos) priorizam versões prontas para consumo (`cozido`, `grelhado`, `assado`, `frito`, `refogado`) sobre versões cruas. Alimentos cujo consumo cru é habitual (`Frutas e derivados`, hortaliças de salada, sementes, oleaginosas e aveia) **não sofrem penalização**, e pesquisas explícitas contendo `cru`/`crua`/`in natura` invertem a prioridade para registros crus.

---

## 7. Acompanhamento de Peso e Média Móvel de 7 Dias (`v1.1.0`)

- **Unidade e limites:** medições registradas em quilogramas (`kg`, precisão de `0,1 kg`) dentro da faixa `30` a `300 kg`, com um registro consolidado por data por usuário.
- **Média móvel de 7 dias:** para cada medição na data $d$, calcula-se a média aritmética simples das medições compreendidas na janela de calendário $[d - 6\text{ dias}, d]$ (inclusive).
- **Critério mínimo de exibição:** a média móvel só é exibida quando existem **pelo menos 3 medições** dentro da janela de 7 dias, evitando que 1 ou 2 pesagens isoladas gerem uma falsa percepção de tendência.
- **Interpretação de oscilações:** oscilações diárias de `0,5 kg` a `1,5 kg` são fisiologicamente comuns devido à hidratação, sódio, estoques de glicogênio e horário da pesagem; a tendência deve ser observada pela média móvel e evolução em semanas.

---

## 8. Personalização de Metas de Macronutrientes (`v1.4.0`)

A personalização amplia o sistema automático sem substituí-lo e impede que o aplicativo apresente metas simultaneamente contraditórias entre calorias e macronutrientes:

- **Coerência Atwater obrigatória:** toda meta personalizada ativada satisfaz exatamente $\text{kcal} = 4 \times P + 4 \times C + 9 \times G$.
- **Modo Porcentagens (`percentage`):** exige soma exata de `100%` e deriva as gramas a partir da meta calórica configurada.
- **Modo Gramas Livre (`grams`):** as gramas definidas determinam automaticamente o total calórico resultante.
- **Modo Gramas com Meta Calórica Fixa (`grams_locked_calories`):** permite fixar a meta calórica desejada e definir dois macronutrientes em gramas enquanto o terceiro (Carboidratos, Gorduras ou Proteínas) é calculado automaticamente pelo saldo calórico restante.
- **Limites de proteção:** preserva o piso calórico de segurança (`1.200 kcal/dia` feminino / `1.500 kcal/dia` masculino), pisos mínimos de macronutrientes (`>= 30 g` proteína, `>= 20 g` carboidratos, `>= 20 g` gorduras) e exibe avisos educativos quando escolhas válidas ficam fora das faixas fisiológicas usuais.

---

## 9. Histórico Nutricional e Heurística de Qualidade do Registro (`v1.5.0`)

Os relatórios semanais (`7 dias`) e mensais (`30 dias`) classificam cada dia da janela analisada por meio de uma **heurística transparente de qualidade do registro** (`src/domain/reports/nutritionReport.ts`), **nunca** como prova definitiva de completude alimentar:

- **Sem registros (`empty`):** nenhum alimento registrado na data; **nunca** entra nas médias como consumo zero.
- **Registro parcial — heurística (`partial_heuristic`):** dia com registros cujo total calórico ficou abaixo de `50%` da meta calórica configurada (ou, na ausência de meta ativa, apenas `1` refeição registrada). Como uma pessoa pode efetivamente ter consumido menos calorias naquele dia, o indicador é apresentado explicitamente como heurística auxiliar.
- **Registro aparentemente completo — heurística (`apparently_complete`):** dia com consumo igual ou superior a `50%` da meta configurada (ou `>= 2` refeições quando não há meta ativa).
- **Cálculo transparente de médias:** por padrão, as médias diárias de calorias, proteínas, carboidratos e gorduras são calculadas apenas sobre os dias *aparentemente completos*, informando explicitamente a quantidade de dias considerada; o usuário pode ativar a qualquer momento a inclusão de dias sinalizados como parciais nas médias.
- **Evolução futura prevista:** o modelo mantém o campo `confirmationSource` (`'heuristic' | 'manual_closed'`) para suportar futuramente confirmação manual de fechamento do dia sem ruptura de dados.

---

## 10. Biblioteca Isolada de Suplementos Genéricos (`v1.9.0`)

Como as tabelas oficiais TACO e TBCA/USP não oferecem cobertura dedicada para suplementos esportivos comerciais, o Nutryon mantém uma biblioteca isolada em `src/data/supplements/genericSupplements.ts` (sem alterar nem misturar dados com TACO ou TBCA) composta por **5 categorias representativas**, sempre identificadas visualmente com o selo **`Genérico · Estimativa`** — tanto na busca e no catálogo quanto após o registro no diário alimentar e em refeições salvas.

### 10.1. Metodologia e Transparência Energética
- **Critério de amostragem e pureza:** cada referência deriva da **média aritmética por 100 g de 4 rótulos comerciais reais** de fabricantes distintos vendidos no Brasil, verificando integridade física individual ($P + C + G \le \text{porção}_g$) e pureza de categoria:
  - **WPH:** exclusivamente fórmulas 100% proteína hidrolisada do soro do leite (blends WPI+WPH excluídos).
  - **Albumina:** exclusivamente clara de ovo desidratada pura (versões com maltodextrina excluídas).
  - **Hipercalórico:** exclusivamente o pó puro (sem leite).
- **Sem imposição artificial de Atwater:** os valores genéricos preservam a média direta das calorias e macronutrientes declarados nos rótulos (calorias arredondadas para inteiro e macronutrientes para 1 casa decimal a partir das médias exatas). Pequenas diferenças naturais (`< 1%`) frente à fórmula de Atwater ($4P + 4C + 9G$) decorrem das regras oficiais de rotulagem nutricional (**ANVISA RDC 429/2020** e **FDA**), que arredondam calorias por porção e permitem declarar gorduras `< 0,5 g/porção` como `0 g`.
- **Coexistência com cadastro pelo rótulo:** produtos cadastrados pelo usuário em **Meus alimentos** nunca são ocultados e recebem prioridade natural na busca; pesquisas por suplementos exibem orientação contextual com atalho para cadastro exato pelo rótulo (calorias e macros sempre vazios para preenchimento direto da embalagem).

### 10.2. Quadro de Referências Genéricas Auditadas

| ID | Suplemento Genérico | Porção Padrão | Por 100 g (`kcal` · `P / C / G`) | Por Porção Padrão (`kcal` · `P / C / G`) | Fabricantes / Rótulos Auditados |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `supp-wpc` | Whey Protein Concentrado (WPC) | `30 g` (`1 scoop`) | `404` · `69,2 / 16,2 / 7,2 g` | `121,2` · `20,8 / 4,9 / 2,2 g` | Growth (Baunilha, 30 g), Max Titanium (Chocolate, 30 g), Integralmédica (Baunilha, 30 g), DUX (Baunilha, 30 g) |
| `supp-wpi` | Whey Protein Isolado (WPI) | `30 g` (`1 scoop`) | `383` · `88,1 / 6,4 / 0,4 g` | `114,9` · `26,4 / 1,9 / 0,1 g` | Growth (Natural, 30 g), Max Titanium Iso Whey (Baunilha, 30 g), Integralmédica Iso Triple Zero (Baunilha, 30 g), DUX (Baunilha, 27 g) |
| `supp-wph` | Whey Protein Hidrolisado (WPH) | `30 g` (`1 scoop`) | `370` · `79,6 / 7,5 / 2,7 g` | `111,0` · `23,9 / 2,3 / 0,8 g` | Optimum Nutrition Platinum Hydrowhey (40 g), DUX Whey Hydro (Baunilha, 30 g), Growth Hidrolisado (Natural, 30 g), 3VS 100% Hidrolisado (Baunilha, 30 g) |
| `supp-albumina` | Albumina (clara de ovo em pó) | `30 g` (`2 col. sopa`) | `350` · `80,7 / 6,4 / 0,0 g` | `105,0` · `24,2 / 1,9 / 0,0 g` | Naturovos (Natural, 28 g), Salto's (Natural, 14 g), Growth (Natural, 30 g), CP Ovos (Natural, 30 g) |
| `supp-hipercalorico` | Hipercalórico (em pó, sem leite) | `160 g` (`1 porção`) | `372` · `16,1 / 74,4 / 1,1 g` | `595,2` · `25,8 / 119,0 / 1,8 g` | Max Titanium Mass 17500 (160 g), Integralmédica Sinister Mass (160 g), Probiótica Massa 3200 (129 g), Growth Hiper Mass (170 g) |

### 10.3. Investigação Futura — NIH DSLD
- A eventual integração com bases externas dedicadas a suplementos — como a **NIH Dietary Supplement Label Database (DSLD)** — permanece registrada apenas como investigação futura, condicionada à avaliação de cobertura para o mercado brasileiro, licenciamento, qualidade dos dados e impacto no tamanho do pacote offline.

---

## 11. Sistema de Sequência Diária / Streak (`v1.10.0`)

O sistema de sequência diária (`src/domain/streak/streakCalculator.ts` e `src/application/StreakService.ts`) acompanha a consistência de uso a partir da data local do usuário (`YYYY-MM-DD`), sem alterar regras nutricionais ou a estrutura do IndexedDB `v4`:

- **Critérios de ativação diária (lógica OU — cumprir ambos conta como `1` dia):**
  1. **Critério alimentar:** pelo menos `1` alimento efetivamente adicionado em qualquer refeição do dia (Café da manhã, Almoço, Lanche, Jantar ou refeições personalizadas). Apenas abrir a tela ou criar refeição vazia não ativa o dia.
  2. **Critério secundário:** registros válidos em pelo menos `2` categorias distintas entre **Água** (`waterMl > 0`), **Sono** (`sleepHours > 0`, excluindo `null` e `0`), **Passos** (`steps > 0`) e, estruturalmente para evolução futura, **Exercícios** (`'exercise'`). Registros repetidos na mesma categoria não contam como categorias diferentes.
- **Interrupção estrita e preservação do dia atual:**
  - Não há dias de tolerância, carência, congelamento ou recuperação automática.
  - O dia atual em andamento não é considerado perdido antes de seu encerramento: se ontem foi cumprido e hoje ainda está em curso, a sequência acumulada até ontem permanece preservada até a meia-noite local.
  - Registros em datas futuras (`date > today`) são ignorados e nunca influenciam a sequência atual nem o recorde histórico.
- **Persistência e consistência:** `currentStreak` e `bestStreak` são derivados de forma determinística dos registros reais persistidos em `meal_logs` e `daily_habits` (isolados por `userId`), preservando os valores após recarregamentos, fechamento do navegador e reinicialização do app, com recomposição em `O(1)` para alterações do dia atual no Dashboard.

---

## 12. Backup Local, Favoritos, Apresentação Natural e Cópia de Refeições (`v1.11.0`)

Todas as evoluções da versão `1.11.0` preservam integralmente o schema do IndexedDB `v4`, os dados nutricionais oficiais (TACO e TBCA/USP) e as fórmulas de cálculo metabólico/nutricional:

- **Backup local JSON (`schemaVersion: 1`):**
  - Exporta apenas dados nutricionais, de hábitos e preferências pertencentes ao `userId` autenticado (`profile`, `plans`, `mealLogs`, `dailyHabits`, `weightEntries`, `customFoods`, `savedMeals`, `preferences`), nunca incluindo credenciais, hashes PBKDF2, salts ou tokens de sessão.
  - A importação valida tamanho (máx. `15 MB`), estrutura, tipos e referências antes de qualquer escrita, exibe prévia com confirmação explícita e executa a substituição dos dados do usuário em transação `readwrite` multi-store atômica sobre as 7 stores de domínio (`profiles`, `plans`, `meal_logs`, `daily_habits`, `weight_entries`, `custom_foods`, `saved_meals`). Em importações entre contas distintas, IDs globais (`plans`, `custom_foods`, `saved_meals`) são remapeados com propagação automática de referências para manter isolamento estrito entre contas no mesmo navegador.
- **Alimentos favoritos (`FavoriteFoodService`):** armazenados como referências leves (`{ foodId, foodSource, addedAt }`) isoladas por `userId` em `UserPreferences.favoriteFoodsByUser` (limite de 100 por usuário), sem duplicação de nutrientes, com aba própria **Favoritos** no `AddFoodModal` e limpeza em cascata na exclusão da conta.
- **Camada pura de apresentação natural (`formatFoodDisplay`):** converte nomes catalográficos com vírgulas da TACO e TBCA para leitura natural em português brasileiro no `primaryName` (com detalhes técnicos e classificações em `secondaryDetails`), aplicada de forma consistente em busca, catálogo (`/alimentos`), Diário e Refeições Salvas sem alterar os JSONs oficiais nem o `foodName` persistido no IndexedDB.
- **Cópia de refeição anterior (`copyMealFromDate`):** clona os itens da refeição selecionada com novos identificadores e `addedAt`, recalculando nutrientes a partir do catálogo quando disponível (ou preservando o snapshot proporcional salvo em caso de alimento personalizado excluído) e **anexando** os itens ao conteúdo já registrado na refeição destino, atualizando totais e o cálculo de Streak da `v1.10.0`.

---

## 13. Métricas Consolidadas de Hábitos Diários (`v1.12.0`)

A consolidação de hábitos (`src/domain/habits/habitMetricsCalculator.ts` e `src/application/HabitMetricsService.ts`) opera sobre janelas móveis fechadas de **7, 30 e 90 dias** em data local (`YYYY-MM-DD`), sem alterar o IndexedDB `v4`:

- **Integridade das médias e janelas:**
  - Registros fora do intervalo `[startDate, endDate]` ou com data futura (`date > endDate`) são descartados antes da agregação.
  - Dias sem registro (`waterMl = 0`, `sleepHours = null | 0`, `steps = 0`) não entram no denominador das médias diárias (`average = null` quando `loggedDays = 0`), evitando distorções e divisão por zero.
- **Metas de referência configuráveis (nunca prescrição clínica):**
  - **Água:** reutiliza a cascata do `DailyHabitService` (`waterSuggestionByUser` → `profile.waterGoalMl` / `35 ml/kg` → `2.000 ml`).
  - **Sono e Passos:** armazenados opcionalmente em `UserPreferences.habitGoalsByUser[userId]` (`4`–`14 h` e `1.000`–`100.000 passos`), com referências padrão configuráveis de **`7 h`** e **`8.000 passos`**, preservadas no backup JSON (`schemaVersion: 1`) e removidas em cascata na exclusão da conta.
- **Cruzamento de rotina (`routineCorrelation` e `weeklyBuckets`):** relaciona a média calórica diária dos dias com registro alimentar (`meal_logs`, comparada ao plano ativo quando existente), a variação de peso no período (`weight_entries`, exibida apenas com `>= 2` pesagens na janela) e a aderência aos hábitos, agrupando os dados em blocos semanais de até 7 dias.

---

## 14. Registro e Estimativa Energética de Exercícios — Compendium 2024 (`v1.13.0`)

O acompanhamento de exercícios (`src/data/exercises/exercise-compendium.json`, `src/domain/exercises/exerciseCalculator.ts`, `src/domain/exercises/exerciseMetricsCalculator.ts`, `ExerciseService` e `ExerciseMetricsService`) segue regras estritas de transparência científica e separação nutricional:

- **Regra inviolável de independência calórica:** as calorias estimadas por exercícios **nunca** são somadas à meta calórica alimentar diária, não alteram o TDEE/planos nutricionais (`ProfileNutritionService` / `CalorieTrackerService`) e não modificam os critérios de ativação do `StreakService` (`v1.10.0`).
- **Base científica e fórmula MET:**
  - Catálogo estático curado com **75 atividades** do *2024 Adult Compendium of Physical Activities* em 9 categorias, preservando código oficial de 5 dígitos e valor MET exato, totalmente separado das atividades personalizadas (`custom_exercises`).
  - Fórmula aplicada: $\text{kcal} = \text{round}\big(\text{MET} \times \text{peso corporal (kg)} \times (\text{duração em min} / 60)\big)$.
  - **Cascata de resolução de peso:** `peso manual pontual` → pesagem mais recente (`weight_entries`) com `date <= exerciseDate` (ou mais recente geral) → `PhysicalProfile.weightKg` → fallback transparente (`weightKgUsed: null`, `estimatedKcal: null`, `weightSource: 'missing'`), nunca assumindo peso padrão fictício.
- **Persistência IndexedDB `v5`, backup e métricas:**
  - Migração aditiva `v4 → v5` adicionando `exercise_entries` (múltiplas sessões por `YYYY-MM-DD`, com snapshot imutável dos dados do treino) e `custom_exercises`, integradas à transação atômica multi-store de 9 stores do `BackupService` (com remapeamento de IDs entre contas e retrocompatibilidade com backups anteriores) e à exclusão em cascata em `AuthService.deleteAccount()`.
  - Métricas consolidadas em janelas móveis de **7, 30 e 90 dias** (descartando datas futuras e protegendo médias contra sessões sem estimativa calórica) e meta semanal configurável de dias ativos (`UserPreferences.exerciseWeeklyDaysByUser`), exibindo a recomendação da OMS (`≥ 150 min/sem`) exclusivamente como referência informativa de saúde.

---

## 15. Qualidade Nutricional — Fibras, Sódio e Açúcares Opcionais (`v1.14.0`)

O acompanhamento de qualidade nutricional (`src/domain/types/nutritionQuality.ts`, `src/domain/tracker/nutritionQualityValidators.ts`, `src/domain/tracker/mealAggregator.ts`, `NutritionQualityService` e `legacyMealQualityEnricher.ts`) complementa calorias e macronutrientes sob regras estritas de fidelidade às fontes:

- **Fidelidade às bases oficiais (zero valores inventados):**
  - As bases embarcadas **TACO (4ª ed.)** e **TBCA/USP (v7.2)** possuem cobertura real de **Fibras** e **Sódio**, mas **não** reportam açúcares totais nem adicionados. O Nutryon nunca fabrica estimativas artificiais de açúcares.
  - **Açúcares totais (`sugarG`)** é disponibilizado exclusivamente como campo opcional em **Meus alimentos (`custom_foods`)** (preenchido pelo rótulo do fabricante) e permanece oculto na interface quando não há dado real.
- **Semântica de `'Tr'` vs. `null` e enriquecimento retroativo somente-leitura:**
  - `'Tr'` (traços) é contabilizado como `0` conhecido na soma diária; `null` ou `undefined` indica dado indisponível na fonte e não entra na contagem de cobertura nem distorce médias de períodos (`7d / 30d / 90d`).
  - Registros do diário anteriores à `v1.14.0` (sem `fiberG`/`sodiumMg` persistidos) são enriquecidos em memória durante a leitura no Rastreador e nos Relatórios a partir das bases locais, preservando o **IndexedDB `v5`** intacto e sem mutar registros históricos.
- **Referências informativas configuráveis:**
  - Padrões iniciais de **25 g/dia** para fibras e **2.000 mg/dia** para sódio (configuráveis em `5–100 g/dia` e `500–6.000 mg/dia` via `UserPreferences.nutritionQualityGoalsByUser`), sempre rotulados como referências informativas — nunca alteram metas calóricas, TDEE, macronutrientes ou critérios do `StreakService`.
  - Preservadas integralmente na exportação/restauração do `BackupService` (`schemaVersion: 1`, retrocompatível) e removidas em cascata em `AuthService.deleteAccount()`.
