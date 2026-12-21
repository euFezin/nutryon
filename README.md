# Nutryon

O **Nutryon** é uma aplicação web PWA voltada à nutrição, alimentação consciente e acompanhamento diário de hábitos, peso e atividade física.

> "Nutryon is the successor to the original Vitracka project, rebuilt with a renewed architecture and a more focused purpose."

Projetado em identidade visual escura *midnight* com verde esmeralda, o Nutryon adota uma arquitetura modular limpa e determinística — **sem Inteligência Artificial** e **sem backend/banco SQL** nesta linha `v1.x` — com persistência 100% local isolada por conta no navegador (`IndexedDB v5`), suporte a **PWA / iOS Standalone** e backup completo em JSON.

---

## Principais Funcionalidades 

- **Painel Consolidado & Modo Simplificado (`/dashboard`):**
  - Arco calórico central (**Restantes**, **Consumidas** e **Gastas** informativo), macronutrientes (**Proteínas · Carboidratos · Gorduras**) e gaveta expansível de qualidade nutricional (**Fibras**, **Sódio** e **Açúcares** quando disponíveis).
  - Seção de refeições com lançamento rápido (`+`), gráfico de evolução de peso no desktop e atalhos rápidos para **Água**, **Passos**, **Sono**, **Peso** e **Exercícios**.
  - **Modo Simplificado exclusivo para mobile (`<= 768px`):** tipografia ampliada, macro principal alternável e navegação otimizada (`BottomNav` flutuante + cápsula `🔥 Streak | Perfil`).
- **Calculadora Metabólica & Metas Personalizadas (`/calculadora`):**
  - Cálculo transparente de TMB (Mifflin-St Jeor), TDEE e sugestões de hidratação, com distribuição determinística para *Cutting*, *Manutenção* e *Bulking* e ajuste fino coerente de macronutrientes (regra Atwater).
- **Catálogo Nutricional e Medidas Caseiras (`/alimentos`):**
  - Integra a **Tabela TACO (4ª edição — NEPA/UNICAMP, 597 alimentos)**, seleção curada da **TBCA/USP (v7.2 — FCF/USP/FoRC, 2.389 alimentos)**, **suplementos esportivos genéricos** (sinalizados como referência) e **Meus alimentos** personalizados (com unidade configurável em `g` ou `ml`, favoritos e ação **Duplicar**).
  - Sugestões calibradas de **medidas caseiras** (base Pinheiro / TBCA / IBGE-POF) com precedência estrita pelo substantivo principal (ex.: pães, bolos, biscoitos, tortas e iogurtes antes de sabores/ingredientes secundários) e preservação dos atalhos de *scoop* para suplementos.
- **Refeições Diárias (`/rastreador`):**
  - Registro por data e refeição (padrão ou personalizada inline), aba **Recentes**, cópia de refeições anteriores, **Refeições salvas** reutilizáveis, resolução automática `g`/`ml` para líquidos e **Qualidade Nutricional** recolhível.
- **Hábitos Diários & Streak (`/habitos`):**
  - Controle de **Água**, **Passos** (com estimativa calórica informativa integrável opcionalmente ao resumo diário via `includeStepsInSummary`), **Sono** (horas e minutos + metas diárias configuráveis), calendário de consistência de 7 dias, histórico unificado de **Desfazer** entre Dashboard e `/habitos`, e sistema de **Sequência Diária (Streak)**.
- **Exercícios e Equilíbrio Muscular (`/exercicios`):**
  - Catálogo curado de **75 atividades** baseado no *2024 Adult Compendium of Physical Activities* + atividades personalizadas por usuário, cálculo informativo $\text{kcal} = \text{MET} \times \text{peso (kg)} \times (\text{min} / 60)$ (sem alterar a meta alimentar), multi-seleção de **10 grupos musculares** com painel de recuperação (**Equilíbrio Muscular · Últimos 7 dias**), card **Ritmo dos últimos 7 dias** com meta semanal configurável (`2x–7x`) e duplicação rápida de treinos com **Desfazer**.
- **Evolução & Relatórios (`/evolucao`):**
  - Histórico e gráfico SVG de **peso corporal** com média móvel de 7 dias, **Relatórios nutricionais**, **Qualidade nutricional** e métricas consolidadas de **Hábitos e Exercícios** em janelas móveis de **7, 30 e 90 dias**.
- **Conta Local, Backup JSON e PWA (`/configuracoes`):**
  - Cadastro, login, sessão configurável, preferências de interface (`Modo Simplificado`, macro em foco, uso de porções caseiras), exportação/importação validada em **JSON** com remapeamento seguro de IDs, exclusão de conta em cascata e suporte completo a instalação **PWA** offline (Workbox + iOS *safe areas* + roteamento SPA na Vercel).

---

## Tecnologias

