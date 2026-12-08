# Nutryon

O **Nutryon** é uma aplicação web voltada à nutrição, alimentação consciente e acompanhamento de hábitos relacionados à saúde e à atividade física.

> "Nutryon is the successor to the original Vitracka project, rebuilt with a renewed architecture and a more focused purpose."

Projetado como um produto novo e independente, o Nutryon preserva a familiaridade visual em tons escuros e verde esmeralda de seu predecessor histórico, mas estabelece uma arquitetura limpa, modular e orientada a funcionalidades essenciais realmente confiáveis — **sem Inteligência Artificial** e **sem banco de dados SQL** nesta primeira versão.

---

## Funcionalidades Essenciais (Escopo v1)

- **Calculadora Metabólica:** cálculo transparente de Taxa Metabólica Basal (TMB via Mifflin-St Jeor), Gasto Energético Total Diário (TDEE) e metas para manutenção, déficit ou superávit calórico.
- **Recomendações Nutricionais por Regras:** distribuição determinística de calorias e macronutrientes (proteínas, carboidratos e gorduras) para *Cutting*, *Manutenção* e *Bulking*, com critérios documentados.
- **Catálogo Nutricional Oficial (TACO + TBCA/USP):** base local estruturada reunindo a Tabela Brasileira de Composição de Alimentos **TACO (4ª edição — NEPA/UNICAMP, 597 alimentos)** e uma seleção curada da **TBCA/USP (versão 7.2 — FCF/USP/FoRC, 2.389 alimentos cotidianos e preparados)**, com identificação explícita de origem, preservação de valores ausentes, estimativa identificada por Atwater quando aplicável e cálculo proporcional em gramas.
- **Rastreador Diário de Calorias:** organização por data e por refeições (Café da manhã, Almoço, Lanche, Jantar e refeições personalizadas — inclusive criadas inline durante a seleção de alimentos), busca unificada (TACO + TBCA/USP + Meus alimentos), atualizando automaticamente totais e saldo restante frente às metas.
- **Acompanhamento Diário de Hábitos:** registro por data de consumo de água (com sugestões configuráveis), horas de sono e passos.
- **Acompanhamento de Peso e Evolução Corporal (`v1.1.0`):** histórico de medições por data com observações opcionais, peso inicial e meta desejada, gráfico de evolução em SVG próprio e média móvel de 7 dias.
- **Alimentos Personalizados (`v1.2.0`):** cadastro, edição e exclusão de alimentos próprios do usuário (por 100 g ou por porção), diferenciados visualmente dos registros oficiais da TACO e integrados diretamente à busca do rastreador diário.
- **Refeições Salvas e Modelos Personalizados (`v1.3.0`):** criação, edição e reutilização de refeições completas combinando alimentos da TACO e personalizados, com salvamento direto a partir do dia e aplicação rápida com ajuste de porção em `/rastreador`.
- **Personalização de Metas de Macronutrientes (`v1.4.0`):** ajuste personalizado de proteínas, carboidratos e gorduras por porcentagens (%), gramas livres ou gramas com meta calórica fixa, sempre com coerência Atwater e opção de restaurar a recomendação automática em `/calculadora`.
- **Histórico Nutricional e Relatórios (`v1.5.0`):** resumos semanais (7 dias) e mensais (30 dias), médias de calorias e macronutrientes comparadas às metas, gráfico histórico em SVG próprio e heurística transparente de qualidade do registro em `/evolucao`.
- **Autenticação e Persistência Local:** cadastro, login, logout, sessão persistente (entre recarregamentos e, quando configurado, entre reinicializações do navegador) e isolamento completo de dados por usuário via IndexedDB + LocalStorage/SessionStorage.

---

## Tecnologias

