# AGENTS.md — Diretrizes de Engenharia do Nutryon

Este arquivo define as regras arquiteturais, convenções e restrições obrigatórias para qualquer desenvolvedor ou agente de programação que atue no repositório do **Nutryon**.

> "Nutryon is the successor to the original Vitracka project, rebuilt with a renewed architecture and a more focused purpose."

---

## 1. Identidade e Escopo

- O nome exclusivo do produto é **Nutryon**. Nunca usar *Vitracka* como nome do aplicativo, título de tela, rota, prefixo de chave de armazenamento ou identidade comercial. *Vitracka* existe apenas como referência histórica documentada no `README.md` e na página institucional `/sobre`.
- **Proibido na v1:**
  - Integração com Inteligência Artificial (APIs, LLMs locais, prompts ou chat de IA).
  - Banco de dados SQL ou backend obrigatório nesta versão.
  - Dados nutricionais fictícios ou preenchimento artificial de nutrientes ausentes na TACO.
  - Componentes visuais sem funcionamento real (nada de cards `"Em breve"` ou botões decorativos).
  - Recursos secundários que atrasem ou compliquem o núcleo funcional sem aprovação prévia.

---

## 2. Arquitetura em Camadas (Obrigatória)

O projeto segue separação estrita de responsabilidades para permitir a futura substituição da persistência local por uma API + banco SQL sem reescrever domínio nem interface:

1. **`src/domain/`** — Tipos, fórmulas metabólicas, regras nutricionais, cálculos proporcionais TACO, agregações e validações.
   - **Regra:** TypeScript 100% puro. **Nunca** importar React, `window`, `document`, `localStorage`, `sessionStorage` ou `indexedDB`.
2. **`src/persistence/contracts/`** — Interfaces de repositório **assíncronas (`Promise<T>`)**.
   - Todos os registros de usuário devem carregar `userId` explícito e IDs estáveis (`UUID`).
3. **`src/persistence/local/`** — Implementação v1 usando IndexedDB (dados estruturados), LocalStorage/SessionStorage (sessão/preferências) e Web Crypto API (PBKDF2).
   - Toda chave de armazenamento deve usar prefixo `nutryon:v1:` e o banco IndexedDB deve ser `nutryon_local_db`.
4. **`src/application/`** — Serviços / casos de uso que orquestram `domain/` e `persistence/contracts/`.
   - **Regra:** Serviços dependem apenas das interfaces em `persistence/contracts/`, nunca diretamente de classes concretas do IndexedDB quando evitável via injeção.
5. **`src/components/` e `src/pages/`** — Camada de apresentação (React + CSS Modules).
   - **Regra:** Componentes e páginas **nunca** acessam `localStorage`, `sessionStorage` ou `indexedDB` diretamente.

---

## 3. Padrões de Código e Estilo

- **TypeScript estrito:** manter `"strict": true`, sem `any` injustificado e sem supressões (`@ts-ignore`).
- **CSS:** utilizar exclusivamente **CSS Modules** e variáveis de `src/styles/tokens.css`. **Nunca** adicionar seletores globais agressivos (`button { ... }`, `input { ... }`) nem usar `!important`.
- **Cores semânticas padronizadas (não inverter entre telas):**
  - Proteínas: `--color-macro-protein` (`#22C55E`)
  - Carboidratos: `--color-macro-carbs` (`#06B6D4`)
  - Gorduras: `--color-macro-fat` (`#F59E0B`)
- **Idioma:** interface e documentação voltadas ao usuário em **Português (pt-BR)**; identificadores de código (tipos, funções, arquivos técnicos) em **Inglês** claro e consistente.

---

## 4. Segurança da Autenticação Local

- Senhas na v1 devem ser derivadas com **PBKDF2-HMAC-SHA256** e salt individual aleatório via Web Crypto API (`src/persistence/local/passwordCrypto.ts`).
- **Nunca** apresentar a autenticação local como segura para produção. Manter essa limitação explícita na documentação e nos avisos apropriados.
- A sessão deve persistir entre recarregamentos e, quando o usuário optar por manter conectado, entre reinicializações do navegador (`localStorage` vs. `sessionStorage`).
- A exclusão de conta deve remover **todos** os registros associados ao `userId` em todos os object stores (sem dados órfãos).

---

## 5. Regras Nutricionais e Tabela TACO

- Toda regra de cálculo deve estar documentada em `docs/regras-nutricionais.md` com fonte e critério.
- Estimativas de hidratação são **sugestões configuráveis**, nunca prescrições clínicas.
- A base TACO deve provir da **4ª edição oficial (NEPA/UNICAMP)**, preservando `null` (não aplicável / não disponível) e `'Tr'` (traços) sem inventar números.

---

## 6. Testes e Documentação Viva

- Todo novo módulo em `domain/`, `persistence/` ou `application/` deve incluir testes automatizados em `src/tests/`.
- Antes de concluir qualquer etapa, executar obrigatoriamente:
  1. `npm run typecheck`
  2. `npm run test`
  3. `npm run build`
- Atualizar `CHANGELOG.md` e os documentos em `docs/` sempre que houver mudança relevante de arquitetura, regras ou funcionalidades.
