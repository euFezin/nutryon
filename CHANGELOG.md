# Changelog — Nutryon

Todas as alterações relevantes do projeto **Nutryon** serão documentadas neste arquivo.

O formato segue as diretrizes de [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.37.0] - 2026-12-26 — Hub de Perfil v2, Bordas do Avatar, 3 Medalhas Fixadas, VIX Evoluído e Tela de Amigos

### Adicionado
- **Bordas do Avatar VIX (`avatarFrameCatalog.ts`, `VixAvatarBadge.tsx`, `streakShop.ts`, `ShopService.ts`, `MeuVixPage.tsx`, `ShopPage.tsx`):**
  - Catálogo com **9 opções** (`Sem borda`, **5 bordas por progressão de medalhas** — `Laurel Bronze`, `Pulso Esmeralda`, `Brasão Prata`, `Aura Dourada` e `Prisma Diamante` — e **3 bordas exclusivas na Lojinha** — `Brasa Solar`, `Neon Midnight` e `Coroa Cósmica`).
  - Nova aba **`Bordas`** na Lojinha (`/loja`) com prévia viva do VIX equipado, compra e equipamento integrado em `ShopService` e `ShopItemDetailPage`.
  - Novo alternador **`Avatares` | `Bordas`** em `/meu-vix` com filtros por categoria (`Todos`, `Comum`, `Hábitos`, `Lendários`, `Lojinha`), contador global de coleção, barras de progresso nos itens bloqueados e atalho direto para `/loja/:id` nas skins/bordas da Lojinha.
- **3 Medalhas Fixadas no Perfil e em Amigos (`MedalsPage.tsx`, `ProfilePage.tsx`, `FriendsPage.tsx`, `uiPreferences.ts`):**
  - Agora é possível fixar até **3 medalhas desbloqueadas** diretamente no modal de detalhe em `/medalhas`, exibindo seus brasões ao lado do nome no `/perfil` e no cartão social em `/amigos`.
- **Nova Tela de Amigos (`/amigos`, `FriendsPage.tsx`, `friendsTypes.ts`, `friendsPreviewData.ts`):**
  - Rota dedicada imersiva com arquitetura pronta para sincronização futura via **Supabase**, avatar composto exclusivamente pelo **VIX + Borda equipada** (sem foto pessoal), **3 medalhas fixadas** e grade limpa das **4 metas diárias** (`Calorias`, `Água`, `Treinos` e `Passos`).
  - Inclui **Seu cartão público** ao vivo, lista de prévia com detalhe em bottom-sheet e botão **"Mandar incentivo"**, modal **`Adicionar`** com código determinístico copiável (`NTR-XXXX`) e aba **`Privacidade`** (`Valores exatos` vs `Apenas %` + toggles individuais por meta).
- **VIX Contextual e com Personalidade (`vixSpeech.ts`, `VixInteractiveAvatar.tsx`, `vixCatalog.ts`):**
  - Falas contextuais cientes da chama do dia, jejum ativo, água, calorias (incluindo apoio empático quando passa da meta), treinos, passos, horário do dia, radar de próximo VIX perto de desbloquear e frases únicas por skin equipada, com micro-CTA limpo.
  - Hero do Perfil reorganizado em **Card Horizontal** com o VIX à esquerda, Nome + atalhos (`Personalizar VIX` e `Editar Perfil`) e **3 medalhas fixadas em destaque (`36px`)** abaixo do nome à direita (ocultas quando `0/3`), e **faixa de fala integrada** na base do card (zero sobreposição e zero CLS).
- **Jejum Intermitente v2 — Rotina Recorrente, Janelas Inteligentes e `+10 NutryCoins` (`intermittentFasting.ts`, `ActiveFastingBanner.tsx`, `FastingHabitCard.tsx`, `FastingSetupPage.tsx`, `FastingDetailPage.tsx`, `streakShop.ts`):**
  - Adicionada **rotina recorrente de jejum** (`Todos os dias`, `Dias da semana` ou `Apenas hoje`), com edição direta e pausa/retomada sem precisar refazer o questionário.
  - Card na Dashboard agora aparece apenas nas janelas corretas: **1h antes de começar** (`"Seu jejum começa em ..."`), **durante o jejum** e ao liberar (**`"Janela de refeição aberta"`**, permanecendo até o usuário confirmar diretamente no card).
  - Check-in inline **`Cumpri (+10 NutryCoins)`** e **`Quebrei`** direto no card da Dashboard, em Hábitos e em `/jejum`, sem contagem infinita de hora extra.

### Alterado / Corrigido
- **Filtros de Medalhas (`MedalsPage.module.css`):** barra de filtros das categorias mantida em **uma única linha com rolagem horizontal suave** (sem quebrar em duas linhas em telas menores).
- **Refino do Perfil (`/perfil`, `ProfilePage.tsx`, `ProfilePage.module.css`):**
  - Hero simétrico com botão **`Personalizar VIX`** à esquerda e **`Editar Perfil`** à direita, liberando a grade 2×2 para **`Amigos`**, **`Medalhas`**, **`Lojinha`** e **`Evolução`** com ícones Duotone uniformes.
  - Dica `"Toque no VIX para interagir"` exibida apenas até a primeira interação; **`Sair`** isolado em bloco separado no rodapé; layout em **2 colunas no desktop (`>= 900px`)** e limpeza de classes CSS obsoletas.
  - Removido o atalho redundante `Backup e dados` de `"Mais opções"` no Perfil (mantido em `Configurações → Dados` e com o ícone `public/assets/icons/backup.png` preservado no projeto).
- **Correção em `MeuVixPage.tsx` e `vixCatalog.ts`:**
  - `StreakService` em `MeuVixPage` agora recebe `repositories.preferences` para contabilizar corretamente escudos de sequência nos avatares `VIX Fogo` e `VIX Divino`.
  - Critério de `"todas as metas do dia"` (`VIX Freaky`) alinhado ao sistema de medalhas (respeitando dias flexíveis e meta de sono).
  - Backup JSON (`backupValidators.ts`) atualizado para preservar `selectedAvatarFrameId`, `pinnedMedalIds` e `friendsPrivacy` sem migração do IndexedDB `v5`.

## [1.36.0] - 2026-12-25 — Porções Caseiras v2, Guia de Medição Contextual, Ícones Táteis e Medalhas v2 (21 Medalhas · Diamante)

### Adicionado
- **Classificador de Porções Caseiras v2 (`householdMeasures.ts`, `foodUnit.ts`):**
  - Expandido de `24` para **`55 perfis` calibrados** cobrindo todos os `4.407` alimentos (TACO, TBCA, IA e TNIB), reduzindo o fallback genérico de `17,6%` (`775`) para **`0,59%` (`26` itens — `99,41%` de cobertura específica)** e eliminando **`100%` dos `682` falsos positivos de óleo/gordura** em pratos preparados (`c/ óleo`, `s/ óleo`, `em óleo`) com sanitização de cláusulas secundárias (`stripSecondaryClauses`).
  - Adicionados perfis específicos para suplementos TNIB/IA (`whey-scoop`, `creatine-micro`), oleaginosas/sementes, frutas pequenas e médias-pequenas, salgados, snacks/pipoca, pizza, sanduíches/burgers, discos de hambúrguer, linguiças/salsichas, nuggets/petiscos, queijos ralados/cremosos, barras, chocolates/sobremesas, açaí/sorvetes, bebidas em lata/garrafa (`200/269/350/600 ml`), lácteos RTD e infusões em `ml`.
- **Guia de Medição Contextual e Interativo (`portionGuide.ts`, `PortionVisualGuide.tsx`, `AddFoodModal.tsx`):**
  - Substituído o card estático de 3 linhas por um guia interativo com **2 abas** (`Para este alimento` e `Utensílios`), referências táteis específicas do alimento aberto, aplicação em **1 toque (`Usar`)** e bloco **Cru ↔ Cozido** exibido automaticamente para grãos, leguminosas, massas, carnes e tubérculos.
- **Sistema Híbrido de Ícones "Nutryon Tactile Icons" (`public/assets/icons/`, `TactileIcon.tsx`, `tactileIconMeta.ts`, `NutryonIcons.tsx`):**
  - Mantidos **7 ícones ilustrados autorais** em PNG transparente `128×128` na seção **"Mais opções"** do Perfil (`Resumo diário`, `Scores`, `Metas Nutricionais`, `Configurações`, `Backup e dados`, `Opções avançadas` e `Sair`).
  - Migrados os demais ícones atualizados — grade 2×2 do Perfil (incluindo `Lojinha`, `Medalhas`, `Editar Perfil`, `Evolução` e botão `Personalizar VIX`), Hábitos & Jejum, Exercícios (atalhos/rotina/seletor), Refeições no Rastreador/Receitas e Navegação (`Navbar` e `BottomNav`) — para **SVGs Duotone** coesos que reagem à cor do tema e modo ativo, com a barra inferior móvel (`BottomNav`) exibindo apenas ícones limpos sem rótulos de texto abaixo.
  - Preservados intocados as Chamas de Streak, a NutryCoin nas moedas/preços, a Dashboard principal e os cards de Performance e Memórias.
- **Sistema de Medalhas v2 — 21 Medalhas, 5º Grau Diamante e Bônus em NutryCoins (`medalsCatalog.ts`, `MedalBadgeArtwork.tsx`, `MedalsPage.tsx`, `streakShop.ts`, `ShopService.ts`, `DashboardPage.tsx`):**
  - Expandido o catálogo de `9` para **21 medalhas** em **4 categorias** (`Nutrição`, `Exercícios`, `Hábitos & Jejum` e `Consistência`), com metas recalibradas de longo prazo e novo 5º grau **`Diamante`** (`105` graus totais), sem alterar o schema do IndexedDB `v5`.
  - Adicionados **21 brasões exclusivos** com evolução visual por grau (coroa iridescente e facetas no grau Diamante).
  - Integrado bônus determinístico de **NutryCoins por grau conquistado** (`Bronze +10`, `Prata +25`, `Ouro +50`, `Platina +100`, `Diamante +200`), somado automaticamente ao saldo exibido na Dashboard, Lojinha, Perfil e Medalhas.

### Alterado / Removido
- Removido o banner orientativo de suplementos (`"Suplementos variam conforme marca, sabor e formulação"`) da listagem de busca de alimentos em `AddFoodModal.tsx`.

## [1.35.0] - 2026-12-25 — Auditoria Completa de UI/UX, Coesão do Modo Simplificado e Navegação Tablet/Desktop

### Adicionado
- **Modo Simplificado em Tablet e Desktop + Evolução Funcional (`UiPreferencesProvider.tsx`, `SettingsPage.tsx`, `ExercisesPage.tsx`, `ProfilePage.tsx`, `SimplifiedTrackerView.tsx`):**
  - Liberado o seletor **Modo Simplificado** também acima de `767px` (ocultando a opção **Barra de navegação** onde a barra móvel não existe).
  - Adicionado card **"Treinei hoje"** em `/exercicios` (1 toque por categoria: `Caminhada`, `Musculação`, `Corrida`, `Bicicleta`, `Em casa`) e botão **"Repetir ontem"** no topo das refeições em `SimplifiedTrackerView`.
  - Agrupados itens avançados (`Scores`, `Metas Nutricionais`) em seção expansível **"Opções avançadas"** no `/perfil` simplificado e ocultado o card de Score em `/rastreador` e `/exercicios` no Modo Simplificado (preservando `SimplifiedDashboardView`).
- **Layout Tablet (`768px–1023px`) e Desktop (`>= 1024px`):**
  - Substituído o menu suspenso/drawer de tablet por uma **Navbar horizontal compacta** em linha única com todos os links principais + ícone `TrendingUp` em `Evolução` e uma única instância persistente e proporcional de `UnifiedStatusPill`.
  - Adicionadas grades em 2 colunas no tablet para `/rastreador`, `/habitos` simplificado, `/exercicios` e `/scores`, largura intermediária confortável na Landing mobile/tablet e limite máximo legível (`860px` / `1080px`) para listas no desktop.
- **Retorno Seguro Unificado (`useSafeBack.ts`, `authInternalRoutes.ts`):**
  - Criado o hook `useSafeBack(fallback)` e aplicado ao botão `×` em todas as subtelas imersivas (`Scores`, `Medalhas`, `Meu VIX`, `Editar Perfil`, `Configurações`, `Streaks`, `Metas`, `Evolução` e `Jejum`), além de unificar `isImmersiveSubRoutePath` entre `App.tsx` e `BottomNav.tsx`.

### Alterado / Corrigido
- **Padronização de Cards e Eliminação de Verdes Residuais no Modo Simplificado (`tokens.css`, `layout.css`, `SimplifiedHabitsView.module.css`, `SimplifiedDashboardView.module.css`, `AddFoodModal.module.css`, `DailyWeeklySummaryModal.module.css`, `LogExerciseModal.tsx`, `ScoresPage.tsx`, `FastingDetailPage.tsx`, `FastingHabitCard.tsx` e demais módulos CSS):**
  - Removidas as tinturas coloridas (`--semantic-*-bg`) em 11 módulos CSS do Modo Simplificado, padronizando a superfície dos cards em ambos os temas (Escuro e Claro).
  - Eliminados verdes residuais em CTAs, glows, anéis de foco, intensidades, gráficos, barra do banner de resumo diário e telas de jejum no Modo Simplificado (mantendo a marca `BrandLogo` em verde).
  - Melhorado o contraste no Tema Claro para botões desabilitados de estoque/saldo na `/loja`, botões **Desfazer** em `/habitos` e pill de gasto estimado em `/rastreador`.
- **Correção de Quebras de Layout, Alinhamento e Bug `[🪙 —]` (`useCurrentStreak.ts`, `useNutryCoins.ts`, `NutryonIcons.tsx`, `reset.css`, `Card.module.css`, `FastingPage.module.css`, `AddFoodModal.module.css`):**
  - Corrigido o bug que escondia a chama de Streak e deixava `[🪙 —]` na barra superior ao redimensionar ou remontar no `/dashboard` (adicionado cache por usuário + fallback automático de leitura).
  - Padronizados os ícones de navegação (`HomeNavIcon`, `HabitsHeartCheckIcon`) em traço consistente (`strokeWidth="1.9"`), corrigindo o check invisível de Hábitos em abas ativas.
  - Blindados inputs nativos (`time`, `date`, `datetime-local`), `select`, `.summaryRow`, `.carouselDot` (48px no Simplificado), grids `minmax(0, 1fr)` e corrigido o alinhamento lateral da lista de alimentos no `AddFoodModal` simplificado.
- **Onboarding, Toasts, Cópias e Limpeza (`LandingPage.tsx`, `LoginPage.tsx`, `OnboardingPage.tsx`, `VerticalWheelPicker.module.css`, `WeightTrendChart.tsx`, `ToastViewport.module.css`):**
  - Redirecionado CTA principal de criação de conta na Landing/Navbar para `/onboarding`, removidos `<main>` aninhados em `/login` e `/onboarding`, atualizado preview do Modo Simplificado no Onboarding para laranja e ajustado `ToastViewport` em rotas imersivas.
  - Removidos código CSS morto de `FastingHabitCard.module.css` e componentes órfãos não utilizados (`AccountMenu`, `FoodDatabasePage`).

## [1.34.0] - 2026-12-25 — Scores Compactos no Topo, Onboarding do Jejum, Banner no Painel, Atalhos de Rotina e Otimizações Android PWA

### Adicionado
- **Card compacto de Score no topo de Exercícios e Nutrição (`CompactWeeklyScoreCard.tsx`, `ExercisesPage.tsx`, `CalorieTrackerPage.tsx`, `SimplifiedTrackerView.tsx`):**
  - Exibe um card compacto em anel no topo de `/exercicios` (**Score de Exercícios**) e na aba diária de `/rastreador` (**Score de Nutrição**, inclusive no Modo Simplificado) com link direto para `/scores`.
- **Onboarding guiado de Jejum Intermitente + Tela dedicada (`/jejum`, `/jejum/configurar`, `FastingHabitCard.tsx`, `intermittentFasting.ts`):**
  - Card de Jejum em Hábitos enxugado com botão principal único **`Descobrir meu protocolo ideal em 3 perguntas`** (substituído por **`Editar jejum`** apenas quando houver jejum ativo).
  - Tela introdutória em `/jejum/configurar` com **cards deslizantes** (*scroll-snap*) destacando os principais benefícios do jejum antes das perguntas.
  - Novo fluxo em **6 telas cheias** no visual do onboarding de cadastro (horários das refeições, intervalo confortável com opções realistas de `Até 4 horas` a `Mais de 12 horas`, experiência/objetivo, tela dedicada de recomendação/escolha livre por nível com botão **`Continuar`** fixo na base e scrollbar oculta, badge **`Sugerido`** em alto contraste, tela separada de horário de início respeitando inclusive agendamentos futuros, e tela final de confirmação com resumo e janela alimentar).
  - Nova tela cheia **`/jejum`** acessível pelo banner do Painel exibindo o plano atual no topo e o cronômetro em tempo real logo abaixo, sem pílula de streak nem barra de navegação (apenas botão circular `×`).
- **Banner ativo de jejum no Painel (`ActiveFastingBanner.tsx`, `DashboardPage.tsx`, `SimplifiedDashboardView.tsx`):**
  - Card compacto isolado posicionado acima do Resumo Diário exibindo apenas escrita objetiva e barra de progresso nas paletas do app (`"Faltam X para sua primeira refeição"` ou contagem regressiva quando agendado) enquanto houver sessão de jejum configurada.
- **Campo de versão em Configurações (`SettingsPage.tsx`, `appVersion.ts`):**
  - Adicionada linha informativa **`Versão do App`** (`v1.34.0`) na seção `Outros` em Configurações compartilhando a mesma constante do `Footer`.
- **Atalhos `"Registrar treino da rotina"` (`MemoriesCard.tsx`, `LogExerciseModal.tsx`, `ExercisesPage.tsx`):**
  - Adicionado card superior de atalho direto tanto na área de **Memórias** quanto no topo de **Registrar treino** (com acesso aos dias configurados quando o dia selecionado for descanso/sem plano, abrindo diretamente a tela de detalhes do treino).

### Alterado / Corrigido
- **Rotina Semanal e Card "Sugestão do dia" (`WeeklyRoutineModal.tsx`, `SuggestionCard.tsx`):**
  - Movido o **Atalho de adição rápida** da rotina para o topo acima das categorias musculares.
  - Dias já configurados na rotina passam a abrir em modo resumo compacto com nome do treino, músculos e botões **Editar** / **Remover**, evitando exibir o formulário completo antes de clicar em editar.
  - Removidos os chips de músculos da rotina de dentro do card **Sugestão do dia**, ampliando o destaque e o tamanho do botão de **Rotina semanal**.
- **Auditoria de performance no Android (PWA):**
  - Isolado o timer `setInterval(1000)` dentro dos componentes folha (`FastingClockPanel` e `ActiveFastingBanner`), eliminando re-renders a cada segundo em `HabitsPage` e `DashboardPage`.
  - Adicionado `useDeferredValue` e lote reduzido (`PAGE_SIZE = 40`) no `AddFoodModal.tsx`, garantindo carregamento sob demanda de `tnib-foods.json` apenas quando necessário e `loading="lazy"` + `decoding="async"` em imagens de catálogo/galeria.
  - Removido `backdrop-filter: blur(...)` em barras fixas e overlays em telas móveis/touch (`@media (max-width: 1023px), (hover: none)`) para reduzir pressão de GPU durante o scroll no Android.

## [1.33.0] - 2026-12-25 — Scores Semanais (`/scores`), Jejum Intermitente, Medalhas (`/medalhas`), Auditoria de Exercícios e Atalhos Configuráveis

### Adicionado
- **Tela dedicada de Scores em "Mais opções" (`/scores`, `ScoresPage.tsx`, `weeklyScores.ts`):**
  - Cálculo determinístico dos últimos 7 dias para **Score de Nutrição (0–100)** (aderência calórica respeitando dias flexíveis `40%`, qualidade média dos alimentos `30%`, equilíbrio de macros/proteína `20%` e hidratação/consistência `10%`) e **Score de Exercícios (0–100)** (frequência semanal vs. meta/rotina `45%`, consistência sem longos hiatos `30%`, duração/gasto energético `15%` e variedade `10%`), com anel circular e detalhamento dos pilares.
- **Jejum Intermitente em Hábitos (`FastingHabitCard.tsx`, `intermittentFasting.ts`):**
  - Suporte aos protocolos `12:12`, `14:10`, `16:8`, `18:6`, `20:4`, `OMAD 23:1` e `Personalizado` (`8h–48h`), cronômetro circular em tempo real, fase metabólica, horário previsto de término, início retroativo, encerramento/cancelamento e histórico recente persistido via `UserUiPreferences` sem alterar o IndexedDB `v5`.
- **Medalhas e Customização no Perfil (`/medalhas`, `medalsCatalog.ts`, `ProfilePage.tsx`):**
  - Catálogo declarativo de **9 medalhas evolutivas** em 4 níveis (`Bronze → Prata → Ouro → Platina`) com brasões SVG octogonais exclusivos, desbloqueio e progresso determinístico e detalhamento de níveis no modal, acessível pelo card **Medalhas** da grade `2×2` de `/perfil`.
  - Novo botão circular de **cabide** posicionado no canto superior esquerdo de `/perfil` levando diretamente para `/meu-vix`.
- **Atalho de adição rápida na Rotina (`WeeklyRoutineModal.tsx`, `ExercisesPage.tsx`):**
  - Permite registrar o treino da rotina semanal para hoje informando apenas duração e intensidade.
- **Atalhos rápidos configuráveis de Água e Passos (`SettingsPage.tsx`, `uiPreferences.ts`):**
  - Padrões `[250 ml, 500 ml]` para Água e `[500, 1.000]` para Passos, personalizáveis nos modais de metas em Configurações escolhendo qual dos 2 botões pré-definidos substituir e refletidos imediatamente no Painel e em Hábitos.

### Alterado / Corrigido
- **Auditoria do catálogo de Exercícios (`exercise-compendium.json`):**
  - Padronizados nomes, capitalizações e coerência de intensidade nos 75 itens preservando todos os IDs e códigos originais.
- **Card de Sugestão (`SuggestionCard.tsx`):**
  - Renomeado para **"Sugestão do dia"**, removendo o mascote VIX, o ícone de patinha e o link **"Ver em Memórias"**.
- **Telas internas imersivas (`App.tsx`, `InternalPageHeader.tsx`, `SettingsPage.tsx`, `ScoresPage.tsx`, `MedalsPage.tsx`, `EvolutionPage.tsx`, `EditProfilePage.tsx`, `MeuVixPage.tsx`, `CalculatorPage.tsx`):**
  - Removidas a barra de navegação inferior (`BottomNav`) e a pílula de status/streak, substituídas pelo botão circular de saída **`×`** no topo direito das telas de `Configurações`, `Scores`, `Medalhas`, `Evolução`, `Editar Perfil`, `Meu Vix` e `Metas Nutricionais`.
  - Removida a opção redundante de **Porções Caseiras** das preferências em `Configurações`.
