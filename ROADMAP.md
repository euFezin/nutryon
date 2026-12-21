# Roadmap — Nutryon

> "Nutryon is the successor to the original Vitracka project, rebuilt with a renewed architecture and a more focused purpose."

Este documento apresenta o estado atual do **Nutryon** e a evolução planejada após a versão `1.0.0`. O projeto segue **Versionamento Semântico (SemVer)** estrito: versões **MINOR** (`1.1.0`, `1.2.0`, ...) representam novas funcionalidades retrocompatíveis, enquanto versões **PATCH** (`1.1.1`, `1.2.1`, ...) são reservadas a correções de bugs.

---

## 1. Funcionalidades Concluídas

### `v1.25.0` — Lojinha de Streaks & VIX, Dias Flexíveis, Sugestor de Refeição e Ajustes Desktop/Mobile
- **Lojinha (`/loja`) & Economia `NutryCoin`:** vitrine *midnight* com carteira de `NutryCoin` (`+10` por refeição concluída no dia e `+5` por meta diária cumprida de sono, água, passos e exercícios), abas `Tudo · Escudos · Chamas · VIX`, `Escudo Padrão` (`150`, protege `1` dia, prioridade em lacunas de `1` dia) e `Escudo Reforçado` (`380`, protege até `3` dias seguidos), chamas (`Flame Cosmic`, `Flame Obsidian`, `Flame Silver`, `Flame EGG`) e skins (`VIX Sombrio`, `VIX Natalino`) equipáveis sem migração do IndexedDB `v5`.
- **Banco de Calorias Semanal (`weeklyCalorieBank.ts`):** seleção de até `3` dias flexíveis (`weeklyFlexDays`) com bônus calórico e redistribuição semanal automática preservando proteína e piso de segurança.
- **Sugestor de Refeição Restante (`remainingMealSuggester.ts`):** sugestões determinísticas em `/rastreador` a partir do saldo do dia e do histórico recente/favoritos.
- **Landing Mobile-First, Desktop & Navegação:** redirecionamento automático de usuário autenticado em `/`, entrada mobile para `/onboarding`, grid `2×2` em **Perfil e Metas**, largura desktop unificada (incluindo `/exercicios`), topbar enxuta, alinhamento em **Evolução**, correção do vão inferior da `BottomNav` no iOS e troca de **Alimentos** por **Lojinha** em **Mais opções** no mobile.

### `v1.24.0` — Paleta Semântica Simplificada, Pacote Nativo, Central de Streaks e Resumo Diário/Semanal
- **Central de Streaks (`/streaks`):** hub dedicado ao tocar no foguinho de `UnifiedStatusPill`, com status do dia, recorde, `totalActiveDays`, meta pessoal editável (`3–365` dias), 6 cores de chama desbloqueáveis por recorde (`selectedStreakFlameTier`) e atalho para o Resumo Diário e Semanal.
- **Pop-up de Ativação em Tela Cheia:** `StreakCelebrationModal` com fundo sólido opaco, chama animada (`@keyframes streakFlameIdle`), mini calendário dos últimos 7 dias (`recent7Days`), saída exclusiva pelo botão **`Continuar`**, disparo único por dia (`lastStreakPopupDate`) e chave **`Pop-up de streak ao ativar`** em Configurações (`streakPopupEnabled`).
- **Resumo Diário e Semanal:** modal `Hoje` / `Semana` (`DailyWeeklySummaryModal` + `SummarySnapshotService` + `dailyWeeklySummary.ts`) acessível na Dashboard padrão (ícone compacto), `/evolucao` e `/streaks`.
- **Pacote Nativo + Paleta Semântica + Alinhamento Desktop (`>= 1024px`):** haptics (`triggerHaptic`), transições de rota/modal, travas de seleção/zoom/callout/arraste e `font-size: 16px` no mobile em `input, select, textarea`, tokens semânticos em gradiente vertical para `#0b1220` aplicados nos cards principais e subcards internos do Modo Simplificado (preservando a Dashboard Simplificada intacta) e nivelamento desktop no Painel, Evolução, Hábitos e Perfil/Metas.

### `v1.23.0` — Onboarding Multi-step, Redesign de Perfil e Metas e Nova Tela de Exercícios
- **Onboarding Multi-step (`/onboarding`):** fluxo guiado em 7 passos sem rolagem (Nome, Dados corporais, Objetivo com stepper `−`/`+` de peso desejado, Rotina em cards diretos, VIX `Comum`, Sugestão diária 2×2 com explicação e seleção visual entre Padrão/Simplificado), com `Pular por enquanto` e gate seguro que envia apenas contas novas ao onboarding e mantém contas existentes direto em `/dashboard` sem migração do IndexedDB `v5`.
- **Redesign de Perfil e Metas (`/calculadora`):** componentes compartilhados (`src/components/profile-goals/*`), card de resumo no topo, linguagem natural sem `TMB`/`TDEE` expostos, botão único **`Atualizar metas`** e acordeão recolhido **`Ver detalhes do cálculo`**.
- **Redesign de `/exercicios`:** interface limpa sem `MET`, `#código` ou `Compendium` em ambos os modos (`Intensa` no lugar de `Vigorosa`), cabeçalho `< Hoje 📅 >`, card semanal tocável (minutos diários no Modo Padrão / dots no Simplificado), atalhos por categoria, `LogExerciseModal` amplo em tela cheia mobile / 2 colunas desktop com `Mais opções (opcional)` (calorias manuais) e menus recolhíveis **`Ver equilíbrio muscular (7 dias)`** e **`Ver histórico de treinos`**.

