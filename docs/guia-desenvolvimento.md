# Guia de Desenvolvimento e Manutenção — Nutryon

Este guia orienta a manutenção contínua e o desenvolvimento incremental das funcionalidades do Nutryon.

---

## 1. Fluxo de Trabalho Incremental

1. **Planejar escopo pequeno e coeso:** implementar um módulo por vez (ex.: calculadora metabólica -> base TACO -> rastreador de calorias -> hábitos diários).
2. **Começar pelo domínio (`src/domain/`):** criar tipos e funções puras com testes unitários antes da interface.
3. **Conectar via `src/application/`:** expor casos de uso consumindo `src/persistence/contracts/`.
4. **Construir interface limpa (`src/pages/` e `src/components/`):** reutilizar primitivos de `src/components/ui/` e tokens de `src/styles/tokens.css`.
5. **Validar tudo antes de avançar:**
   ```bash
   npm run typecheck
   npm run test
   npm run lint
   npm run build
   ```
6. **Atualizar documentação:** refletir novas regras ou módulos em `CHANGELOG.md` e `docs/`.

---

## 2. Convenções de Arquivos

- **Componentes React:** `PascalCase` em pasta dedicada com CSS Module (`ComponentName/ComponentName.tsx` e `ComponentName.module.css`).
- **Módulos de domínio e utilitários:** `camelCase` (`calculator.ts`, `tacoCalculator.ts`).
- **Contratos e repositórios:** `PascalCase` (`UserRepository.ts`, `LocalUserRepository.ts`).
- **Testes:** espelhados em `src/tests/<camada>/<nome>.test.ts(x)`.

---

## 3. Como Testar Persistência Local (IndexedDB)

Os testes em `src/tests/` utilizam `fake-indexeddb/auto` carregado em `src/tests/setup.ts`.
Para manter testes isolados e determinísticos:
- Instancie `createLocalPersistence(\`nutryon_test_\${crypto.randomUUID()}\`)` em cada teste ou `beforeEach`.
- Limpe `localStorage` e `sessionStorage` entre casos de teste.
- Encerre `dbClient.close()` ao final quando necessário.

---

## 4. Diretrizes de Interface

- Manter a identidade visual escura do Nutryon (`#0F172A` / `#1E293B` / `#22C55E`).
- Garantir contraste legível em textos, inputs e estados de erro.
- Testar todas as telas em largura desktop (`>= 1024px`) e mobile (`375px`).
- Evitar animações decorativas excessivas e elementos sem funcionalidade real.