- **Animações, Lojinha e Pop-up de Streak (`Modal.module.css`, `HabitsPage.module.css`, `ShopItemDetailPage.tsx`, `ShopPage.module.css`, `StreakCelebrationModal.module.css`):**
  - Adicionada animação vertical de subida suave (*slide-up*) nos menus suspensos/sheets do Painel, Hábitos, Perfil e Configurações.
  - Removido o rótulo redundante **"Valor do item"** acima do botão de compra na tela de detalhes da Lojinha e padronizado o tamanho do título `Lojinha`.
  - Aplicada a cor da chama equipada no botão **`Continuar`** do pop-up de ativação de streak.

## [1.32.0] - 2026-12-24 — Tabela TNIB (1.328 itens), Prompt PWA (Android/iOS) e Rodapé Fixo na Lojinha

### Adicionado
- **Integração completa do catálogo TNIB (`src/data/tnib/tnib-foods.json`, `TnibFoodRepository`):**
  - Incorporados **1.328 alimentos industrializados e de redes brasileiras** (`1.165` em `g` e `163` líquidos em `ml`), excluindo os 2 combos vazios `0/0/0/0`, `66` duplicatas de loja/gramatura e sufixos `-2`, removendo indicações de peso/volume dos nomes comerciais (preservando teores proteicos como `15g` e `21g` e explicitando sabores ausentes em `104` suplementos/proteicos) e anulando (`null`) 10 campos fisicamente impossíveis (`saturatedFatG > fatG` e `fiberG > 100`) sem alterar os valores válidos originais.
  - Preservação estrita dos nomes originais limpos (`food.name`) e exibição discreta da marca inferida pelo prefixo na segunda linha (`brandOrNotes`), além de indexação por marca na busca unificada (`foodSearch.ts`).
  - Adicionado selo próprio **`tnib-seal.png`** ao detalhe do alimento (`AddFoodModal`) e badges `TNIB`, mantendo `verified-seal.png` exclusivo para TACO/TBCA e `ai-seal.png` para `ai_estimated`/`supplement`.
  - Mantida compatibilidade total com o **IndexedDB `v5`** (zero migração de schema) e validação de backup JSON (`FoodSource = 'tnib'`).
- **Instalação PWA nativa e guia iOS (`usePwaInstall`, `PwaInstallBanner`, `PwaIosInstallModal`):**
  - Detecção automática de execução já instalada (`standalone` / `fullscreen`), suprimindo avisos quando o app já está na Tela de Início.
  - Captura global de `beforeinstallprompt` e `appinstalled` para Android/navegadores compatíveis + instruções visuais para Safari no iOS, com banner discreto no topo do Painel (dispensável via `localStorage`) e atalho permanente **`Instalar aplicativo`** em `Configurações`.

### Alterado / Corrigido
- **Detalhe de item na Lojinha (`ShopItemDetailPage.tsx`):**
  - Bloco de preço em NutryCoins e botão principal (`Comprar` / `Equipar` / `Equipado` / `Estoque cheio` / `Saldo insuficiente`) movidos para rodapé fixo translúcido com `backdrop-filter`, borda superior sutil e `env(safe-area-inset-bottom)`, com `padding-bottom` compensado no conteúdo principal.
- **Calibração do Health Score (`foodHealthScore.ts`):**
  - Estendida a classificação para cobrir categorias e itens da TNIB (`Sobremesas e sorvetes`, `Lanches e pizzas`, sementes adoçadas e biscoitos/rosquinhas integrais), garantindo coerência entre alimentos industrializados e in natura.

## [1.31.1] - 2026-12-24 — Detalhes da Lojinha, Bônus Passivos de Fogos, Busca Limpável, Login Midnight e Pop-up Dinâmico de Streak

### Adicionado
- **Página dedicada para cada item da Lojinha (`/loja/:itemId`):**
  - Nova tela `ShopItemDetailPage.tsx` exibindo preview ampliado com glow, categoria/raridade, descrição, card dedicado de efeito/bônus passivo, preço em NutryCoins e botão de ação fixado na base da tela.
- **Confirmação de compra na Lojinha (`ShopPurchaseConfirmModal`):**
  - Ao clicar para adquirir um item tanto na vitrine quanto na página de detalhes, abre modal de confirmação com saldo atual e saldo após a compra antes de debitar NutryCoins.
- **Bônus passivos por raridade de Fogo (`streakShop.ts`, `ShopService.ts`, `DashboardPage.tsx`):**
  - **Comum (`Chama Ovo`):** sem multiplicador adicional (`1x`).
  - **Rara (`Chama Prateada`):** `1,5x` NutryCoins relacionados a metas diárias.
  - **Épica (`Chama Obsidiana`):** `2x` NutryCoins relacionados a metas diárias.
  - **Lendária (`Chama Cósmica`):** `2x` NutryCoins relacionados a refeições concluídas.
- **Botão `×` na busca de alimentos (`AddFoodModal`):**
  - Limpeza rápida condicional exibida quando há texto digitado em `Pesquisar alimento`, preservando o foco no input.

### Alterado / Corrigido
- **Lojinha (`ShopPage`, `streakShop.ts`, `streakFlame.ts`):**
  - Nomes das chamas da loja traduzidos para PT-BR (`Chama Ovo`, `Chama Prateada`, `Chama Obsidiana`, `Chama Cósmica`).
  - Botão superior da vitrine substituído por `×` (`Fechar Lojinha`), retornando diretamente para a rota anterior fora de `/loja` sem voltar para o último item visualizado.
- **Tela de Login (`/login`, `LoginPage.tsx`, `App.tsx`):**
  - Removidos `<Footer />` e `<Navbar />` globais da tela de Login, aplicando o layout *midnight* + esmeralda alinhado ao `/onboarding` (botão circular `←`, card *midnight*, inputs de `48px` com toggle de senha, checkbox customizado e botão *pill*).
- **Pop-up comemorativo de Streak (`StreakCelebrationModal`, `StreaksPage`, `streakFlame.ts`):**
  - Glow radial, halo da chama, destaque e dias ativos do pop-up agora acompanham dinamicamente a cor do fogo equipado via `getStreakFlameTheme`.

## [1.31.0] - 2026-12-24 — Refino Minimalista (Streaks, Onboarding Conversacional, Hub Perfil, Separação de Configurações e Metas em 2 Abas)

### Adicionado
- **Onboarding Conversacional inspirado no BitPal (`OnboardingPage`, `VerticalWheelPicker`, `VIX_Perguntas.png`):**
  - Mascote pensativo (`VIX_Perguntas.png`) com balão de fala arredondado e micro-animação CSS no topo das etapas de pergunta, barra segmentada em 3 blocos e transição direcional horizontal entre etapas.
  - Telas individuais com roleta vertical (`VerticalWheelPicker`) para **Idade** (`anos`), **Altura** (`cm`), **Peso atual** (duas roletas independentes para inteiro + decimal em `kg` com card adaptativo de **IMC**) e **Peso desejado** (inteiros exatos em `kg` com variação percentual).
  - Slider customizado de **ritmo semanal** (`Devagar | Ideal Recomendado | Rápido`) com estimativa de data da meta, tela **`Personalizando seu plano`** com pergunta de fim de semana integrada aos **Dias Flexíveis** (`[0, 6]` com bônus calórico semanal) e telas limpas de **Orçamento Calórico Diário** e **Meta Diária de Água**.
  - Etapa inicial de criação de conta (`account`) reformulada com botão voltar para `/`, card *midnight* centralizado, campos com botão de exibir/ocultar senha, checkbox customizado e balão de fala sem duplicação da pergunta; na landing mobile (`< 1024px`), substituição do VIX pela marca `Nutryon` em destaque, carrossel horizontal deslizante de funcionalidades (**Tema Simplificado**, **Catálogo Extenso**, **Exercícios Catalogados** e **Score de Alimentos**), padronização da paleta verde e CTAs `Começar agora` / `Já possuo uma conta`.
- **Separação de Configurações e Backup compartilhado (`SettingsPage.tsx`, `AccountBackupModal.tsx`):**
  - Nova página dedicada `SettingsPage` (`/configuracoes`) organizando `Metas`, `Preferências do App`, `Dados` e `Outros`, desacoplada dos dados de conta em `EditProfilePage` (`/perfil/editar`).

### Alterado / Corrigido
- **Streaks (`StreaksPage`, `streakFlame.ts`):**
  - Animação suave de subida ao abrir `/streaks`; chama permanece apagada (`extinguished`) enquanto `!summary.isTodayCompleted`; removida a repetição numérica abaixo do contador principal e a frase `"Dias seguidos construindo hábitos mais fortes."`; dias consecutivos no calendário ligados por barra horizontal translúcida contínua.
- **Hub Perfil (`ProfilePage`):**
  - Hero centralizado com VIX (sem glow de fundo, mantendo o balão de interação no fluxo normal para não colidir com a pílula de streak e com suavização inferior contínua), nome do usuário e dica logo abaixo; nova grade rápida `2×2` (`Meu VIX`, `Lojinha`, `Editar Perfil`, `Evolução`) e bloco unificado `"MAIS OPÇÕES"` (`Resumo diário`, `Metas Nutricionais`, `Configurações`, `Backup e dados`, `Sair`).
- **Editar Perfil (`/perfil/editar`):**
  - Mantido focado em identidade e conta (`Escolher avatar VIX`, nome, credenciais, data de nascimento, cidade, sexo biológico e nova opção **`Altura`** editável mesmo antes do onboarding completo).
- **Metas (`/calculadora`):**
  - Título simplificado para `Metas`, removidos texto introdutório e campos corporais redundantes (substituídos pelo link `"Atualizar dados corporais →"`), reorganizado em duas abas (`Plano` | `Rotina`), stepper `-` / `+` de `1 kg` em `Peso desejado`, cards compactos de ritmo com 1 linha resumo, contador `0/3` nos **Dias Flexíveis** com status dinâmico curto e botão *pill* full-width `Atualizar metas` ao final do formulário.

## [1.30.1] - 2026-12-23 — Centralização do Card de Intensidade e Remoção do Espaço Superior Excessivo no Android

### Corrigido
- **Card de intensidade centralizado (`LogExerciseModal.module.css`):**
  - Reorganizados `.controlInlineRow` e `.intensityPillGroup` (`Leve | Moderada | Intensa`) em layout centralizado (`flex-direction: column; align-items: center; margin-inline: auto; max-width: 320px`) em ambos os modos (**Padrão** e **Simplificado**), eliminando o alinhamento à esquerda quando ocorria quebra em telas estreitas.
- **Espaço superior excessivo no Android PWA (`tokens.css`):**
  - Removida a regra `html[data-android-standalone='true'] { --safe-top: max(env(safe-area-inset-top, 0px), 38px); }` que forçava `38px` artificiais de recuo no topo mesmo quando o Android WebAPK já posiciona o viewport abaixo da barra de status (`env(safe-area-inset-top) === 0px`), mantendo `--safe-top: env(safe-area-inset-top, 0px);` fiel ao sistema operacional em iOS e Android.

### Testes
- Adicionada verificação em `themePreference.test.ts` garantindo ausência do override fixo de `38px` para `--safe-top` em `tokens.css`.

## [1.30.0] - 2026-12-23 — Catálogo IA (`ai_estimated`), Filtro de Crus, Health Score Recalibrado e Modo Simplificado nos Detalhes

### Adicionado
- **Expansão do Catálogo com Estimativas por IA (`src/data/ai/ai-foods.json`, `AiFoodRepository.ts`, `resolveCatalogFood.ts`, selo `IA+`):**
  - Integrados **433 alimentos** em `ai_estimated` sem migração do IndexedDB `v5`: base curada de pratos cotidianos brasileiros, lanches, sobremesas, bebidas e os 5 suplementos esportivos migrados com seus IDs originais (`supp-*`) para preservar histórico, favoritos e receitas salvas.
  - Novo selo visual **`IA+`** (`public/assets/badges/ai-seal.png`, alinhado ao tamanho do selo azul **Verificado** exclusivo da TACO e TBCA) com fallback compatível para registros históricos `source === 'supplement'`.
- **Scripts de Auditoria e Curadoria (`scripts/foods-audit-and-integrate.mjs`, `scripts/filter-raw-foods.mjs`, `scripts/audit-health-score.mjs`):**
  - Validação automatizada de schema, duplicatas, consistência de Atwater e distribuição do Health Score sobre todo o catálogo unificado (**3.079 itens**).

### Alterado / Corrigido
- **Curadoria de Alimentos Crus (`taco-foods.json`, `tbca-foods.json`, `metadata.ts`):**
  - Removidas variações cruas não consumidas cruas (carnes, aves, peixes/frutos do mar exceto sashimi/carpaccio/ceviche, grãos/leguminosas/massas que exigem cocção e tubérculos/raízes crus), mantendo frutas, hortaliças/verduras de salada, oleaginosas, sementes, aveia e farinhas. Catálogo oficial curado: **494 TACO** + **2.152 TBCA/USP**.
- **Recalibração do Health Score (`foodHealthScore.ts`):**
  - Curva suave no acúmulo de penalidades com preservação estrita de `null` neutro e tetos calibrados por processamento (frutas/in natura `75–98`, equilibrados `60–79`, moderados `40–59`, ultraprocessados doces/salgados/embutidos `20–39`, refrigerantes/balas concentradas `5–19`).
  - Correção de falsos positivos e consistência entre variantes (`Sorvete sabor passas ao rum`, versões `zero açúcar`/`fit`, `Açaí`, `Crepioca`, `Pasta de amendoim com whey`, `Bolo integral de banana com aveia`, `Amendoim japonês`, `Tortilha de milho crocante` e `Milkshakes`).
- **Detalhes de Alimento e Exercício no Modo Simplificado (`AddFoodModal.tsx`, `AddFoodModal.module.css`, `LogExerciseModal.tsx`):**
  - Tela de detalhes do alimento no Modo Simplificado alinhada ao tema laranja, com grade `3×1` de medidas caseiras + multiplicadores, controle manual ampliado e remoção de tags abaixo do score, fibra no card calórico, gordura saturada/açúcares/sódio e vitaminas/minerais.
  - Tela de detalhes do exercício no Modo Simplificado com ocultação da pill `MET`, da linha `Fator MET` e dos 3 cards inferiores (`Batimento Est.`, `Impacto`, `Tipo`), preservando o Modo Padrão intacto.
- **Barra de Status e Glows no Android PWA (`index.html`, `vite.config.ts`, `UiPreferencesProvider.tsx`, `reset.css` e CSS Modules):**
  - Alinhados `<meta name="theme-color">` e o manifesto PWA (`background_color` e `theme_color`) a `#0f172a` (`--color-bg-base`), aplicado `background-color: var(--color-bg-base)` em `html` e removidas máscaras de atenuação no topo para glows contínuos até `top: 0`.

### Testes
- Atualizadas e ampliadas as suítes `foodHealthScore.test.ts`, `foodPresentation.test.ts`, `tacoFoodRepository.test.ts`, `CalorieTrackerService.test.ts`, `ExerciseFlow.test.tsx`, `SimplifiedModeFlow.test.tsx`, `FoodSelectionUx.test.tsx`, `FoodDatabasePage.test.tsx`, `themePreference.test.ts` e `VixProfileFlow.test.tsx`.

## [1.29.1] - 2026-12-23 — Correção das Bordas dos Cards (`--border-card-midnight`) e Contraste dos Switches

### Corrigido
- **Bordas dos cards em ambos os temas (`Card.module.css` e 21 CSS Modules):**
  - Corrigida declaração CSS inválida `border: 1px solid var(--border-card-midnight);` (que duplicava `1px solid` porque `--border-card-midnight` já é um *shorthand* completo `1px solid ...`) e `border-color: var(--border-card-midnight);` (`FoodDatabasePage.module.css`), restaurando a borda nítida em **Hábitos**, **Perfil**, **Editar Perfil**, **Meu VIX**, **Lojinha**, **Streaks**, **Evolução**, **Refeições**, **Calculadora**, **Onboarding** e **Resumo Diário**, tanto no Tema Escuro quanto no Tema Claro (incluindo bordas semânticas no Modo Simplificado).
  - Unificado `Card.module.css` para usar `--surface-card-midnight`, `--border-card-midnight` e `--shadow-card-midnight`, alinhando também os cards de **Configurações** (`/configuracoes`).
- **Calibração da superfície *midnight* (`tokens.css`):**
  - Ajustado `--surface-card-midnight` no Tema Escuro para o tom `#0F1726` (`linear-gradient(180deg, rgba(16, 25, 41, 0.97) 0%, rgba(14, 21, 36, 0.99) 100%)`), mantendo `--border-card-midnight` (`rgba(148, 163, 184, 0.14)`), `--shadow-card-midnight` (`rgba(2, 6, 23, 0.36)`) e `--surface-panel-inset: #0b1220` para destacar as bordas com contraste natural sem escurecer em excesso.
- **Contraste dos switches (`.switchThumb`):**
  - Restaurado `background: #ffffff;` em `HabitsPage.module.css`, `SimplifiedHabitsView.module.css`, `EditProfilePage.module.css`, `SettingsPage.module.css` e `AccountMenu.module.css` para evitar bolinha escura dentro do trilho no Tema Escuro.