### `v1.22.0` — Sistema VIX, Chamas do Streak, Redesign de Perfil & Evolução, Toast Configurável e `Repetir ontem`
- **Sistema VIX e Chamas de Streak:** 16 avatares VIX (`Comum`, `Hábitos`, `Lendários` incluindo `VIX Fogo` e `VIX Freaky`) e 7 chamas de Streak integradas à cápsula `UnifiedStatusPill` e ao `AccountMenu`, com mascote interativo (`VixInteractiveAvatar`) e novas telas `/perfil`, `/perfil/editar` (unificada a `/configuracoes`, com modais rápidos incluindo meta semanal de exercícios `2x–7x` e `BottomNav` personalizável em 1 linha horizontal) e `/meu-vix`, sem migração do IndexedDB `v5`.
- **Redesign de `/evolucao`:** abas **`Peso Corporal` · `Nutrição` · `Hábitos`** com filtros **`7 dias` · `30 dias` · `90 dias` · `Todo o Período` (`'all'`)**, leitura do dia selecionado em card próprio abaixo de cada gráfico, cards externos coloridos, separação entre **`Registro de peso`** e **`Meta de peso`** com previsão em semanas (`calculateWeightGoalForecast`), remoção de textos redundantes no Modo Simplificado e `Ver histórico completo` recolhível.
- **Toast configurável, `Desfazer` unificado e `Repetir ontem`:** duração ajustável (`Desativado · 2s · 3s · 4s`, `+1,5s` para `Desfazer`), `useHabitUndoToast` compartilhado entre Dashboard e `/habitos`, e botão **`Repetir ontem`** por refeição em `/rastreador`.

### `v1.21.0` — Redesign Midnight de `/exercicios`, Duplicação de Treinos e Precedência de Medidas Caseiras
- **Redesign *midnight* de `/exercicios`:** tela unificada entre os modos Padrão e Simplificado (`17px` / alvos `>= 48px`), cabeçalho de data `< Hoje 🗓️ >`, card **Ritmo dos últimos 7 dias** sem badge OMS e com meta semanal (`2x–7x`) no rodapé expansível, catálogo com filtro via lista suspensa (`<Select>`), duplicação de registros com snapshot completo (`duplicateExerciseEntry`) e `Desfazer`, remoção de códigos/textos excessivos, grades alinhadas de pílulas e proteção contra overflow em `360px–390px`.
- **Blindagem de precedência em `householdMeasures.ts`:** `HEAD_NOUN_RULES` por substantivo principal antes de ingredientes secundários + perfis `cake`, `biscuit`, `pie` e `yogurt`, mantendo `source === 'supplement'` intacto e `IndexedDB v5` sem migração.

### `v1.20.1` — Fixes de UX, Porções Caseiras, Desfazer Unificado e Duplicar Alimento
- **Favoritos, Porções e Badges:** estrela de favoritar no `AddFoodModal` simplificado e no detalhe de `/alimentos`; toggle `Usar porções caseiras no Modo Simplificado` (`simplifiedHouseholdMeasuresEnabled`, padrão `true`, preservado no backup sem migração do IndexedDB `v5`); allowlist estrita de preparo (`Cozido`, `Cru`, `Grelhado`, `Assado`, `Frito`, `Pó`, `Fermentado`) e matching específico de pães (*francês*, *queijo*, *forma*) e frios vs queijos em `householdMeasures.ts`.
- **Fluidez em Hábitos, Passos e `Meus alimentos`:** histórico unificado de `Desfazer` (água, passos e sono) via `sessionStorage` por conta/data entre Dashboard e `/habitos`; atalho de passos na Dashboard mantido aberto para múltiplos incrementos; cabeçalho compacto (`Hoje`) em `/habitos`; e botão **Duplicar** em `Meus alimentos` pré-preenchendo o formulário com `" (cópia)"`.

### `v1.20.0` — Estilização de `/alimentos`, Redesign de `Mais opções` e `AccountMenu`
- **Catálogo `/alimentos` em estética midnight unificada:** cards de controle, listagem, detalhe nutricional (`2×2` com pontos coloridos) e `Meus alimentos` atualizados sem alterar abas ou dados, com travas contra overflow em `360px` e escala padronizada no porte amplo do Modo Simplificado (`>= 48px`) em ambos os modos.
- **Redesign de `Mais opções` (`BottomNav`) e `AccountMenu`:** sheet `Mais opções` enxuto com conta compacta no topo, grade `2×2` dinâmica (`Refeições` no Padrão / `Exercícios` no Simplificado + `Alimentos`, `Evolução`, `Perfil e Metas`) no porte amplo em ambos os modos e faixa inferior de `Modo Simplificado` (switch), `Configurações` e `Sair`; dropdown flutuante `AccountMenu` minimalista (`16px`) com cabeçalho limpo, `Perfil e Metas`, switch mobile de `Modo Simplificado`, `Configurações` e `Sair` em coral, sem rodapé institucional nem status redundante de sessão.

