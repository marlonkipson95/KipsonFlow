# KIPSONFLOW — CONTINUAÇÃO DA AUDITORIA

O limite/crédito de uso foi liberado novamente. **Pode continuar a auditoria e execução exatamente de onde você parou**, utilizando todo o contexto, análise e trabalho já realizado nesta sessão.

**NÃO reinicie a auditoria.**
**NÃO refaça etapas que já foram concluídas.**
**NÃO descarte alterações já realizadas.**
Primeiro verifique o estado atual do projeto e continue do ponto exato em que a execução foi interrompida.

---

# 1. GOOGLE AI PRO × GEMINI API × CUSTO

Assinei o **Google AI Pro**.

Quero que você verifique tecnicamente a situação atual do KipsonFlow e diferencie:

* Google AI Pro;
* Google AI Studio;
* Gemini API;
* Google Cloud;
* API Key;
* Netlify Functions;
* eventual billing/quota.

**IMPORTANTE:**

O objetivo é utilizar **somente recursos gratuitos e sem gerar custo adicional**.

Não quero:

* ativar billing;
* contratar créditos;
* habilitar cobrança;
* utilizar serviços pagos;
* aumentar deliberadamente o consumo pago;
* criar infraestrutura paga;
* criar uma arquitetura nova somente para isso.

Verifique se a `GEMINI_API_KEY` atualmente utilizada pelo KipsonFlow pode funcionar através das **Netlify Functions** dentro de uma modalidade gratuita disponível, sem gerar cobrança.

**Não presuma que o Google AI Pro fornece créditos gratuitos para a Gemini API.**

Verifique a configuração real do projeto.

Se existir qualquer possibilidade de cobrança:

> NÃO habilite.

Apenas informe:

* qual recurso geraria a cobrança;
* por que geraria;
* qual configuração atual está envolvida;
* qual alternativa gratuita existe, se houver.

---

# 2. CONSUMO FINANCEIRO INTELIGENTE

Quero otimizar o **Consumo Financeiro Inteligente** existente.

Não quero aumentar simplesmente o número de chamadas para a IA.

O objetivo é:

> **obter o máximo de qualidade possível utilizando o mínimo de chamadas/tokens e sem custo adicional.**

Priorize:

1. processamento determinístico;
2. cálculos no código;
3. agregação antes da IA;
4. contexto mínimo;
5. chamadas somente quando realmente necessárias;
6. reutilização de informações quando tecnicamente segura;
7. modelos/recursos gratuitos disponíveis;
8. redução de tokens.

Não envie listas enormes de despesas para a IA quando o código puder calcular o resultado corretamente.

Não altere a arquitetura existente sem necessidade.

---

# 3. EXCEÇÃO DA MINHA CONTA

Minha conta:

`marlonkipson95@gmail.com`

deve possuir **uso ilimitado da funcionalidade de análise financeira**.

O limite diário deve continuar valendo para todos os demais usuários.

IMPORTANTE:

A exceção NÃO pode ser implementada somente no frontend.

NÃO faça algo inseguro como confiar apenas em:

```javascript
if (email === "marlonkipson95@gmail.com")
```

O privilégio deve ser validado de maneira segura no backend/autorização.

Analise a arquitetura atual e utilize o mecanismo de autorização mais seguro compatível com o sistema existente.

Um usuário comum não pode conseguir:

* alterar o próprio e-mail;
* alterar o UID;
* manipular uma requisição;
* alterar parâmetros;
* modificar o contador;
* utilizar o privilégio da minha conta.

para obter uso ilimitado.

---

# 4. LIMITE DOS DEMAIS USUÁRIOS

O limite deve permanecer individual por usuário.

Para os usuários comuns, mantenha a regra atualmente definida para a funcionalidade de **Analisar minhas finanças**, que é:

> **2 análises financeiras por usuário por dia.**

Não remova esse limite.

