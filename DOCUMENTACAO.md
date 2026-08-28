# 🏛️ Documentação de Arquitetura & Especificação Técnica — KipsonFlow

<div align="center">

![Versão](https://img.shields.io/badge/Versão-2.1.0-blue?style=flat-square)
![Stack](https://img.shields.io/badge/Stack-Vanilla%20JS%20%7C%20Tailwind%20v4%20%7C%20Firestore%20%7C%20Gemini-emerald?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-Pronto%20para%20Produção-purple?style=flat-square)

</div>

---

## 📑 Índice Técnico

1. [Visão Geral da Arquitetura](#1-visão-geral-da-arquitetura)
2. [Padrões de Projeto & Gerenciamento de Estado](#2-padrões-de-projeto--gerenciamento-de-estado)
3. [Modelo de Dados & Esquema do Cloud Firestore](#3-modelo-de-dados--esquema-do-cloud-firestore)
4. [Mecanismo Offline-First & Sincronização](#4-mecanismo-offline-first--sincronização)
5. [Inteligência Artificial & Rate Limiting Atômico](#5-inteligência-artificial--rate-limiting-atômico)
6. [Especificação dos Módulos Funcionais](#6-especificação-dos-módulos-funcionais)
   - [6.1 Gestão de Despesas & Motor de Parcelamento](#61-gestão-de-despesas--motor-de-parcelamento)
   - [6.2 Módulo de Rendas & Calculadora Salarial CLT/PJ](#62-módulo-de-rendas--calculadora-salarial-cltpj)
   - [6.3 Ciclo de Cartões de Crédito & Faturas](#63-ciclo-de-cartões-de-crédito--faturas)
   - [6.4 Gestão de Contas Bancárias & Carteira em Espécie](#64-gestão-de-contas-bancárias--carteira-em-espécie)
   - [6.5 Pastas de Projetos & Orçamentos](#65-pastas-de-projetos--orçamentos)
   - [6.6 Emissor de Relatórios Executivos (PDF & CSV)](#66-emissor-de-relatórios-executivos-pdf--csv)
7. [Modo Demonstração & Isolamento de Dados](#7-modo-demonstração--isolamento-de-dados)
8. [Segurança & Regras de Acesso no Firestore](#8-segurança--regras-de-acesso-no-firestore)
9. [PWA (Progressive Web App) & Service Worker](#9-pwa-progressive-web-app--service-worker)
10. [Guia de Manutenção e Extensão do Código](#10-guia-de-manutenção-e-extensão-do-código)

---

## 1. Visão Geral da Arquitetura

O **KipsonFlow** foi projetado seguindo uma abordagem de alto desempenho com **Vanilla JavaScript modular (ES6+)**, **Tailwind CSS v4** e **Google Gemini AI**. A aplicação não depende de frameworks pesados no cliente, garantindo inicialização ultrarrápida, uso mínimo de memória e ciclo de vida transparente.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CAMADA DE INTERFACE (UI)                        │
│ Navbar │ Dashboard │ Despesas │ Rendas │ Cartões │ Bancos │ AI Insights│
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
│  Firebase Auth │ Cloud Firestore │ Express / Netlify Functions (AI)   │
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

### 3.2 Documento de Cota de IA (`/users/{userId}/ai_usage/daily`)
```typescript
interface AiDailyUsage {
  date: string;                   // Data no formato "AAAA-MM-DD" (fuso America/Sao_Paulo)
  financialAnalysis: number;      // Quantidade de análises utilizadas no dia (0 a 2)
  updatedAt: string;              // Timestamp ISO da última transação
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

---

## 5. Inteligência Artificial & Rate Limiting Atômico

A funcionalidade de **Análise Financeira por IA** utiliza o modelo Google Gemini 2.5 Flash via servidor intermediário.

### 5.1 Arquitetura Segura de Rate Limit
1. **Chamada Autenticada**: O frontend envia o Firebase ID Token (`Authorization: Bearer <token>`).
2. **Reserva Atômica**: O backend executa `db.runTransaction` no Firestore sob o documento `/users/{userId}/ai_usage/daily`.
3. **Limite Oficial**: Máximo de **2 análises diárias por usuário**, com virada às 00:00 (fuso `America/Sao_Paulo`).
4. **Resiliência e Rollback**: Caso a API do Gemini retorne erro ou timeout, a cota é estornada atomicamente no Firestore.

---

## 6. Especificação dos Módulos Funcionais

### 6.1 Gestão de Despesas & Motor de Parcelamento
- **Algoritmo de Parcelamento**: Ao registrar uma compra de $V$ reais em $N$ parcelas na data $D$, o sistema cria $N$ registros distintos vinculados por um `installmentId`. Cada parcela subsequente $i$ ($1 \le i \le N$) recebe a data $D + (i - 1) \text{ meses}$.
- **Lixeira com Soft Delete**: Itens excluídos recebem a flag `deletedAt: Date.now()`. Permanecem visíveis na aba *Lixeira* para restauração até a exclusão permanente.

### 6.2 Módulo de Rendas & Calculadora Salarial CLT/PJ
- **Simulador CLT**: Aplicação das alíquotas progressivas oficiais do INSS e dedução do IRRF com base na tabela por faixas, apurando o valor líquido.
- **Simulador PJ**: Abatimento da alíquota do Simples Nacional sobre a nota fiscal, cálculo do pró-labore com INSS obrigatório e destinação de lucros isentos.
- **Controle de Duplicidade no Crédito Bancário**: O sistema armazena a competência (`AAAA-MM`) no array `creditedMonths` da renda para impedir créditos duplicados no mesmo mês.

### 6.3 Ciclo de Cartões de Crédito & Faturas
- **Melhor Dia de Compra**: Calculado como `(closingDay % diasNoMes) + 1`.
- **Baixa Atômica de Fatura**: Quita a fatura debitando da conta bancária escolhida, marcando compras vinculadas como pagas sem duplicar valores no Dashboard.

### 6.4 Gestão de Contas Bancárias & Carteira em Espécie
- **Operação de Saque**: Débito automático na conta de origem e crédito correspondente na conta do tipo `cash` (Carteira).
- **Pagamento em Dinheiro**: O valor é baixado diretamente do saldo físico da carteira.

### 6.5 Pastas de Projetos & Orçamentos
- Permite segregar centros de custo (ex: "Reforma", "Viagem") com monitoramento de teto orçamentário.

### 6.6 Emissor de Relatórios Executivos (PDF & CSV)
- **PDF Nativo via `jspdf` e `jspdf-autotable`**: Geração instantânea no navegador com layout executivo e totalizadores.
- **CSV Formatado**: Arquivo estruturado compatível com Microsoft Excel e Google Planilhas.

---

## 7. Modo Demonstração & Isolamento de Dados

O módulo `src/services/demoMode.js` permite testar o KipsonFlow sem cadastro:
- **Zero-Writes no Firestore**: Interceptação de chamadas com armazenamento restrito ao `localStorage`.

---

## 8. Segurança & Regras de Acesso no Firestore

As regras de segurança (`firestore.rules`) garantem isolamento completo entre usuários:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Regra Global: Acesso estrito por UID autenticado
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Cota de IA: Leitura autorizada pelo usuário, escrita restrita ao Backend
    match /users/{userId}/ai_usage/{docId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow write: if false;
    }
    
    // Nega acesso a qualquer outro caminho raiz não mapeado
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

---

## 9. PWA (Progressive Web App) & Service Worker

- **Manifesto (`public/manifest.json`)**: Instalação nativa em Android, iOS, Windows e macOS.
- **Service Worker (`public/sw.js`)**: Cache de recursos críticos para funcionamento offline.

---

## 10. Guia de Manutenção e Extensão do Código

### Adicionando uma Nova View
1. Crie o arquivo de visualização em `/src/ui/novaView.js`.
2. Exporte a função de renderização `renderNovaView(container)`.
3. Adicione o identificador no roteador de `/src/main.js`.
4. Adicione o item correspondente na barra de navegação `/src/ui/navbar.js`.

---

<div align="center">
  <sub>Documentação Técnica Oficial do KipsonFlow — Atualizada para a versão 2.1.0</sub>
</div>