### `v1.19.0` — Hábitos Diários, Gasto por Passos e Refinamentos Mobile
- **Gasto calórico estimado por passos:** cálculo puro `0,0005 kcal × peso × passos` (`0,04 kcal/passo` fallback transparente) integrado de forma estritamente informativa ao campo **Gastas** (Dashboard) e **Gasto estimado** (Refeições), controlado por switch persistido (`includeStepsInSummary`) preservado no `BackupService` sem alterar o IndexedDB `v5`.
- **Hábitos Diários (`/habitos`) e Modais Rápidos Unificados:** redesign dos cards de Água, Passos, Sono (steppers de horas e minutos + atalhos `6h–9h` em ambos os modos) e Peso Corporal nos modos Padrão e Simplificado (`SimplifiedHabitsView`), calendário semanal de 7 dias com dots laranja/esmeralda ampliados, grade alinhada + histórico recente exclusivo no desktop, atalho destacado para métricas `7/30/90d` e novos modais rápidos midnight unificados (`QuickHabitModals`) com entrada de Horas e Minutos no sono.
- **Refinamentos de UX e `AddFoodModal`:** correção do recorte do arco calórico no iOS/WebKit, remoção global do atalho redundante `"Hoje"` nos seletores de data, gaveta sob demanda com swipe-to-dismiss e medidas caseiras sem recorte no `AddFoodModal` Simplificado, e painel de detalhe reformulado (sem `"Registro na fonte:"` e novos cards `2×2` de calorias/macros) no `AddFoodModal` Padrão.

### `v1.18.0` — Refeições, Adição de Alimentos e Unificação Visual
- **Unificação de cabeçalho, cápsula `🔥 Streak | Perfil` e estética de cards:** cápsula unificada `UnifiedStatusPill` (`🔥 N | FL`) com `useCurrentStreak` em todas as telas mobile com perfil, dimensões idênticas de títulos (`31px`) e cápsula nos temas Padrão e Simplificado, seletor `< Hoje 📅 >` padronizado no topo da Dashboard Simplificada e de **Refeições**, aumento proporcional de escala na Dashboard Padrão e aplicação consistente da superfície de cards escuros profundos na Dashboard Padrão, em **Refeições**, no card de refeição personalizada e em **Refeições salvas**.
- **Tela de Refeições (`/rastreador`) nos modos Padrão e Simplificado:** tema padrão fiel à referência (resumo horizontal `Consumidas / Restantes / Meta` + 3 macros + `Exibir mais detalhes`, cards de refeição sem caixas internas nos itens, `0 / meta sugerida kcal` em refeições vazias, ações em pílula e botão circular `+`); tema simplificado (`SimplifiedTrackerView`) com resumo 1-macro, total em `g`/`ml` ao lado do alimento e botões amplos `+ Adicionar alimento`; edição rápida simétrica em grade de 2 colunas em ambos os modos.
- **`AddFoodModal` refinado e correções da Dashboard Simplificada:** paleta midnight unificada, botão fechar (`X`) perfeitamente circular em todos os modos, busca com lupa, filtros `Categoria`/`Lista` estilizados sem ruídos redundantes, estrela de favorito sem caixa e gaveta inferior de largura total (`100%`) no Modo Simplificado com medidas caseiras e CTA laranja `Confirmar e adicionar`, além das correções de overflow em `"Carboidratos"` e `+ Copo (250 ml)` na Dashboard Simplificada.

### `v1.17.0` — Medidas Caseiras Calibradas, Modo Simplificado Mobile e Refinamentos de UI
- **Medidas caseiras calibradas e novo `AddFoodModal`:** motor puro `suggestHouseholdMeasures` com 19 faixas calibradas (base Pinheiro / TBCA / IBGE-POF), exclusão explícita de suplementos (preservando scoops), redesign dark fullscreen mobile (`100dvh`) com 3 cartões de ação rápida (`Buscar`, toggle persistido `Porção Caseira`, `Criar Alimento` inline), 2 seletores limpos (`Categoria` + `Lista`), modo exclusivo de Porção Caseira com grade arredondada alinhada, multiplicador livre (`0,5×`–`20×`), `Guia visual de porções` e aviso para alimentos crus.
- **Modo Simplificado exclusivo mobile (`<= 768px`):** Dashboard simplificada (`SimplifiedDashboardView`) com cápsula Streak + Perfil, arco esmeralda luminoso, macro focado alternável, CTA laranja `Registrar Refeição`, grade 2×2 de `Hábitos de Hoje` (Água, Passos, Sono, Exercícios) + card de Peso corporal, `Porção Caseira` ativa por padrão ao habilitar o modo, preservação no `BackupService` sem alterar o IndexedDB `v5` e restrição automática ao mobile (desktop permanece sempre no Modo Padrão).
- **Navegação 4 abas e ícones padronizados:** `BottomNav` equilibrada com 4 abas amplas no Modo Padrão (`Painel · Hábitos · Exercícios · Mais`, movendo `Refeições` para `Mais`) e no Modo Simplificado (`Painel · Refeições · Hábitos · Mais`), ícones SVG padronizados (`NutryonIcons`), anéis ampliados (`50px`) em `Nutrição` e proteção `flex-shrink: 0` nas listas roláveis.