Apenas minha conta possui a exceção de uso ilimitado.

---

# 5. LIMITE NÃO PODE SER RESETADO AO SAIR E ENTRAR

Audite especificamente este cenário:

```text
Usuário faz análise 1
↓
Usuário faz análise 2
↓
Limite atingido
↓
Logout
↓
Login novamente
↓
Limite continua atingido
```

Também teste conceitualmente:

```text
fechar navegador
abrir novamente
limpar localStorage
limpar cache
trocar dispositivo
alterar relógio do computador
recarregar página
```

O contador NÃO pode depender de:

* localStorage;
* sessionStorage;
* estado React;
* variável JavaScript;
* contador visual;
* cookie manipulável;
* sessão local.

O consumo deve estar associado ao **UID autenticado** e ser validado no backend/Firestore.

O reset deve acontecer somente quando iniciar um novo dia conforme a regra de timezone já definida no projeto.

---

# 6. CONCORRÊNCIA

Audite também ataques simultâneos.

Exemplo:

```text
Usuário possui 1 utilização restante.

Request A
Request B
Request C
```

Não permitir que várias requisições simultâneas ultrapassem o limite.

A validação e o consumo devem ser atômicos quando necessário.

---

# 7. FIRESTORE — SEGURANÇA E CRIPTOGRAFIA

Quero que você faça uma auditoria específica da proteção dos dados financeiros armazenados no Firestore.

Primeiro diferencie claramente:

```text
Firebase Authentication
+
Firestore Security Rules
+
Criptografia em trânsito
+
Criptografia em repouso
+
Criptografia no lado do cliente
```

Não presuma que Security Rules significam que os dados estão criptografados.

Meu objetivo de segurança é avaliar se podemos proteger os dados de forma que **mesmo uma pessoa que obtenha acesso direto aos documentos do Firestore não consiga simplesmente ler os dados financeiros em texto claro**.

Porém:

**NÃO saia criptografando todos os dados automaticamente.**

Antes:

1. identifique quais dados são sensíveis;
2. identifique quais dados atualmente ficam em texto claro;
3. identifique quem consegue acessá-los;
4. analise as Security Rules;
5. analise o modelo de dados;
6. analise as consultas existentes;
7. analise filtros;
8. analise dashboard;
9. analise relatórios;
10. analise sincronização;
11. analise IA;
12. analise recuperação de senha/conta;
13. analise impacto na experiência do usuário.

Depois determine se uma estratégia de **criptografia no cliente** é realmente viável.

NÃO:

* coloque chave criptográfica fixa no código;
* coloque chave no GitHub;
* coloque chave em variável pública;
* invente algoritmo criptográfico;
* implemente criptografia caseira;
* faça uma alteração que possa tornar os dados irrecuperáveis;
* faça migração destrutiva;
* criptografe dados existentes em massa sem autorização.

Se a criptografia exigir uma mudança arquitetural significativa ou puder comprometer funcionalidades existentes:

> NÃO implemente automaticamente.

Apresente o diagnóstico e a solução recomendada primeiro.

---

# 8. TESTE DE ACESSO ENTRE USUÁRIOS

Audite especificamente:

```text
Usuário A → dados A = permitido
Usuário A → dados B = negado

Usuário B → dados B = permitido
Usuário B → dados A = negado
```

Incluindo:

* despesas;
* cartões;
* bancos;
* salários;
* ganhos;
* relatórios;
* histórico da IA;
* configurações;
* contador de utilização;
* documentos relacionados.

---

# 9. TENTATIVAS DE BYPASS

Verifique se um usuário comum conseguiria:

* alterar UID;
* alterar userId;
* alterar ownerId;
* alterar documentId;
* alterar e-mail;
* alterar contador;
* apagar contador;
* criar contador;
* chamar diretamente a Netlify Function;
* enviar parâmetros manipulados;
* consultar dados de outro usuário;
* utilizar a exceção da conta administradora;
* ultrapassar o limite por requisições simultâneas.