- **Linguagem:** TypeScript (`strict`)
- **Interface & Build:** React 19, Vite 6, React Router 7
- **PWA & Offline:** `vite-plugin-pwa` (Workbox `generateSW`, manifesto `standalone` e ícones iOS/Android)
- **Estilização:** CSS Modules + Design Tokens (`src/styles/tokens.css`, tema escuro *midnight*)
- **Ícones:** Lucide React
- **Persistência local:** IndexedDB (`v5` via `nutryon_local_db`) + LocalStorage / SessionStorage atrás de contratos assíncronos de repositório
- **Criptografia local (protótipo):** PBKDF2-HMAC-SHA256 com salt individual via Web Crypto API
- **Testes:** Vitest, Testing Library, `fake-indexeddb`

---

## Instalação e Execução

Pré-requisitos: **Node.js 20+** e **npm**.

```bash
# Instalar dependências
npm install

# Executar servidor de desenvolvimento
npm run dev

# Verificar tipos TypeScript
npm run typecheck

# Executar análise estática (ESLint)
npm run lint

# Executar testes automatizados
npm run test

# Gerar build de produção (TypeScript + Vite + PWA)
npm run build
```

---

## Rotas Principais

- `/` — Página inicial de apresentação do Nutryon.
- `/sobre`, `/termos`, `/privacidade` — Documentação institucional, metodologia científica (`/sobre#metodologia`) e continuidade histórica.
- `/cadastro` e `/login` — Autenticação local (PBKDF2 + sessão configurável).
- `/dashboard` — Painel principal (Padrão e Modo Simplificado mobile) com resumo calórico, refeições, evolução e hábitos do dia.
- `/calculadora` — Perfil físico, calculadora metabólica (TMB/TDEE) e personalização de macronutrientes.
- `/rastreador` — Refeições do dia, modelos salvos, cópia de dias anteriores e adição rápida de alimentos (por gramas/ml ou medidas caseiras).
- `/habitos` — Acompanhamento diário de água, passos, sono e metas contextuais.
- `/exercicios` — Registro de treinos (Compendium 2024 + personalizados), ritmo semanal e equilíbrio/recuperação muscular.
- `/evolucao` — Evolução de peso corporal com previsão de meta, relatórios nutricionais e métricas consolidadas (`7d / 30d / 90d / Todo o Período`) de hábitos e exercícios.
- `/alimentos` — Consulta às bases **TACO**, **TBCA/USP**, **Suplementos** e gestão de **Meus alimentos** personalizados.
- `/perfil`, `/perfil/editar` e `/meu-vix` — Hub de perfil com mascote interativo **VIX**, galeria desbloqueável por metas e edição rápida de conta, metas, barra de navegação e backup JSON (além de `/configuracoes`).

---

## Documentação do Projeto

- [ROADMAP.md](./ROADMAP.md) — Funcionalidades concluídas (`v0.1.0` a `v1.22.0`), versionamento (SemVer) e planejamento futuro (`v2.0.0`).
- [CHANGELOG.md](./CHANGELOG.md) — Histórico detalhado das alterações entregues em cada versão.
- [AGENTS.md](./AGENTS.md) — Diretrizes de arquitetura, convenções e restrições para desenvolvimento e agentes.
- [docs/produto.md](./docs/produto.md) — Visão do produto, público-alvo, módulos, fluxos de uso, decisões e limitações conhecidas.
- [docs/arquitetura.md](./docs/arquitetura.md) — Camadas da aplicação, fluxo de dados, IndexedDB e preparação para futuro backend SQL.
- [docs/regras-nutricionais.md](./docs/regras-nutricionais.md) — Fórmulas metabólicas, critérios de macronutrientes, limites calóricos, sugestões de hidratação e fontes nutricionais.
- [docs/autenticacao-local.md](./docs/autenticacao-local.md) — Funcionamento da autenticação local com PBKDF2, persistência de sessão e limitações de segurança frente à produção.
- [docs/guia-desenvolvimento.md](./docs/guia-desenvolvimento.md) — Padrões de código, testes e evolução incremental.

---

## Limitações Atuais (Linha v1.x)

- **Persistência local com backup manual:** os dados ficam armazenados no navegador atual (`IndexedDB v5` e `LocalStorage`/`SessionStorage`). Há exportação/importação manual em **JSON** via `/configuracoes`, mas ainda não existe sincronização automática em nuvem nesta linha.
- **Autenticação local de prototipagem:** o cadastro e login utilizam PBKDF2-HMAC-SHA256 com salt individual no navegador, não substituindo uma autenticação em servidor de produção.
- **Finalidade informativa:** cálculos metabólicos, medidas caseiras estimadas, sugestões de hidratação/hábitos e gasto energético de exercícios possuem caráter educacional e não substituem orientação de nutricionista, médico ou profissional de educação física.

---

## Origem Histórica

O Nutryon sucede historicamente o projeto [Vitracka](https://github.com/euFezin/Vitracka). Enquanto o Vitracka original foi um experimento monolítico em Python/Flask fortemente acoplado a modelos de IA, o Nutryon foi concebido do zero como um novo produto focado em simplicidade, precisão nutricional (TACO / TBCA) e manutenibilidade arquitetural.