### `v1.16.0` — Refinamentos Mobile/iOS, Musculação Inteligente, Configurações, Agilidade e Unidades `g`/`ml`
- **Mobile/iOS, PWA nativo e toasts discretos:** `BottomNav` mais enxuta (`3.35rem`) rente ao *Home Indicator*, renomeação visível de `Rastreador` → **`Refeições`**, **`Exercícios`** direto na barra inferior (`Evolução` na folha `Mais`), ocultação completa de scrollbars em mobile/touch e PWA `standalone`, toasts compactos em 1 linha (`2,2s` / `3,5s` com *Desfazer*) e preferência de exibição configurável por conta.
- **Dashboard e Musculação Inteligente:** maior respiro interno no `CalorieArcGauge`, rótulo `Gastas`, qualidade nutricional sem quebra órfã de `mg`, títulos externos em **`Exercícios`** e **`Água`** no mobile; seleção múltipla dos 10 grupos musculares em `/exercicios` (retrocompatível) e card **Equilíbrio Muscular · Últimos 7 dias** com janela de recuperação de 48h.
- **Agilidade alimentar, unidades `g`/`ml` e Configurações/Metodologia:** metas contextuais de Sono e Passos em `/habitos` refletindo na Dashboard, topo simétrico em `/evolucao`, aba **`Recentes`** no `AddFoodModal` com porção automática, resolução pura `resolveFoodUnit` (`ml` para líquidos e seletor `g`/`ml` em alimentos personalizados) com remoção de badges nos itens registrados das refeições, `/configuracoes` nivelado horizontalmente com zona de risco recolhida e seção pública de **Metodologia e Fontes Científicas** em `/sobre#metodologia` e na `LandingPage`.

### `v1.15.0` — Redesign da Dashboard e unificação visual multiplataforma
- **Dashboard redesenhada (`Painel`):** cabeçalho compacto em 1 linha (`< Hoje >` + pílula unificada de Streak/Conta), card protagonista **Resumo** com arco calórico (`CalorieArcGauge`), `Consumidas`, `Restantes`, `Queimadas` (informativo), macros **Proteínas · Carboidratos · Gorduras** e gaveta recolhível `Detalhes`; seção **Nutrição** com anéis por refeição, distribuição sugerida e botão **`+`** abrindo o `AddFoodModal` inline; faixa inferior desktop alinhada (`1.3fr / 1fr`) com gráfico de **Evolução de peso** (`WeightTrendChart` variante dashboard) + pilha de 4 cards horizontais (**Exercícios**, **Água**, **Sono**, **Passos**) com modais rápidos inline; no mobile, `BottomNav` flutuante em pílula translúcida e card horizontal de **Exercícios** preservando a experiência compacta.
- **Unificação visual das telas internas e institucionais:** `BrandLogo` em SVG inline, cabeçalho mobile unificado em 1 linha (`InternalPageHeader`) sem Streak, ocultação global da `Navbar` antiga e do `Footer` no mobile autenticado, remoção de badges verdes e citações técnicas das telas operacionais, `DateNavigator` e abas full-width no mobile, histórico expansível a partir de 5 registros em `/evolucao`, grid mobile equilibrado em `/calculadora` e paginação inicial de 30 itens com `Carregar mais` em `/alimentos`.

### `v1.14.1` — Suporte PWA, iOS Standalone e SPA Routing na Vercel
- **Roteamento SPA (`vercel.json`):** rewrite `/(.*) → /index.html` eliminando `404 Not Found` ao abrir o app instalado em rotas internas, com headers de revalidação para `sw.js` e `manifest.webmanifest`.
- **PWA + Cache Offline (`vite-plugin-pwa`):** manifesto `standalone` (`#0F172A`), ícones PNG opacos (`180×180` iOS, `192×192`, `512×512` e `512×512 maskable`), Service Worker Workbox `autoUpdate` com precache de assets estáticos e suporte completo às *safe areas* do iOS (`env(safe-area-inset-*)`).

### `v1.14.0` — Qualidade nutricional e refinamento visual do rastreador
- **Motor puro de qualidade nutricional sem migração do IndexedDB `v5`:** agregação de **Fibras (g)**, **Sódio (mg)** e **Açúcares totais (g)** (campo opcional apenas em `custom_foods`, sem estimativas artificiais para TACO/TBCA), preservando semântica `'Tr'` vs. `null`, enriquecimento somente-leitura para dias legados (`legacyMealQualityEnricher.ts`), referências informativas configuráveis (`25 g/dia` fibras e `2.000 mg/dia` sódio) em `UserPreferences`, integração completa com `BackupService` (retrocompatível) e limpeza em cascata em `AuthService.deleteAccount()`.
- **Revelação progressiva e relatórios `90d`:** acordeões recolhidos por padrão (`Exibir mais detalhes`) no `AddFoodModal` e no resumo diário do Rastreador (com selo discreto de sódio acima da referência e ajuste inline), campo opcional de açúcares em **Meus alimentos** e janela **Trimestral (90 dias)** + painel recolhível de qualidade nutricional em `/evolucao?tab=reports`.
- **Refinamento visual do `AddFoodModal` e scrollbars globais:** modal `size="wide"` (`min(1320px, 92vw)` × `min(90dvh, 880px)`), remoção de ruídos no topo, cards mais limpos preservando todos os dados, espaçamentos/alinhamentos revisados no painel direito e padronização global de scrollbars na paleta escura do Nutryon (`reset.css`).

