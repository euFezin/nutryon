# Documentação do Produto — Nutryon

> "Nutryon is the successor to the original Vitracka project, rebuilt with a renewed architecture and a more focused purpose."

Este documento descreve a proposta de valor, o público-alvo, os módulos implementados até a versão **1.5.0**, os fluxos principais de utilização, as decisões de produto e as limitações conhecidas do **Nutryon**.

---

## 1. Objetivo do Produto e Público-Alvo

O **Nutryon** é uma aplicação web focada em **organização nutricional e acompanhamento diário de hábitos ligados à saúde e à atividade física**. Sua proposta central é oferecer ferramentas objetivas, rápidas e transparentes — sem depender de Inteligência Artificial nem de cadastros excessivamente burocráticos.

### Público-alvo
- Pessoas que desejam compreender suas necessidades energéticas (TMB e TDEE) e acompanhar calorias e macronutrientes com clareza.
- Praticantes de atividade física (musculação, corrida, esportes em geral) com objetivos de **emagrecimento (cutting)**, **manutenção** ou **ganho de massa muscular (bulking)**.
- Usuários no Brasil que precisam de uma base nutricional confiável fundamentada na **Tabela Brasileira de Composição de Alimentos (TACO — 4ª edição)**, com preparo claramente diferenciado.

---

## 2. Principais Módulos da Aplicação (v1.5.0)

| Módulo | Rota | Responsabilidade Principal |
|---|---|---|
| **Apresentação e Institucional** | `/`, `/sobre`, `/termos`, `/privacidade` | Apresentação do Nutryon, transparência sobre funcionamento local, termos de uso, privacidade e registro da continuidade histórica com o Vitracka. |
| **Autenticação Local** | `/cadastro`, `/login` | Criação de contas locais isoladas no navegador, login com senha derivada por PBKDF2-HMAC-SHA256 e escolha de persistência da sessão (*Manter conectado*). |
| **Painel Consolidado** | `/dashboard` | Visão diária unificada: água, sono e passos de hoje, resumo do consumo calórico/macronutrientes, meta nutricional ativa (`MacroRing`), resumo da evolução de peso e atalhos rápidos. |
| **Calculadora Metabólica e Personalização de Macros** | `/calculadora` | Cálculo de TMB (Mifflin-St Jeor), TDEE, sugestão configurável de hidratação, recomendações determinísticas por objetivo e aba **Personalizar metas** (porcentagens, gramas livres ou gramas com caloria fixa) com coerência Atwater (`v1.4.0`). |
| **Alimentos (TACO, TBCA/USP e Personalizados)** | `/alimentos` | Consulta aos 597 alimentos oficiais da TACO (4ª ed.), aos 2.389 alimentos cotidianos e preparados da **TBCA/USP (7.2)** e gestão da aba **Meus alimentos** para cadastro, edição e exclusão de itens personalizados por 100 g ou por porção. |
| **Rastreador de Calorias e Refeições Salvas** | `/rastreador` | Registro alimentar diário por data (4 refeições padrão + personalizadas criáveis inline durante a seleção), busca unificada (TACO, TBCA/USP e personalizados com abas de origem, contagem real e paginação), proteção contra registro silencioso de `0 kcal`, edição inline de gramas, saldo restante/excedente e **Refeições salvas**. |
| **Hábitos Diários** | `/habitos` | Registro e consulta por data de consumo de água (com referência configurável), horas de sono e passos, além de histórico recente clicável. |
| **Evolução Corporal e Relatórios Nutricionais** | `/evolucao` | Aba **Peso corporal** (medições por data com notas opcionais, peso inicial/meta, gráfico SVG e média móvel de 7 dias — `v1.1.0`) e aba **Relatórios nutricionais** (resumos semanais e mensais, médias comparadas às metas, gráfico histórico SVG e heurística transparente de qualidade do registro — `v1.5.0`). |
| **Configurações de Conta** | `/configuracoes` | Edição de nome e e-mail, alteração de senha (gerando novo salt), consulta ao modo de sessão ativa, logout e exclusão completa em cascata. |

---

## 3. Principais Fluxos de Utilização

