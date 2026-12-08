# Arquitetura Técnica — Nutryon

Este documento descreve a organização modular, o fluxo de dados e a estratégia adotada no Nutryon para garantir desacoplamento entre interface, regras de negócio e persistência.

---

## 1. Visão Geral das Camadas

```text
[UI / Pages & Components]
          │
          ▼
[Application / Services (Casos de Uso)]
          │                      │
          ▼                      ▼
[Domain / Regras Puras]   [Persistence / Contracts (async Promise<T>)]
                                 │
                 ┌───────────────┴───────────────┐
                 ▼                               ▼
     [v1: Local Adapter]             [v2 futura: HTTP API + SQL]
  (IndexedDB + LocalStorage)          (PostgreSQL / MySQL / etc.)
```

### Responsabilidade de cada camada

| Camada | Caminho | Responsabilidade | Restrições |
|---|---|---|---|
| **Domínio** | `src/domain/` | Tipos, cálculos metabólicos, regras nutricionais, cálculos TACO, agregações e validações | Zero dependência de React, DOM ou APIs de armazenamento |
| **Contratos de Persistência** | `src/persistence/contracts/` | Interfaces assíncronas (`UserRepository`, `ProfilePlanRepository`, `DailyHabitRepository`, `MealLogRepository`, `WeightRepository`, `CustomFoodRepository`, `SavedMealRepository`, `SessionRepository`, `PreferencesRepository`, `FoodCatalogRepository`, `TbcaCatalogRepository`) | Todos os métodos retornam `Promise<T>` |
| **Adaptador Local (v1)** | `src/persistence/local/` | Implementação sobre IndexedDB, LocalStorage/SessionStorage e Web Crypto API (PBKDF2) | Isolamento rigoroso por `userId` |
| **Aplicação** | `src/application/` | Casos de uso (`AuthService`, `ProfileNutritionService`, `DailyHabitService`, `CalorieTrackerService`, `WeightTrackingService`, `CustomFoodService`, `SavedMealService`, `NutritionReportService`) | Depende apenas de `domain/` e `persistence/contracts/` |
| **Interface** | `src/components/`, `src/pages/` | Renderização, formulários, acessibilidade e navegação | Nunca acessa storage diretamente |

---

## 2. Esquema do IndexedDB (`nutryon_local_db`, versão 4)

O armazenamento estruturado local foi modelado espelhando entidades relacionais para simplificar a futura migração para SQL:

| Object Store | Chave Primária | Índices | Tabela SQL Equivalente (v2) |
|---|---|---|---|
| `users` | `id` (UUID) | `by_email` (unique) | `users` |
| `profiles` | `userId` | — | `physical_profiles` |
| `plans` | `id` (UUID) | `by_userId` | `nutrition_plans` |
| `daily_habits` | `id` (UUID) | `by_userId`, `by_user_date` (`[userId, date]`, unique) | `daily_habits` |
| `meal_logs` | `id` (UUID) | `by_userId`, `by_user_date` (`[userId, date]`, unique) | `daily_meal_logs` + `meal_items` |
| `weight_entries` *(DB v2)* | `id` (UUID) | `by_userId`, `by_user_date` (`[userId, date]`, unique) | `weight_entries` |
| `custom_foods` *(DB v3)* | `id` (UUID) | `by_userId` | `custom_foods` |
| `saved_meals` *(DB v4)* | `id` (UUID) | `by_userId` | `saved_meals` + `saved_meal_items` |

### Uso de `LocalStorage` e `SessionStorage`
Reservados estritamente para metadados leves:
- `nutryon:v1:session` — ponteiro de sessão ativa (`userId`, `persistAcrossRestarts`, `createdAt`), salvo em `localStorage` quando o usuário opta por manter conectado entre reinicializações do navegador, ou em `sessionStorage` para manter apenas durante a sessão corrente da aba.
- `nutryon:v1:preferences` — preferências leves de interface/sessão e referência configurável de hidratação por usuário em `localStorage`.

### Catálogos Oficiais sob demanda (TACO + TBCA/USP)
- `TacoFoodRepository` (`src/persistence/local/TacoFoodRepository.ts`) carrega `src/data/taco/taco-foods.json` (**597 alimentos oficiais** da TACO 4ª ed.) via `import()` dinâmico com cache em memória em chunk isolado (~29 kB gzip).
- `TbcaFoodRepository` (`src/persistence/local/TbcaFoodRepository.ts`) carrega `src/data/tbca/tbca-foods.json` (**2.389 alimentos cotidianos e preparados** da TBCA/USP 7.2 em formato compacto) via `import()` dinâmico com cache em memória em chunk isolado (~65 kB gzip), preservando a base TACO intocada.

---

## 3. Estratégia de Migração para Backend + Banco SQL (v2)

Quando o Nutryon evoluir para servidor + SQL:
1. Implementar uma nova pasta `src/persistence/http/` que satisfaça exatamente `PersistenceRepositories` (`src/persistence/contracts/index.ts`).
2. Substituir `createLocalPersistence()` em `PersistenceProvider` por `createHttpPersistence(apiClient)`.
3. Mover a verificação de senha e emissão de sessão/tokens para o servidor (substituindo o fluxo de protótipo em `docs/autenticacao-local.md`).
4. `src/domain/`, `src/components/` e a maior parte das páginas em `src/pages/` permanecem intactos.