### `v1.13.0` — Registro e acompanhamento de exercícios (Compendium 2024)
- **Catálogo científico curado e atividades personalizadas:** 75 atividades práticas do *2024 Adult Compendium of Physical Activities* em 9 categorias (códigos oficiais de 5 dígitos e valores MET exatos) + store própria de atividades personalizadas isoladas por `userId`.
- **Cálculo MET transparente e migração IndexedDB `v4 → v5`:** estimativa $\text{kcal} = \text{MET} \times \text{peso} \times (\text{min} / 60)$ com cascata de peso sem valores fictícios, estritamente informativa (nunca altera meta calórica alimentar, TDEE ou critérios do `StreakService`), migração aditiva criando `exercise_entries` (múltiplos treinos/dia com snapshot) e `custom_exercises`, backup atômico em 9 stores com remapeamento entre contas e exclusão em cascata.
- **Página dedicada `/exercicios`, métricas `7d / 30d / 90d` e Dashboard em 4 colunas:** ritmo semanal com meta configurável de dias/semana + mini-calendário 7d + selo informativo da OMS, tags de foco muscular para musculação, pace (`min/km`) e velocidade (`km/h`) automáticos, atalho *Repetir treino recente*, métricas por modalidade na própria tela e em `/evolucao?tab=habits`, acesso direto pela `Navbar`/painel `Mais`, card **Exercícios hoje** alinhado na fileira de 4 cards da Dashboard e largura desktop ampliada (`1480px`).

### `v1.12.0` — Métricas consolidadas de hábitos diários
- **Motor puro e serviço de métricas (`habitMetricsCalculator.ts` + `HabitMetricsService`):** consolidação isolada por `userId` em janelas móveis de **7, 30 e 90 dias** para **Hidratação**, **Sono** e **Passos** (ignorando registros futuros e dias vazios/zerados nas médias, sem migração do IndexedDB `v4`), incluindo cruzamento com calorias (`meal_logs`) e variação de peso (`weight_entries`) e blocos semanais estruturados para a futura `v2.0.0`.
- **Metas de referência configuráveis (`UserPreferences.habitGoalsByUser`):** referências padrão explícitas de **7 h** (sono) e **8.000 passos** configuráveis pelo usuário, preservadas integralmente na exportação/restauração do `BackupService` (`schemaVersion: 1`) e limpas em cascata ao excluir conta.
- **Integração visual em `/evolucao`:** 3ª aba **Métricas de hábitos** (`?tab=habits`) com seletor `7 / 30 / 90 dias`, cards responsivos de hábitos, ajuste inline de referências, resumo de **Cruzamento de rotina** e link discreto em `/habitos`.

### `v1.11.0` — Blindagem de dados e fluidez do núcleo alimentar
- **Backup local JSON com restauração atômica (`BackupService` + `LocalUserDataBackupRepository` + `BackupSection`):** exportação e restauração local em `.json` versionado (`schemaVersion: 1`, limite `15 MB`) com validação estrutural/referencial pré-escrita, bloqueio de credenciais/sessão, modal de prévia com confirmação explícita, transação `readwrite` multi-store atômica nas 7 stores de domínio do IndexedDB `v4`, isolamento e remapeamento de IDs entre contas e atualização reativa do Painel e do Streak sem recarregar a página.
- **Alimentos favoritos em aba própria (`FavoriteFoodService` + `AddFoodModal`):** marcação rápida por estrela em todas as abas (TACO, TBCA/USP, suplementos e personalizados) persistida por usuário em `UserPreferences` sem alterar o IndexedDB `v4`, aba dedicada **Favoritos** com busca, categoria e estado vazio orientativo, e bônus fino seguro na busca sem inverter níveis de relevância.
- **Apresentação natural sem padrão catalográfico (`foodPresentation.ts`):** leitura natural em português brasileiro (zero vírgulas em `primaryName` nos 2.986 itens oficiais TACO/TBCA, com detalhes técnicos em subtítulo discreto) aplicada de forma consistente em `AddFoodModal`, `/alimentos`, Diário (`CalorieTrackerPage`) e **Refeições salvas** (`SavedMealsSection`), preservando integralmente os JSONs e o `foodName` no IndexedDB.
- **Copiar refeição anterior (`CalorieTrackerService` + `CopyMealModal`):** botão **"Copiar anterior"** em cada refeição com atalho de 1 clique para **Ontem**, seletores de datas/refeições recentes (últimos 14 dias), prévia limpa de itens e totais, anexo seguro gerando novos IDs e atualização imediata de totais e do Streak.

### `v1.10.0` — Sistema de sequência diária (Streak)
- **Motor puro de consistência (`streakCalculator.ts` + `diffISODays`):** regras determinísticas por lógica **OU** entre Critério 1 (pelo menos 1 alimento efetivamente registrado em qualquer refeição padrão ou personalizada) e Critério 2 (pelo menos 2 categorias secundárias distintas válidas entre água `> 0 ml`, sono `> 0 h` e passos `> 0`), interrupção estrita sem tolerância/carência, preservação do dia atual em andamento, proteção contra datas futuras e preparação arquitetural para a futura categoria `'exercise'`.
- **Derivação persistente sem migração (`StreakService`):** cálculo direto sobre `meal_logs` e `daily_habits` no IndexedDB `v4`, preservando sequência atual e recorde histórico após recarregamentos/reinicializações, com isolamento por usuário e recomposição em `O(1)` para mutações do dia atual.
- **Indicador silencioso no Dashboard (`StreakIndicator` + `useLocalDate`):** exibição enxuta e desacoplada na região superior do Painel com ícone 🔥, dias consecutivos atuais e recorde histórico, sincronizada na virada da meia-noite local e sem elementos excessivos de gamificação.

