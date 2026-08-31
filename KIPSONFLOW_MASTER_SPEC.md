# ESPECIFICAÇÃO TÉCNICA MESTRE — KIPSONFLOW

> **Versão da Especificação:** 2.0.0  
> **Status:** MESTRE DEFINITIVO  
> **Última Revisão:** 2026-08-30

---

## 1. INTRODUÇÃO E ESCOPO DO SISTEMA

O **KipsonFlow** é uma plataforma progressiva de gestão financeira pessoal e empresarial leve, focada em alta performance, usabilidade móvel e desktop, persistência offline-first com sincronização assíncrona para Cloud Firestore, separação inteligente de gastos pessoais vs. terceiros, conciliação de faturas de cartão de crédito e diagnósticos analíticos potencializados por Inteligência Artificial (Google Gemini).

---

## 2. ARQUITETURA E STACK TECNOLÓGICO

### 2.1. Camada de Frontend
- **Linguagem & Runtime:** Vanilla JavaScript moderno (ECMAScript 2023+ / ES Modules), rodando nativamente no navegador com suporte a PWA (Progressive Web App).
- **Estilização & Design System:** Tailwind CSS v4 com variáveis customizadas para dark/light mode e micro-interações fluidas.
- **Visualização de Dados:** Chart.js 4.5 para gráficos interativos (Rosca, Linhas, Barras Duplas).
- **Exportação de Documentos:** `jspdf` e `jspdf-autotable` para geração de relatórios em PDF de padrão executivo.
- **Bundler & Dev Server:** Vite 6.2 com plugins de otimização de bundle e code-splitting.

### 2.2. Camada de Backend & Serverless
- **Ambiente Local / Node:** Servidor Express em TypeScript (`server.ts`) compilado via `esbuild`.
- **Ambiente de Produção (Serverless):** Netlify Serverless Functions (`netlify/functions/ai-analyze.js` e `netlify/functions/ai-usage.js`).
- **Segurança & Validação:** Firebase Admin SDK (`firebase-admin`) para decodificação e validação de tokens JWT emitidos pelo Firebase Auth.
- **Motor de IA:** SDK oficial `@google/genai` utilizando o modelo `gemini-3.6-flash`.

### 2.3. Camada de Banco de Dados & Autenticação
- **Provedor:** Firebase Authentication & Cloud Firestore (SDK v12).
- **Project ID:** `aulafirebase-f53ad`
- **Database ID Customizado:** `ai-studio-gestofinanceirad-cfa9871d-7ac9-4c5e-a284-14ac8a4bc244`

---

## 3. MODELAGEM DE DADOS E CONTRATOS DO FIRESTORE

Todas as entidades são modeladas como subcoleções sob o caminho do usuário `/users/{userId}/`:

```
/users/{userId}
   ├── /expenses/{expenseId}
   ├── /cards/{cardId}
   ├── /cardInvoices/{invoiceId}
   ├── /banks/{bankId}
   ├── /bankTransactions/{txId}
   ├── /incomes/{incomeId}
   ├── /categories/{categoryId}
   ├── /persons/{personId}
   └── /ai_usage/daily
```

---

### 3.1. Esquema da Entidade `Expense` (`/users/{userId}/expenses/{expenseId}`)

```typescript
interface Expense {
  id: string;                      // Identificador único (ex: "exp_1710000000000_abc123")
  description: string;             // Descrição do gasto (obrigatório)
  amount: number;                  // Valor nominal em BRL (positivo)
  date: string;                    // Data de competência/vencimento (YYYY-MM-DD)
  category: string;                // Nome ou ID da categoria
  status: "Pago" | "Pendente" | "Agendado"; // Status de liquidação
  paymentMethod: "Cartão de crédito" | "Pix" | "Boleto" | "Débito em conta" | "Dinheiro" | "Transferência";
  
  // Classificação do Lançamento
  tipoLancamento: "unica" | "recorrente" | "parcelada";
  isFixed?: boolean;               // Flag para identificação de custo fixo
  
  // Vínculo com Cartão de Crédito
  cardId?: string | null;          // ID do cartão utilizado
  cardName?: string;               // Apelido do cartão desnormalizado
  cardBank?: string;               // Banco emissor do cartão
  invoiceMonth?: string;           // Mês de competência da fatura (YYYY-MM)
  
  // Parâmetros de Recorrência (quando tipoLancamento === "recorrente")
  periodicity?: "Mensal" | "Semanal" | "Quinzenal" | "Anual";
  dueDay?: number;                 // Dia do mês do vencimento (1-31)
  startDate?: string;              // Data de início da recorrência (YYYY-MM-DD)
  endDate?: string | null;         // Data de término (null se indeterminada)
  recurrenceStatus?: "active" | "paused" | "canceled";

  // Parâmetros de Parcelamento (quando tipoLancamento === "parcelada")
  idParcelamento?: string;         // ID do lote compartilhado entre parcelas
  parcelaAtual?: number;           // Índice da parcela (ex: 1)
  numeroParcelas?: number;         // Total de parcelas contratadas (ex: 12)
  valorParcela?: number;           // Valor de cada parcela
  valorTotal?: number;             // Valor consolidado da compra parcelada

  // Segregação Pessoal vs. Terceiros
  personId?: string;               // ID da pessoa responsável ("me" ou "person_*")
  reimbursedAmount?: number;       // Valor já reembolsado por terceiros
  reimbursementStatus?: "pending" | "partial" | "settled"; // Status de quitação do terceiro
  linkedTransferIds?: string[];    // IDs de transações PIX/bancárias vinculadas

  // Metadados
  notes?: string;                  // Observações livres
  createdAt: string;               // ISO 8601 Timestamp
  updatedAt: string;               // ISO 8601 Timestamp
}
```

