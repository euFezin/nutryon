# Nutryon

O **Nutryon** é um PWA de nutrição, hábitos diários e treino com foco em clareza visual, precisão nutricional e privacidade total no navegador.

> "Nutryon is the successor to the original Vitracka project, rebuilt with a renewed architecture and a more focused purpose."

Construído com **Tema Escuro (*midnight*)** e **Tema Claro (`Escuro · Claro · Sistema`)** em arquitetura modular e determinística — **sem Inteligência Artificial** e **sem backend externo** na linha `v1.x` — todo o funcionamento roda localmente no dispositivo via `IndexedDB v5`, com suporte nativo a **PWA (iOS e Android *standalone*)** e exportação/importação completa em JSON.

---

## Destaques da Aplicação

- **Dois Modos de Experiência (`Padrão Analítico` & `Simplificado Mobile`) + Temas (`Escuro · Claro · Sistema`):**
  - **Modo Padrão:** painel analítico com anel calórico `360°`, mini-cards de macronutrientes, **Score de Saúde (`0–100`)** para alimentos com justificativas e `% VD` de micronutrientes, além de métricas detalhadas de treino (`kcal/min`, estimativa de frequência cardíaca, esforço e impacto na meta).
  - **Modo Simplificado (`<= 768px`):** interface enxuta de alto contraste laranja, macro principal alternável no topo, adição rápida de refeições com gaveta sob demanda e navegação otimizada (`BottomNav` personalizável).
  - **Menus Rápidos na Dashboard:** ajuste direto de **Peso** (`±0,1 kg`), **Sono** (`h`/`min` e atalhos) e **Passos** (`±500` e somas rápidas) tanto no Tema Escuro quanto no Tema Claro.

- **Catálogo Nutricional Verificado & Estimado (`3.079` alimentos), Medidas Caseiras & Adição em Lote:**
  - Combina a **Tabela TACO (4ª ed. — 494 alimentos curados)**, seleção curada da **TBCA/USP (v7.2 — 2.152 alimentos)**, **catálogo estimado por IA (`433` itens cotidianos e suplementos esportivos com selo `IA+`)** e **Meus alimentos** personalizados (`g` ou `ml`, criação em 2 etapas, receitas com rendimento por porção e favoritos), com selo azul **Verificado** exclusivo para TACO e TBCA.
  - Medidas caseiras calibradas (`Caseira | Manual`) com multiplicadores rápidos e precedência estrita pelo alimento principal, listagem limpa em 1 toque, **listinha em lote**, cópia de refeições do dia anterior e modelos de **Refeições salvas**.

- **Sequência Diária (Streaks), Mascote Interativo VIX & Lojinha `NutryCoin`:**
  - **Central de Streaks (`/streaks`):** calendário mensal navegável com dias ativos, recorde pessoal, meta configurável e chamas coloridas desbloqueáveis por consistência, além de pop-up comemorativo ao acender a chama do dia.
  - **Meu VIX (`/perfil`, `/meu-vix`):** coleção de avatares VIX desbloqueáveis por metas e mascote interativo com falas contextuais do seu dia.
  - **Lojinha (`/loja`):** ganhe `NutryCoin` ao completar refeições e metas diárias e troque por **Escudos de proteção de sequência (`Padrão` e `Reforçado`)**, chamas exclusivas e skins do VIX.

- **Banco de Calorias Semanal (`Dias Flexíveis`), Exercícios & Evolução:**
  - **Perfil e Metas (`/calculadora`, `/onboarding`):** onboarding guiado em passos curtos para novas contas, cálculo transparente sem jargões técnicos expostos e **Dias Flexíveis** (escolha até 3 dias na semana com bônus calórico redistribuído automaticamente sem sacrificar proteína ou piso de segurança).
  - **Exercícios (`/exercicios`):** catálogo curado de **75 atividades** + treinos personalizados, seletor de intensidade (`Leve · Moderada · Intensa`), ritmo semanal ajustável, histórico com duplicação/`Desfazer` e painel recolhível de **Equilíbrio Muscular** dos últimos 7 dias.
  - **Hábitos & Evolução (`/habitos`, `/evolucao`):** controle de água, passos (com gasto calórico opcional), sono em horas e minutos, `Desfazer` compartilhado entre Dashboard e Hábitos, gráficos de **Peso Corporal** (média móvel de 7 dias e previsão em semanas), **Nutrição**, **Hábitos** (`7d · 30d · 90d · Tudo`) e **Resumo Diário/Semanal**.

- **Privacidade Local, Backup JSON & PWA Offline:**
  - Contas isoladas localmente com PBKDF2-HMAC-SHA256, preferências persistidas no dispositivo, backup completo validado em **JSON** e funcionamento offline com Workbox + *safe areas* nativas para iOS e Android.