### `v1.9.0` — Estabilidade, busca contextual de alimentos e suplementos genéricos
- **Correções de estabilidade sem migração de banco:** preservação integral das preferências locais no login/cadastro (`AuthService`), preservação de `initialWeightKg` em recálculos (`ProfileNutritionService`) e serialização segura por fila (`enqueue`) das mutações concorrentes do diário (`CalorieTrackerService`).
- **Sistema de alimentos TACO + TBCA mais inteligente e legível:** ranqueamento contextual de preparo (`cozido`/`grelhado` acima de `cru` em grupos de cocção habitual, sem penalizar frutas/saladas/aveia e respeitando buscas explícitas por `cru`), correspondência exata por palavra/prefixo eliminando ruídos de substring (`mel` ≠ `vermelho`), normalização de gênero culinário, sinônimos cotidianos (`arroz branco`, `aipim`/`macaxeira`, `mexerica`/`bergamota`, `jerimum`, `café preto`, `filé de frango`), limpeza adicional de ruídos TBCA e selo discreto de preparo — preservando integralmente os JSONs oficiais e todas as otimizações da `v1.6.0`/`v1.7.1`.
- **Suplementos genéricos auditados e orientação pelo rótulo:** biblioteca isolada com 5 referências representativas (**WPC**, **WPI**, **WPH 100% hidrolisado**, **Albumina pura** e **Hipercalórico em pó sem leite**), filtro `Suplementos` no `AddFoodModal`, aba dedicada **`Suplementos (genéricos)`** em `/alimentos`, banner orientativo coexistindo com produtos personalizados do usuário, pré-preenchimento seguro de identificação/porção pelo rótulo (calorias e macros vazios) e selo persistente **`Genérico · Estimativa`** no diário alimentar e em **Refeições salvas**.
- **Polimento visual do Painel e do `AddFoodModal`:** resumo **Refeições de hoje** no card *Consumo de hoje*, comparativo de variação frente à pesagem anterior no card *Evolução de peso*, prévia nutricional 100% visível sem rolagem no modal desktop e espaçamento refinado.

### `v1.8.0` — UX, onboarding progressivo e usabilidade
- **Onboarding progressivo sem migração de banco (`useSetupStatus` e `OnboardingGuide`):** guia inicial em 2 etapas essenciais (*Configurar perfil e objetivo* → *Calcular e ativar meta*) reconhecendo usuários novos, parcialmente configurados e configurados, desaparecendo ao ativar a meta e sugerindo o primeiro registro alimentar de forma opcional; remoção dos valores fictícios iniciais em `/calculadora` e correção de `ProgressBar` quando não há meta ativa.
- **Navegação, descoberta e linguagem acessível:** renomeação de *Calculadora* para **Perfil e Metas** (rota `/calculadora` preservada) com indicador de pendência, avatar funcional no cabeçalho mobile, destaque no painel **Mais** e revisão de textos técnicos em toda a aplicação (preservando integralmente regras, cálculos e fórmulas).
- **Estados vazios orientados a ação e integração de telas:** registro direto de alimentos (TACO, TBCA/USP e personalizados) a partir de `/alimentos` para o diário de hoje, atalho de 1 clique em `/evolucao` com o peso do perfil, estado vazio consolidado nos relatórios sem dados e explicação clara da origem da sugestão de água em `/habitos`.
- **Feedback consistente, confirmação segura e microinterações:** sistema global de `Toast` acessível (posicionado acima da `BottomNav` no mobile) com ação **Desfazer** para ações reversíveis, `ConfirmInline` em 2 cliques para exclusões destrutivas, salvamento imediato nos atalhos `6h` / `7h` / `8h` de sono (preservando preenchimento manual) e rolagem suave respeitando `prefers-reduced-motion`.

### `v1.7.1` — Refinamento da busca, apresentação e experiência mobile dos alimentos
- **Apresentação conservadora e não destrutiva (`foodPresentation.ts`):** limpeza visual de nomes TACO e TBCA no `AddFoodModal` e em `/alimentos` com `primaryName`, `secondaryDetails`, extração segura de nomes científicos (zero falsos positivos em marcas nos 2.986 itens), remoção de ruído estatístico amostral e rastreabilidade integral do registro original no detalhe — mantendo arquivos JSON, Rastreador, Refeições Salvas e IndexedDB 100% intactos.
- **Busca unificada em 6 níveis (`foodSearch.ts`):** priorização de alimentos exatos e simples sobre preparações compostas (ex.: `Pão francês` antes de `Pão francês com geleia`, cortes de frango antes de sanduíches/tapioca, `Ovo` antes de `Macarrão com ovos`), normalização de acentos/stopwords/singular-plural, correções ortográficas evidentes (`mussarela`/`muçarela`, `mingnon`/`mignon`) e pré-indexação única sem regex por tecla.
- **Espaço vertical no `AddFoodModal` mobile (`<= 820 px`):** controles secundários recolhíveis, abas de origem em 1 linha, rolagem vertical única e `.mobileSelectedBar` contextual, eliminando o recorte de cards de alimentos em telas móveis reais (`390×660`).