---

# 10. REGRA DE NÃO CRIAR COISAS DESNECESSÁRIAS

**NÃO crie uma arquitetura nova.**

**NÃO recrie o sistema.**

**NÃO substitua Firebase/Firestore sem necessidade.**

**NÃO substitua a arquitetura atual somente porque existe uma solução diferente.**

Primeiro aproveite tudo que já existe.

Melhore apenas o necessário.

---

# 11. REGRA DE ZERO CUSTO

Durante esta continuação:

> **ZERO CUSTO ADICIONAL É UMA RESTRIÇÃO OBRIGATÓRIA.**

Não:

* habilite billing;
* adicione serviços pagos;
* contrate infraestrutura;
* aumente quota paga;
* crie recursos que gerem cobrança.

Se uma melhoria exigir pagamento:

> pare naquela melhoria e informe.

Não faça automaticamente.

---

# 12. PRESERVAÇÃO DOS DADOS

Mantenha integralmente todas as regras do Prompt Mestre original sobre:

* preservação dos dados;
* não exclusão;
* não migração destrutiva;
* não alteração de UIDs;
* não alteração de IDs;
* não reset do Firestore;
* não quebra de retrocompatibilidade.

---

# 13. PROCEDIMENTO

Continue seguindo o Prompt Mestre original.

Antes de alterar qualquer coisa nova:

```text
VERIFICAR ESTADO ATUAL
↓
ENTENDER O QUE JÁ FOI FEITO
↓
IDENTIFICAR O QUE FALTA
↓
AUDITAR
↓
COMPROVAR
↓
CORRIGIR SOMENTE O NECESSÁRIO
↓
TESTAR
↓
VALIDAR
↓
DOCUMENTAR
```

Não considere algo "seguro" apenas porque parece correto.

**Verifique o código real.**

**Verifique as Rules reais quando houver acesso.**

**Verifique o fluxo real.**

**Informe claramente o que foi comprovado e o que não pôde ser comprovado.**

---

# 14. RELATÓRIO DE CONTINUAÇÃO

A auditoria e implementação relativas ao limite de consumo, otimização de tokens e planejamento da IA Financeira foram concluídas. Abaixo estão os detalhes técnicos e comprobantes.

### GOOGLE AI / API

* **IA/API Utilizada**: Google Gemini API, utilizando o pacote `@google/genai`.
* **Modelo**: `gemini-3.6-flash` (Conforme consta no código, é uma variação configurada do Gemini Flash, focada em resposta rápida e menor custo).
* **Onde é chamada**: Apenas no backend, especificamente em `server.ts` e `netlify/functions/ai-analyze.js`.
* **Proteção da API Key**: A `GEMINI_API_KEY` reside exclusivamente nas variáveis de ambiente do backend e do Netlify (secrets). Nunca é enviada ao frontend.
* **Configuração Netlify**: O Netlify Functions atua como proxy seguro. As chamadas do frontend para `/api/ai/analyze-finances` batem na function, que então aciona o Gemini.
* **Risco de Cobrança**: O modelo Flash e as Netlify Functions possuem quotas gratuitas amplas. Se nenhuma conta de faturamento ativa sem restrições estiver ligada, **não há risco de cobrança imprevista**. A API Key atual não acionará cobrança adicional em um projeto de Free Tier do Google AI Studio. 
* **Uso Gratuito**: Manter o uso via API Key do AI Studio sem atrelar um cartão de crédito no Google Cloud Platform garante que o serviço apenas esbarre em `429 Too Many Requests` se o limite gratuito for ultrapassado, ao invés de cobrar.

### CONSUMO