1. **Primeiro acesso e sessão:** o usuário cria uma conta local em `/cadastro` (aceitando os Termos de Uso e escolhendo se deseja manter a sessão ativa entre reinicializações do navegador) e é direcionado ao `/dashboard`.
2. **Definição e personalização de metas nutricionais:** em `/calculadora`, informa sexo biológico, idade, peso, altura, nível de atividade física e objetivo. O sistema calcula TMB e TDEE, apresenta cenários recomendados com explicações transparentes e permite ativar uma recomendação automática ou personalizar calorias e macronutrientes (em `%`, em gramas livres ou em gramas preservando uma meta calórica fixa) com restauração rápida da recomendação original.
3. **Consulta e cadastro de alimentos:** em `/alimentos`, o usuário pesquisa qualquer item da Tabela TACO (sem necessidade de acentos), diferencia preparos (ex.: *cru* vs. *cozido* vs. *grelhado*), simula valores nutricionais em gramas e gerencia seus próprios itens na aba **Meus alimentos** (por 100 g ou por porção) sem alterar os registros oficiais.
4. **Registro alimentar diário e modelos reutilizáveis:** em `/rastreador`, seleciona a data desejada, adiciona alimentos da TACO ou personalizados às refeições (filtrando por origem e usando atalho de porção quando cadastrado), salva combinações frequentes como **Refeições salvas** (ou aplica modelos salvos com multiplicador de porção em um clique), ajusta gramagens diretamente na lista e acompanha quanto já consumiu frente às metas do plano ativo.
5. **Acompanhamento de hábitos, peso e relatórios históricos:** em `/habitos` (ou nos controles rápidos do `/dashboard`), registra água, sono e passos por data; em `/evolucao`, registra medições de peso com média móvel de 7 dias e consulta resumos semanais/mensais na aba **Relatórios nutricionais** comparando médias de calorias e macronutrientes frente às metas com tratamento transparente de dias sem registros ou potencialmente parciais.
6. **Gestão da conta e isolamento:** vários usuários podem utilizar o mesmo navegador mantendo dados completamente separados por conta; a exclusão da conta em `/configuracoes` remove todos os registros vinculados àquele usuário sem afetar outras contas.

---

## 4. Regras e Critérios dos Cálculos Nutricionais

Todos os cálculos do Nutryon são determinísticos, auditáveis e documentados em detalhes em [docs/regras-nutricionais.md](./regras-nutricionais.md):

- **TMB:** Equação de Mifflin-St Jeor (1990).
- **TDEE:** TMB multiplicada por fator de atividade física (`1.2` a `1.9`).
- **Macronutrientes:** Sistema Atwater (`4 kcal/g` proteína e carboidrato; `9 kcal/g` gordura), com pisos calóricos de segurança (`1.200 kcal` feminino / `1.500 kcal` masculino), teto de proteína (`35%`) e proteção contra carboidratos insuficientes (`>= 50 g`).
- **Hidratação:** estimativa inicial de `35 ml/kg` tratada estritamente como **sugestão configurável**, nunca como prescrição médica ou nutricional.
- **Tabela TACO (4ª edição — NEPA/UNICAMP):** valores base por 100 g da porção comestível, preservando `'Tr'` (*Traços*) e `null` (*"—"*) sem inventar dados ausentes.

---

## 5. Decisões Importantes de Produto

- **Sem Inteligência Artificial na série `1.x`:** evita respostas imprevisíveis, custos externos e dependência de APIs, priorizando precisão numérica e transparência.
- **Arquitetura local preparada para evolução:** toda persistência passa por contratos assíncronos (`Promise<T>`) em `src/persistence/contracts/`, permitindo migrar futuramente do navegador (`IndexedDB`) para uma API + banco SQL sem reescrever domínio nem interface (detalhes em [docs/arquitetura.md](./arquitetura.md)).
- **Visual limpo e leve:** preservação da identidade escura Slate + Esmeralda, cores semânticas padronizadas de macronutrientes e componentes leves sem bibliotecas pesadas desnecessárias.
- **Evolução incremental orientada ao uso real:** novas funcionalidades seguem o [ROADMAP.md](../ROADMAP.md) com SemVer estrito e validação completa a cada versão.

---

## 6. Limitações Conhecidas (v1.0.0)

- **Armazenamento restrito ao navegador/dispositivo:** os dados ficam salvos localmente no IndexedDB e LocalStorage/SessionStorage do navegador utilizado; não há sincronização automática entre dispositivos nem backup em nuvem nesta versão.
- **Limpeza de dados do navegador:** apagar os dados do site nas configurações do navegador remove permanentemente os registros locais.
- **Autenticação local de prototipagem:** embora utilize derivação PBKDF2-HMAC-SHA256 com salt individual, a autenticação local **não oferece segurança equivalente à autenticação em servidor de produção** (detalhes em [docs/autenticacao-local.md](./autenticacao-local.md)).
- **Caráter informativo e educacional:** o Nutryon não realiza diagnóstico clínico nem substitui acompanhamento individualizado por nutricionista ou médico.