### `v1.7.0` — Reformulação seletiva de UI/UX e experiência responsiva
- **Navegação responsiva multiplataforma:** `Navbar` com `AccountMenu` no desktop (`> 1024 px`), drawer compacto no tablet (`769–1024 px`), `BottomNav` + painel **Mais** no mobile autenticado (`<= 768 px`) com folga segura (`env(safe-area-inset-bottom)`) e eliminação do flash inicial de autenticação.
- **Primitivos compartilhados seletivos:** `Modal` (`sm` / `md` / `xl`, modos mobile `sheet` / `fullscreen` sem `backdrop-filter: blur`), `DateNavigator` único (`/rastreador` e `/habitos`), `buttonClassName` para links semanticamente válidos e refinamentos responsivos em `Input`, `Select`, `Button`, `Card` e `Badge`.
- **Fluxo alimentar aprimorado:** `AddFoodModal` com rodapé de confirmação fixo no desktop e fluxo em 2 etapas no mobile (preservando integralmente todas as otimizações de desempenho da `v1.6.0`), `SavedMealModals` proporcionais e resumo calórico compacto em `/rastreador`.
- **Hierarquia e clareza em Painel, Calculadora, Evolução, Alimentos, Hábitos e Configurações:** Painel orientado ao consumo do dia com barras P/C/G e faixa compacta de conta local; Calculadora sem overflow mobile e feedback contextual; gráficos SVG (`WeightTrendChart` e `CalorieHistoryChart`) legíveis no mobile com alvos de toque ampliados; detalhe modal mobile em `/alimentos`; cards alinhados e atalhos de preenchimento rápido (`6h` / `7h` / `8h`) em `/habitos`; `/configuracoes` em 2 colunas com resumo do perfil físico salvo; `LandingPage` com `.heroGlow` sem recorte e copy **TACO & TBCA/USP**; `Footer` compacto autenticado.

### `v1.6.0` — Catálogo TBCA/USP, fluxo aprimorado e desempenho da seleção de alimentos
- Integração oficial da **TBCA/USP (versão 7.2 — FCF/USP / FoRC)** com **2.389 alimentos cotidianos e preparados** em 15 categorias carregados sob demanda (`tbca-foods`), mantendo `taco-foods.json` 100% preservado.
- Busca unificada em três fontes (`Tabela TACO`, `TBCA/USP` e `Meus alimentos`) com identificação explícita de origem, contagem real por fonte, paginação sob demanda e aba dedicada `TBCA/USP` em `/alimentos`.
- Resolução energética transparente (`resolveFoodEnergy`): cálculo identificado por Atwater quando há macros sem kcal, diferenciação de `NA` legítimo e bloqueio explícito de registro silencioso com `0 kcal` para itens `*` na TACO (com atalho para equivalente na TBCA/USP).
- Atalho inline para criação de novas refeições dentro do `AddFoodModal` preservando integralmente busca, filtros, fonte, alimento selecionado e gramagem.
- Otimizações de desempenho validadas no Chromium (`AddFoodModal`, `CalorieTrackerService`, repositórios de catálogo e `formatNutrientValue`), garantindo digitação e ajuste de gramagem responsivos sobre o catálogo ampliado de 2.986 alimentos.

### `v1.5.0` — Histórico nutricional e relatórios
- Resumos **semanais (7 dias)** e **mensais (30 dias)** com navegação entre períodos anteriores e atuais integrados à aba **Relatórios nutricionais** em `/evolucao`.
- Médias diárias de calorias, proteínas, carboidratos e gorduras com comparação explícita frente às metas configuradas (automáticas ou personalizadas) e indicador de dias dentro de ±10% da meta calórica.
- Gráfico histórico em SVG próprio (`CalorieHistoryChart`) diferenciando visualmente *dias sem registros*, *dias com registros parciais (heurística)* e *dias com registros aparentemente completos*, acompanhado de linha tracejada da meta calórica.
- **Heurística transparente de qualidade do registro:** dias vazios nunca entram nas médias como zero, dias potencialmente parciais ficam separados por padrão com opção explícita de inclusão nas médias e modelo preparado (`confirmationSource`) para futura confirmação manual de fechamento do dia.

### `v1.4.0` — Personalização das metas de macronutrientes
- Personalização completa de proteínas, carboidratos e gorduras na aba **Personalizar metas** em `/calculadora`, ampliando sem substituir as recomendações automáticas existentes.
- Três modos coerentes pelo Sistema Atwater: **por porcentagens (%)** (soma exata de 100% determinando gramas), **em gramas livre** (soma Atwater determinando as calorias resultantes) e **em gramas com meta calórica fixa** (ajustando automaticamente o macronutriente restante para evitar qualquer contradição entre calorias e macros).
- Presets rápidos de distribuição, validação de pisos calóricos de segurança (`1.200` / `1.500 kcal`), avisos nutricionais informativos, prévia em tempo real no `MacroRing` e restauração em um clique da recomendação automática.

### `v1.3.0` — Refeições salvas e modelos personalizados
- Criação, edição e exclusão de modelos reutilizáveis compostos por múltiplos alimentos (Tabela TACO e alimentos personalizados) com quantidades em gramas e recálculo proporcional em tempo real.
- Salvamento direto de qualquer refeição já registrada no dia como modelo reutilizável (`Salvar modelo`).
- Aplicação rápida de modelos diretamente em qualquer refeição do dia (`Usar modelo`, com opção de multiplicador `0,5x`, `1x`, `1,5x` e `2x`) preservando as referências originais (`foodId` e `foodSource`) e fallback seguro via snapshot.
- Integração por abas dentro de `/rastreador` (**Registro do dia** | **Refeições salvas**) sem sobrecarregar a barra de navegação principal.
- Migração aditiva do IndexedDB (`v3` -> `v4`: store `saved_meals`) com isolamento por usuário e exclusão em cascata.