---

### 3.2. Esquema da Entidade `Card` (`/users/{userId}/cards/{cardId}`)

```typescript
interface Card {
  id: string;                      // Identificador único do cartão
  name: string;                    // Apelido do cartão (ex: "Nubank Ultravioleta")
  bank: string;                    // Instituição emissora (ex: "Nubank", "Itaú")
  brand: string;                   // Bandeira (ex: "Mastercard", "Visa", "Elo")
  type: "Crédito" | "Débito" | "Crédito e Débito";
  limit: number;                   // Limite total de crédito concedido (R$)
  closingDay: number;              // Dia de fechamento da fatura (1-31)
  dueDay: number;                  // Dia de vencimento da fatura (1-31)
  bestDayToBuy?: number;           // Melhor dia de compra (calculado automaticamente)
  color: string;                   // Código Hexadecimal da cor para UI
  last4?: string;                  // Últimos 4 dígitos do cartão (opcional)
  active: boolean;                 // Flag de ativação lógica
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

---

### 3.3. Esquema da Entidade `Bank` (`/users/{userId}/banks/{bankId}`)

```typescript
interface Bank {
  id: string;                      // Identificador único da conta
  name: string;                    // Apelido (ex: "Itaú Conta Corrente", "Carteira Dinheiro")
  bankName: string;                // Nome oficial da instituição financeira
  accountType: "Conta Corrente" | "Conta Poupança" | "Conta Salário" | "Conta Digital" | "Carteira/Dinheiro" | "Outro";
  initialBalance: number;          // Saldo inicial de implantação (R$)
  agency?: string;                 // Agência bancária (opcional)
  accountNumber?: string;          // Número da conta (opcional)
  color: string;                   // Código Hexadecimal da cor
  createdAt: string;
  updatedAt: string;
}
```

---

### 3.4. Esquema da Entidade `BankTransaction` (`/users/{userId}/bankTransactions/{txId}`)

```typescript
interface BankTransaction {
  id: string;
  bankId: string;                  // Conta bancária de débito/crédito
  destinationBankId?: string | null; // Conta de contrapartida em caso de transferência
  type: "INCOME" | "EXPENSE";      // Sentido do fluxo financeiro
  amount: number;                  // Valor monetário em BRL
  date: string;                    // Data de efetivação bancária (YYYY-MM-DD)
  description: string;             // Histórico da operação
  category: string;                // Categoria financeira
  origin: "DESPESA" | "PIX" | "SALARIO" | "FATURA" | "TRANSFERENCIA" | "SAQUE" | "OUTROS";
  referenceId?: string;            // Vínculo relacional com a despesa, salário ou transferência
  linkedExpenseIds?: string[];     // Array de despesas associadas ao pagamento
  personId?: string;               // Pessoa relacionada ao crédito/débito
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

---

### 3.5. Esquema da Entidade `Income` (`/users/{userId}/incomes/{incomeId}`)

```typescript
interface Income {
  id: string;
  name: string;                    // Descrição do ganho (ex: "Salário Empresa X")
  type: "Salário" | "Renda extra" | "Freelance" | "Comissão" | "Outros";
  regime: "CLT" | "PJ" | "Autônomo" | "Outros";
  grossAmount: number;             // Valor bruto pactuado (R$)
  netAmount: number;               // Valor líquido recebido após deduções tributárias
  frequency: "Mensal" | "Semanal" | "Quinzenal" | "Anual" | "Única";
  isRecurring: boolean;
  paymentDay?: number;             // Dia do mês do crédito do salário (1-31)
  startDate: string;
  endDate?: string | null;
  
  // Destinação e Rateio Bancário
  bankDestinationType?: "single" | "split";
  destinationBankId?: string;      // Conta padrão para depósito integral
  splits?: Array<{                 // Divisão de salário entre múltiplas contas
    bankId: string;
    amount: number;
  }>;

  // Detalhamento Tributário CLT (Estimativas 2026)
  cltDetails?: {
    inss: number;
    irrf: number;
    irrfReduction: number;
    thirteenth: number;
    vacationThird: number;
    annualProjection: number;
    dependents: number;
    deductionMethod: "simplified" | "legal";
  };

  // Detalhamento Tributário PJ
  pjDetails?: {
    taxRate: number;
    taxAmount: number;
    costs: number;
    proLabore: number;
    annualNet: number;
  };

  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

---

### 3.6. Esquema de Quotas de IA (`/users/{userId}/ai_usage/daily`)

```typescript
interface AIUsageDaily {
  date: string;                    // Data de referência (YYYY-MM-DD no fuso local)
  financialAnalysisCount: number;  // Contador de análises realizadas no dia
  maxFinancialAnalysis: number;    // Limite diário estipulado (padrão: 2)
  lastUpdated: string;             // ISO 8601 Timestamp
}
```

---

## 4. ARQUITETURA DE GERENCIAMENTO DE ESTADO (`src/state.js`)

O estado global da aplicação é encapsulado em uma instância reativa singleton (`state`), que gerencia:
1. **Coleções Primárias:** `expenses`, `cards`, `cardInvoices`, `banks`, `bankTransactions`, `incomes`, `categories`, `persons`.
2. **Estado de Interface & Roteamento:** `currentView` (`dashboard`, `expenses`, `cards`, `banks`, `incomes`, `folders`, `reports`), `theme` (`light` / `dark`), `dashboardTab`, `isDemo`.
3. **Filtros e Seletores:** Mês de referência, cartões filtrados, responsáveis, intervalos customizados.
4. **Mecanismo de Notificação:** Padrão Pub/Sub baseado em `listeners` cadastrados via `state.subscribe(callback)`. Qualquer mutação atômica no estado dispara a re-renderização precisa das visões ativas.

---

## 5. ESPECIFICAÇÃO DOS ENDPOINTS DA API & SERVERLESS

### 5.1. `POST /api/ai/analyze-finances`
- **Autenticação:** Obrigatória (`Authorization: Bearer <FIREBASE_ID_TOKEN>`).
- **Rate Limit:** Máximo de 2 análises diárias por usuário verificado no Firestore.
- **Payload de Entrada:** Objeto JSON contendo métricas sumarizadas pré-calculadas (Mês corrente, Projeção, Categorias, Limites de Cartões, Liquidez).
- **Processamento:** Invocação do Google Gemini (`gemini-3.6-flash`) com `responseMimeType: "application/json"`.
- **Resposta:** Diagnóstico financeiro estruturado com score de saúde, alertas de liquidez, parecer dos cartões e plano de ação em 3 etapas.

### 5.2. `GET /api/ai/usage`
- **Autenticação:** Obrigatória (`Authorization: Bearer <FIREBASE_ID_TOKEN>`).
- **Resposta:** Objeto com `used` (análises consumidas hoje), `max` (limite diário) e `remaining` (saldo restante).

---

## 6. ESPECIFICAÇÃO DO SISTEMA DE PERSISTÊNCIA OFFLINE-FIRST

```mermaid
sequenceDiagram
    participant User as Usuário / UI
    participant State as Reactive Store
    participant Local as LocalStorage
    participant Queue as Sync Queue
    participant Firestore as Cloud Firestore

    User->>State: Cria / Atualiza Lançamento
    State->>Local: Atualiza Cache Imediato
    State->>Queue: Enfileira Operação (set/update/delete)
    State->>User: Re-renderiza UI Instantaneamente
    
    alt Online & Conectado
        Queue->>Firestore: Executa Batch / Transação
        Firestore-->>Queue: Confirmação de Gravação
        Queue->>Queue: Remove Item da Fila Pendente
    else Offline / Sem Conexão
        Queue->>Queue: Retém Operação no LocalStorage
        Note over Queue: Aguarda evento de reconexão ou loop de 30s
    end
```

---

## 7. ESPECIFICAÇÃO DE SERVICE WORKER & PWA

- **Arquivo:** `/public/sw.js`
- **Estratégia de Cache:**
  - Recursos Estáticos (HTML, CSS, JS, Fontes, Ícones): *Stale-While-Revalidate* com atualização em segundo plano.
  - Rotas de API e Firebase (`firestore.googleapis.com`, `identitytoolkit.googleapis.com`, `/api/ai/*`): *Network-Only* (sem cache estático para evitar stale data em transações bancárias e de segurança).
- **Manifest:** Suporte a instalação como App autônomo (Standalone PWA) no Android, iOS e Desktop.