- **Linguagem:** TypeScript (`strict`)
- **Interface & Build:** React 19, Vite, React Router
- **Estilização:** CSS Modules + Design Tokens (`src/styles/tokens.css`)
- **Ícones:** Lucide React
- **Persistência local (v1):** IndexedDB (dados estruturados) + LocalStorage/SessionStorage (sessão e preferências) atrás de contratos de repositório assíncronos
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

# Executar testes automatizados
npm run test

# Executar análise estática (ESLint)
npm run lint

# Gerar build de produção
npm run build
```

---

## Rotas Principais

- `/` — Página inicial de apresentação do Nutryon.
- `/sobre`, `/termos`, `/privacidade` — Documentação institucional e continuidade histórica.
- `/cadastro` e `/login` — Autenticação local (PBKDF2 + sessão configurável).
- `/dashboard` — Painel consolidado com hábitos do dia, consumo calórico e meta ativa.
- `/calculadora` — Calculadora metabólica (TMB/TDEE), recomendações por objetivo e personalização coerente de macronutrientes.
- `/rastreador` — Rastreador diário de calorias, refeições salvas/modelos personalizados, criação inline de refeições e busca unificada (TACO + TBCA/USP + Meus alimentos).
- `/habitos` — Acompanhamento diário de água, sono e passos por data.
- `/evolucao` — Acompanhamento de peso corporal (gráfico e média móvel de 7 dias) e **Relatórios nutricionais** semanais/mensais.
- `/alimentos` — Consulta às bases oficiais **Tabela TACO** (597 alimentos) e **TBCA/USP** (2.389 alimentos) e gestão de **Meus alimentos** personalizados.
- `/configuracoes` — Edição de conta, alteração de senha, sessão e exclusão em cascata.

---

## Documentação do Projeto

- [ROADMAP.md](./ROADMAP.md) — Funcionalidades concluídas, planejadas por versão (SemVer) e escopo futuro.
- [docs/produto.md](./docs/produto.md) — Visão do produto, público-alvo, módulos, fluxos de uso, decisões e limitações conhecidas.
- [AGENTS.md](./AGENTS.md) — Diretrizes de arquitetura, convenções e restrições para desenvolvimento e agentes.
- [docs/arquitetura.md](./docs/arquitetura.md) — Camadas da aplicação, fluxo de dados, IndexedDB e preparação para futuro backend SQL.
- [docs/regras-nutricionais.md](./docs/regras-nutricionais.md) — Fórmulas metabólicas, critérios de macronutrientes, limites calóricos, sugestões de hidratação e fonte oficial TACO.
- [docs/autenticacao-local.md](./docs/autenticacao-local.md) — Funcionamento da autenticação local com PBKDF2, persistência de sessão e limitações de segurança frente à produção.
- [docs/guia-desenvolvimento.md](./docs/guia-desenvolvimento.md) — Padrões de código, testes e evolução incremental.
- [CHANGELOG.md](./CHANGELOG.md) — Histórico real das alterações entregues em cada versão.

---

## Limitações Atuais (v1.0)

- **Persistência exclusivamente local:** os dados ficam armazenados no navegador atual (`IndexedDB` e `LocalStorage`/`SessionStorage`), sem sincronização entre dispositivos ou backup em nuvem nesta versão.
- **Autenticação de prototipagem local:** o cadastro e login utilizam PBKDF2-HMAC-SHA256 com salt individual no navegador, mas **não equivalem à segurança de uma autenticação em servidor de produção**.
- **Finalidade informativa:** os cálculos metabólicos, recomendações e estimativas configuráveis de hidratação possuem caráter educacional e não substituem orientação de nutricionista ou médico.

---

## Origem Histórica

O Nutryon sucede historicamente o projeto [Vitracka](https://github.com/euFezin/Vitracka). Enquanto o Vitracka original foi um experimento monolítico em Python/Flask fortemente acoplado a modelos de IA, o Nutryon foi concebido do zero como um novo produto focado em simplicidade, precisão nutricional (TACO) e manutenibilidade arquitetural.
