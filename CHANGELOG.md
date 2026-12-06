# Changelog — Nutryon

Todas as alterações relevantes do projeto **Nutryon** serão documentadas neste arquivo.

O formato segue as diretrizes de [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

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