---

## Tecnologias

- **Linguagem:** TypeScript (`strict`)
- **Interface & Build:** React 19, Vite 6, React Router 7
- **PWA & Offline:** `vite-plugin-pwa` (Workbox `generateSW`, manifesto `standalone` e ícones iOS/Android)
- **Estilização:** CSS Modules + Design Tokens (`src/styles/tokens.css`, Tema Escuro *midnight* e Tema Claro)
- **Ícones & Ativos:** Lucide React + ativos locais (`public/assets/vix`, `streaks`, `loja`, `badges`)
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

- `/` — Página inicial do Nutryon (redireciona automaticamente contas ativas para `/dashboard`, com atalho mobile direto para `/onboarding`).
- `/sobre`, `/termos`, `/privacidade` — Documentação institucional, metodologia científica (`/sobre#metodologia`) e continuidade histórica.
- `/cadastro`, `/login` e `/onboarding` — Autenticação local e fluxo guiado de configuração inicial.
- `/dashboard` (atalho `/painel`) — Painel principal (Padrão e Modo Simplificado mobile) com resumo calórico, refeições, evolução e hábitos do dia.
- `/calculadora` — Perfil físico, metas diárias, personalização de macros e **Dias Flexíveis**.
- `/rastreador` — Refeições do dia, busca integrada de alimentos (TACO, TBCA, Suplementos e Meus alimentos), favoritos, listinha em lote, cópia do dia anterior e refeições salvas (`/alimentos` redireciona para cá).
- `/habitos` — Acompanhamento diário de água, passos, sono e histórico de `Desfazer`.
- `/streaks` — Central de Streaks com calendário mensal, recordes, meta pessoal e cores de chama.
- `/loja` — Lojinha de `NutryCoin` com escudos de proteção, chamas exclusivas e skins VIX.
- `/exercicios` — Registro guiado de treinos por intensidade, ritmo semanal, histórico e equilíbrio muscular.
- `/evolucao` — Gráficos de **Peso Corporal**, **Nutrição** e **Hábitos** (`7d / 30d / 90d / Todo o Período`) e previsão de meta.
- `/perfil`, `/perfil/editar`, `/meu-vix` e `/configuracoes` — Hub de perfil, mascote **VIX**, personalização da `BottomNav`, preferências de interface, resumo diário/semanal e backup JSON.

---

## Documentação do Projeto

- [ROADMAP.md](./ROADMAP.md) — Histórico de entregas concluídas, versionamento (SemVer) e planejamento futuro (`v2.0.0`).
- [CHANGELOG.md](./CHANGELOG.md) — Histórico detalhado das alterações entregues por release.
- [AGENTS.md](./AGENTS.md) — Diretrizes de arquitetura, convenções e restrições para desenvolvimento e agentes.
- [docs/produto.md](./docs/produto.md) — Visão do produto, público-alvo, módulos, fluxos de uso, decisões e limitações conhecidas.
- [docs/arquitetura.md](./docs/arquitetura.md) — Camadas da aplicação, fluxo de dados, IndexedDB e preparação para futuro backend SQL.
- [docs/regras-nutricionais.md](./docs/regras-nutricionais.md) — Fórmulas metabólicas, critérios de macronutrientes, limites calóricos, sugestões de hidratação e fontes nutricionais.
- [docs/autenticacao-local.md](./docs/autenticacao-local.md) — Funcionamento da autenticação local com PBKDF2, persistência de sessão e limitações de segurança frente à produção.
- [docs/guia-desenvolvimento.md](./docs/guia-desenvolvimento.md) — Padrões de código, testes e evolução incremental.

---

## Limitações Atuais (Linha v1.x)

- **Persistência local com backup manual:** os dados ficam armazenados no navegador atual (`IndexedDB v5` e `LocalStorage`/`SessionStorage`). Há exportação/importação manual em **JSON**, mas ainda não existe sincronização automática em nuvem nesta linha.
- **Autenticação local de prototipagem:** o cadastro e login utilizam PBKDF2-HMAC-SHA256 com salt individual no navegador, não substituindo uma autenticação em servidor de produção.
- **Finalidade informativa:** cálculos metabólicos, score nutricional, medidas caseiras estimadas, sugestões de hidratação/hábitos e gasto energético de exercícios possuem caráter educacional e não substituem orientação de nutricionista, médico ou profissional de educação física.

---

## Origem Histórica

O Nutryon sucede historicamente o projeto [Vitracka](https://github.com/euFezin/Vitracka). Enquanto o Vitracka original foi um experimento monolítico em Python/Flask fortemente acoplado a modelos de IA, o Nutryon foi concebido do zero como um novo produto focado em simplicidade, precisão nutricional (TACO / TBCA) e manutenibilidade arquitetural.