### `v1.2.0` — Cadastro de alimentos personalizados
- Cadastro, edição e exclusão de alimentos próprios do usuário com calorias, proteínas, carboidratos, gorduras e campos opcionais (fibra e sódio).
- Suporte a cadastro **por 100 g** e **por porção** (com normalização interna para 100 g, preservação da porção informada e atalho de preenchimento rápido no rastreador), além de alerta informativo de coerência calórica (Atwater).
- Separação visual clara entre registros oficiais da TACO e alimentos personalizados (`Personalizado` vs. `TACO #código`), mantendo a base oficial TACO 100% intacta.
- Organização de `/alimentos` em abas (`Tabela TACO` | `Meus alimentos`) e busca unificada com filtro de origem no modal do **Rastreador** (`/rastreador`).
- Migração aditiva do IndexedDB (`v2` -> `v3`: store `custom_foods`), exclusão em cascata ao remover a conta e preservação segura via snapshot proporcional nos históricos diários caso um alimento personalizado seja excluído.

### `v1.1.0` — Acompanhamento de peso e evolução corporal
- Registro histórico de medições de peso corporal por data com observações opcionais (1 medição consolidada por data, editável e removível).
- Definição de peso inicial e peso desejado com cálculo da diferença atual vs. meta, variação acumulada e progresso direcional.
- Média móvel de 7 dias em janela de calendário (exibida com ao menos 3 registros na janela) acompanhada de orientação clara sobre oscilações naturais de peso.
- Gráfico modular em SVG próprio (`WeightTrendChart`) integrado à página **Evolução** (`/evolucao`) e card resumo no **Painel** (`/dashboard`).
- Migração aditiva do IndexedDB (`v1` -> `v2`: store `weight_entries`) preservando todos os dados da `v1.0.0`, com exclusão em cascata e suíte de testes automatizados.

### `v1.0.0` — Núcleo Inicial
- **Autenticação e persistência local por usuário:** cadastro, login, logout, sessão configurável entre recarregamentos e reinicializações do navegador (`localStorage` vs. `sessionStorage`), derivação local de senhas com PBKDF2-HMAC-SHA256 e salt individual, isolamento por `userId` no IndexedDB e exclusão completa em cascata.
- **Calculadora metabólica e recomendações por regras:** cálculo de TMB (Mifflin-St Jeor), TDEE (5 níveis de atividade), cenários determinísticos para *Cutting*, *Manutenção* e *Bulking* com pisos calóricos de segurança e distribuição transparente de macronutrientes.
- **Base oficial da Tabela Nutricional TACO (4ª edição — NEPA/UNICAMP):** 597 alimentos em 15 grupos alimentares, preservação fiel de valores ausentes (`null`) e traços (`Tr`), busca multi-termo sem acentos e carregamento sob demanda.
- **Rastreador diário de calorias e refeições:** organização por data e por refeições padrão (*Café da manhã*, *Almoço*, *Lanche*, *Jantar*) + refeições personalizadas, edição proporcional em gramas e saldo restante/excedente frente à meta ativa.
- **Acompanhamento diário de hábitos:** registro por data de água (com sugestão configurável, não prescritiva), horas de sono e contagem de passos, com histórico recente e Painel consolidado.
- **Arquitetura em camadas e suíte de testes:** domínio puro, contratos assíncronos prontos para futura API + SQL, testes automatizados por módulo e documentação técnica completa.

---

## 2. Em Desenvolvimento

- Ciclo `v1.16.0` concluído e validado. A arquitetura permanece 100% local via IndexedDB `v5` (`src/persistence/local/`).

---

## 3. Funcionalidades Planejadas (Próximas Versões — Série `1.x`)

- **Tema claro e alternância de aparência:** suporte a tema **Claro**, **Escuro** e **Sistema** respeitando `prefers-color-scheme` e preservando a identidade visual do Nutryon (alinhado à futura reformulação visual).
- **Registro de exercícios físicos e estimativa de gasto energético:** registro diário de modalidades (musculação, caminhada, corrida e outras atividades) com duração e intensidade, utilizando estimativas transparentes baseadas no *2024 Adult Compendium of Physical Activities* (MET), apresentadas explicitamente como estimativas e integráveis ao Critério 2 do streak pela categoria já prevista `'exercise'`.

---

## 4. Iniciativas e Melhorias Futuras

- **Navegação Simples e Acessível (iniciativa estratégica independente):** modo alternativo voltado a pessoas idosas, usuários com pouca familiaridade tecnológica ou quem deseja registro rápido sem balança, oferecendo fluxos simplificados, linguagem acessível, botões amplos e estimativa visual por porções (*pouca* / *média* / *muita*) reaproveitando o motor nutricional atual.
- **Investigação futura para base externa de suplementos (NIH DSLD):** avaliação de cobertura, licenciamento, qualidade de dados e viabilidade de integração da *NIH Dietary Supplement Label Database* como complemento futuro.
- **Confirmação manual de fechamento do dia** nos relatórios nutricionais, aprimorando a heurística automática de qualidade do registro.
- **Exportação e importação local de backup (JSON)** para permitir portabilidade manual dos dados enquanto o aplicativo operar localmente no navegador.
- **Infraestrutura remota opcional (futuro — sem compromisso imediato):** eventual evolução para backend, banco SQL, autenticação centralizada e sincronização entre dispositivos somente quando o produto atingir maturidade funcional.

---

## 5. Funcionalidades Adiadas ou Fora do Escopo Atual

- **Inteligência Artificial (LLMs, chat ou recomendações generativas):** fora do escopo da série `1.x`; o Nutryon prioriza regras transparentes, auditáveis e base oficial TACO.
- **Banco de dados SQL e sincronização em nuvem:** adiados para uma fase futura após consolidação do núcleo local da série `1.x`.
- **Medidas antropométricas adicionais (circunferências e dobras cutâneas):** fora do escopo inicial da `v1.1.0` para manter foco e simplicidade no acompanhamento de peso corporal.
