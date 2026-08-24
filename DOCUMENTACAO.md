# 🏛️ Documentação de Arquitetura & Especificação Técnica — KipsonFlow

<div align="center">

![Versão](https://img.shields.io/badge/Versão-2.0.0-blue?style=flat-square)
![Stack](https://img.shields.io/badge/Stack-Vanilla%20JS%20%7C%20Tailwind%20v4%20%7C%20Firestore-emerald?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-Pronto%20para%20Produção-purple?style=flat-square)

</div>

---

## 📑 Índice Técnico

1. [Visão Geral da Arquitetura](#1-visão-geral-da-arquitetura)
2. [Padrões de Projeto & Gerenciamento de Estado](#2-padrões-de-projeto--gerenciamento-de-estado)
3. [Modelo de Dados & Esquema do Cloud Firestore](#3-modelo-de-dados--esquema-do-cloud-firestore)
4. [Mecanismo Offline-First & Sincronização](#4-mecanismo-offline-first--sincronização)
5. [Especificação dos Módulos Funcionais](#5-especificação-dos-módulos-funcionais)
   - [5.1 Gestão de Despesas & Motor de Parcelamento](#51-gestão-de-despesas--motor-de-parcelamento)
   - [5.2 Módulo de Rendas & Calculadora Salarial CLT/PJ](#52-módulo-de-rendas--calculadora-salarial-cltpj)
   - [5.3 Ciclo de Cartões de Crédito & Faturas](#53-ciclo-de-cartões-de-crédito--faturas)
   - [5.4 Gestão de Contas Bancárias & Carteira em Espécie](#54-gestão-de-contas-bancárias--carteira-em-espécie)
   - [5.5 Pastas de Projetos & Orçamentos](#55-pastas-de-projetos--orçamentos)
   - [5.6 Emissor de Relatórios Executivos (PDF & CSV)](#56-emissor-de-relatórios-executivos-pdf--csv)
6. [Modo Demonstração & Isolamento de Dados](#6-modo-demonstração--isolamento-de-dados)
7. [Segurança & Regras de Acesso no Firestore](#7-segurança--regras-de-acesso-no-firestore)
8. [PWA (Progressive Web App) & Service Worker](#8-pwa-progressive-web-app--service-worker)
9. [Guia de Manutenção e Extensão do Código](#9-guia-de-manutenção-e-extensão-do-código)

---

## 1. Visão Geral da Arquitetura

O **KipsonFlow** foi projetado seguindo uma abordagem de alto desempenho com **Vanilla JavaScript modular (ES6+)** e **Tailwind CSS v4**. A aplicação não depende de frameworks pesados no cliente, garantindo inicialização ultrarrápida, uso mínimo de memória e ciclo de vida transparente.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CAMADA DE INTERFACE (UI)                        │
│   Navbar │ Dashboard │ Despesas │ Rendas │ Cartões │ Bancos │ Relat.  │
└────────────────────────────────────▲───────────────────────────────────┘
                                     │ Eventos & Renderização
┌────────────────────────────────────▼───────────────────────────────────┐
│                 GERENCIADOR DE ESTADO GLOBAL (state.js)                │
│    Publish/Subscribe Pattern │ Estado Reativo │ Roteador de Views     │
└────────────────────────────────────▲───────────────────────────────────┘
                                     │ Operações CRUD & Sincronização
┌────────────────────────────────────▼───────────────────────────────────┐
│               SERVIÇO DE SINCRONIZAÇÃO (services/firebase.js)          │
│   Fila Offline (Pending Queue) │ LocalStorage │ Listeners onSnapshot    │
└────────────────────────────────────▲───────────────────────────────────┘
                                     │ HTTPS / WebSocket (SDK v11+)
┌────────────────────────────────────▼───────────────────────────────────┐
│                     BACKEND & STORAGE NA NUVEM                         │
│       Firebase Auth (E-mail/Google) │ Cloud Firestore (Multi-tenant)    │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Padrões de Projeto & Gerenciamento de Estado

### 2.1 State Pattern & Event-Driven Architecture (`src/state.js`)
A aplicação utiliza um singleton centralizado com padrão **Observer / Pub-Sub** (`subscribe` e `notify`).

- **Estado Imutável no Nível Superior**: Dados de despesas, cartões, rendas, contas e categorias são centralizados em `state`.
- **Desacoplamento de Componentes**: A alteração de um lançamento dispara eventos como `expenses_changed`, `banks_changed` ou `sync_status_changed`, notificando apenas as visualizações ativas.

### 2.2 Roteador SPA em JavaScript Puro (`src/main.js`)
O roteamento é puramente client-side, gerenciado via `state.currentView` (`dashboard`, `expenses`, `incomes`, `cards`, `banks`, `folders`, `reports`). A alternância entre telas destrói os listeners antigos e inicializa a view correspondente de forma limpa, evitando vazamento de memória (*memory leaks*).

---

## 3. Modelo de Dados & Esquema do Cloud Firestore

Os dados de cada usuário residem em documentos individuais organizados sob o caminho hierárquico isolado:
`/users/{userId}/`

### 3.1 Documento de Despesas (`/users/{userId}/expenses/{expenseId}`)
```typescript
interface Expense {
  id: string;                     // Identificador único (UUID ou Firestore Doc ID)
  description: string;            // Descrição da despesa (ex: "Supermercado")
  amount: number;                 // Valor numérico em Reais (ex: 250.50)
  date: string;                   // Data do lançamento (ISO: "AAAA-MM-DD")
  category: string;               // Nome da categoria vinculada
  paymentMethod: string;          // "credit_card" | "bank_account" | "cash" | "pix" | "other"
  status: "paid" | "pending" | "scheduled"; // Status de pagamento
  cardId?: string | null;         // ID do cartão de crédito vinculado (quando aplicável)
  bankId?: string | null;         // ID da conta bancária de débito (quando aplicável)
  folderId?: string | null;       // ID da pasta/projeto vinculado
  type: "single" | "installment" | "recurring"; // Tipo de despesa
  installmentNumber?: number;     // Parcela atual (ex: 1)
  installmentTotal?: number;      // Total de parcelas (ex: 12)
  installmentId?: string;         // Identificador do grupo de parcelas
  isRecurring?: boolean;          // Flag de recorrência mensal
  notes?: string;                 // Observações adicionais
  deletedAt?: number | null;      // Timestamp para controle de lixeira/soft delete
  createdAt: number;              // Timestamp de criação
  updatedAt: number;              // Timestamp da última modificação
}
```

### 3.2 Documento de Rendas (`/users/{userId}/incomes/{incomeId}`)
```typescript
interface Income {
  id: string;
  name: string;                   // Nome da renda (ex: "Salário Principal")
  type: "clt" | "pj" | "other";   // Regime de contratação
  grossAmount: number;            // Valor bruto mensal
  netAmount: number;              // Valor líquido calculado
  dayOfMonth: number;             // Dia do recebimento no mês
  destinationType: "single" | "split"; // Destino único ou dividido
  bankId?: string | null;         // Conta única de destino
  splitDestinations?: Array<{     // Divisão em múltiplas contas
    bankId: string;
    amount: number;
    description: string;
  }>;
  cltDetails?: {                  // Detalhamento de deduções CLT
    inss: number;
    irrf: number;
    benefits: number;
    otherDeductions: number;
  };
  pjDetails?: {                   // Detalhamento empresarial PJ
    taxRate: number;
    taxAmount: number;
    proLabore: number;
    expenses: number;
    profitDistribution: number;
  };
  creditedMonths?: string[];      // Array de competências creditadas (ex: ["2026-08"])
  createdAt: number;
  updatedAt: number;
}
```

### 3.3 Documento de Cartões (`/users/{userId}/cards/{cardId}`)
```typescript
interface CreditCard {
  id: string;
  name: string;                   // Nome do cartão (ex: "Nubank Ultravioleta")
  brand: string;                  // "mastercard" | "visa" | "elo" | "amex" | "other"
  limit: number;                  // Limite de crédito total (ex: 15000.00)
  closingDay: number;             // Dia de fechamento da fatura (ex: 25)
  dueDay: number;                 // Dia de vencimento da fatura (ex: 5)
  color: string;                  // Cor hexadecimal ou classe CSS para a interface
  createdAt: number;
  updatedAt: number;
}
```

### 3.4 Documento de Bancos & Carteira (`/users/{userId}/banks/{bankId}`)
```typescript
interface BankAccount {
  id: string;
  name: string;                   // Nome da conta (ex: "Itaú Personnalité", "Carteira")
  type: "checking" | "digital" | "salary" | "savings" | "investment" | "cash";
  initialBalance: number;         // Saldo inicial configurado
  currentBalance: number;         // Saldo atual consolidado
  color: string;                  // Cor do cartão do banco
  isCashWallet?: boolean;         // Flag que identifica a carteira de dinheiro físico
  createdAt: number;
  updatedAt: number;
}
```

---

## 4. Mecanismo Offline-First & Sincronização

O KipsonFlow foi construído para suportar desconexões de rede sem interrupção de uso.

```
       [ Operação do Usuário (Criar / Editar / Excluir) ]
                              │
                              ▼
        [ 1. Salva Imediatamente no LocalStorage ]
        [ 2. Atualiza a UI Instantaneamente (0ms latency) ]
                              │
                    ┌─────────┴─────────┐
                    ▼                   ▼
            [ Está Conectado? ]    [ Está Offline? ]
                    │                   │
            SIM     │                   │ NÃO
                    ▼                   ▼
         [ Grava no Firestore ]    [ Adiciona na Fila Pendente ]
                    │              [ (`enqueueOperation`) ]
                    │                   │
                    │                   ▼
                    │             [ Aguarda Evento 'online' ]
                    │                   │
                    └─────────┬─────────┘
                              ▼
                  [ Processa Fila Pendente ]
                  [ Dispara `sync_status_changed` ]
```

### 4.1 Fila de Operações (`enqueueOperation` e `processPendingQueue`)
Quando o usuário executa uma ação sem conexão ativa:
1. A operação é registrada na fila local `pending_queue_{userId}`.
2. Ao detectar o retorno da rede (`window.addEventListener('online')`), o serviço dispara `processPendingQueue(userId)`.
3. As operações são executadas de forma sequencial com controle de retentativa e idempotência.

### 4.2 Estados de Sincronização Padronizados
O status é monitorado por um observable que alimenta a Navbar e o Modal de Sincronização:
- 🟢 **Online / Sincronizado**: Fila vazia, conexão ativa e sincronização confirmada.
- 🟠 **Offline / Aguardando conexão**: Operações pendentes ou ausência de sinal de internet.
- 🔄 **Sincronizando...**: Operações sendo despachadas para o Firestore.
- 🔴 **Erro de sincronização**: Falha na comunicação tratada de forma não-bloqueante.

---

## 5. Especificação dos Módulos Funcionais

### 5.1 Gestão de Despesas & Motor de Parcelamento
- **Algoritmo de Parcelamento**: Ao registrar uma compra de $V$ reais em $N$ parcelas na data $D$, o sistema cria $N$ registros distintos vinculados por um `installmentId`. Cada parcela subsequente $i$ ($1 \le i \le N$) recebe a data $D + (i - 1) \text{ meses}$, tratando automaticamente o ajuste de virada de ano e quantidade de dias no mês.
- **Lixeira com Soft Delete**: Itens excluídos recebem a flag `deletedAt: Date.now()`. Permanecem visíveis na aba *Lixeira* para restauração até a exclusão permanente.

### 5.2 Módulo de Rendas & Calculadora Salarial CLT/PJ
- **Simulador CLT**: Aplicação das alíquotas progressivas oficiais do INSS e dedução do IRRF com base na tabela por faixas, apurando o valor líquido.
- **Simulador PJ**: Abatimento da alíquota do Simples Nacional sobre a nota fiscal, cálculo do pró-labore com INSS obrigatório e destinação de lucros isentos.
- **Controle de Duplicidade no Crédito Bancário**: O sistema armazena a competência (`AAAA-MM`) no array `creditedMonths` da renda para impedir que o usuário credite acidentalmente o mesmo salário duas vezes no mesmo mês.

### 5.3 Ciclo de Cartões de Crédito & Faturas
- **Melhor Dia de Compra**: Calculado como `(closingDay % diasNoMes) + 1`.
- **Baixa Atômica de Fatura**: Ao pagar a fatura de um cartão:
  1. Cria uma transação de débito na conta bancária escolhida.
  2. Atualiza o saldo da conta bancária.
  3. Atualiza o status de todas as despesas daquela fatura para `"paid"`.
  4. Mantém o histórico sem duplicar as despesas individuais no cálculo do balanço global.

### 5.4 Gestão de Contas Bancárias & Carteira em Espécie
- **Operação de Saque**: Débito automático na conta de origem e crédito correspondente na conta do tipo `cash` (Carteira).
- **Pagamento em Dinheiro**: O valor é baixado diretamente do saldo físico da carteira.
- **Transferência Interbancária**: Operação atômica que debita a conta $A$ e credita a conta $B$.

### 5.5 Pastas de Projetos & Orçamentos
- Permite segregar centros de custo (ex: "Reforma", "Viagem").
- Cada pasta possui um `budgetLimit` (teto orçamentário). O sistema calcula dinamicamente a soma das despesas vinculadas e exibe a porcentagem consumida com alerta visual ao ultrapassar 80% e 100%.

### 5.6 Emissor de Relatórios Executivos (PDF & CSV)
- **PDF Nativo via `jspdf` e `jspdf-autotable`**: Geração instantânea sem necessidade de chamadas ao servidor. Contém layout corporativo, logotipo, indicadores de resumo financeiro e tabela zebrada de lançamentos com formatação monetária em padrão brasileiro (`R$`).
- **CSV Formatado**: Arquivo estruturado com delimitador padrão, compatível com Microsoft Excel, LibreOffice Calc e Google Planilhas.

---

## 6. Modo Demonstração & Isolamento de Dados

O módulo `src/services/demoMode.js` permite testar o KipsonFlow sem realizar cadastro.
- **Garantia de Não-Interferência**: Usuários demo possuem UIDs que iniciam com `demo-` ou `isDemoActive() === true`.
- **Zero-Writes no Firestore**: Todas as chamadas ao Firestore verificam `isDemoUserId(userId)` e interceptam as gravações, redirecionando o fluxo exclusivamente para o `localStorage`.

---

## 7. Segurança & Regras de Acesso no Firestore

As regras de segurança (`firestore.rules`) garantem isolamento completo entre usuários:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Regra Global: Acesso estrito por UID autenticado
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Nega acesso a qualquer outro caminho raiz não mapeado
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

---

## 8. PWA (Progressive Web App) & Service Worker

O KipsonFlow está configurado como uma **Progressive Web App (PWA)**:
- **Manifesto (`public/manifest.json`)**: Permite a instalação como aplicativo nativo em smartphones Android/iOS e computadores Windows/Mac/Linux.
- **Service Worker (`public/sw.js`)**: Cache estratégico de assets (HTML, CSS, JS, ícones) para carregamento instantâneo mesmo sem conectividade.

---

## 9. Guia de Manutenção e Extensão do Código

### Adicionando uma Nova View
1. Crie o arquivo de visualização em `/src/ui/novaView.js`.
2. Exporte a função de renderização `renderNovaView(container)`.
3. Adicione o identificador no roteador de `/src/main.js` dentro da função `renderCurrentView()`.
4. Adicione o item correspondente na barra de navegação `/src/ui/navbar.js`.

### Adicionando uma Nova Operação no Firestore
1. Adicione a função CRUD correspondente em `/src/services/firebase.js`.
2. Certifique-se de incluir a verificação de modo demo:
```javascript
if (isDemoUserId(userId) || isDemoActive()) {
  // Executar apenas no armazenamento local e disparar callback
  return;
}
```
3. Registre a fila offline através de `enqueueOperation(userId, { type: 'NOVA_OPERACAO', payload })`.

---

<div align="center">
  <sub>Documentação Técnica Oficial do KipsonFlow — Atualizada para a versão 2.0</sub>
</div>
