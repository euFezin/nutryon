# Autenticação Local e Persistência de Sessão (Protótipo v1)

Este documento detalha o funcionamento da autenticação local do **Nutryon v1**, suas limitações de segurança e o plano de substituição por autenticação em servidor.

---

## 1. Aviso de Segurança Obrigatório

> **Atenção:** A autenticação implementada na v1 do Nutryon é uma **solução local de prototipagem** executada inteiramente no navegador do usuário. Ela **não oferece segurança equivalente à autenticação em servidor** e **não deve ser tratada como autenticação segura para ambiente de produção multiusuário**.

### Limitações conhecidas da abordagem local
1. **Acesso físico/local ao navegador:** qualquer pessoa com acesso ao perfil do navegador pode inspecionar ou alterar dados no DevTools (`IndexedDB`, `LocalStorage`, `SessionStorage`).
2. **Ausência de controle centralizado:** não existe servidor para impor bloqueio real contra força bruta, revogação remota de sessão, auditoria de acessos ou recuperação de senha por e-mail.
3. **Dados restritos ao dispositivo:** contas, refeições e hábitos ficam salvos exclusivamente no navegador/dispositivo onde foram criados.

---

## 2. Medidas Adotadas para Prototipagem Responsável

Mesmo sendo local, o Nutryon evita práticas inseguras básicas como armazenar senhas em texto puro:

- **Derivação de senha com PBKDF2 (`src/persistence/local/passwordCrypto.ts`):**
  - Algoritmo: `PBKDF2-HMAC-SHA256` via **Web Crypto API** (`crypto.subtle`).
  - Salt individual aleatório de **16 bytes** (`crypto.getRandomValues`) gerado por usuário e renovado a cada alteração de senha.
  - **100.000 iterações** por padrão, derivando chave de 256 bits.
  - Comparação em tempo constante dos bytes derivados durante a verificação.
- **Isolamento de dados por usuário:**
  - Todas as entidades no IndexedDB carregam `userId` explícito e consultas são filtradas pelo `userId` da sessão autenticada.
  - A exclusão de conta remove o usuário e todos os seus dados em `profiles`, `plans`, `daily_habits` e `meal_logs`.

---

## 3. Persistência de Sessão

O `LocalSessionRepository` atende dois modos configuráveis no login:

1. **Manter conectado ativado (`persistAcrossRestarts: true`):**
   - Sessão gravada em `localStorage` (`nutryon:v1:session`).
   - Sobrevive a recarregamentos da página **e** reinicializações do navegador até o usuário clicar em *Sair* ou limpar os dados do navegador.
2. **Manter conectado desativado (`persistAcrossRestarts: false`):**
   - Sessão gravada em `sessionStorage` (`nutryon:v1:session`).
   - Sobrevive a recarregamentos dentro da aba, mas é encerrada automaticamente ao fechar a aba/navegador.

Ao trocar de modo ou fazer logout, ambos os storages são limpos para evitar sessões residuais duplicadas.

---

## 4. Plano de Substituição na v2 (Backend)

Na futura migração para backend + SQL:
- Senhas serão derivadas no servidor com Argon2id ou bcrypt/scrypt.
- Sessões serão gerenciadas via cookies `HttpOnly`, `Secure` e `SameSite` (ou tokens com rotação segura) emitidos pela API.
- A interface `SessionRepository` / `AuthService` será adaptada para chamar os endpoints `/auth/register`, `/auth/login`, `/auth/logout` e `/auth/me` sem alterar as telas da aplicação.