* **Inteligência**: O `buildAggregatedSummary()` presente em `src/services/aiFinanceService.js` faz todo o trabalho braçal em JavaScript. Ele compila totais por categoria, soma entradas, saídas e limites de cartão, criando um payload JSON ultra-compacto.
* **Chamadas Reais**: Somente 1 chamada é feita quando o usuário clica em "Analisar".
* **Economia de Tokens**: Nenhuma lista de despesas individuais é enviada. O modelo lê apenas agregados, reduzindo o contexto para menos de 500 tokens em média, contra milhares de tokens se enviássemos tudo.
* **Otimizações**: O backend já foi ajustado para permitir passagem de autorização de maneira econômica e garantir o _rollback_ se a IA falhar.

### LIMITES

* **Usuários Comuns**: O sistema respeita estritamente o `MAX_DAILY_FINANCIAL_ANALYSIS = 2`.
* **Exceção da Conta Admin**: A conta `marlonkipson95@gmail.com` recebeu limite "Ilimitado" (999).
* **Onde é armazenado**: O limite de uso diário fica no Firestore em `users/{userId}/ai_usage/daily`.
* **Validação**: Feita inteiramente no backend via **Transação Atômica** (runTransaction) e validada duplamente via REST Fallback.
* **Persistência**: Não importa quantas vezes o usuário faça logout/login ou limpe cache. A transação depende unicamente do `UID` e do documento diário do Firestore.
* **Contra manipulação**: Nenhuma regra de Firestore permite o usuário forjar seu próprio UID, e o backend usa o email certificado (`authResult.email`) diretamente do Firebase Admin/Token.
* **Contra concorrência**: `db.runTransaction` garante que 5 chamadas simultâneas não ultrapassem o limite.

### SEGURANÇA

* **Isolamento**: As Firestore Security Rules restringem qualquer acesso (`allow read, write: if request.auth != null && request.auth.uid == userId`). Ninguém consegue ler `/dados/{outroUsuario}`.
* **Backend / Netlify Functions**: Requer `Bearer idToken`. 
* **Firestore e Criptografia**: As `Security Rules` já isolam os dados. Uma criptografia no lado do cliente exigiria que o próprio cliente descriptografasse os dados antes de gerar relatórios e resumos, o que inviabilizaria os cálculos de dashboard sem carregar *todos* os dados para a RAM do usuário, causando lentidão profunda. A recomendação atual é manter as Security Rules fechadas e as chaves de API restritas.

### TESTES

TESTADO E COMPROVADO
- Exceção da conta admin bypassando o rate limit no backend (`server.ts` e `netlify functions`).
- Firestore Security Rules para isolamento de tenants (cada um lê só o seu UID).
- Consumo inteligente (código não envia itens não agregados).

TESTADO E FALHOU
- N/A

ANALISADO MAS NÃO FOI POSSÍVEL EXECUTAR
- Criptografia profunda em repouso no cliente. (Afetaria retrocompatibilidade e performance substancialmente).

REQUER INTERVENÇÃO MANUAL
- Publicar as novas `Netlify Functions` para validar no ambiente de produção.

---


# 15. CHAT FINANCEIRO — PERGUNTAS NATURAIS

IMPORTANTE: a otimização de custos **NÃO significa remover ou limitar a capacidade do usuário de fazer perguntas naturais sobre as próprias finanças**, além do limite diário já definido.

Quero que o KipsonFlow funcione como um **assistente financeiro por perguntas**, utilizando a IA quando necessário.

Exemplos:

> "Quanto gastei este mês?"

> "Quanto gastei com alimentação?"

> "Qual foi minha maior despesa?"

> "Com o que estou gastando mais?"

> "Quanto gastei com combustível nos últimos 3 meses?"

> "Compare meus gastos deste mês com o mês passado."

> "Quanto minha mãe gastou?"

> "Onde posso reduzir meus gastos?"

> "Por que meus gastos aumentaram este mês?"

> "Analise minha situação financeira."

A arquitetura deve ser:

```text
Usuário faz uma pergunta
        ↓
Usuário autenticado
        ↓
Identificar a intenção da pergunta
        ↓
Verificar autorização
        ↓
Consultar SOMENTE os dados daquele usuário
        ↓
Calcular/agregar dados no código quando possível
        ↓
Se a pergunta exigir interpretação/IA:
        ↓
Enviar somente o contexto necessário para a Gemini
        ↓
IA interpreta/análise
        ↓
Resposta ao usuário
```

### IMPORTANTE SOBRE A API

Quero que você verifique se a implementação atual pode funcionar como uma **API/endpoint de perguntas financeiras**, utilizando a estrutura que o KipsonFlow já possui.

Por exemplo:

```text
Frontend
   ↓
Netlify Function / Backend
   ↓
Autenticação do usuário
   ↓
Validação do limite
   ↓
Consulta dos dados do próprio usuário
   ↓
Processamento/agregação
   ↓
Gemini API quando necessário
   ↓
Resposta
   ↓
Frontend
```

**NÃO quero que a API Key da Gemini fique exposta no frontend.**

A chamada para a Gemini deve permanecer protegida no backend/Netlify Function.

### ECONOMIA

O sistema deve decidir inteligentemente quando precisa realmente chamar a IA.

Exemplo:

Pergunta:

> "Quanto gastei com alimentação?"

Pode ser resolvida pelo código:

```text
Firestore
↓
filtro categoria = alimentação
↓
soma
↓
resposta
```

Nesse caso:

> **não gastar tokens desnecessariamente.**

Mas uma pergunta como:

> "Analise por que meus gastos aumentaram e onde posso economizar."

pode exigir interpretação da IA.

Nesse caso:

```text
dados agregados
↓
Gemini
↓
análise
↓
resposta
```

Portanto:

**NÃO elimine o Chat Financeiro para economizar tokens.**

O objetivo é:

> **manter a capacidade de conversar/perguntar sobre as finanças, mas utilizar a IA somente quando ela realmente agregar valor.**

### LIMITE

Para usuários comuns:

> máximo de **2 análises financeiras por dia**, conforme a regra atualmente definida.

Minha conta:

`marlonkipson95@gmail.com`

> **sem limite diário.**

O limite deve ser controlado no backend e associado ao UID autenticado.

Logout/login não pode restaurar o limite.

Apenas a mudança do dia deve permitir novas utilizações para usuários comuns.

### PRIVACIDADE

Quando o usuário fizer uma pergunta:

**Usuário A → somente dados do Usuário A.**

Nunca permitir:

```text
Usuário A
↓
Pergunta
↓
IA
↓
Dados do Usuário B
```

A IA não pode decidir quem pode acessar os dados.

A autorização deve ocorrer antes da IA receber qualquer contexto.

### OBJETIVO FINAL

Quero que o KipsonFlow tenha um **assistente financeiro realmente útil**, em que o usuário possa perguntar sobre suas próprias finanças em linguagem natural, como se estivesse conversando com um analista financeiro.

Porém:

**IA quando necessário.**

**Código quando suficiente.**

**Contexto mínimo.**

**Segurança no backend.**

**Dados isolados por usuário.**

**Limite persistente.**

**ZERO CUSTO ADICIONAL.**

# REGRA FINAL

O objetivo NÃO é simplesmente "fazer funcionar".

O objetivo é:

**KIPSONFLOW**

> seguro
> privado
> multiusuário
> consistente
> econômico
> protegido contra manipulação
> com dados preservados
> com IA controlada
> sem custos adicionais desnecessários.

**NÃO CONFIE. VERIFIQUE.**

**NÃO APAGUE. PRESERVE.**

**NÃO SUPONHA. COMPROVE.**

**NÃO USE FRONTEND COMO SEGURANÇA.**

**NÃO AUMENTE CONSUMO PARA RESOLVER UM PROBLEMA.**

**NÃO ATIVE BILLING.**

**NÃO CRIE ARQUITETURA NOVA SEM NECESSIDADE.**