- **PWA no Android — barra de status e corte do glow (`androidSafeArea.ts`, `tokens.css`, `layout.css` e modais):**
  - Adicionado `--safe-top` centralizado com fallback mínimo de `38px` quando o app roda em PWA *standalone*/*fullscreen* no Android (`html[data-android-standalone="true"]`), evitando corte do topo de todas as páginas, barra de navegação e modais *fullscreen* quando o sistema usa *edge-to-edge* com `env(safe-area-inset-top)` igual a `0px`.
  - Reposicionado o centro vertical dos *glows* de **Streaks**, **Detalhes do Alimento**, **Receitas**, **Detalhes do Exercício** e **Resumo Diário** abaixo da área da barra de status e aplicada atenuação suave no topo em PWA Android *standalone* para eliminar a linha reta de corte.

### Testes
- Adicionado teste de regressão em `themePreference.test.ts` garantindo zero usos inválidos do *shorthand* `--border-card-midnight`.

## [1.29.0] - 2026-12-23 — Tema Claro (`@nutryon_claro`), Padronização Semântica de Cards, Glows/Gráficos e Novos Menus Rápidos

### Adicionado
- **Seletor e Suporte Reativo de Tema (`uiPreferences.ts`, `backupValidators.ts`, `UiPreferencesProvider.tsx`, `EditProfilePage.tsx`):**
  - Adicionado `themePreference` (`'dark' | 'light' | 'system'`, padrão `'dark'`) em `UserUiPreferences` sem migração do IndexedDB `v5`, com validação opcional de backup.
  - Sincronização instantânea de `html[data-theme]`, `<meta name="theme-color">` (`#090a14` no escuro / `#F4F6F9` no claro) e listener para `prefers-color-scheme: light` no modo `Sistema`, mantendo rotas públicas deslogadas no Tema Escuro padrão.
  - Nova linha **`Tema`** (`Escuro · Claro · Sistema`) em **Editar Perfil → Minhas Preferências** com seleção imediata sem recarregar a página.
- **Paleta Semântica `@nutryon_claro` e Migração de CSS Modules (`tokens.css`, `reset.css`):**
  - Tokens semânticos unificados (`--bg-base`, `--bg-surface`, `--bg-elevated`, `--border-subtle`, `--text-primary`, `--color-warning-surface`, `--color-warning-text`, `--color-success-soft`, `--color-success-text`, etc.) convertidos em toda a interface, cobrindo **Modo Padrão** (esmeralda `#059669` / `#10B981`) e **Modo Simplificado** (laranja `#EA580C` / `#F97316` com variantes claras das superfícies semânticas).

### Alterado / Corrigido
- **Glows Sutis, Halo do VIX e Gráficos entre Temas (`tokens.css`, `StreaksPage`, `StreakCelebrationModal`, `DailyWeeklySummaryModal`, `ShopPage`, `AddFoodModal`, `RecipeBuilderModal`, `LogExerciseModal`, `SuggestionCard`, `VixInteractiveAvatar`, `MeuVixPage`, `OnboardingPage`, gráficos SVG):**
  - Introduzidos tokens `--glow-opacity-peak` / `--glow-opacity-mid` para suavizar halos radiais no Tema Claro em `/streaks`, pop-up de streak, `/loja`, resumo diário e detalhes de alimento/receita/exercício.
  - Adicionado halo suave (`--vix-light-halo`) atrás dos avatares **VIX** no Tema Claro mantendo chamas, `NutryCoin` e itens da Lojinha limpos sem medalhões extras.
  - Padronizados os eixos, grades e pontos de `WeightTrendChart`, `HabitTrendChart`, `CalorieHistoryChart`, `PerformanceCard` e `NutritionReportsSection` com `--chart-grid`, `--chart-axis`, `--chart-radar-grid` e `--chart-radar-axis`.
- **Revisão de Contraste no Tema Claro e Modo Simplificado (`Modal`, `LogExerciseModal`, `ShopPage`, `AddFoodModal`, `HabitsPage`, `SimplifiedHabitsView`, `HabitMetricsSection`, `SimplifiedTrackerView`):**
  - Corrigidos contrastes em `.formImmersive` dos detalhes de exercício, botões de saída (`×`) e retorno, barra da carteira e abas da Lojinha, avisos de alimentos crus/alertas, bloco *"Ajustar metas de referência"* em `/evolucao`, balão de fala do VIX, valores principais e atalho de métricas em `/habitos`, além de botões mais nítidos (`+ 1.000` / `+ 2.500 passos`) no card **Passos** de `SimplifiedHabitsView`.
- **Redesenho dos Menus Suspensos Rápidos da Dashboard (`QuickHabitModals.tsx`, `QuickHabitModals.module.css`):**
  - **`QuickWeightModal`:** título `Peso`, meta centralizada abaixo, stepper circular `−` / `+` de `±0,1 kg` com valor grande editável no centro e remoção de `Último peso`, `Observação (opcional)` e link externo.
  - **`QuickSleepModal`:** números grandes de horas (`h`) e minutos (`min`) sem caixa ao redor posicionados acima dos atalhos (`6h · 7h · 7h30 · 8h · 9h`), removendo `Registro atual`, `Duração exata` e link para Hábitos.
  - **`QuickStepsModal`:** total centralizado com stepper `−` / `+` de `±500` passos e atalhos (`+1.000`, `+2.500`) logo abaixo, removendo `Total atual` e link para Hábitos.

### Testes
- Adicionados `themePreference.test.ts` e `QuickHabitModals.test.tsx`; atualizado `VixProfileFlow.test.tsx` cobrindo alternância `Escuro · Claro · Sistema` em `/perfil/editar`.

## [1.28.1] - 2026-12-23 — Acabamento Desktop (`>= 1024px`), Histórico em Hábitos, Glow de Streaks e Páginas Públicas Midnight

### Alterado / Corrigido
- **Navbar desktop proporcional (`tokens.css`, `Navbar.tsx`, `Navbar.module.css`, `UnifiedStatusPill.module.css`):**
  - Ajustada altura para `70px` (`--navbar-height: 4.375rem`), breakpoint compacto de tablet em `max-width: 1023px` para habilitar a barra completa em `1024px+`, logo `md` no desktop, ícones em `17px`, espaçamento/tipografia ampliados nos links e pílula de status equilibrada (`46px`).
- **Aba `Exercícios` em 3 colunas no desktop (`ExercisesPage.module.css`, `SuggestionCard.module.css`, `MemoriesCard.module.css`, `PerformanceCard.module.css`):**
  - Grade desktop (`>= 1024px`) ajustada para 3 colunas lado a lado (`Sugestão` · `Memórias` · `Performance`) dentro de `1280px`, com `align-items: stretch` e preenchimento interno uniforme entre os cards.
- **Limite de histórico em `Hábitos` (`HabitsPage.tsx`, `HabitsPage.module.css`):**
  - Exibição padrão dos **5 registros** mais recentes com botão discreto **`Ver mais`** / **`Mostrar menos`** (`aria-expanded`) a partir do 6º item para alternar todos os registros carregados (até 30 dias).
- **Remoção do `<Footer />` global em telas internas (`App.tsx`, `Footer.tsx`):**
  - Ocultado em todas as rotas internas autenticadas tanto no desktop quanto no mobile, preservado apenas nas rotas públicas (`/`, `/sobre`, `/termos`, `/privacidade`, `/login`, `/cadastro`) e atualizado com `v1.28.1`.
- **Glow radial no header de `/streaks` (`StreaksPage.module.css`):**
  - Ajustados raios da elipse, máscara vertical suave e deslocamento `top: var(--navbar-height)` em `>= 769px`, eliminando cortes retos nas bordas e sob a barra superior.
- **Páginas públicas no estilo *midnight* (`AboutPage.tsx`, `AboutPage.module.css`, `TermsPage.tsx`, `PrivacyPage.tsx`):**
  - Substituídos os cards legados por `.midnightCard` (`--surface-card-midnight`, `--border-card-midnight`, sem animações), melhorando espaçamento, leitura à esquerda e `scroll-margin-top`.

### Testes
- Adicionados cenários em `HabitsFlow.test.tsx` (limite de 5 registros e alternância `Ver mais` / `Mostrar menos`) e `NavigationResponsive.test.tsx` (`1024px`, ocultação do `Footer` em telas internas e preservação em `/sobre`, `/termos` e `/privacidade`).

## [1.28.0] - 2026-12-22 — Criação de Receitas, Menu de Criação, Resumo Diário em 2 Etapas e Deltoide Medial

### Adicionado
- **Criação e lançamento de Receitas (`RecipeBuilderModal`, `SavedMealService`, `savedMealUtils.ts`, `backupValidators.ts`):**
  - Fluxo em 2 etapas em tela cheia (`Criar uma receita` com nome, stepper de rendimento em porções, preparo opcional e seleção aninhada de ingredientes via `AddFoodModal` `nested`, com edição inline de gramas/ml e remoção; Etapa 2 com prévia visual no formato de detalhe de alimento, Score de Saúde e alternância `1 porção` / `Receita inteira`), usando a store `saved_meals` sem migração do IndexedDB `v5`.
  - Pílula **`Receitas`** no `AddFoodModal` para lançar receitas salvas com ajuste de porções direto na refeição e menu **`O que você deseja criar?`** ao tocar em `+ Criar Alimento` (`Alimento individual` ou `Nova receita`).
- **Deltoide medial no Modo Padrão (`muscleGroups.ts`, `exercise.ts`):**
  - Adicionado `lateral_deltoids` (`Deltoide medial`) totalizando **20 grupos musculares** no Modo Padrão, mantendo os **10 grupos** do Modo Simplificado (`Ombros` cobrindo os três deltoides).

### Alterado / Corrigido
- **Criação rápida de alimento em 2 etapas (`QuickCreateFoodForm`):**
  - Refatoração para tela cheia em 2 passos (Etapa 1: nome e categoria; Etapa 2: unidade, porção/100g e macronutrientes), sem textos instrucionais redundantes ou referências a nomes de tabelas.
- **Resumo Diário em 2 passos (`DailyWeeklySummaryModal`, `dailyWeeklySummary.ts`, `SummarySnapshotService`):**
  - Remoção do Resumo Semanal para foco no **Resumo Diário**, com chamada *midnight* no Painel e modal em tela cheia (`100dvh`, glow de fundo, botão circular translúcido de saída e cards translúcidos com 4 pontos por etapa: `Onde você mandou bem` e `No que focar agora`).
- **Dashboard Padrão (`DashboardNutritionSection`, `DashboardPage`, `CalorieArcGauge`, `DashboardSummaryCard`, `ProgressBar`):**
  - Removidos o título `"Nutrição"` e o link `"Ver tudo"` do card de refeições na Dashboard; padronização dos tons de verde da Dashboard para `--color-brand-primary` / `--color-brand-primary-hover`.
  - Correção de empilhamento (`Modal` `nested` com `z-index: calc(var(--z-modal) + 40)`) para que o seletor de ingredientes abra acima do `RecipeBuilderModal` no desktop e mobile.

### Testes
- Atualizados `SavedMealsFlow.test.tsx`, `SavedMealService.test.ts`, `savedMealUtils.test.ts`, `DailyWeeklySummaryFlow.test.tsx`, `dailyWeeklySummary.test.ts`, `CustomFoodsFlow.test.tsx`, `FoodSelectionUx.test.tsx`, `DashboardRedesignFlow.test.tsx`, `muscleGroups.test.ts`, `muscleRecovery.test.ts`, `ExerciseFlow.test.tsx` e `VixProfileFlow.test.tsx`.

## [1.27.0] - 2026-12-22 — Nova Aba Exercícios Midnight, Rotina Semanal Recorrente, Radar/Heatmap e Otimizações de Performance

### Adicionado
- **Domínio muscular expandido e rotina semanal (`muscleGroups.ts`, `exerciseSuggestion.ts`, `uiPreferences.ts`, `backupValidators.ts`):**
  - Mapeamento com **21 subgrupos anatômicos** (`DetailedMuscleGroup`, Modo Padrão), **6 categorias-mãe** (`LegacyMuscleGroup`, Modo Simplificado) e preservação integral de `'quads'` legado no IndexedDB `v5`.
  - **Rotina Semanal Recorrente (`weeklyExerciseRoutine`):** configuração única Seg–Dom por dia da semana com divisão muscular ou **`Descanso programado`**, persistida em `UserUiPreferences` sem migração do IndexedDB `v5`.
  - **Motor de sugestão diária (`buildDailyExerciseSuggestion`):** prioriza grupo muscular recuperado há mais tempo e exercícios favoritados (`favoriteExerciseIds`), com fallback neutro para iniciantes ou usuários apenas de cardio.
- **Novos cards de `/exercicios` no tema *midnight* (ambos os modos):**
  - **`SuggestionCard` (`Sugestão`):** foco recomendado, ponte com gasto calórico diário no Modo Padrão, barra de meta semanal editável (`1x–7x/sem`), 3 indicadores compactos (`Treinos`, `Minutos`, `Kcal`) e botão `+ Registrar exercício`.
  - **`TodayWorkoutCard` (`Seu treino de hoje`):** 4 estados completos (treino programado pendente com botão **`Registrar agora`** pré-selecionando músculos, treino concluído, descanso programado e estado neutro sem rotina).
  - **`MemoriesCard` (`Memórias`):** grade compacta de **14 dias** + modal **`Ver tudo >`** mensal, diferenciando **Treinado** (escala por intensidade no Padrão / marcador simples no Simplificado), **Descanso programado** e **Perdido** discreto, com detalhes do dia selecionado abaixo.
  - **`PerformanceCard` (`Performance`):** **gráfico de radar** (6 regiões-mãe) com toggle **`Atividade | Recuperação`** + barras dos **21 subgrupos** no Modo Padrão (ou resumo cardiovascular quando houver apenas cardio), e versão enxuta apenas com **`Atividade`** nas **6 categorias-mãe** no Modo Simplificado.

### Alterado / Corrigido
- **Tema *midnight* no Modo Simplificado de `/exercicios`:** removidas as sobrescritas coral/rosa (`--semantic-exercise-*`) em `ExercisesPage.module.css` e `ExerciseEntryCard.module.css`.
- **`LogExerciseModal`:** suporte a `initialMuscleGroups` e `initialActivityId`, 21 subgrupos + aviso compacto de **impacto na recuperação** (`< 24h`) no Modo Padrão, 6 categorias-mãe sem aviso de fadiga no Modo Simplificado, debounce (`160ms`), pré-normalização e paginação (`35` por lote).
- **Alinhamento horizontal do Dashboard Desktop (`DashboardNutritionSection.tsx`):** removido o título `"Nutrição"` acima do card de refeições e movido o atalho `Ver tudo` para dentro do card para alinhar a faixa superior `.topBand` em `1280px+`.
- **Performance em `AddFoodModal` e `CalorieTrackerService`:** substituído `limit: Number.MAX_SAFE_INTEGER` por `limit: visibleCount`, pré-ordenação de TACO/TBCA no carregamento único, cache isolado de categorias, separação do efeito de coleções locais (`Recentes`/`Favoritos`), estabilização dos callbacks para preservar `React.memo` e debounce em `180ms`.

### Testes
- Adicionados `muscleGroups.test.ts` e `exerciseSuggestion.test.ts`; atualizados `muscleRecovery.test.ts`, `backupValidators.test.ts` e `ExerciseFlow.test.tsx`.

## [1.26.1] - 2026-12-22 — Polimento iOS/Android, Pilha de Voltar nos Modais, Cards Midnight e Telas Imersivas

### Corrigido
- **Espaçamento inferior e `height: 100dvh` em modais fullscreen no iOS (`Modal.module.css`, `AddFoodModal.module.css`, `LogExerciseModal.module.css`):**
  - Aplicados `position: fixed; inset: 0; height: 100vh; height: 100dvh;` nos containers raiz fullscreen com `padding-bottom: 0` no wrapper externo e `env(safe-area-inset-bottom)` aplicado uma única vez nos rodapés fixos (`.batchBar`, `.detailFooter`, `.immersiveFooter`, `.stickyFooter`, `.simplifiedDrawer`), eliminando a faixa vazia duplicada no iOS/PWA.
- **Pilha de histórico e gesto "Voltar" no mobile (`useModalBackHistory.ts`, `Modal.tsx`, `AddFoodModal.tsx`, `LogExerciseModal.tsx`):**
  - Criado `useModalBackHistory` (pilha LIFO via `pushState` / `popstate`) para desfocar inputs ativos antes de fechar e recuar exatamente uma sub-etapa por vez (*Detalhes do Alimento* → *Adicionar Alimento* preservando a listinha; *Criar Alimento* → busca; *Banner de descarte* → *Adicionar Alimento*; *Detalhes do Exercício* → *Escolher Exercício*).
- **Glow até a status bar e `theme-color` (`index.html`, `vite.config.ts`, `layout.css`, `StreaksPage.module.css`, `AddFoodModal`, `LogExerciseModal`):**
  - Sincronizado `#090a14` em `index.html` e `vite.config.ts`, removida a transformação em `nutryonRouteEnter` que recortava camadas `fixed`, e posicionadas camadas dedicadas de `radial-gradient` em `top: 0; left: 0; right: 0;` atrás de `env(safe-area-inset-top)` em `/streaks`, `AddFoodModal` e `LogExerciseModal`.
- **Barra inferior da listinha (`AddFoodModal.module.css`):**
  - Alinhamento horizontal consistente com os cards da busca (`.batchDock` em largura total no mobile e `.batchBar` alinhada em `1.1rem`), superfície *midnight* unificada (`rgba(9, 15, 27, 0.98)` / `#0b1220`), borda `1px solid rgba(255, 255, 255, 0.08)` e remoção do glow sob `.batchConfirmBtn`.

### Alterado / Polimento Visual
- **Padronização *midnight* na Dashboard Padrão (`tokens.css`, `DashboardSummaryCard`, `DashboardNutritionSection`, `DashboardHabitsBodySection`, `DashboardPage`):**
  - Extraídos tokens `--surface-card-midnight`, `--border-card-midnight` e `--shadow-card-midnight` aplicados uniformemente em todos os cards da Dashboard no Modo Padrão, mantendo a Dashboard Simplificada intacta.
- **Animação `slideUp` nos detalhes (`AddFoodModal.module.css`, `LogExerciseModal.module.css`):**
  - Transição `translateY(100%) -> translateY(0)` (`260ms cubic-bezier(0.22, 1, 0.36, 1)`) ao abrir **Detalhes do Alimento** (`.detailPaneFullscreen`) e **Detalhes do Exercício** (`.detailsStage`), respeitando `prefers-reduced-motion`.
- **Experiência imersiva sem `BottomNav` em `/streaks` e `/loja` (`App.tsx`, `BottomNav.tsx`, `layout.css`, `ShopPage.tsx`):**
  - Ocultada a `BottomNav` (e seu padding no container) nas rotas `/streaks` e `/loja`; na **Lojinha**, removida a pílula superior de Streak/NutryCoins e adicionado botão circular transparente de retorno (`ArrowLeft`) alinhado a `/streaks`.

### Testes
- Adicionados cenários em `FoodSelectionUx.test.tsx`, `ExerciseFlow.test.tsx` e `NavigationResponsive.test.tsx` cobrindo navegação `popstate` em sub-etapas/teclado e ocultação da `BottomNav` e pílula superior em `/streaks` e `/loja`.

## [1.26.0] - 2026-12-22 — Redesign Analítico do Modo Padrão, Score de Saúde, Streaks Imersiva e Padronização Visual

### Adicionado
- **Score de Saúde (`0–100`) e micronutrientes (`% VD`) no `AddFoodModal`:**
  - Criado `foodHealthScore.ts` (`calculateFoodHealthScore`, `resolveMicronutrientDailyValues`) com cálculo determinístico a partir dos campos nutricionais reais do alimento, 4 faixas coloridas (`Muito saudável`, `Saudável`, `Pouco saudável`, `Não saudável`), até 2 justificativas curtas e exibição apenas dos micronutrientes preenchidos.
- **Métricas analíticas e favoritos de treino (`exerciseCalculator.ts`, `LogExerciseModal`):**
  - Adicionado `estimateExerciseDetailMetrics` (gasto por minuto `kcal/min`, estimativa de frequência cardíaca, nível de esforço, impacto percentual na meta e tipo de atividade) **sem `"~"`**.
  - Adicionado `favoriteExerciseIds` em `UserUiPreferences` e validação em `backupValidators.ts` (sem migração do IndexedDB `v5`).
  - Adicionado `getDeduplicatedPickerExercises` para mesclar variações redundantes de intensidade no seletor de treino mantendo os `75` itens originais e códigos históricos intactos.
- **Ativo oficial de verificação (`public/assets/badges/verified-seal.png`):**
  - Selo azul `.png` aplicado ao lado do título nos detalhes de alimento (`TACO`/`TBCA`) e exercício (`Compêndio Oficial`), sem texto redundante ao lado.

### Alterado / Corrigido
- **Card de Resumo da Dashboard (`DashboardSummaryCard`, `CalorieArcGauge`, `DashboardPage`):**
  - Novo anel circular `360°` com rótulos **`Restantes`** / **`Excedidas`**, métricas `Consumidas · Meta · Gastas` à direita, 3 mini-cards de macros com barras de progresso e acordeão `Detalhes` na base.
  - Removido o título `Resumo`, removido o glow verde de fundo (fundo *midnight* limpo) e removida a sugestão de inserir a primeira refeição do dia no Tema Padrão.
- **Central de Streaks Imersiva (`/streaks`):**
  - Adicionada `collectActiveStreakDates` (`streakCalculator.ts` / `StreakService.ts`), topo com título + botão circular `×` transparente de borda sutil (sem pílula de status), glow radial contínuo por chama ativa, calendário mensal navegável aproximado do hero (sem barra de meta) e seção expansível **`Ver detalhes`** para chamas e escudos.
- **`AddFoodModal` e `LogExerciseModal` (Modo Padrão):**
  - Listagem geral de alimentos unificada com a estrutura limpa do Modo Simplificado (busca, pílulas horizontais e cards com `+` circular) em paleta *midnight* + esmeralda padronizada.
  - Suporte a `hideHeader` no `Modal` para detalhe imersivo fullscreen mobile com botões circulares `←` e `×` transparentes de borda sutil.
  - No detalhe do alimento: cabeçalho limpo sem categorias/código de tabela, toggle **`Caseira` | `Manual`** no topo, medidas caseiras em lista uniforme com multiplicadores em esmeralda e botão **`Guia`**, stepper manual centralizado sem presets de gramatura (botões `40px`) e rodapé híbrido (**`Listinha`** + **`Adicionar à refeição`**).
  - No detalhe do exercício: intensidade **`Leve` | `Moderada` | `Intensa`** ajustando glow, anel e cor do botão **`Registrar exercício`** (sem subtítulo secundário), stepper manual centralizado sem card de fundo nem chips fixos e maior espaçamento até intensidade.
- **Padronização visual e `/evolucao`:**
  - Tokens compartilhados `--scale-*` em `tokens.css` alinhando a escala do Modo Padrão ao Simplificado; botão `Resumo` ocultado em `EvolutionPage` mantendo os 4 KPIs de peso.

### Testes
- Adicionado `foodHealthScore.test.ts` e expandidos `exerciseCalculator.test.ts`, `streakCalculator.test.ts` e `backupValidators.test.ts`; atualizadas as suítes `ExerciseFlow.test.tsx`, `NutritionalQualityFlow.test.tsx`, `StreaksCenterFlow.test.tsx`, `CustomMacrosFlow.test.tsx`, `FoodDatabasePage.test.tsx`, `FoodSelectionUx.test.tsx`, `CalorieTrackerFlow.test.tsx`, `CustomFoodsFlow.test.tsx`, `FullJourney.test.tsx`, `OnboardingFlow.test.tsx` e `SavedMealsFlow.test.tsx`, com **`90/90` arquivos (`314/314` testes)**, `tsc --noEmit`, `eslint .` e `vite build` passando.

## [1.25.2] - 2026-12-22 — Navegação Limpa, Hub em Perfil, Resumo Noturno e Ajustes iOS/Mobile

### Alterado / Corrigido
- **Correção da `BottomNav` no iOS (PWA standalone):**
  - Removido o bloqueio de `height: 100vh/100dvh` e `overflow: hidden` sob `@media (display-mode: standalone) and (pointer: coarse)` em `src/styles/reset.css` e ajustados `BottomNav.module.css` / `layout.css`, eliminando o espaço vazio abaixo da barra no iPhone.
- **Cabeçalho limpo (`UnifiedStatusPill`) e `Navbar` desktop:**
  - Removidos o `AccountMenu` (avatar/dropdown) e o botão avulso de resumo do topo em `DashboardPage`, `SimplifiedDashboardView`, `CalorieTrackerPage`, `InternalPageHeader` e `Navbar`.
  - Restaurada a cápsula única unificada em `UnifiedStatusPill` com **Streak** (`/streaks`) à esquerda e **NutryCoins** (`/loja`) à direita, além de sincronização de eventos entre Dashboard e status pill sem releituras redundantes.
- **`BottomNav` com `Perfil` no lugar de `"Mais"`:**
  - Removido o sheet `"Mais opções"`, fixada a aba **`Perfil`** (`/perfil`) no último slot e preservada a personalização das abas anteriores em `EditProfilePage`.
- **Ocultação de `/alimentos` e criação rápida inline:**
  - Redirecionamento de `/alimentos` para `/rastreador` em `App.tsx`, remoção do atalho em `CalorieTrackerPage` e fluxo inline via `QuickCreateFoodForm` com `initialPrefill` dentro do `AddFoodModal`.
- **Hub `/perfil` e Resumo Noturno (`21:00–23:59`):**
  - Adicionados os blocos **`Seu Nutryon`** (**`Meu VIX`** e **`Lojinha`**) e **`Mais opções`** (**`Resumo diário/semanal`**, **`Progresso / Gráficos`**, **`Configurações`**, **`Backup e dados`** e **`Sair`**) em `ProfilePage`, removendo o card largo duplicado `"Personalize seu VIX"`.
  - Criado `isNightlySummaryWindow()` (`src/domain/summary/summarySchedule.ts`) para exibir o card de Resumo Diário/Semanal no topo da `DashboardPage` (Padrão e Simplificado) exclusivamente entre `21:00` e `23:59`.
- **Polimento visual no Modo Simplificado e `.batchBar` mobile:**
  - Removidos os fundos verdes nos cards de `SimplifiedTrackerView.module.css` em favor da superfície escura *midnight*.
  - Aplicada a paleta laranja nos elementos da listinha e no botão principal **`Adicionar` / `Adicionar à refeição`** do `AddFoodModal` no Modo Simplificado, com `.batchSummaryBtn` em 1 linha e texto curto **`Adicionar`** (`<= 480px`, preservando `aria-label="Adicionar à refeição"`).

### Testes
- Adicionado `summarySchedule.test.ts` e atualizadas as suítes `VixProfileFlow.test.tsx`, `DailyWeeklySummaryFlow.test.tsx`, `NavigationResponsive.test.tsx`, `AuthFlow.test.tsx`, `SimplifiedModeFlow.test.tsx`, `FoodSelectionUx.test.tsx`, `FoodDatabasePage.test.tsx`, `NutritionalQualityFlow.test.tsx`, `ShopShieldFlow.test.tsx`, `CopyMealFlow.test.tsx`, `CustomFoodsFlow.test.tsx`, `FullJourney.test.tsx` e `StreakFlow.test.tsx`, validados com `tsc --noEmit`, `eslint .`, `vitest run` (`89/89` arquivos) e `vite build`.

## [1.25.1] - 2026-12-21 — Listinha em Lote, Streak Adiável, Treinos em 2 Etapas e Fixes iOS/PWA

### Adicionado
- **Adição em lote ("listinha") no `AddFoodModal`:**
  - Suporte a múltiplos alimentos selecionados antes de gravar no diário (`onConfirmBatch` em `CalorieTrackerPage`, `DashboardPage` e `SavedMealsSection`), com seleção de gramas/ml ou medida caseira antes de entrar na listinha no Modo Padrão (`Incluir na listinha`).
  - Barra fixa inferior com contador (`N itens · X kcal`), painel expansível para revisar/editar/remover itens e ação única **`Adicionar à refeição`**, visível diretamente na tela inicial mobile sem ser coberta pela barra redundante `Ajustar porção` para itens já incluídos.
  - Faixa inline de confirmação de descarte ao tentar fechar o modal com itens pendentes na listinha.
- **Alternância rápida de porção caseira no Modo Simplificado:**
  - Toggle `Porção caseira` | `g`/`ml` em 1 toque na edição rápida de `SimplifiedTrackerView` e na gaveta inferior do `AddFoodModal` (quando o alimento possui medidas caseiras).

### Alterado / Corrigido
- **Adiamento inteligente do pop-up de streak (`src/shared/modalPresence.ts`):**
  - `Modal`, `BottomNav` (sheet *Mais opções*) e `StreakCelebrationHost` coordenam presença de modais abertos via `modalPresence`, adiando a exibição de `StreakCelebrationModal` até o encerramento de modais/ações em curso sem duplicar disparos.
- **Refatoração em 2 etapas do `LogExerciseModal` e limpeza de `/exercicios`:**
  - Remoção dos cards selecionáveis redundantes em `ExercisesPage`.
  - Novo fluxo em 2 etapas no `LogExerciseModal`: Etapa 1 com busca, filtros deslizáveis e cards *midnight* alinhados ao padrão do `AddFoodModal`; Etapa 2 com cabeçalho compacto (`Trocar`), pílulas `15 · 30 · 45 · 60 min`, stepper amplo `−` / `+` abaixo (sem card em volta), seção `Mais opções (opcional)` recolhida e rodapé fixo (`~kcal` + **`Salvar treino`**).
- **Cabeçalho de `/habitos` e `BottomNav` no iOS/PWA:**
  - Título principal de `HabitsPage` e `SimplifiedHabitsView` encurtado para **`Hábitos`** (linha única no mobile).
  - `<BottomNav />` e `<StreakCelebrationHost />` movidos para fora de `.app-shell` em `App.tsx`, evitando bugs de `position: fixed` sob transforms/animações no iOS standalone, acompanhado de ajustes em `BottomNav.module.css`, `ToastViewport.module.css`, `layout.css` e `reset.css` (`100dvh`).

### Testes
- Atualizados `ExerciseFlow.test.tsx`, `FoodSelectionUx.test.tsx`, `CalorieTrackerFlow.test.tsx`, `SimplifiedModeFlow.test.tsx`, `StreaksCenterFlow.test.tsx`, `HabitsFlow.test.tsx`, `NavigationResponsive.test.tsx`, `CustomFoodsFlow.test.tsx`, `DashboardRedesignFlow.test.tsx`, `FullJourney.test.tsx` e `StreakFlow.test.tsx`, validados com `tsc --noEmit`, `eslint .`, `vitest run` e `vite build`.

## [1.25.0] - 2026-12-21 — Lojinha de Streaks & VIX, Dias Flexíveis, Sugestor de Refeição e Refinamentos Desktop/Mobile

### Adicionado
- **Lojinha (`/loja`, `ShopPage`, `ShopService`, `streakShop.ts`):**
  - Economia `NutryCoin` (`+10` por categoria/refeição concluída no dia com `>= 1` item e `+5` por meta diária cumprida de sono, água, passos e exercícios via `calculateEarnedNutryCoins`), com moeda dedicada (`public/assets/loja/nutry-coin.png`).
  - Vitrine *midnight* em grid responsivo (`2` colunas mobile / `3–4` colunas desktop) com carteira compacta no topo, abas **`Tudo` · `Escudos` · `Chamas` · `VIX`** e rodapé *"Como ganhar"*.
  - **Escudos de Streak e prioridade de consumo (`StreakService`):** `Escudo Padrão` (`150` NutryCoins, máx. `10`, protege `1` dia) e `Escudo Reforçado` (`380` NutryCoins, máx. `5`, protege até `3` dias seguidos), consumindo `Escudo Padrão` primeiro em lacunas de `1` dia e priorizando `Escudo Reforçado` em lacunas de `2–3` dias.
  - **Chamas e Skins VIX adquiríveis:** `Flame Cosmic` (`950`), `Flame Obsidian` (`700`), `Flame Silver` (`450`), `Flame EGG` (`250`), `VIX Sombrio` (`600`) e `VIX Natalino` (`500`), equipáveis diretamente na loja e sincronizados com `/streaks`, `/meu-vix`, `UnifiedStatusPill` e `StreakCelebrationHost`.
  - Persistência integral em `UserUiPreferences` (`streakShieldCount`, `reinforcedShieldCount`, `purchasedShopItems`, `shopSpentCoins`) e `backupValidators.ts` sem migração do IndexedDB `v5`.
- **Banco de Calorias Semanal com Dias Flexíveis (`weeklyCalorieBank.ts`):**
  - Seleção de até `3` dias flexíveis na semana (`weeklyFlexDays`) com bônus calórico configurável (`weeklyFlexBonusKcal`), redistribuindo a diferença nos dias normais mantendo a meta semanal exata, proteína preservada e respeito ao piso calórico de segurança (`CALORIE_SAFETY_FLOOR`).
- **Sugestor de Refeição Restante (`remainingMealSuggester.ts`, `RemainingMealSuggestionsModal`):**
  - Sugestões determinísticas baseadas no saldo calórico/macros restante do dia e nos alimentos recentes/favoritos do usuário dentro de `/rastreador`.

### Alterado / Corrigido
- **Navegação, Landing e iOS:**
  - Redirecionamento automático de usuários autenticados em `/` para o painel, e entrada mobile-first (`< 1024px`) enxuta para visitantes levando direto para `/onboarding` (mantendo a landing desktop intacta).
  - Ajuste do `bottom` da `BottomNav` no iOS (`safe-area-inset-bottom`) eliminando o vão inferior excessivo, e substituição do card **Alimentos** por **Lojinha** na grade 2×2 do painel **Mais opções** no mobile.
- **Desktop (`>= 1024px`):**
  - Grid `2×2` em **Perfil e Metas**, largura máxima padronizada entre abas (corrigindo `/exercicios`), topbar desktop mais enxuta e nivelamento horizontal dos cards em **Evolução**.

### Testes
- Novos `streakShop.test.ts`, `weeklyCalorieBank.test.ts`, `remainingMealSuggester.test.ts`, `ShopShieldFlow.test.tsx`, `WeeklyFlexDayFlow.test.tsx`, `RemainingMealSuggestionsFlow.test.tsx` e `LandingRedirectFlow.test.tsx`, além de atualizações em `streakCalculator.test.ts`, `uiPreferences.test.ts`, `backupValidators.test.ts`, `NavigationResponsive.test.tsx` e `OnboardingWizardFlow.test.tsx`, validados com `tsc --noEmit`, `eslint .`, `vitest run` e `vite build`.

## [1.24.0] - 2026-12-21 — Paleta Semântica Simplificada, Pacote Nativo, Central de Streaks e Resumo Diário/Semanal

### Adicionado
- **Central de Streaks (`/streaks`):**
  - Acesso direto ao tocar no indicador de sequência em `UnifiedStatusPill`, exibindo status atual (chama acesa ou apagada), recorde, total de dias ativos (`totalActiveDays` em `streakCalculator.ts`), meta pessoal editável (`streakGoalDays` de `3` a `365` dias), catálogo de **6 cores desbloqueáveis de chama** pelo recorde (`SELECTABLE_STREAK_FLAMES` em `streakFlame.ts`, persistido em `selectedStreakFlameTier`) e atalho para o Resumo Diário e Semanal.
- **Celebração de Streak em Tela Cheia (`StreakCelebrationModal`, `StreakCelebrationHost`):**
  - Tela cheia opaca (`100dvh`) acionada no máximo **1 vez por dia** (`lastStreakPopupDate`) ao completar a sequência diária, com foco exclusivo na chama animada (`@keyframes streakFlameIdle`), contagem de dias, **mini calendário dos últimos 7 dias** (`recent7Days` / `recent6DaysActiveMask` O(1)) e saída exclusiva pelo botão **`Continuar`**.
  - Preferência **`Pop-up de streak ao ativar`** (`streakPopupEnabled`, validada em `backupValidators.ts`) disponível em `/configuracoes` e `/perfil/editar`.
- **Resumo Diário e Semanal (`DailyWeeklySummaryModal`, `SummarySnapshotService`, `dailyWeeklySummary.ts`):**
  - Modal com abas **`Hoje`** (calorias, proteína, água, movimento/sono e destaques do dia) e **`Semana`** (janela móvel de 7 dias com dias ativos, média calórica, treinos, metas de água e variação de peso), acessível pelo ícone compacto na Dashboard padrão, `/evolucao` e `/streaks`.
- **Pacote Nativo, Haptics e Paleta Semântica do Modo Simplificado (`html[data-ui-mode='simplified']`):**
  - `triggerHaptic()` em `src/shared/haptics.ts` (Web Vibration API respeitando `prefers-reduced-motion`), transições suaves de rota e modal (`nutryonRouteEnter`, `nutryonModalEnter`), `user-select: none` global (preservando campos editáveis), proteção de `<img>`/`<svg>`, `font-size: 16px` no mobile em `input, select, textarea`, `inputMode`/`enterKeyHint` semânticos e viewport `maximum-scale=1.0, user-scalable=no, viewport-fit=cover`.
  - Tokens semânticos por assunto (`water`, `sleep`, `steps`, `nutrition`, `exercise`, `goals`) no estilo gradiente vertical até `#0b1220` aplicados nos cards e subcards das telas internas do Modo Simplificado, preservando o Modo Padrão neutro e a Dashboard Simplificada intacta.
- **Alinhamento Desktop (`>= 1024px`):** nivelamento vertical e distribuição dos cards lado a lado no Painel, Evolução, Hábitos e Perfil/Metas.

### Testes
- Novos `dailyWeeklySummary.test.ts`, `StreaksCenterFlow.test.tsx` e `DailyWeeklySummaryFlow.test.tsx`, além de atualizações em `streakCalculator.test.ts`, `vixCatalog.test.ts`, `uiPreferences.test.ts`, `StreakFlow.test.tsx`, `DashboardRedesignFlow.test.tsx` e `HabitsFlow.test.tsx`, validados com `tsc --noEmit`, `eslint .` e `vite build`.

## [1.23.0] - 2026-12-21 — Onboarding Multi-step, Redesign de Perfil e Metas e Nova Tela de Exercícios

### Adicionado
- **Onboarding Multi-step (`/onboarding`, `OnboardingPage`, `OnboardingStatusService`, `OnboardingGateRoute`):**
  - Fluxo guiado em **7 passos sem rolagem** (`Boas-vindas e Nome` → `Seus dados` com cálculo etário via `calculateAgeFromBirthDate` → `Seu objetivo` com stepper de foco **`−`/`+`** para peso desejado → `Sua rotina` com 5 cards diretos sem container aninhado → `Seu VIX inicial` na categoria `Comum` → `Sua sugestão diária` em grade 2×2 expandida com explicação **`Por que essa escolha?`** → escolha visual entre **Modo Padrão** e **Modo Simplificado** com miniaturas fiéis).
  - Persistência de `onboardingCompleted?: boolean` em `UserUiPreferences` e validação em `backupValidators.ts` sem migração do IndexedDB `v5`, com atalho **`Pular por enquanto`** e redirecionamento automático exclusivo para contas novas — contas existentes com `onboardingCompleted` ou qualquer dado prévio seguem direto para `/dashboard`.
- **Componentes compartilhados e Redesign de Perfil e Metas (`/calculadora` + `src/components/profile-goals/`):**
  - Extraídos `BodyAndGoalFields`, `RoutineAndGoalsSection`, `GoalsSummaryCard` e `MetabolicDetailsAccordion` compartilhados entre Onboarding e `/calculadora`.
  - Interface limpa sem jargões técnicos expostos (`TMB`, `TDEE`, multiplicadores numéricos), resumo diário no topo, botão único **`Atualizar metas`** sincronizando perfil físico, `birthDate`, meta semanal de treinos e plano recomendado, mantendo `Personalizar metas` e detalhes técnicos recolhidos em **`Ver detalhes do cálculo`**.
- **Redesign Completo de `/exercicios` (`ExercisesPage`, `LogExerciseModal`, `ExerciseRhythmCard`, `ExerciseEntryCard`):**
  - Eliminação completa de termos técnicos (`MET`, `#código`, `Compendium`) em ambos os modos, e alteração do rótulo visível `Vigorosa` → **`Intensa`** (mantendo `'vigorous'` internamente no IndexedDB `v5`).
  - Seletor compacto de data (`< Hoje 📅 >`), card semanal tocável (exibindo minutos por dia no Modo Padrão e dots no Simplificado + modal rápido de meta semanal), CTA **`+ Registrar treino`** + chips de atalho (`Musculação · Corrida · Luta · Caminhada · Ciclismo · Outros`), modal guiado em tela cheia no mobile / 2 colunas no desktop com criação simplificada sem MET, `Mais opções (opcional)` (incluindo calorias manuais e `restoreExerciseEntry` para `Desfazer`), e seções recolhíveis **`Ver equilíbrio muscular (7 dias)`** e **`Ver histórico de treinos`**.

### Alterado / Removido
- `RegisterPage` passa a direcionar novos cadastros para `/onboarding`; `.app-shell-onboarding` remove o padding herdado de `.app-main`/`BottomNav` garantindo continuidade do glow radial e área útil total no mobile.

### Testes
- Novo `OnboardingWizardFlow.test.tsx` e suítes UI atualizadas (`OnboardingFlow.test.tsx`, `CalculatorFlow.test.tsx`, `CustomMacrosFlow.test.tsx`, `ExerciseFlow.test.tsx`, `AuthFlow.test.tsx`, `FullJourney.test.tsx`, `HabitsFlow.test.tsx`, `NavigationResponsive.test.tsx`, `StreakFlow.test.tsx`), além de `tsc --noEmit`, `eslint .` e `vite build`.

## [1.22.0] - 2026-12-21 — Sistema VIX, Chamas do Streak, Redesign de Perfil & Evolução, Toast Configurável e `Repetir ontem`

### Adicionado
- **Sistema de avatares VIX e Chamas de Streak (`public/assets/vix/`, `public/assets/streaks/`, `vixCatalog.ts`, `vixSpeech.ts`, `streakFlame.ts`):**
  - 16 avatares VIX (`6 Comum`, `6 Hábitos`, `4 Lendários`, incluindo **`VIX Fogo`** por `bestStreak >= 30` e **`VIX Freaky`** por `15` dias cumprindo todas as metas) avaliados localmente por usuário, com persistência de `selectedVixAvatarId` em `UserUiPreferences` sem migração do IndexedDB `v5`.
  - 7 ícones de chama de Streak (`Fogo_Apagado`, `Fogo_Normal`, `Fogo_Azul`, `Fogo_Verde`, `Fogo_Roxo`, `Fogo_Rosa`, `Fogo_Vermelho`) aplicados na cápsula `UnifiedStatusPill`.
  - **`VixInteractiveAvatar`:** animação *idle* com halo radial, reação ao toque (`prefers-reduced-motion`) e balão de fala contextual do dia.
- **Hub de Perfil, Edição e Galeria VIX (`/perfil`, `/perfil/editar`, `/meu-vix`):**
  - **`ProfilePage` (`/perfil`):** destaque do VIX interativo e cartões diretos para **`Editar Perfil`**, **`Personalize seu VIX`** e **`Evolução e Metas`**.
  - **`EditProfilePage` (`/perfil/editar` e `/configuracoes`):** seções organizadas (**`Minha conta`**, **`Minhas Preferências`** e **`Outros`**) com modais rápidos inline para nome, e-mail/senha, data de nascimento sincronizada com a idade do perfil físico, cidade, sexo biológico, metas de água, passos, meta semanal de exercícios (`2x–7x`), tempo de avisos rápidos e barra de navegação personalizável, além de backup JSON e zona de risco recolhida.
  - **`MeuVixPage` (`/meu-vix`):** showcase do mascote equipado e grade em 2 colunas agrupada por categoria com estado bloqueado e requisito de desbloqueio.
- **Navegação personalizável (`BottomNav`, `AccountMenu`):** suporte a `1` a `4` abas fixadas antes de **`Mais`** (`bottomNavItems` em uma única linha horizontal), miniatura do avatar VIX no cabeçalho/menu e atalhos para **`Meu Perfil`** e **`Meu VIX`**.
- **Redesign de `/evolucao` e previsão de meta (`weightForecast.ts`, `HabitTrendChart`):**
  - Abas **`Peso Corporal` · `Nutrição` · `Hábitos`** com filtros **`7 dias` · `30 dias` · `90 dias` · `Todo o Período` (`'all'`)** em toda a camada de domínio/serviços.
  - Padronização das 3 abas com cards de gráfico limpos (`Meu Peso`, `Minha Nutrição`, `Meus Hábitos`), card separado para leitura do ponto/dia selecionado logo abaixo do gráfico, cards coloridos externos de resumo, separação de **`Registro de peso`** e **`Meta de peso`** com previsão em semanas, e accordion **`Ver histórico completo`**.
- **Toast configurável, Desfazer unificado e `Repetir ontem`:**
  - `toastDuration` (`off | 2s | 3s | 4s`, com `+1,5s` para `Desfazer` e compatibilidade retroativa com `toastMode` em `uiPreferences.ts` e `backupValidators.ts`).
  - `useHabitUndoToast` unificando o `Desfazer` entre Dashboard e `/habitos` via evento global e `sessionStorage`.
  - Botão **`Repetir ontem`** por refeição em `/rastreador` (Padrão e Simplificado) via `CalorieTrackerService.repeatMealFromYesterday`.

### Alterado / Removido
- Removido o botão manual de voltar (`← Perfil`) em `/perfil/editar` e `/meu-vix`, respeitando a navegação nativa por gesto do dispositivo.
- Removidos os dots de dias (`S T Q Q S S D`) da aba `/habitos` nos modos Padrão e Simplificado, os campos *"Observação (opcional)"* e *"Peso inicial"* em `/evolucao`, e textos informativos/explicativos nos cards de `/evolucao` quando o **Modo Simplificado** está ativo.
- Substituídas as mini pílulas pesadas de contagem de qualidade nutricional em `Nutrição` por indicador horizontal discreto em 3 colunas.

### Testes
- Validadas as suítes `weightForecast.test.ts` (`4/4`), `uiPreferences.test.ts` (`3/3`), `vixCatalog.test.ts` (`2/2`), `ToastPreferences.test.tsx` (`2/2`), `VixProfileFlow.test.tsx` (`3/3`), `NavigationResponsive.test.tsx` (`6/6`), `EvolutionFlow.test.tsx` (`3/3`), `NutritionReportsFlow.test.tsx` (`2/2`), `NutritionalQualityFlow.test.tsx` (`3/3`), `HabitMetricsFlow.test.tsx` (`1/1`), `HabitsFlow.test.tsx` (`3/3`), `SimplifiedModeFlow.test.tsx` (`3/3`), `DashboardRedesignFlow.test.tsx` (`5/5`), `AuthFlow.test.tsx` (`5/5`), `StreakFlow.test.tsx` (`3/3`), `CopyMealFlow.test.tsx` (`2/2`) e `BackupFlow.test.tsx` (`1/1`), além de `tsc --noEmit`, `eslint src` e `vite build`.

## [1.21.0] - 2026-12-17 — Redesign Midnight de `/exercicios`, Duplicação de Treinos e Precedência de Medidas Caseiras

### Adicionado
- **Redesign *midnight* unificado de `/exercicios` (`ExercisesPage`, `ExerciseRhythmCard`, `ExerciseEntryCard`, `MuscleBalanceCard`):**
  - Escala unificada nos modos Padrão e Simplificado (`17px` base e alvos táteis `>= 48px`), superfícies elevadas com borda translúcida, cabeçalho compacto de data (`< Hoje 🗓️ >`) alinhado ao padrão de `/habitos` e da Dashboard, e travas contra overflow horizontal em `360px–390px`.
  - **Duplicação de exercícios (`ExerciseService.duplicateExerciseEntry` + `ExerciseEntryCard`):** botão **Duplicar** em cada treino registrado preservando o snapshot completo (funciona mesmo após exclusão de atividade personalizada) com toast `"Treino duplicado"` e ação **Desfazer**.
  - **Distribuição uniforme de pílulas:** opções de duração (`30–75 min`), grupos musculares e metas semanais (`2x–7x`) organizados em grades alinhadas.
- **Precedência estrita por substantivo principal em `householdMeasures.ts`:**
  - Regras ancoradas pelo substantivo principal (`HEAD_NOUN_RULES`) avaliadas antes da cascata de ingredientes, além da divisão do segmento principal para preparações mistas e 4 novos perfis (`cake`, `biscuit`, `pie`, `yogurt`). Garante que itens compostos como `"Pão de forma de aveia"` recebam fatias de pão em vez de medidas por ingredientes secundários (`aveia`).

### Alterado / Removido
- **Card `"Ritmo dos últimos 7 dias"` (`ExerciseRhythmCard`):** removido o badge `Ref. OMS: ≥ 150 min/sem` e movido o seletor `Meta: Nx/sem` para o rodapé expansível do card.
- **Limpeza visual em `/exercicios`:** mantido apenas o seletor `<Select>` de categorias no catálogo (sem pílulas redundantes), removidos códigos Compendium (`#código`), textos explicativos redundantes, bloco *"Repetir treino recente"*, além da ocultação mobile (`<= 768px`) de *Resumo do dia* e *Histórico recente por data* e ocultação temporária de *Visão consolidada e modalidades*.

### Testes
- Atualizadas e validadas as suítes `householdMeasures.test.ts` (`17/17`), `ExerciseService.test.ts` (`6/6`) e `ExerciseFlow.test.tsx` (`2/2`).

## [1.20.1] - 2026-12-17 — Fixes de UX, Porções Caseiras, Desfazer Unificado e Duplicar Alimento

### Adicionado
- **Botão de Favoritar no Modo Simplificado e em `/alimentos` (`AddFoodModal`, `FoodDatabasePage`):** botão circular de estrela com `stopPropagation` e atualização otimista imediata no cabeçalho da gaveta simplificada e no detalhe de `/alimentos` (desktop e modal mobile).
- **Preferência `Usar porções caseiras no Modo Simplificado` (`uiPreferences.ts`, `UiPreferencesProvider`, `backupValidators.ts`, `SettingsPage`, `AddFoodModal`):** novo flag `simplifiedHouseholdMeasuresEnabled` (padrão `true`, preservado no backup JSON sem migração do IndexedDB `v5`), com switch em *Preferências de interface* (mobile) alternando entre medidas caseiras e entrada direta em `g`/`ml`.
- **Histórico unificado de `Desfazer` entre Dashboard e `/habitos` (`habitUndoHistory.ts`, `DashboardPage`, `HabitsPage`, `SimplifiedHabitsView`):** pilhas de incrementos de água, passos e sono compartilhadas via `sessionStorage` por `userId` e data (`YYYY-MM-DD`), permitindo desfazer em `/habitos` adições feitas pelos atalhos rápidos da Dashboard (e vice-versa).
- **Duplicar alimento customizado (`CustomFoodsSection`):** botão **Duplicar** nos itens de `Meus alimentos` abrindo o formulário pré-preenchido com os mesmos valores nutricionais e sufixo `" (cópia)"` no nome.

### Corrigido
- **Atalho de Passos na Dashboard (`DashboardHabitsBodySection`, `SimplifiedDashboardView`):** cliques em `+1.000` e `+2.500` não fecham mais o modal automaticamente, permitindo múltiplas adições seguidas até o fechamento manual.
- **Cabeçalho de `/habitos` (`HabitsPage`):** exibindo apenas **`Hoje`** / **`Ontem`** (igual ao Modo Simplificado), evitando quebrar o mini calendário de pontinhos (`S T Q Q S S D`) para a linha inferior.
- **Allowlist estrita de badges de preparo e matching específico de porções caseiras (`foodPresentation.ts`, `AddFoodModal`, `householdMeasures.ts`):** `preparationLabel` restrito a `Cozido`, `Cru`, `Grelhado`, `Assado`, `Frito`, `Pó` e `Fermentado` (eliminando tags como `"francês"` em `"Pão francês"`), e separação específica de subtipos de pães (*Pão francês*, *Pão de queijo*, *Pão de forma*) e **Frios/Embutidos** vs **Queijos**.

### Testes
- Atualizadas e validadas as suítes `householdMeasures.test.ts`, `foodPresentation.test.ts`, `BackupService.test.ts`, `FoodDatabasePage.test.tsx`, `HabitsFlow.test.tsx`, `CustomFoodsFlow.test.tsx`, `DashboardRedesignFlow.test.tsx`, `FoodSelectionUx.test.tsx` e `SimplifiedModeFlow.test.tsx`.

## [1.20.0] - 2026-12-17 — Estilização de `/alimentos`, Redesign de `Mais opções` e `AccountMenu`

### Adicionado
- **Estilização Midnight e padronização de escala em `/alimentos` (`FoodDatabasePage`, `CustomFoodsSection`):**
  - Preservadas integralmente as 4 abas (`TACO`, `TBCA/USP`, `Suplementos`, `Meus alimentos`), busca, filtro de grupo alimentar, paginação e dados nutricionais originais.
  - Aplicada a estética midnight nos cards de filtros, listagem, detalhe nutricional (com cartões `2×2` de macros com pontos coloridos) e `Meus alimentos`, com travas contra overflow em `360px` e escala padronizada no porte do Modo Simplificado (`17px` / alvos `>= 48px`) em ambos os modos.
- **Redesign do sheet `Mais opções` (`BottomNav`):**
  - Faixa compacta de conta no topo (avatar, nome, e-mail e pílula de sessão), botão fechar circular e grade `2×2` dinâmica no porte amplo do Modo Simplificado para ambos os modos (**`Refeições` · `Alimentos` · `Evolução` · `Perfil e Metas`** no Padrão; **`Exercícios` · `Alimentos` · `Evolução` · `Perfil e Metas`** no Simplificado).
  - Faixa inferior unificada com switch funcional de **`Modo Simplificado`**, **`Configurações`** e **`Sair`** em destaque coral suave, removendo o rodapé institucional do sheet.
- **Redesign do Menu Flutuante do Usuário (`AccountMenu`):**
  - Dropdown flutuante compacto (`border-radius: 16px`, fundo midnight translúcido com desfoque e sombra suave) ancorado sob `🔥 Streak | Perfil`.
  - Cabeçalho limpo (avatar em anel esmeralda, nome e e-mail, sem caixa/rótulos redundantes de sessão), lista hierárquica com ícones e subtítulos (**`Perfil e Metas`**, **`Modo Simplificado`** com switch integrado exclusivo em mobile, **`Configurações`**) e divisor + **`Sair`** em coral, removendo links institucionais e versão do dropdown.

### Testes
- Atualizadas e validadas as suítes `NavigationResponsive.test.tsx`, `SimplifiedModeFlow.test.tsx`, `FoodDatabasePage.test.tsx` e `CustomFoodsFlow.test.tsx`.

## [1.19.0] - 2026-12-17 — Hábitos Diários, Gasto por Passos e Refinamentos Mobile

### Adicionado
- **Gasto calórico estimado por passos (`stepCalories.ts`, `uiPreferences.ts`, `backupValidators.ts`, `DashboardPage`, `DashboardSummaryCard`, `CalorieTrackerPage`):**
  - Função pura `estimateStepsCalories` (`0,0005 kcal × peso × passos`, com fallback transparente `0,04 kcal/passo` sinalizado com `~`), controlada pela preferência `includeStepsInSummary` (ligada por padrão, persistida e preservada no `BackupService` sem migração do IndexedDB `v5`).
  - Integração estritamente informativa ao campo **Gastas** da Dashboard e **Gasto estimado** em Refeições, sem alterar a meta calórica alimentar ou os critérios de Streak.
- **Redesign de Hábitos Diários nos modos Padrão e Simplificado (`HabitsPage`, `SimplifiedHabitsView`, `DailyHabitService`):**
  - **Modo Padrão e Desktop:** cards de **Água**, **Passos** (com desfazer incremental, gasto estimado e switch *Somar gasto ao resumo diário*), **Sono** (steppers unificados de horas e minutos + atalhos `6h–9h` com precisão de minutos em `DailyHabitService`) e **Peso Corporal** (com modal rápido inline), alinhamento horizontal em grade no desktop, retorno do **Histórico recente por data** exclusivamente no desktop e barra compacta destacada para métricas `7, 30 e 90 dias` em Evolução.
  - **Modo Simplificado (`<= 768px`):** tela dedicada `SimplifiedHabitsView` com botões amplos (`>= 48px`), sem accordions técnicos, card de **Peso Corporal** conectado ao modal compartilhado e faixa semanal de consistência de 7 dias com dots laranja/esmeralda ampliados em ambos os modos.
- **Modais rápidos unificados de Sono, Passos e Peso (`QuickHabitModals`, `Modal.module.css`):**
  - Novo componente compartilhado entre Dashboard Padrão, Dashboard Simplificada e `/habitos`, com estética midnight, alça de bottom sheet no mobile, faixa de contexto por categoria, entrada natural de **Horas (`h`) e Minutos (`min`)** para sono e exibição formatada (`6h 45min`) nos cards da Dashboard.
- **Correções pontuais de UX e layout (`SimplifiedDashboardView`, `AddFoodModal`, `DateNavigator`):**
  - Margem ampliada no `viewBox` do arco calórico da Dashboard Simplificada com `overflow: visible`, eliminando recorte no WebKit/iOS.
  - Remoção global do atalho redundante `"Hoje"` ao navegar para datas anteriores na Dashboard, `/rastreador` e `/habitos`.
  - No `AddFoodModal` Simplificado: abertura sem pré-seleção inicial, gaveta inferior sob demanda (tocar novamente ou arrastar para baixo recolhe), proteção `flex-shrink: 0` ao abrir **Guia de porções** e grade de 3 colunas sem recorte lateral nas medidas caseiras.
  - No `AddFoodModal` Padrão: remoção da linha técnica `"Registro na fonte:"`, estética midnight no painel de detalhe e cards `2×2` verticais com pontos coloridos para Calorias e Macronutrientes.

### Testes
- Adicionada suíte unitária `stepCalories.test.ts` e atualizadas/validadas `HabitsFlow.test.tsx`, `SimplifiedModeFlow.test.tsx`, `DashboardRedesignFlow.test.tsx`, `FoodSelectionUx.test.tsx`, `CalorieTrackerFlow.test.tsx` e `BackupService.test.ts`.

## [1.18.0] - 2026-12-17 — Refeições, Adição de Alimentos e Unificação Visual

### Adicionado
- **Unificação global do cabeçalho e cápsula `🔥 Streak | Perfil` (`UnifiedStatusPill`, `useCurrentStreak`, `InternalPageHeader`, `AccountMenu`, `DashboardPage`, `SimplifiedDashboardView`, `CalorieTrackerPage`):**
  - Cápsula unificada `🔥 N | FL` padronizada em todas as telas mobile com perfil e dimensões equivalentes entre os modos Padrão e Simplificado (títulos em `31px`, cápsula `54px`, avatar `34px`), além de seletor rápido de data `< Hoje 📅 >` unificado na Dashboard Simplificada e em **Refeições**.
  - Aumento proporcional de escala na Dashboard Padrão (menor margem lateral no mobile, arco calórico, valores, barras de macros e cartões de hábitos ampliados) e aplicação da nova estética de cartões escuros profundos em toda a Dashboard Padrão, em **Refeições**, no card de refeição personalizada e em **Refeições salvas**.
- **Redesign de Refeições nos modos Padrão e Simplificado (`CalorieTrackerPage`, `SimplifiedTrackerView`, `SavedMealsSection`):**
  - **Tema Padrão:** resumo consolidado (`Consumidas`, `Restantes`/`Excedentes`, `Meta`, barra geral, 3 colunas de macros e acordeão `Exibir mais detalhes`) e cards de refeições limpos sem caixas internas nos itens (`• Alimento (porção)` à esquerda, `kcal` + ações à direita, `0 / meta sugerida kcal` em refeições vazias com plano ativo, ações em pílula e botão circular `+`).
  - **Modo Simplificado (`<= 768px`):** nova tela dedicada `SimplifiedTrackerView` com resumo `1-macro` alternável, cards amplos exibindo apenas o total em `g`/`ml` ao lado do alimento, sem linha de P/C/G por item, e botão amplo `+ Adicionar alimento` com destaque laranja em refeições vazias.
  - **Edição rápida simétrica nos dois modos:** painel contido com grade equilibrada em 2 colunas para medidas caseiras, multiplicador alinhado e barra inferior `[ valor g/ml ]` + `Cancelar` + `Salvar`.
- **Refinamento do `AddFoodModal` nos dois modos (`AddFoodModal`, `Modal.module.css`):**
  - Paleta escura midnight unificada, botão fechar (`X`) circular perfeito (`40px × 40px`) em todos os modos e título com maior respiro superior.
  - **Tema Padrão:** busca com lupa integrada, seletores estilizados em tema escuro (`Categoria` e `Lista`), remoção do seletor mobile de refeição destino e do contador `Exibindo X de Y resultados`, e estrela de favorito limpa sem caixa ao redor.
  - **Modo Simplificado:** pílulas diretas (*Todos · Recentes · Favoritos · + Criar Alimento*), cards compactos em 1 toque e gaveta inferior ancorada ocupando 100% da largura da tela (`Porção para ...`, medidas caseiras calibradas, multiplicador livre e CTA laranja `Confirmar e adicionar`).
- **Correções pontuais na Dashboard Simplificada (`SimplifiedDashboardView`):**
  - Seletor `< Hoje >` no topo mantendo a tipografia principal, correção de overflow em `"Carboidratos"` no seletor de macro (`0.8fr 1.4fr 0.8fr`) e ajuste do botão `+ Copo (250 ml)` no card de Água para telas Android estreitas.

### Testes
- Atualizadas e validadas as suítes `NavigationResponsive.test.tsx`, `SimplifiedModeFlow.test.tsx`, `FoodSelectionUx.test.tsx`, `CalorieTrackerFlow.test.tsx`, `DashboardRedesignFlow.test.tsx`, `SavedMealsFlow.test.tsx`, `NutritionalQualityFlow.test.tsx`, `StreakFlow.test.tsx`, `CustomFoodsFlow.test.tsx` e `householdMeasures.test.ts`.

## [1.17.0] - 2026-12-16 — Medidas Caseiras Calibradas, Modo Simplificado Mobile e Refinamentos de UI

### Adicionado
- **Medidas caseiras calibradas e novo `AddFoodModal` (`householdMeasures.ts`, `QuickCreateFoodForm`, `AddFoodModal`, `CalorieTrackerPage`, `CalorieTrackerService`, `Modal.module.css`):**
  - Motor puro `suggestHouseholdMeasures(food)` com 19 faixas calibradas (base Pinheiro / TBCA / IBGE-POF) respeitando `resolveFoodUnit(food)` (`g`/`ml`), aviso discreto `isRawFoodItem(food)` para alimentos crus e exclusão explícita para suplementos (`source === 'supplement'`), preservando integralmente os atalhos de scoop.
  - Redesign dark do `AddFoodModal` com 3 cartões rápidos no topo (**`Buscar`**, toggle persistido **`Porção Caseira`** e **`Criar Alimento`** inline via `QuickCreateFoodForm`), remoção das abas técnicas (`TACO`/`TBCA/USP`) substituídas por 2 seletores limpos (**`Categoria`** sem truncamento + **`Lista`**: *Todos*, *Recentes*, *Favoritos*, *Meus alimentos*), ocultação de badges técnicas nos cards de resultado do modal e tela cheia real (`100dvh`, `position: fixed; inset: 0`, acima da `BottomNav`) no mobile.
  - Modo exclusivo de **`Porção Caseira`** ocultando input manual de `g`/`ml` e atalhos fixos quando ativo (em itens não suplementos), exibindo grade simétrica de cartões arredondados, multiplicador livre (`−` / campo numérico `0,5`–`20` / `+` + atalhos `1×`/`2×`/`3×`), **`Guia visual de porções`** (*Palma da mão*, *Punho fechado*, *Polegar*) e legenda discreta `Estimativa: ~X g/ml`; medidas caseiras com multiplicador livre também na edição inline em **Refeições**.
- **Modo Simplificado exclusivo mobile (`uiPreferences.ts`, `UiPreferencesProvider`, `SimplifiedDashboardView`, `DashboardPage`, `SettingsPage`, `AccountMenu`, `BackupService`, `tokens.css`, `reset.css`):**
  - Restrito automaticamente a viewports mobile (`<= 768px`), mantendo sempre a interface padrão no desktop (`> 768px`) e ocultando seletores/atalhos do Modo Simplificado fora do mobile.
  - Dashboard simplificada com cabeçalho `Nutryon` + cápsula unificada de **Streak + `AccountMenu`**, arco calórico esmeralda luminoso com amplo respiro interno, barra única de macro alternável (*Proteína* / *Carboidratos* / *Gorduras*), CTA laranja **`Registrar Refeição`**, grade 2×2 de **`Hábitos de Hoje`** (**Água** com `+ Copo (+250 ml)`, **Passos**, **Sono**, **Exercícios**) + card largo de **Peso corporal** com modais rápidos inline.
  - Ativação automática de `Porção Caseira` por padrão ao habilitar o Modo Simplificado (mantendo alternância livre), ampliação de contraste/tipografia/alvos de toque via `[data-ui-mode='simplified']` e preservação completa das preferências de interface no `BackupService` sem alterar o IndexedDB `v5`.
- **Navegação inferior equilibrada e ícones SVG padronizados (`NutryonIcons.tsx`, `BottomNav`, `Navbar`, `DashboardNutritionSection`, `DashboardHabitsBodySection`, `HabitsPage`, `ExercisesPage`, `FoodDatabasePage`):**
  - `BottomNav` reestruturada para **4 abas amplas** em ambos os modos: **`Painel · Hábitos · Exercícios · Mais`** no Modo Padrão (com **`Refeições`** no topo da folha `Mais`) e **`Painel · Refeições · Hábitos · Mais`** no Modo Simplificado (com **`Exercícios`** em `Mais`), com altura elevada (`--bottom-nav-height: 3.85rem`).
  - Ícones SVG unificados em `NutryonIcons.tsx` aplicados em `BottomNav`, `Navbar`, `DashboardHabitsBodySection` e `HabitsPage`; anéis de refeição ampliados para `50px` na seção `Nutrição` da Dashboard.
  - Correção de `flex-shrink: 0` nas listas roláveis de `/exercicios`, `/alimentos` e `AddFoodModal` eliminando sobreposição de títulos no Modo Simplificado.

### Testes
- Adicionadas suítes `src/tests/domain/householdMeasures.test.ts` (7 testes) e `src/tests/ui/SimplifiedModeFlow.test.tsx` (2 testes cobrindo mobile e restrição desktop), além da atualização e validação de `FoodSelectionUx.test.tsx`, `NavigationResponsive.test.tsx`, `DashboardRedesignFlow.test.tsx`, `CalorieTrackerFlow.test.tsx`, `CustomFoodsFlow.test.tsx`, `FullJourney.test.tsx`, `NutritionalQualityFlow.test.tsx`, `SavedMealsFlow.test.tsx`, `StreakFlow.test.tsx` e `BackupService.test.ts`.

## [1.16.0] - 2026-12-15 — Refinamentos Mobile/iOS, Musculação Inteligente, Configurações, Agilidade e Unidades `g`/`ml`

### Adicionado
- **Navegação mobile/iOS e acabamento PWA nativo (`BottomNav`, `Navbar`, `CalorieTrackerPage`, `tokens.css`, `layout.css`, `reset.css`):**
  - Barra inferior flutuante mais enxuta (`--bottom-nav-height: 3.35rem`, ícones `18px`) com encaixe rente ao Home Indicator do iOS (`env(safe-area-inset-bottom)`), renomeação visível de `Rastreador` → **`Refeições`** (mantendo a rota `/rastreador`), acesso direto a **`Exercícios`** na `BottomNav` (`Painel · Refeições · Hábitos · Exercícios · Mais`) e movimentação de **`Evolução`** para o topo da folha `Mais`.
  - Ocultação completa dos indicadores visuais de scrollbar no mobile/touch (`<= 768px` e `pointer: coarse`, restringindo a barra customizada de `9px` ao desktop `pointer: fine`) e viewport rolável em `#root` no PWA `standalone` para acabamento de app nativo no iOS e Android.
- **Toasts mais discretos e configuráveis (`ToastProvider`, `toastContext`, `PreferencesRepository`, `LocalPreferencesRepository`, `AuthService`, `App.tsx`):**
  - Duração reduzida (`2,2s` padrão / `3,5s` com *Desfazer*), layout compacto em 1 linha no mobile (`MAX_VISIBLE_TOASTS = 2`), dispensa por toque direto no container e preferência por usuário em `UserPreferences.uiPreferencesByUser` (`Normal (2,2s)` · `Ultra-curto (1,5s)` · `Apenas com Desfazer`) com limpeza em cascata ao excluir conta.
- **Refinamentos da Dashboard (`CalorieArcGauge`, `DashboardSummaryCard`, `DashboardHabitsBodySection`, `DashboardNutritionSection`):**
  - Maior respiro interno no `CalorieArcGauge` (`viewBox 196×160`, `RADIUS = 80`), troca de `Queimadas` → **`Gastas`**, formatação compacta sem quebra órfã de `mg` na gaveta **Detalhes** (`Qualidade nutricional`), títulos externos padronizados (**`Exercícios`** e **`Água`** + `Ver tudo`) no mobile e reflexo das metas diárias de Sono e Passos nos cards desktop.
- **Musculação multi-grupo e Radar de Equilíbrio Muscular (`exercise.ts`, `exerciseCalculator.ts`, `muscleRecovery.ts`, `ExerciseService`, `MuscleBalanceCard`, `ExercisesPage`):**
  - Seleção múltipla dos 10 grupos musculares (*Peito, Costas, Ombros, Bíceps, Tríceps, Quadríceps, Posterior, Glúteos, Panturrilha, Abdômen*) no formulário e edição de treinos (campo aditivo `muscleGroups?`, sem migração do IndexedDB `v5`, com leitura retroativa das tags legadas em `notes` e preservação no `BackupService`).
  - Card **"Equilíbrio Muscular · Últimos 7 dias"** com frequência semanal por grupo e janela referencial de recuperação de 48h (*Em recuperação*, *Pronto para treinar*, *Sem estímulo há +7 dias*), além da correção de layout mobile ao abrir confirmação inline de exclusão.
- **Metas contextuais em `Hábitos`, topo simétrico em `Evolução` e aba `Recentes` no `AddFoodModal` (`HabitsPage`, `EvolutionPage`, `CalorieTrackerService`, `AddFoodModal`):**
  - Configuração discreta de metas diárias de **Sono** e **Passos** diretamente nos cards de `/habitos` (reaproveitando `HabitMetricsService`), topo alinhado em `/evolucao` e nova aba **`Recentes`** (até 20 itens por recência via `listRecentCatalogFoods`) com selo `Última: X g/ml` e pré-preenchimento automático da última porção.
- **Exibição em `ml` para líquidos e limpeza de badges nas refeições (`foodUnit.ts`, `food.ts`, `customFoodValidators.ts`, `backupValidators.ts`, `CustomFoodsSection`, `FoodDatabasePage`, `CalorieTrackerPage`, `AddFoodModal`, `CopyMealModal`, `SavedMealsSection`):**
  - Função pura `resolveFoodUnit(food)` inferindo `'ml'` para bebidas/líquidos das bases TACO e TBCA/USP com exclusões explícitas de formas sólidas, em pó ou compostas; campo opcional `unit?: 'g' | 'ml'` em `CustomFood` com seletor **`Gramas (g)` / `Mililitros (ml)`** em **Meus alimentos** e suporte total no `BackupService`.
  - Remoção dos badges repetitivos de fonte nos itens já registrados em **Refeições** (`/rastreador`), mantendo a identificação de origem no `AddFoodModal` e em `/alimentos`.
- **Configurações niveladas e seção pública de Metodologia (`SettingsPage`, `BackupSection`, `AboutPage`, `LandingPage`):**
  - Grid horizontalmente nivelado em `/configuracoes` (`Dados da conta | Sessão e perfil local`, `Alterar senha | Preferências de interface`, `Backup local (JSON)` em largura total e `Zona de risco · Excluir conta local` em acordeão recolhido por padrão).
  - Seção pública **`#metodologia`** (*Metodologia e Fontes Científicas*) em `/sobre` e bloco resumido **Base Científica e Metodologia** na `LandingPage`.

### Testes
- Adicionadas suítes unitárias `src/tests/domain/muscleRecovery.test.ts`, `src/tests/application/RecentFoods.test.ts` e `src/tests/domain/foodUnit.test.ts`, além da expansão e validação de `NavigationResponsive.test.tsx`, `DashboardRedesignFlow.test.tsx`, `ExerciseFlow.test.tsx`, `FoodSelectionUx.test.tsx`, `HabitsFlow.test.tsx`, `EvolutionFlow.test.tsx`, `CalorieTrackerFlow.test.tsx`, `CustomFoodsFlow.test.tsx`, `FoodDatabasePage.test.tsx`, `AuthFlow.test.tsx`, `BackupFlow.test.tsx`, `App.test.tsx`, `NutritionalQualityFlow.test.tsx` e `FullJourney.test.tsx`.

## [1.15.0] - 2026-12-15 — Redesign da Dashboard e Unificação Visual Multiplataforma

### Adicionado
- **Redesign completo da Dashboard (`DashboardPage`, `DashboardSummaryCard`, `CalorieArcGauge`, `DashboardNutritionSection`, `DashboardHabitsBodySection`, `mealTargetDistribution.ts`):**
  - Cabeçalho compacto em 1 linha com navegação rápida de data (`< Hoje >` + seletor de calendário) e pílula unificada de **Streak** e **Conta** (no mobile), preservando recomposição em $O(1)$ do Streak e o IndexedDB `v5` sem migração.
  - Card protagonista **Resumo** com arco SVG (`CalorieArcGauge` com `role="progressbar"`), **Consumidas**, **Restantes** em destaque, **Queimadas** (informativo, sem alterar a meta alimentar), barras de **Proteínas · Carboidratos · Gorduras** e gaveta recolhível **Detalhes** (Fibras, Sódio e Açúcares com referências editáveis inline).
  - Seção **Nutrição** com lista limpa de refeições, anéis circulares de progresso, distribuição sugerida (`25% / 35% / 25% / 15%`), prévia em 1 linha (`formatFoodDisplay`), navegação `?date=` para `/rastreador` e botão circular **`+`** abrindo o `AddFoodModal` diretamente na refeição selecionada.
  - **Faixa inferior desktop (`≥ 1024px`) alinhada em 2 colunas (`1.3fr / 1fr`):** card completo de **Evolução de peso** com `WeightTrendChart` (`variant="dashboard"` em linha dupla) + botão pílula `Registrar peso` à esquerda, alinhado à pilha vertical de 4 cards horizontais (**Exercícios hoje**, **Água hoje**, **Sono hoje** e **Passos hoje**) com ações diretas e modais rápidos inline à direita.
  - **Mobile (`< 768px`):** navegação inferior flutuante em formato de pílula translúcida (`BottomNav`) com links institucionais e versão no rodapé da folha `Mais`, card horizontal de **Exercícios** somado ao card de **Água** e aos 3 mini-cards (**Sono**, **Passos**, **Peso**) com modais rápidos inline.
- **Unificação visual das telas internas e páginas institucionais (`InternalPageHeader`, `BrandLogo`, `authInternalRoutes.ts`, `DateNavigator`, `CalorieTrackerPage`, `HabitsPage`, `EvolutionPage`, `ExercisesPage`, `CalculatorPage`, `FoodDatabasePage`, `SettingsPage`, `AboutPage`, `TermsPage`, `PrivacyPage`):**
  - `BrandLogo` convertido para SVG vetorial inline com gradientes únicos (`useId()`), garantindo integridade do ícone em qualquer rota e modo PWA offline.
  - Cabeçalho mobile unificado em 1 linha (`Título` + avatar `AccountMenu`, sem Streak) e ocultação global da `Navbar` antiga e do `Footer` no mobile autenticado (`<= 768px`), incluindo `/sobre`, `/termos` e `/privacidade` quando logado.
  - Remoção de badges verdes de categoria e de citações técnicas operacionais (`TACO`, `TBCA/USP`, `Compendium 2024`) das telas operacionais, reservando créditos metodológicos para `/sobre` e a landing page.
  - `DateNavigator` e abas do Rastreador em 100% da largura no mobile; título `Evolução`, 4 KPI cards nivelados e histórico recolhido nos **5 registros mais recentes** com botão expansível **`Ver histórico completo`**; título `Perfil e Metas` com grid mobile sem vão vazio no card de hidratação; título `Alimentos` com abas full-width, remoção do `sourceBox` inferior e paginação inicial reduzida de `80` para **`30`** itens com **`Carregar mais`**; suporte a `?date=` em `/rastreador` e `/exercicios`.

### Testes
- Adicionadas suítes `src/tests/domain/mealTargetDistribution.test.ts` e `src/tests/ui/DashboardRedesignFlow.test.tsx`, além da atualização de `NavigationResponsive.test.tsx`, `AuthFlow.test.tsx`, `OnboardingFlow.test.tsx`, `StreakFlow.test.tsx`, `ExerciseFlow.test.tsx`, `CalculatorFlow.test.tsx`, `EvolutionFlow.test.tsx`, `FoodDatabasePage.test.tsx` e `FullJourney.test.tsx`.

## [1.14.1] - 2026-12-15 — Suporte PWA, iOS Standalone e SPA Routing na Vercel

### Adicionado
- **Roteamento SPA na Vercel (`vercel.json`):** rewrite global `/(.*) → /index.html` corrigindo `404 Not Found` em recarregamentos e aberturas diretas pela Tela de Início do iOS em rotas internas (`/rastreador`, `/dashboard`, `/evolucao`, etc.), somado a headers de revalidação para `/sw.js` e `/manifest.webmanifest`.
- **Progressive Web App e cache offline (`vite.config.ts`, `vite-plugin-pwa`):** geração automática de `manifest.webmanifest` (`display: "standalone"`, `start_url: "/"`, `scope: "/"`, `#0F172A`) e Service Worker Workbox (`registerType: 'autoUpdate'`, precache dos assets estáticos `js`, `css`, `html`, `svg`, `png` e fontes sem interferir em `/api/`).
- **Ícones PNG PWA/iOS e meta tags Apple (`index.html`, `public/`):** gerados `apple-touch-icon.png` (`180×180` opaco), `pwa-192x192.png`, `pwa-512x512.png` e `pwa-maskable-512x512.png` a partir da marca oficial em `public/brand/nutryon-mark.svg`, com `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style="black-translucent"` e `apple-mobile-web-app-title`.
- **Safe Areas do iOS em modo standalone (`Navbar.module.css`, `BottomNav.module.css`, `Modal.module.css`, `layout.css`):** suporte a `env(safe-area-inset-top/bottom/left/right)` no cabeçalho fixo, navegação inferior, folha `Mais`, modais em tela cheia e container principal.

## [1.14.0] - 2026-12-15 — Qualidade Nutricional e Refinamento Visual do Rastreador

### Adicionado
- **Domínio puro de qualidade nutricional e referências configuráveis (`nutritionQuality.ts`, `nutritionQualityValidators.ts`, `NutritionQualityService.ts`, `tacoCalculator.ts`, `mealAggregator.ts`, `savedMealUtils.ts`):**
  - Agregação de **Fibras (g)**, **Sódio (mg)** e **Açúcares totais (g)** (exclusivamente quando informados em alimentos personalizados, sem inventar estimativas para TACO/TBCA), diferenciando traços (`'Tr' → 0` conhecido) de indisponível (`null`/`undefined`) para exibir cobertura real sem distorcer somatórios ou médias.
  - Snapshots aditivos opcionais (`fiberG`, `sodiumMg`, `sugarG`) em `MealFoodItem` e `NutrientSnapshotPer100g` (adição, edição, cópia de refeição e aplicação de refeições salvas) + campo opcional `sugarG` em `CustomFoodNutrientsPer100g` — mantendo o **IndexedDB `v5`** intacto sem migração de schema.
  - Referências informativas padrão de **25 g/dia** (fibras) e **2.000 mg/dia** (sódio), configuráveis por usuário em `UserPreferences.nutritionQualityGoalsByUser`, integradas ao `BackupService` (`schemaVersion: 1`, 100% retrocompatível com backups legados) e limpas em cascata em `AuthService.deleteAccount()`.
  - **Enriquecimento somente-leitura para registros legados (`legacyMealQualityEnricher.ts`):** resolve em memória fibras e sódio de registros anteriores à `v1.14.0` no Rastreador e nos Relatórios a partir das bases locais, sem mutar o IndexedDB.
- **Revelação progressiva (`Exibir mais detalhes`) no Rastreador e janela `90 dias` em `/evolucao` (`CalorieTrackerPage.tsx`, `CustomFoodsSection.tsx`, `NutritionReportsSection.tsx`, `CalorieHistoryChart.tsx`):**
  - Acordeão `Exibir mais detalhes` (fechado por padrão) no resumo diário do Rastreador com selo discreto `Sódio acima da ref.` quando o limite referencial é excedido, barras de Fibras/Sódio, Açúcares totais condicionais, cobertura real e ajuste inline das referências informativas.
  - Campo opcional **Açúcares totais (opcional)** no formulário de alimentos personalizados (`CustomFoodsSection`) e exibição discreta nos cards cadastrados.
  - Nova janela **Trimestral (90 dias)** em `/evolucao?tab=reports` (com ajuste de largura mínima de barras no `CalorieHistoryChart`) e painel recolhível **Exibir qualidade nutricional (fibras e sódio)** (fechado por padrão).
- **Refinamento visual do `AddFoodModal` e padronização global de scrollbars (`Modal.tsx`, `Modal.module.css`, `AddFoodModal.tsx`, `AddFoodModal.module.css`, `reset.css`):**
  - Nova variante `size="wide"` (`min(1320px, 92vw)` × `min(90dvh, 880px)`), remoção de textos redundantes no topo, hierarquia limpa nos cards preservando 100% das informações, espaçamento/padding coesos no painel direito (sem cortes em estrela, badges ou acordeão) e acordeão `Exibir mais detalhes` proporcional à gramagem selecionada.
  - Padronização global das scrollbars da aplicação em `src/styles/reset.css` com trilha escura, barra arredondada cinza-ardósia e destaque verde-esmeralda no hover.

### Testes
- Adicionadas suítes `src/tests/domain/nutritionQuality.test.ts`, `src/tests/application/NutritionQualityService.test.ts` e `src/tests/ui/NutritionalQualityFlow.test.tsx`.

## [1.13.0] - 2026-12-14 — Registro e Acompanhamento de Exercícios (Compendium 2024)

### Adicionado
- **Catálogo curado do *2024 Adult Compendium of Physical Activities* (`src/data/exercises/exercise-compendium.json`):**
  - 75 atividades físicas práticas e cotidianas organizadas em 9 categorias (`Musculação e Força`, `Caminhada`, `Corrida`, `Ciclismo`, `Natação e Aquáticos`, `Esportes Coletivos e Raquete`, `Lutas e Artes Marciais`, `Cardio, HIIT e Dança` e `Atividades Domésticas e Cotidianas`), preservando os códigos oficiais de 5 dígitos e os valores MET exatos da edição 2024.
  - Suporte a **atividades personalizadas do usuário** (`CustomExercise`), isoladas por `userId` em store própria, sem poluir o catálogo científico.
- **Domínio puro, cálculo MET e persistência IndexedDB `v5` (`exercise.ts`, `exerciseCalculator.ts`, `indexedDbClient.ts`, `LocalExerciseRepository.ts`, `LocalCustomExerciseRepository.ts` e `ExerciseService.ts`):**
  - Estimativa de gasto energético pela fórmula padrão $\text{kcal} = \text{MET} \times \text{peso corporal (kg)} \times (\text{duração em min} / 60)$ com cascata determinística de peso (`manual` → `WeightRepository` na data ou anterior → `PhysicalProfile.weightKg` → fallback transparente `weightKgUsed: null` / `estimatedKcal: null` sem jamais inventar peso fictício).
  - **Regra inviolável preservada:** o gasto calórico estimado é estritamente informativo e **nunca** soma à meta calórica diária alimentar nem altera o TDEE ou os critérios do `StreakService` (`v1.10.0`).
  - Migração aditiva `IndexedDB v4 → v5` criando `exercise_entries` (índice `by_user_date` não-único permitindo múltiplos treinos no mesmo dia, com snapshot imutável de nome, categoria, MET, peso usado e kcal estimadas) e `custom_exercises`, preservando 100% dos registros existentes.
  - Integração completa com `BackupService` (expansão da transação atômica multi-store de 7 para 9 stores em `LocalUserDataBackupRepository`, retrocompatibilidade com backups legados, remapeamento de `customExerciseId` entre contas e contadores na prévia em `BackupSection`) e limpeza em cascata em `AuthService.deleteAccount()`.
- **Métricas históricas de exercícios `7d / 30d / 90d` (`exerciseMetrics.ts`, `exerciseMetricsCalculator.ts` e `ExerciseMetricsService.ts`):**
  - Consolidação por janelas móveis de **7, 30 e 90 dias** (ignorando datas futuras e tratando múltiplos treinos/dia e sessões sem estimativa calórica sem divisão por zero), cobrindo tempo total, dias ativos, frequência semanal, distância acumulada, gasto estimado informativo, distribuição por modalidade e blocos semanais.
- **Página dedicada `/exercicios`, navegação global e Dashboard com 4 cards alinhados (`ExercisesPage.tsx`, `Navbar.tsx`, `BottomNav.tsx`, `DashboardPage.tsx`, `ExerciseMetricsCard.tsx`):**
  - Nova rota `/exercicios` com **Ritmo dos últimos 7 dias** (meta semanal configurável de `2x`–`7x` dias/semana salva em `UserPreferences.exerciseWeeklyDaysByUser`, mini-calendário clicável de 7 dias e selo informativo discreto `Ref. OMS: ≥ 150 min/sem`), atalhos 1-clique de **Repetir treino recente**, tags rápidas de foco/divisão muscular para Musculação, cálculo automático de **pace (`min/km`)** para Corrida/Caminhada e **velocidade (`km/h`)** para Ciclismo, estimativa ao vivo `~kcal / 30 min` no catálogo, métricas `7d/30d/90d` e histórico clicável por data.
  - Link direto **Exercícios** na `Navbar` (desktop/tablet) e no painel **Mais** da `BottomNav` (mobile), 4º card **Exercícios hoje** alinhado na mesma fileira de Água, Sono e Passos na Dashboard (`4×1` no desktop / `2×2` no tablet), bloco de exercícios integrado à aba **Hábitos e exercícios** em `/evolucao?tab=habits` e expansão de `--container-max` para `1480px` para melhor aproveitamento de tela no desktop.

### Testes
- Adicionadas suítes `src/tests/domain/exerciseCalculator.test.ts`, `src/tests/domain/exerciseMetricsCalculator.test.ts`, `src/tests/application/ExerciseService.test.ts`, `src/tests/application/ExerciseMetricsService.test.ts` e `src/tests/ui/ExerciseFlow.test.tsx`, além do cenário de migração `v4 → v5` em `src/tests/persistence/indexedDbMigration.test.ts`.

## [1.12.0] - 2026-12-14 — Métricas Consolidadas de Hábitos Diários

### Adicionado
- **Motor puro de métricas de hábitos (`src/domain/types/habitMetrics.ts` e `src/domain/habits/habitMetricsCalculator.ts`):**
  - Cálculo determinístico para janelas móveis de **7, 30 e 90 dias** sobre data local (`YYYY-MM-DD`), tratando viradas de mês, ano e anos bissextos, descartando registros futuros (`date > endDate`) e impedindo que dias sem registro (`0` ou `null`) distorçam médias ou causem divisão por zero.
  - Consolidação de **Hidratação** (média diária em ml, total acumulado, dias registrados e taxa de meta atingida), **Sono** (duração média formatada via `formatSleepDuration`, dias registrados com `sleepHours > 0`, consistência e meta atingida) e **Passos** (média diária, total acumulado, dias registrados e taxa de meta atingida).
  - **Cruzamento de rotina e blocos semanais (`routineCorrelation` e `weeklyBuckets`):** relaciona média calórica diária (`meal_logs`, frente à meta ativa quando houver), variação de peso na janela (`weight_entries` com `>= 2` pesagens) e aderência aos hábitos, já estruturado em blocos semanais prontos para a futura `v2.0.0`.
- **Serviço de métricas e metas de referência configuráveis (`src/application/HabitMetricsService.ts` e `habitValidators.ts`):**
  - Serviço isolado por `userId` sobre os repositórios existentes (IndexedDB `v4` inalterado), com metas de referência configuráveis para sono (`4`–`14 h`, padrão `7 h`) e passos (`1.000`–`100.000`, padrão `8.000`) salvas em `UserPreferences.habitGoalsByUser`, preservando integralmente a cascata de água (`DailyHabitService`), a exportação/restauração retrocompatível no `BackupService` (`schemaVersion: 1`) e a limpeza em cascata no `AuthService.deleteAccount()`.
- **Interface consolidada em `/evolucao` (`src/pages/EvolutionPage/HabitMetricsSection.tsx`, `EvolutionPage.tsx` e `HabitsPage.tsx`):**
  - Nova 3ª aba **Métricas de hábitos** em `/evolucao` (sincronizada via `?tab=habits`) com seletor **7 dias / 30 dias / 90 dias**, 3 cards responsivos de Hidratação, Sono e Passos, painel recolhível para ajustar referências de sono e passos, card **Cruzamento de rotina** com blocos semanais e estado vazio orientativo.
  - Link discreto **Ver métricas (7, 30 e 90 dias)** em `/habitos` direcionando diretamente para `/evolucao?tab=habits`.

### Testes
- Adicionadas suítes `src/tests/domain/habitMetricsCalculator.test.ts` (3 testes), `src/tests/application/HabitMetricsService.test.ts` (2 testes de integração com `fake-indexeddb`, isolamento multiusuário, backup e exclusão de conta) e `src/tests/ui/HabitMetricsFlow.test.tsx` (fluxo UI completo de 7/30/90 dias, estado vazio e personalização de metas).

## [1.11.0] - 2026-12-14 — Blindagem de Dados e Fluidez do Núcleo Alimentar

### Adicionado
- **Backup local JSON com validação estrita e restauração atômica (`src/domain/types/backup.ts`, `src/domain/backup/backupValidators.ts`, `src/persistence/local/LocalUserDataBackupRepository.ts`, `src/application/BackupService.ts` e `src/pages/SettingsPage/BackupSection.tsx`):**
  - Exportação versionada (`app: "nutryon"`, `schemaVersion: 1`, `exportedAt`, `userId`) contendo perfil, planos nutricionais, histórico de refeições (`meal_logs`), hábitos diários (`daily_habits`), pesagens (`weight_entries`), alimentos personalizados (`custom_foods`), refeições salvas (`saved_meals`) e preferências do usuário (`waterSuggestionMl`, `weightGoals`, `favoriteFoods`), excluindo integralmente credenciais, hashes, salts e sessões.
  - Validação completa pré-escrita (limite de `15 MB`, sintaxe JSON, metadados, rejeição de chaves sensíveis de autenticação, tipos/limites e referências de favoritos), modal de prévia detalhada e confirmação explícita antes de substituir os dados locais da conta ativa.
  - Restauração encapsulada em transação `readwrite` multi-store atômica nas 7 stores de domínio do IndexedDB `v4` (`profiles`, `plans`, `meal_logs`, `daily_habits`, `weight_entries`, `custom_foods`, `saved_meals`, excluindo `users`), com guarda de propriedade/colisão, `tx.abort()` em falhas, remapeamento de IDs e propagação de referências em importações entre contas e atualização reativa de Configurações, Dashboard e Streak sem recarregar a página.
- **Alimentos favoritos por usuário (`src/application/FavoriteFoodService.ts` e `AddFoodModal`):**
  - Marcação/desmarcação rápida por estrela em todas as abas e no painel de detalhe do `AddFoodModal` (TACO, TBCA/USP, suplementos genéricos e alimentos personalizados), persistida de forma leve e isolada por `userId` em `UserPreferences.favoriteFoodsByUser` (sem alterar o IndexedDB `v4`, com limpeza automática ao excluir a conta).
  - Aba própria **Favoritos** no `AddFoodModal` listando os favoritos do usuário com filtro pelo campo de busca e categoria, estado vazio orientativo e remoção imediata; bônus fino seguro (`+10`) para favoritos no mesmo nível de relevância da busca sem jamais inverter correspondências exatas vs. preparações compostas.
- **Copiar refeição anterior (`CalorieTrackerService.listCopyableMeals` / `copyMealFromDate` e `src/pages/CalorieTrackerPage/CopyMealModal.tsx`):**
  - Botão **"Copiar anterior"** nas ações de cada refeição em `/rastreador`, abrindo modal compacto com atalho de 1 clique para **Ontem**, seletores de data recente (últimos 14 dias com registros) e refeição de origem (pré-selecionando a refeição equivalente padrão ou personalizada), prévia limpa dos alimentos e totais antes de confirmar.
  - Cópia serializada anexando novos registros à refeição destino (gerando novos IDs, preservando alimentos/gramaturas e fallback proporcional para personalizados excluídos), exibindo toast informativo e atualizando totais e o Streak da `v1.10.0`.

### Alterado
- **Apresentação natural em português brasileiro sem vírgulas catalográficas (`src/domain/tracker/foodPresentation.ts`):**
  - Conversão pura e não destrutiva das estruturas catalográficas TACO e TBCA para leitura natural no `primaryName` (ex.: `Patinho bovino grelhado`, `Peito de frango grelhado`, `Pão francês`, `Arroz cozido`, `Leite integral`, `Filé de tucunaré cozido`), eliminando 100% das vírgulas catalográficas no título principal nos 2.986 alimentos oficiais e deslocando classificações técnicas (`tipo 1`, `polido`, `de vaca`, `sem gordura`, `sem pele`, `congelado`, `planta`, `folha`, marcas e espécies botânicas/zoológicas) para `secondaryDetails` e `scientificName`, mantendo os arquivos JSON originais e o `foodName` salvo no IndexedDB intactos.
  - Aplicação consistente de `formatFoodDisplay` no `AddFoodModal`, em `/alimentos` (`FoodDatabasePage`), no Diário (`CalorieTrackerPage`) e nas **Refeições salvas** (`SavedMealsSection`).

### Testes
- Adicionadas suítes `src/tests/domain/backupValidators.test.ts`, `src/tests/application/BackupService.test.ts`, `src/tests/ui/BackupFlow.test.tsx`, `src/tests/application/FavoriteFoodService.test.ts` e `src/tests/ui/CopyMealFlow.test.tsx`, além da expansão de `foodPresentation.test.ts` (incluindo invariante de zero vírgulas em `primaryName` sobre todos os 2.986 alimentos), `foodSearch.test.ts`, `CalorieTrackerService.test.ts`, `FoodSelectionUx.test.tsx` e `CalorieTrackerFlow.test.tsx`.

## [1.10.0] - 2026-12-11 — Sistema de Sequência Diária (Streak)

### Adicionado
- **Motor puro de sequência diária (`src/domain/types/streak.ts`, `src/domain/streak/streakCalculator.ts` e `diffISODays` em `dateUtils.ts`):**
  - **Critério 1 (Registro alimentar):** ativa o dia quando existe pelo menos um alimento efetivamente registrado em qualquer refeição (Café da manhã, Almoço, Lanche, Jantar ou refeição personalizada), ignorando visitas à tela ou refeições vazias.
  - **Critério 2 (Categorias secundárias):** ativa o dia com registros válidos em pelo menos **2 categorias distintas** entre água (`waterMl > 0`), sono (`sleepHours > 0`, excluindo `0` e `null`) e passos (`steps > 0`), deduplicando registros repetidos na mesma categoria e com estrutura preparada para a futura categoria `exercise`.
  - **Regra principal (OU) e interrupção estrita:** cumprir qualquer um dos critérios (ou ambos) contabiliza exatamente `1` dia válido; sem dias de tolerância, carência, congelamento ou recuperação automática; preservação da sequência ativa durante o dia atual antes da meia-noite local e descarte estrito de datas futuras (`date > today`).
- **Serviço de aplicação (`src/application/StreakService.ts`):** deriva `currentStreak` e `bestStreak` diretamente das fontes reais persistidas no IndexedDB `v4` (`meal_logs` e `daily_habits`), sem migração de schema, com isolamento estrito por `userId` e recomposição em `O(1)` (`recomposeForToday`) sobre o `baseline` histórico para evitar releituras desnecessárias do histórico completo.
- **Sincronização de data local (`src/hooks/useLocalDate.ts`):** atualiza a data local (`YYYY-MM-DD`) automaticamente na virada da meia-noite local e no retorno de foco/visibilidade da aba sem polling contínuo.
- **Indicador silencioso no topo do Dashboard (`src/components/StreakIndicator/` e `DashboardPage.tsx`):** exibe o ícone 🔥, a sequência atual de dias consecutivos e o recorde histórico (`Recorde: N dias`) na região superior do Painel, com atualização silenciosa e imediata (incluindo nos atalhos de água e *Desfazer* do próprio Dashboard), sem pop-ups, notificações ou gamificação excessiva, desacoplado para a futura reformulação visual.

### Testes
- Adicionadas suítes `src/tests/domain/streakCalculator.test.ts` (8 testes unitários), `src/tests/application/StreakService.test.ts` (4 testes de integração com `fake-indexeddb`, incluindo fechamento/reabertura do banco, isolamento multi-usuário e exclusão de conta) e `src/tests/ui/StreakFlow.test.tsx` (3 testes de UI cobrindo critérios, atualização imediata `O(1)` + *Desfazer* e persistência após recarregamento) (`48/48` arquivos, `161/161` testes).

## [1.9.0] - 2026-12-10 — Estabilidade, Busca Contextual de Alimentos e Suplementos Genéricos

### Adicionado
- **Biblioteca isolada de suplementos genéricos auditados (`src/data/supplements/genericSupplements.ts`):** 5 referências genéricas separadas das bases oficiais TACO e TBCA/USP — **Whey Protein Concentrado (WPC)** (`30 g`), **Whey Protein Isolado (WPI)** (`30 g`), **Whey Protein Hidrolisado (WPH — 100% hidrolisado)** (`30 g`), **Albumina pura** (`30 g`) e **Hipercalórico em pó sem leite** (`160 g`) — calculadas a partir da média aritmética por 100 g de 4 rótulos comerciais brasileiros reais por categoria, com pureza de categoria auditada, faixas observadas e fontes verificáveis.
- **Orientação contextual e cadastro pelo rótulo (`src/domain/tracker/supplementGuidance.ts`):** detector puro para pesquisas de suplementos (os 5 genéricos e outros comuns como barra de proteína, caseína, colágeno, BCAA, glutamina, pré-treino e creatina) exibindo banner orientativo sem ocultar resultados personalizados nem genéricos, com atalho direto **"Cadastrar meu produto pelo rótulo"** que pré-preenche nome, categoria (`Industrializados e suplementos`), modo por porção e porção inicial em `/alimentos?tab=custom` mantendo calorias e macronutrientes vazios.
- **Identificação visual persistente (`Genérico · Estimativa`):** variante `info` em `Badge`, filtro `Suplementos` (`Supl.` no mobile) no `AddFoodModal`, aba dedicada **`Suplementos (genéricos)`** em `/alimentos` com registro direto no diário de hoje e preservação explícita do selo **`Genérico · Estimativa`** nos itens registrados em `/rastreador` e nos modelos de **Refeições salvas**.
- **Resumo de refeições e variação de peso no Painel (`/dashboard`):** seção compacta **Refeições de hoje** no card *Consumo de hoje* (exibindo calorias por refeição) e comparativo frente à medição anterior abaixo de **Peso atual** no card *Evolução de peso*.

### Alterado
- **Busca contextual por estado de preparo e precisão lexical (`src/domain/tracker/foodSearch.ts` e `foodPresentation.ts`):**
  - Extração de `preparationState` (`prepared` / `raw` / `neutral`) e `preparationLabel` (`Cozido`, `Grelhado`, `Assado`, `Frito`, `Refogado`, `Cru`) 1× na indexação, exibindo selo discreto de preparo no `AddFoodModal` e em `/alimentos`.
  - Substituição da correspondência por substring interna por fronteira de palavra completa ou prefixo de token (`mel` não retorna mais `vermelho`; `maçã` acima de `macarrão`).
  - Normalização segura de gênero culinário (`carne moída` ↔ `carne moído`, `batata cozida` ↔ `batata cozido`, `crua` ↔ `cru`), correção do typo `madioca` → `mandioca`, sinônimos regionais PT-BR inequívocos (`aipim`/`macaxeira` ↔ `mandioca`, `mexerica`/`bergamota` ↔ `tangerina`, `jerimum` ↔ `abóbora`) e aliases culinários curados (`arroz branco` → `arroz tipo 1`/`polido`, `café preto`/`coado`/`passado` → `café infusão`, `filé de frango` → `frango peito`).
  - Ranqueamento contextual priorizando alimentos preparados sobre crus em grupos de cocção habitual (carnes, pescados, ovos, leguminosas, grãos/massas e tubérculos), sem penalizar frutas, hortaliças de salada, sementes ou aveia, e invertendo automaticamente quando o usuário pesquisa explicitamente por `cru`/`crua`.
  - Limpeza adicional de ruídos laboratoriais da TBCA (`c / sal`, `(média de amostras ...)`, `cozido/10minutos` → `cozido` + `10 min`) sem modificar `taco-foods.json`, `tbca-foods.json` nem o IndexedDB `v4`.
- **Ergonomia e respiro visual no `AddFoodModal`:** reorganização da barra *Refeição de destino* em linha única no desktop, cards de prévia nutricional em linha horizontal 2×2 (todos os 4 visíveis sem rolagem em `1440×900`, `1280×800`, `1280×720` e mobile `390×660`), e ajuste de espaçamento interno para leitura mais limpa e confortável.

### Corrigido
- **`AuthService`:** `register()` e `login()` agora leem as preferências atuais antes de salvar `rememberSessionDefault`, preservando `waterSuggestionByUser` e `weightGoalsByUser` no `localStorage`.
- **`ProfileNutritionService.calculateAndSaveProfile()`:** preservado `initialWeightKg` do perfil existente durante recálculos nutricionais.
- **`CalorieTrackerService`:** serialização segura (`pendingMutations` + fila `enqueue`) em todas as mutações do diário (`addFoodToMeal`, `updateFoodItemGrams`, `removeFoodItem`, `addCustomMeal`, `removeCustomMeal`), evitando perda de registros em operações simultâneas sem travar a fila após erros.

### Testes
- Adicionadas suítes `src/tests/domain/genericSupplements.test.ts` e `src/tests/domain/supplementGuidance.test.ts`, além da expansão de `AuthService.test.ts`, `ProfileNutritionService.test.ts`, `CalorieTrackerService.test.ts`, `SavedMealService.test.ts`, `foodPresentation.test.ts`, `foodSearch.test.ts`, `FoodSelectionUx.test.tsx`, `FoodDatabasePage.test.tsx`, `SavedMealsFlow.test.tsx` e `EvolutionFlow.test.tsx` (`45/45` arquivos, `146/146` testes).

## [1.8.0] - 2026-12-09 — UX, Onboarding Progressivo e Usabilidade

### Adicionado
- **Onboarding progressivo derivado do estado real (`src/hooks/useSetupStatus.ts` e `src/components/OnboardingGuide/`):** conduz usuários recém-cadastrados pelas duas etapas essenciais (**1. Configurar perfil e objetivo** → **2. Calcular e ativar sua meta nutricional**) sem exigir novas tabelas ou migrações no IndexedDB. Reconhece automaticamente usuários novos, parcialmente configurados e já configurados, desaparece naturalmente ao ativar uma meta e apresenta o registro da primeira refeição apenas como sugestão opcional de próximo passo.
- **Notificações acessíveis com ação de desfazer (`ToastProvider` / `ToastViewport` em `src/components/ui/Toast/`):** fila de toasts com `role="status"` / `role="alert"`, botão opcional **Desfazer** e posicionamento responsivo acima da `BottomNav` no mobile sem sobrepor a navegação inferior.
- **Confirmação inline para ações destrutivas (`ConfirmInline` em `src/components/ui/ConfirmInline.tsx`):** confirmação em 2 cliques com `Cancelar` e suporte a `Escape` aplicada à exclusão de refeições personalizadas (`/rastreador`), modelos salvos (`SavedMealsSection`), medições de peso (`/evolucao`) e alimentos personalizados (`CustomFoodsSection`).
- **Integração direta do Catálogo com o Diário de Hoje (`/alimentos` → `/rastreador`):** alimentos das tabelas oficiais (TACO e TBCA/USP) e alimentos personalizados agora podem ser registrados diretamente em qualquer refeição do dia reutilizando `CalorieTrackerService.addFoodToMeal`, com atalho para abrir o Rastreador após o registro.
- **Utilitário de rolagem acessível (`src/utils/scrollToElement.ts`):** rolagem suave respeitando `prefers-reduced-motion` utilizada no fluxo de edição, navegação entre etapas da calculadora e âncoras contextuais (`#agua`, `#sono`, `#passos` em `/habitos`).

### Alterado
- **Jornada inicial no Painel (`/dashboard`) e Perfil e Metas (`/calculadora`):**
  - Priorização visual do guia de primeiros passos quando a meta nutricional ainda não está ativa e sugestão contextual de próximo passo (*"Usar refeição salva"* para usuários recorrentes).
  - Remoção dos valores fictícios pré-preenchidos (`25`, `75`, `175`) no primeiro acesso à calculadora, adição de indicador de progresso em 2 etapas, rolagem automática para `#recomendacoes`, destaque **`Mais equilibrado`** e ações claras após ativar a meta (*Ir para o Rastreador* / *Voltar ao Painel*).
  - `ProgressBar` recebeu o modo `inactive` para evitar barras exibindo `100%` artificial quando não há meta nutricional ativa.
- **Navegação, descoberta e linguagem acessível:**
  - Item de navegação **Calculadora** renomeado para **Perfil e Metas** (preservando a rota interna `/calculadora`), com indicador discreto de configuração pendente no desktop, destaque no topo do painel **Mais** no mobile e avatar funcional no cabeçalho mobile com acesso direto a `Perfil e Metas`, `Configurações` e `Sair`.
  - Substituição de jargões técnicos por linguagem acessível mantendo 100% intactas as fórmulas, regras nutricionais e identificadores internos (ex.: estratégias exibidas como *Emagrecimento gradual*, *Emagrecimento moderado*, *Ganho muscular controlado* e *Ganho muscular clássico*; *Dia completo* / *Registro parcial* e explicação expansível das médias em Relatórios; revisão de textos em `LandingPage`, `AboutPage`, `LoginPage`, `RegisterPage` e `SettingsPage`).
- **Estados vazios instrutivos e coerência entre telas:**
  - `/evolucao` sem registros de peso oferece atalho em 1 clique para registrar o peso já informado no perfil; aba de Relatórios sem registros consolida a tela em um card instrutivo único com CTAs contextuais.
  - `/habitos` exibe explicitamente a origem da referência de água (`35 ml/kg`, personalizada ou padrão `2.000 ml` com link para `/calculadora`).
  - `/rastreador` oculta botões `Usar modelo` quando ainda não há modelos salvos, oferece suporte a `?tab=templates` e exibe dica rápida de busca no `AddFoodModal`.
- **Consistência de atalhos e feedback imediato:**
  - Atalhos rápidos de sono (**6h**, **7h**, **8h**) em `/habitos` agora **salvam imediatamente** (no mesmo padrão dos atalhos de água e passos), preservando o campo manual para valores personalizados.
  - Toast + **Desfazer** nos atalhos de água do Painel, em `Zerar` água/passos e `Limpar sono` em `/habitos` e na remoção de alimentos em `/rastreador`.

### Corrigido
- Corrigida condição de corrida no React 19 que podia fechar imediatamente o `AccountMenu` / menus responsivos logo após redirecionamentos de rota (migrando o fechamento em `AccountMenu`, `Navbar` e `BottomNav` para ajuste síncrono durante o render).
- Corrigido texto direcional *"ao lado"* em `/alimentos` (que não fazia sentido em layouts mobile) e ajustado o selo do herói na `LandingPage` para evitar recorte em telas `390 px`.

### Testes
- Adicionada suíte `src/tests/ui/OnboardingFlow.test.tsx` e expandidos `HabitsFlow.test.tsx`, `CalorieTrackerFlow.test.tsx`, `EvolutionFlow.test.tsx`, `NutritionReportsFlow.test.tsx`, `FoodDatabasePage.test.tsx`, `NavigationResponsive.test.tsx`, `SharedPrimitives.test.tsx` e `ProfileNutritionService.test.ts` (`43/43` arquivos, `128/128` testes).

## [1.7.1] - 2026-12-08 — Refinamento da Busca, Apresentação e Experiência Mobile dos Alimentos

### Adicionado
- **Formatação conservadora e não destrutiva de alimentos (`src/domain/tracker/foodPresentation.ts`):** separa de forma determinística `primaryName`, `secondaryDetails`, `scientificName`, `originalName` e `isPreparedComposite` sem alterar os registros originais da TACO, TBCA/USP ou do IndexedDB. Remove apenas ruído estatístico de amostragem (`(média de diferentes amostras)` etc.) e nomes científicos latinos das listas de resultados (auditado sobre todos os 2.986 alimentos com zero falsos positivos em marcas), expande abreviações telegráficas (`c/` → `com `, `s/` → `sem `) e preserva rastreabilidade completa no painel de detalhe (`Registro na fonte:` / `Registro original na fonte:`).
- **Motor unificado de busca e ranqueamento em 6 níveis (`src/domain/tracker/foodSearch.ts`):** prioriza correspondência exata no nome principal, correspondência exata no nome completo, prefixos simples antes de preparações compostas, correspondências parciais de alimentos simples, preparações compostas contendo o termo e correspondências em descrições/categoria/código.
- **Normalização linguística segura na busca:** suporte a buscas com e sem acento, remoção segura de stopwords gramaticais (`de`, `da`, `do`...), singularização PT-BR com lista de invariantes (`ovos` → `ovo`, `bananas` → `banana`, preservando `frances`, `minas`, `simples`, `arroz`) e correções ortográficas evidentes (`mussarela`/`muçarela`, `iogurte`/`yogurte`, `mingnon`/`mignon`), sem equivalências semânticas artificiais.

### Alterado
- **Pré-indexação compartilhada sem custo por tecla:** `TacoFoodRepository`, `TbcaFoodRepository` e `CalorieTrackerService` passam a reutilizar entradas pré-indexadas no carregamento dos catálogos (`loadCatalog`), mantendo zero regex/parsing por tecla digitada e preservando todas as otimizações de desempenho da `v1.6.0` (debounce `120 ms`, `searchSeqRef`, `preloadedCustomFoods`, `visibleCount` e `React.memo`).
- **Apresentação limpa no `AddFoodModal` e em `/alimentos` (`FoodDatabasePage`):** exibe `primaryName` em destaque e `secondaryDetails` em linha secundária limpa, mantendo intacta a apresentação e persistência dos itens já registrados em `/rastreador` e `Refeições salvas`.
- **Orçamento vertical aprimorado no `AddFoodModal` mobile (`<= 820 px`):** cabeçalho mais enxuto, campo `Pesquisar alimento` no topo, abas de origem em 1 única linha compacta (`Todos`, `TACO`, `TBCA/USP`, `Meus`), bloco recolhível para *Refeição de destino* + *Categoria*, rolagem vertical única sem fresta travada e exibição contextual de `.mobileSelectedBar` apenas ao retornar da etapa de porção — eliminando o recorte de cards de alimento em viewports móveis reais (validado em `390×660`).

### Corrigido
- Corrigida a ordenação de pesquisas como `"pão francês"` / `"pao frances"` (que antes exibia preparações como `Pão francês, c/ geleia` à frente do próprio `Pão francês`), `"peito de frango"` (cortes simples antes de `Tapioca`/`Croissant`/`Sanduíche`), `"ovos"` (`Ovo...` antes de `Macarrão com ovos`) e `"leite integral"` (`Leite...` antes de `Coalhada leite integral`).

### Testes
- Adicionadas suítes `src/tests/domain/foodPresentation.test.ts` (incluindo invariantes auditados nos 2.986 alimentos reais) e `src/tests/domain/foodSearch.test.ts`, e expandidos `CalorieTrackerService.test.ts` e `FoodSelectionUx.test.tsx` (`42/42` arquivos, `119/119` testes).

## [1.7.0] - 2026-12-08 — Reformulação Seletiva de UI/UX e Experiência Responsiva

### Adicionado
- **Navegação responsiva multiplataforma (`Navbar`, `AccountMenu` e `BottomNav`):**
  - Barra inferior fixa (`BottomNav`) no mobile autenticado (`<= 768 px`) com 5 destinos principais (**Painel**, **Rastreador**, **Hábitos**, **Evolução** e painel **Mais**), mantendo `Calculadora`, `Alimentos`, `Configurações`, resumo da conta local e `Sair` organizados sem sobreposição de conteúdo (com suporte a `env(safe-area-inset-bottom)` e `viewport-fit=cover`).
  - Menu popover de conta (`AccountMenu`) no desktop (`> 1024 px`) com nome, e-mail, status da sessão, `Configurações` e `Sair`, além de drawer compacto acessível em tablet/desktop estreito (`769–1024 px`).
  - Hook reativo `useMediaQuery` (`src/hooks/useMediaQuery.ts`) sincronizado com os breakpoints de CSS, evitando links duplicados na árvore de acessibilidade.
- **Componentes compartilhados seletivos (`Modal` e `DateNavigator`):**
  - Componente base `Modal` (`sm` / `md` / `xl`, modos mobile `dialog` / `sheet` / `fullscreen`, bloqueio de scroll com contagem de referências, restauração de foco, fechamento por `Escape` e overlay sem `backdrop-filter: blur`).
  - Componente `DateNavigator` reutilizado entre `/rastreador` e `/habitos`.
  - Helper `buttonClassName` (`src/components/ui/buttonStyles.ts`) substituindo padrões inválidos `<Link><Button>` por `<a>` semanticamente válidos.
- **Atalhos rápidos e filtros visuais sem alterar regras de negócio:**
  - Preenchimento rápido `6h`, `7h` e `8h` em **Sono** (`/habitos`) atuando exclusivamente como prefill do campo manual `Horas dormidas` (preservando digitação livre de qualquer valor).
  - Filtro visual opcional *"Mostrar apenas dias com registro"* no detalhamento diário dos **Relatórios nutricionais** (`/evolucao`), ativo por padrão na janela de 30 dias sem alterar médias, contagens ou gráficos.
  - Botão rápido **`Nova medição`** no mobile em `/evolucao` com rolagem direta ao formulário de pesagem.

### Alterado
- **Fluxo alimentar (`/rastreador`, `AddFoodModal` e `SavedMealModals`):**
  - `AddFoodModal` desktop com rodapé de confirmação fixo no painel direito; no mobile (`<= 820 px`), fluxo em 2 etapas (*Buscar e escolher* → *Definir quantidade e confirmar*) sem rolagem dupla aninhada e com todas as otimizações de desempenho da `v1.6.0` preservadas integralmente.
  - `SaveMealTemplateModal` (`Modal size="sm"`) e `ApplySavedMealModal` (`Modal size="md"`) com dimensões proporcionais, correção de pluralização (`1 alimento`) e destaque visual ativo nos multiplicadores (`0,5x`–`2x`).
  - Resumo calórico compacto 2×2 no mobile em `/rastreador`, badge atualizado (`TACO · TBCA/USP`) e formatação `pt-BR` consistente.
- **Painel (`/dashboard`) e Calculadora (`/calculadora`):**
  - Hierarquia do Painel reorganizada com **Consumo de hoje** (incluindo barras de P/C/G frente à meta) lado a lado com **Meta nutricional ativa** (badge deduplicado), faixa intermediária de **Hábitos de hoje**, card horizontal de **Evolução de peso** e faixa compacta de **Conta local** no rodapé (preservando 100% das informações sem card órfão).
  - Formulário da Calculadora balanceado em 2 linhas no desktop, feedback `role="status"` contextual junto às ações de ativação e eliminação do overflow horizontal na aba **Personalizar metas** em `390×844`.
- **Gráficos SVG (`WeightTrendChart` e `CalorieHistoryChart`), `/alimentos` e `/habitos`:**
  - `viewBox` dedicado para mobile (`340×220`) nos gráficos SVG com rótulos legíveis, `Meta:` sem corte e áreas invisíveis de toque ampliadas com suporte a teclado.
  - Detalhe nutricional em `/alimentos` exibido em `Modal` (`mobileMode="sheet"`) em telas `<= 960 px`, eliminando o painel enterrado abaixo da lista.
  - Em `/habitos`, os 3 cards (**Água**, **Sono** e **Passos**) com mesma altura horizontalmente alinhada, bloco de configuração da referência diária de água recolhível com botão `Ajustar` em `variant="secondary"`.
- **Configurações (`/configuracoes`), Páginas Públicas (`LandingPage`, `Auth`) e `Footer`:**
  - `/configuracoes` em 2 colunas equilibradas no desktop exibindo o resumo do perfil físico salvo com link para `/calculadora` e descrição acessível na seção de alteração de senha.
  - `LandingPage` com gradiente radial `.heroGlow` suave sem recorte retangular no mobile, CTAs em `<a>` válidos e copy atualizada para **TACO & TBCA/USP**.
  - `Footer` em modo compacto nas rotas autenticadas e espaçamento refinado no mobile em `/login` e `/cadastro`.

### Corrigido
- Eliminado o flash da navbar de visitante durante a restauração inicial da sessão em rotas autenticadas.
- Corrigidos overflow horizontal em `900×800` na `Navbar`, overflow horizontal de `23 px` em `Personalizar metas` (`390×844`), overflow do badge de cabeçalho em `/alimentos` (`390×844`), fonte `< 16 px` em inputs/selects mobile (zoom automático iOS), colisão de setas numéricas com unidades em `Input` e centralização vertical em `Select`.

### Testes
- Adicionadas suítes `src/tests/ui/SharedPrimitives.test.tsx` e `src/tests/ui/NavigationResponsive.test.tsx`, e expandidos `FoodSelectionUx.test.tsx`, `FoodDatabasePage.test.tsx`, `HabitsFlow.test.tsx`, `NutritionReportsFlow.test.tsx` e `SavedMealsFlow.test.tsx` (`40/40` arquivos, `107/107` testes).

## [1.6.0] - 2026-12-07 — Catálogo TBCA/USP, Fluxo Aprimorado e Desempenho da Seleção de Alimentos

### Adicionado
- **Catálogo oficial TBCA/USP (versão 7.2 — FCF/USP / FoRC):** integração de **2.389 alimentos cotidianos e preparados** em **15 categorias** (`src/data/tbca/tbca-foods.json` e `src/data/tbca/metadata.ts`) com códigos canônicos (`BRC...`), carregados sob demanda em chunk isolado via `TbcaFoodRepository`, preservando `taco-foods.json` 100% intacto.
- **Busca unificada em três fontes (`TACO` + `TBCA/USP` + `Meus alimentos`):** novos métodos `CalorieTrackerService.searchCatalogWithMeta` e `listCategoriesBySource` com identificação explícita de origem (`TACO #código`, `TBCA BRC...`, `Personalizado`), ranqueamento por relevância, contagem real por fonte e paginação sob demanda (*Carregar mais*).
- **Atalho inline de criação de refeição no `AddFoodModal`:** seletor de *Refeição de destino* + botão **Nova refeição** diretamente dentro do fluxo de adição de alimentos, criando e selecionando a nova refeição sem fechar o modal nem perder busca, filtros, origem, alimento selecionado ou quantidade informada.
- **Aba `TBCA/USP` na página `/alimentos` (`FoodDatabasePage`):** consulta completa aos alimentos da TBCA/USP com atribuição institucional, limpeza de filtros, carregamento incremental e suporte a `?tab=custom&prefill=...`.
- **Resolução energética transparente (`resolveFoodEnergy`):** cálculo automático pelo método de Atwater (`4·P + 4·C + 9·G`) explicitamente rotulado como *Calculado (Atwater)* quando `kcal` está ausente mas há macronutrientes numéricos, diferenciação entre `NA` legítimo (ex.: sal) e `unavailable_in_source` (`*` na TACO 4ª ed.).

### Corrigido
- **Eliminação de registro silencioso com `0 kcal`:** alimentos marcados como `*` na TACO 4ª edição sem calorias nem macronutrientes (como `#458 Leite, de vaca, integral` e `#457 Leite, de vaca, desnatado, UHT`) não são mais registrados silenciosamente como `0 kcal`; o sistema bloqueia a gravação incorreta, exibe aviso fiel à fonte e oferece atalho imediato para buscar o equivalente completo na **TBCA/USP** ou cadastrar um alimento personalizado.
- **Navegação da seleção de alimentos (`AddFoodModal`):** eliminação de áreas de rolagem aninhadas com layout de duas colunas no desktop (lista ampla à esquerda + painel de seleção/confirmação sempre visível à direita), abas de origem com limpeza automática de categoria obsoleta, feedback de carregamento, navegação por teclado (`↑`/`↓`) e preservação previsível da gramagem editada manualmente.

### Desempenho
- **Busca unificada e ordenação sem gargalos:** eliminação de ordenações duplicadas nos repositórios (`skipSort`), pré-cálculo `O(N)` de `scoreCatalogItem` antes de um único `.sort()` com `Intl.Collator('pt-BR')` reutilizável (preservando integralmente a relevância e o desempate) e paralelização de `listCategoriesBySource`.
- **Formatação nutricional em cache (`tacoCalculator.ts`):** reutilização de instâncias de `Intl.NumberFormat('pt-BR')` por número de casas decimais em `formatNutrientValue`.
- **Responsividade do `AddFoodModal`:** pré-carregamento dos alimentos personalizados isolado ao ciclo de vida do modal (sem consultas repetidas ao IndexedDB por tecla), debounce de `120 ms` na digitação com proteção contra race conditions (`searchSeqRef`), paginação em memória no *"Carregar mais"*, memoização da lista/cards (`React.memo`) isolando a lista de edições na gramagem e remoção de `backdrop-filter: blur(4px)` no overlay.

### Testes e Documentação
- Adicionadas suítes `src/tests/persistence/tbcaFoodRepository.test.ts` e `src/tests/ui/FoodSelectionUx.test.tsx` (incluindo proteção contra sobrescrita por buscas lentas anteriores), e expandidos `tacoCalculator.test.ts`, `CalorieTrackerService.test.ts` (incluindo consistência de ordenação com `preloadedCustomFoods`) e `CalorieTrackerFlow.test.tsx`.
- Atualizados `ROADMAP.md`, `docs/regras-nutricionais.md`, `docs/arquitetura.md`, `docs/produto.md` e `README.md` com a fonte TBCA/USP e as regras de tratamento energético.

## [1.5.0] - 2026-12-07 — Histórico Nutricional e Relatórios

### Adicionado
- Motor puro de histórico nutricional e relatórios (`src/domain/reports/nutritionReport.ts`) com janelas **semanais (7 dias)** e **mensais (30 dias)**, cálculo de médias diárias de calorias, proteínas, carboidratos e gorduras, comparação frente às metas ativas e indicador de dias dentro da faixa de ±10% da meta calórica.
- **Heurística transparente de qualidade do registro (`classifyDayRecordQuality`):** diferencia explicitamente *dias sem registros*, *dias com registros parciais (heurística)* e *dias com registros aparentemente completos (heurística)*, sem tratar limiares calóricos como prova definitiva de completude, nunca contabilizando dias vazios como zero nas médias, e preservando `confirmationSource` (`'heuristic' | 'manual_closed'`) para futuro fechamento manual do dia.
- Serviço `NutritionReportService` (`src/application/NutritionReportService.ts`) integrado a `MealLogRepository` e `ProfilePlanRepository` com isolamento rigoroso por usuário.
- Gráfico modular em SVG próprio `CalorieHistoryChart` (`src/components/charts/CalorieHistoryChart.tsx`) exibindo barras diárias diferenciadas por qualidade do registro, linha tracejada da meta calórica configurada e leitura interativa acessível.
- Nova aba **Relatórios nutricionais** (`NutritionReportsSection`) integrada à página **Evolução** (`/evolucao`), com navegação de períodos, alternador explícito para incluir ou excluir dias parciais nas médias e detalhamento dia a dia.
- Testes automatizados cobrindo `nutritionReport`, `NutritionReportService` e fluxo completo de interface em `/evolucao`.

### Documentação
- Atualizados `ROADMAP.md` (série planejada `v1.1.0`–`v1.5.0` integralmente concluída), `README.md`, `docs/arquitetura.md`, `docs/regras-nutricionais.md` (Seção 9) e `docs/produto.md` para refletir a entrega da `v1.5.0`.

## [1.4.0] - 2026-12-07 — Personalização das Metas de Macronutrientes

### Adicionado
- Tipos retrocompatíveis `MacroCustomizationMode`, `isCustom?` e `customizationMode?` em `NutritionPlan` (`src/domain/types/nutrition.ts`), sem necessidade de alterar o esquema do IndexedDB.
- Motor puro de personalização de macronutrientes (`src/domain/metabolic/customMacros.ts`) garantindo coerência estrita pelo Sistema Atwater (`4 kcal/g` P e C · `9 kcal/g` G) em três modos:
  - **Por porcentagens (`percentage`):** exige soma exata de `100%` e calcula gramas coerentes a partir da meta calórica.
  - **Em gramas livre (`grams`):** determina automaticamente o total calórico resultante pela soma Atwater.
  - **Em gramas com caloria fixa (`grams_locked_calories`):** preserva a meta calórica escolhida ajustando automaticamente o macronutriente restante selecionado (Carboidratos, Gorduras ou Proteínas) e bloqueando combinações sem margem fisiológica mínima.
- Presets rápidos de distribuição, validação contra pisos calóricos de segurança (`1.200 kcal` feminino / `1.500 kcal` masculino) e avisos informativos não bloqueantes para faixas extremas de macronutrientes.
- Método `ProfileNutritionService.activateCustomPlan` e nova aba **Personalizar metas** integrada à página **Calculadora Metabólica** (`/calculadora`, `CustomMacrosSection`), com prévia ao vivo em `MacroRing`, preenchimento a partir da recomendação atual e botão **Restaurar recomendação automática**.
- Indicação visual `Personalizado` no card **Meta nutricional ativa** do **Painel** (`/dashboard`) quando o plano ativo foi personalizado.
- Testes automatizados cobrindo `customMacros`, `ProfileNutritionService.activateCustomPlan` e fluxo completo de interface (`/calculadora` -> `/dashboard`).

### Documentação
- Atualizados `ROADMAP.md`, `README.md`, `docs/regras-nutricionais.md` (Seção 8) e `docs/produto.md` para refletir a entrega da `v1.4.0`.

## [1.3.0] - 2026-12-07 — Refeições Salvas e Modelos Personalizados

### Adicionado
- Tipos de domínio (`NutrientSnapshotPer100g`, `SavedMealItem`, `SavedMeal`) e utilitários puros (`src/domain/tracker/savedMealUtils.ts`) com cálculo proporcional por item, soma de totais da refeição, derivação de snapshot por 100 g e validação completa de modelos.
- Migração aditiva do IndexedDB (`nutryon_local_db` `v3` -> `v4`) adicionando o object store `saved_meals` (índice `by_userId`), contrato `SavedMealRepository` e `LocalSavedMealRepository`.
- Serviço `SavedMealService` (`src/application/SavedMealService.ts`) com criação, edição, exclusão protegida por propriedade (`userId`), salvamento direto a partir de uma refeição já registrada no dia (`createFromMealSection`), aplicação atômica ao registro diário com multiplicador de porção (`applyToDailyMeal`), preservação das referências originais (`foodId` + `foodSource` TACO/Personalizado) e fallback seguro via snapshot caso um alimento personalizado tenha sido excluído.
- Exclusão completa em cascata de `saved_meals` ao remover a conta em `AuthService`.
- Integração direta em `/rastreador` sem sobrecarregar a barra de navegação: abas **Registro do dia** e **Refeições salvas (N)** (`SavedMealsSection`), criação e edição com recálculo em tempo real, além dos atalhos **Usar modelo** (com multiplicador `0,5x` / `1x` / `1,5x` / `2x`) e **Salvar modelo** diretamente nos cards de refeição do dia (`SavedMealModals`).
- Testes automatizados cobrindo `savedMealUtils`, migrações reais `IndexedDB v1 -> v4` e `v3 -> v4`, `SavedMealService` (isolamento, fallback por snapshot e cascata) e fluxo completo de interface em `/rastreador`.

### Documentação
- Atualizados `ROADMAP.md`, `README.md`, `docs/arquitetura.md` (`DB v4` e `saved_meals`) e `docs/produto.md` para refletir a entrega da `v1.3.0`.

## [1.2.0] - 2026-12-07 — Cadastro de Alimentos Personalizados

### Adicionado
- Tipos de domínio (`FoodSource`, `CustomFoodNutrientsPer100g`, `CustomFood`, `CatalogFood`) e campo opcional retrocompatível `foodSource` em `MealFoodItem`.
- Validadores e normalizador puro (`src/domain/tracker/customFoodValidators.ts`) com suporte a cadastro **por 100 g** e **por porção** (normalizando internamente para valores por 100 g enquanto preserva `servingLabel` e `servingGrams`), aviso não bloqueante de coerência calórica (Atwater) e adaptadores unificados (`tacoFoodToCatalogFood`, `customFoodToCatalogFood`).
- Migração aditiva do IndexedDB (`nutryon_local_db` `v2` -> `v3`) adicionando o object store `custom_foods` (índice `by_userId`), contrato `CustomFoodRepository` e `LocalCustomFoodRepository`.
- Serviço `CustomFoodService` (`src/application/CustomFoodService.ts`) com cadastro, edição, exclusão protegida por propriedade (`userId`), busca sem acento e limpeza completa em cascata ao excluir a conta em `AuthService`.
- Unificação da busca e registro em `CalorieTrackerService` (`searchCatalog` com filtro por origem `all` / `taco` / `custom`, registro com `foodSource` e fallback seguro via snapshot proporcional caso um alimento personalizado já registrado seja excluído posteriormente).
- Página **Alimentos** (`/alimentos`) organizada em duas abas — `Tabela TACO (597)` e `Meus alimentos` (`CustomFoodsSection`) — mantendo a base oficial da TACO 100% intacta e diferenciando visualmente registros oficiais e personalizados.
- Atualização do `AddFoodModal` e da página `/rastreador` com filtro de origem (`Todos`, `Somente Tabela TACO`, `Somente Meus alimentos`), badge `Personalizado` e botão de atalho rápido para porção cadastrada (ex.: `1 scoop (30 g)`).
- Testes automatizados cobrindo `customFoodValidators`, migrações reais `IndexedDB v1 -> v3` e `v2 -> v3`, `CustomFoodService` (isolamento e cascata) e fluxo completo de interface (`/alimentos` -> `/rastreador`).

### Alterado
- Rótulo do atalho na `Navbar` atualizado de *Tabela TACO* para **Alimentos** (mantendo a rota `/alimentos`).

### Documentação
- Atualizados `ROADMAP.md`, `README.md`, `docs/arquitetura.md` (`DB v3` e `custom_foods`) e `docs/produto.md` para refletir a entrega da `v1.2.0`.

## [1.1.0] - 2026-12-07 — Acompanhamento de Peso e Evolução Corporal

### Adicionado
- Tipos de domínio (`WeightEntry`, `WeightGoals`) e motor analítico puro (`src/domain/weight/weightAnalytics.ts`) com validação de peso/notas, média móvel de 7 dias em janela de calendário (exigindo ao menos 3 registros na janela), variação acumulada, diferença até a meta e progresso direcional.
- Migração aditiva do IndexedDB (`nutryon_local_db` `v1` -> `v2`) adicionando o object store `weight_entries` (`by_userId` e índice único `by_user_date`), contrato `WeightRepository` e `LocalWeightRepository`.
- Serviço `WeightTrackingService` (`src/application/WeightTrackingService.ts`) com registro/edição por data, exclusão protegida por propriedade, definição de peso inicial e peso desejado sincronizada com `PhysicalProfile` e limpeza completa em cascata ao excluir a conta em `AuthService`.
- Gráfico modular em SVG próprio `WeightTrendChart` (`src/components/charts/WeightTrendChart.tsx`) exibindo série diária, linha da média móvel de 7 dias, linha tracejada de meta e leitura interativa acessível.
- Página **Acompanhamento de Peso** (`/evolucao`), atalho **Evolução** na `Navbar` e card resumo **Evolução de peso** integrado ao **Painel** (`/dashboard`), com orientação contextual sobre oscilações naturais de peso.
- Testes automatizados cobrindo `weightAnalytics`, migração real `IndexedDB v1 -> v2`, `WeightTrackingService` (isolamento e cascata) e fluxo completo de interface (`/evolucao` -> `/dashboard`).

### Documentação
- Criado `ROADMAP.md` com planejamento pós-1.0 em SemVer estrito (`v1.1.0` a `v1.5.0`) e `docs/produto.md`.
- Revisado `README.md`, `docs/arquitetura.md` e `docs/regras-nutricionais.md` refletindo a `v1.1.0` e o store `weight_entries` (`DB v2`).

## [1.0.0] - 2026-12-06 — Etapa 5 (Consolidação, Testes Finais e Lançamento v1)

### Adicionado
- Teste de integração ponta a ponta multiusuário (`src/tests/ui/FullJourney.test.tsx`) validando cadastro, calculadora, ativação de plano, rastreador TACO, hábitos diários, troca de contas e isolamento completo de dados.

### Corrigido
- Serialização de gravações concorrentes por `(userId, date)` em `DailyHabitService`, eliminando perda de atualização em cliques rápidos simultâneos de água, sono e passos.

### Verificado e Consolidado
- Auditoria de fronteiras arquiteturais confirmando zero chamadas diretas de armazenamento (`IndexedDB`/`LocalStorage`/`SessionStorage`) fora de `src/persistence/local/`.
- Auditoria de identidade confirmando uso exclusivo do nome **Nutryon** em toda a interface e preservação da declaração histórica obrigatória no `README.md` e na página `/sobre`.
- Sincronização final da documentação técnica, nutricional, de autenticação local e versão `1.0.0` (`package.json`, `Footer`, `README.md` e `docs/*`).

## [0.6.0] - 2026-12-06 — Etapa 4.5 (Hábitos Diários e Consolidação do Painel)

### Adicionado
- Validadores puros de hábitos (`src/domain/tracker/habitValidators.ts`) e serviço `DailyHabitService` (`src/application/DailyHabitService.ts`) com persistência por usuário e data no IndexedDB para **água (ml)**, **sono (horas)** e **passos (contagem)**, além de referência configurável de hidratação (tratada explicitamente como sugestão, nunca como prescrição).
- Página **Hábitos Diários** (`/habitos`) com seletor de data, botões de incremento rápido, edição manual e histórico recente clicável por data.
- Consolidação do **Painel** (`/dashboard`) reunindo água, sono e passos de hoje (com incremento rápido de água), consumo calórico/macronutrientes do dia e meta nutricional ativa (`MacroRing`).
- Limpeza em cascata da preferência de hidratação por usuário ao excluir a conta em `AuthService`.
- Testes automatizados cobrindo validadores, `DailyHabitService` (isolamento por data e usuário) e fluxo integrado entre `/habitos` e `/dashboard`.

## [0.5.0] - 2026-12-06 — Etapa 4.4 (Rastreador Diário de Calorias e Refeições)

### Adicionado
- Utilitários de data local (`src/domain/tracker/dateUtils.ts`) e agregador nutricional (`src/domain/tracker/mealAggregator.ts`) com totais por refeição, totais do dia e cálculo de saldo restante ou excedente frente à meta ativa.
- Serviço `CalorieTrackerService` (`src/application/CalorieTrackerService.ts`) integrado ao catálogo oficial TACO e ao IndexedDB por usuário e data: adição de alimentos por gramagem, edição proporcional sem erro acumulado, remoção de itens e gestão de refeições personalizadas.
- Página **Rastreador de Calorias** (`/rastreador`) e modal **AddFoodModal** com busca TACO instantânea, prévia proporcional de calorias/macronutrientes, seleção de datas, 4 refeições padrão (*Café da manhã*, *Almoço*, *Lanche*, *Jantar*) e suporte a refeições personalizadas.
- Integração do resumo de consumo do dia no **Painel** (`/dashboard`) e novo atalho na `Navbar`.
- Testes automatizados cobrindo agregação/datas, serviço com isolamento multiusuário e fluxo completo de interface.

## [0.4.0] - 2026-12-05 — Etapa 4.3 (Base Local Oficial da Tabela TACO)

### Adicionado
- Base local completa da **Tabela Brasileira de Composição de Alimentos (TACO — 4ª edição revisada e ampliada, NEPA/UNICAMP)** em `src/data/taco/taco-foods.json` (**597 alimentos** em **15 grupos alimentares**), convertida diretamente da planilha oficial distribuída pelo NEPA/UNICAMP com atribuição e hash verificável em `src/data/taco/metadata.ts`.
- Preservação rigorosa da integridade nutricional: valores ausentes (`NA` / `*`) mantidos como `null` (exibidos como `"—"`) e traços como `'Tr'` (exibidos como `"Traços"`), sem dados fictícios.
- Calculador proporcional de porções (`src/domain/tracker/tacoCalculator.ts`) e repositório de busca normalizada sem acento (`src/persistence/local/TacoFoodRepository.ts`) integrado ao `PersistenceRepositories`.
- Página **Tabela TACO** (`/alimentos`) com pesquisa em tempo real, filtro por grupo alimentar, badges de desambiguação de preparo e simulador de quantidade em gramas.
- Testes automatizados de integridade dos 597 alimentos, cálculo proporcional, busca normalizada e fluxo de interface.

## [0.3.0] - 2026-12-05 — Etapa 4.2 (Calculadora Metabólica e Recomendações Nutricionais)

### Adicionado
- Módulo de domínio metabólico (`src/domain/metabolic/calculator.ts`): equação de Mifflin-St Jeor (TMB), fatores de atividade física (TDEE / manutenção), validações fisiológicas e sugestão inicial configurável de hidratação (35 ml/kg, explicitamente não prescritiva).
- Motor determinístico de recomendações (`src/domain/metabolic/recommendations.ts`): cenários para Emagrecimento (*Cutting Controlado* e *Cutting Moderado*), *Manutenção* e Ganho de Massa (*Lean Bulk* e *Bulking Clássico*), com pisos calóricos de segurança (`1.200 kcal` feminino / `1.500 kcal` masculino), teto de proteína (`35%`), faixa fisiológica de gordura (`20%–30%`) e proteção contra carboidratos insuficientes.
- Serviço de aplicação `ProfileNutritionService` (`src/application/ProfileNutritionService.ts`) persistindo perfil físico e plano nutricional ativo por usuário no IndexedDB.
- Componentes reutilizáveis `Select` (`src/components/ui/Select.tsx`) e `MacroRing` (`src/components/charts/MacroRing.tsx`) usando as cores padronizadas de macronutrientes.
- Página **Calculadora Metabólica** (`/calculadora`) integrada ao `Navbar` e exibição do plano ativo com `MacroRing` no **Painel** (`/dashboard`).
- Testes automatizados cobrindo fórmulas metabólicas, regras/limites nutricionais, persistência por usuário e fluxo ponta a ponta de ativação de plano.

## [0.2.0] - 2026-12-05 — Etapa 4.1 (Autenticação Local e Configurações de Conta)

### Adicionado
- Validadores puros de autenticação em `src/domain/validation/authValidators.ts` (nome, e-mail, senha, confirmação e aceite obrigatório de Termos de Uso).
- Serviço de aplicação `AuthService` (`src/application/AuthService.ts`) com cadastro, login, logout, restauração de sessão, edição de conta, alteração de senha (com novo salt PBKDF2) e exclusão completa em cascata de todos os registros do usuário.
- Provedor de autenticação (`AuthProvider`), hook `useAuth` e guardas de rota (`ProtectedRoute` e `GuestOnlyRoute`).
- Páginas de **Login** (`/login`), **Cadastro** (`/cadastro`) com opção configurável *"Manter conectado neste navegador"* (`localStorage` vs. `sessionStorage`), **Configurações de Conta** (`/configuracoes`), **Painel inicial autenticado** (`/dashboard`), **Termos de Uso** (`/termos`) e **Política de Privacidade** (`/privacidade`).
- Atualização da `Navbar`, `Footer` e `LandingPage` com navegação dinâmica para usuários visitantes e autenticados.
- Testes automatizados cobrindo validadores de domínio, casos de uso do `AuthService` (incluindo isolamento e exclusão em cascata) e fluxos completos de interface.

## [0.1.0] - 2026-12-05 — Etapa 3 (Fundação)

### Adicionado
- Bootstrap do projeto em **Vite + React 19 + TypeScript (`strict`) + Vitest + ESLint**.
- Identidade visual própria do **Nutryon** derivada da paleta Slate escuro + Esmeralda do predecessor histórico:
  - Novo símbolo vetorial SVG (`public/brand/nutryon-mark.svg`) e componente `BrandLogo`.
  - Sistema de Design Tokens (`src/styles/tokens.css`) com padronização semântica de macronutrientes (Proteína `#22C55E`, Carboidrato `#06B6D4`, Gordura `#F59E0B`).
  - Componentes base reutilizáveis com CSS Modules (`Button`, `Card`, `Input`, `Badge`, `ProgressBar`, `Navbar` responsiva e `Footer`).
- Camada de tipos de domínio em `src/domain/types/` (`User`, `PhysicalProfile`, `NutritionPlan`, `DailyHabitRecord`, `TacoFood`, `DailyMealLog`).
- Camada de persistência desacoplada preparada para futura migração SQL:
  - Contratos assíncronos (`Promise<T>`) em `src/persistence/contracts/`.
  - Adaptador local em **IndexedDB** (`nutryon_local_db`) com isolamento por `userId` e índices compostos por `[userId, date]`.
  - Persistência de sessão configurável (`localStorage` para manter conectado entre reinicializações vs. `sessionStorage` apenas para a sessão atual do navegador) e preferências em `localStorage`.
  - Derivação local de senhas com **PBKDF2-HMAC-SHA256** e salt aleatório individual via Web Crypto API.
- Documentação fundacional completa: `README.md` (com declaração histórica obrigatória), `AGENTS.md`, `docs/arquitetura.md`, `docs/regras-nutricionais.md`, `docs/autenticacao-local.md` e `docs/guia-desenvolvimento.md`.
- Suíte inicial de testes automatizados validando PBKDF2, isolamento multiusuário no IndexedDB, exclusão em cascata, persistência de sessão e renderização dos componentes base.
