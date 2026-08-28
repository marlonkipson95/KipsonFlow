# 💎 KipsonFlow — Gestão Financeira Inteligente & Controle de Despesas

<div align="center">

![KipsonFlow Banner](https://img.shields.io/badge/KipsonFlow-v2.1-blue?style=for-the-badge&logo=cashapp&logoColor=white)
![Build Status](https://img.shields.io/badge/Build-Passing-emerald?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla%20ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%7C%20Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-Offline_First-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)

<p align="center">
  <strong>Plataforma Web Completa para Gestão Financeira Pessoal e Empresarial</strong><br>
  Controle de receitas, despesas parceladas e fixas, análise com Inteligência Artificial, faturas de cartão de crédito, contas bancárias, carteira física, orçamentos por projetos e emissão de relatórios executivos em PDF e CSV.
</p>

[**Explorar Demonstração**](#-modo-demonstração) • [**Funcionalidades**](#-funcionalidades-principais) • [**Arquitetura**](#-arquitetura-do-projeto) • [**Instalação & Configuração**](#-instalação-e-configuração) • [**Documentação Técnica**](DOCUMENTACAO.md) • [**Manual do Usuário**](TUTORIAL.md)

</div>

---

## 📌 Visão Geral

O **KipsonFlow** é uma solução robusta e moderna de gestão financeira desenvolvida para oferecer controle rigoroso, clareza patrimonial e previsibilidade orçamentária. Projetado sob a arquitetura **Offline-First**, o sistema opera de forma contínua com persistência local instantânea e sincronização automática em nuvem através do **Google Cloud Firestore**.

### 🌟 Destaques do Sistema
- ⚡ **Desempenho Extremo**: Desenvolvido com Vanilla JavaScript modular e Tailwind CSS v4, garantindo carregamento instantâneo sem sobrecarga de frameworks pesados.
- 🧠 **Análise Financeira com IA (Google Gemini)**: Consultoria orçamentária sob demanda com diagnóstico do mês, pontos de atenção e metas práticas, com controle de rate limit atômico (máx. 2 análises/dia).
- 🔄 **Sincronização Resiliente**: Fila de operações assíncrona que processa transações mesmo em conexões instáveis ou offline.
- 💳 **Ciclo Completo de Cartões**: Cálculo inteligente do "Melhor Dia de Compra", agrupamento de faturas (Aberta, Fechada, Paga) e liquidação com débito bancário sem duplicação de despesas.
- 💼 **Gestor Salarial CLT & PJ**: Simulador e assistente de cálculo com tributos (INSS/IRRF), pró-labore, distribuição de lucros e divisão automática do salário entre múltiplas contas.
- 💵 **Gestão de Carteira & Dinheiro Físico**: Rastreamento de saques bancários e pagamentos em espécie com integridade de saldo.
- 📑 **Relatórios Executivos**: Geração client-side de relatórios formais em PDF com tabelas zebradas e exportação em CSV para contabilidade e planilhas.

---

## ✨ Funcionalidades Principais

```
┌────────────────────────────────────────────────────────────────────────────┐
│                              KIPSONFLOW SUITE                              │
├──────────────┬──────────────┬──────────────┬──────────────┬────────────────┤
│  DASHBOARD   │   DESPESAS   │    RENDAS    │   CARTÕES    │     BANCOS     │
│  Analytics   │ Parceladas   │ CLT / PJ     │ Faturas      │ Contas & PIX   │
│  KPIs & Fluxo│ Fixas / Única│ Divisão      │ Melhor Dia   │ Carteira Fís.  │
├──────────────┼──────────────┼──────────────┼──────────────┼────────────────┤
│    PASTAS    │  CATEGORIAS  │  RELATÓRIOS  │  SINCRONIZA  │   AI INSIGHTS  │
│  Orçamentos  │ Tetos & Cores│ PDF & CSV    │ Offline-First│ Google Gemini  │
│  Projetos    │ Personaliz.  │ Exportação   │ Firestore    │ 2 Análises/Dia │
└──────────────┴──────────────┴──────────────┴──────────────┴────────────────┘
```

### 1. 📊 Dashboard Analítico & Análise com Inteligência Artificial
- **Liquidez Geral**: Visualização unificada de saldo bancário somado ao dinheiro em espécie.
- **Métricas do Mês**: Receitas líquidas, despesas totais, despesas quitadas, contas a pagar e balanço operacional.
- **✨ Análise Financeira por IA**: Parecer consultivo inteligente com recomendações de economia, redução de juros e saúde orçamentária.
- **Gráficos Interativos (Chart.js)**: Distribuição percentual por categorias e curva de evolução diária de despesas.
- **Top 5 Maiores Gastos**: Destaque para despesas de maior impacto financeiro.
- **Próximos Vencimentos**: Badges com contagem regressiva para compromissos iminentes.

### 2. 📋 Gestão de Despesas & Automação de Parcelamentos
- **Tipos de Lançamento**:
  - *À Vista / Única*: Compras pontuais debitadas no ato.
  - *Parcelada*: Divisão automática em $N$ parcelas (ex: 1/12 a 12/12) com projeção nos meses correspondentes.
  - *Fixa / Recorrente*: Despesas mensais contínuas projetadas automaticamente no fluxo futuro.
- **Organização Avançada**: Abas dedicadas (*Mês Atual*, *Fixas*, *Parceladas*, *Arquivo Histórico* e *Lixeira com Restauração*).
- **Ações em Massa**: Seleção múltipla para quitação ou exclusão em lote.
- **Busca & Filtros**: Filtragem instantânea por texto, categoria, status de pagamento, cartão, banco e pasta de projeto.

### 3. 💰 Rendas & Assistente Salarial (CLT / PJ)
- **CLT**: Detalhamento de salário bruto, deduções oficiais de INSS e IRRF, benefícios e salário líquido real.
- **PJ (Pessoa Jurídica)**: Faturamento bruto, tributação estimada, pró-labore, despesas da empresa e distribuição de lucros.
- **Divisão de Salário**: Distribuição de uma renda em múltiplas contas bancárias (ex: 60% despesas, 30% investimentos, 10% reserva).
- **Crédito Automático**: Botão "Creditar no Banco" com identificador de competência mensal (`AAAA-MM`) para evitar duplicidade.

### 4. 💳 Cartões de Crédito & Faturas
- **Ciclo de Fechamento & Vencimento**: Identificação precisa do melhor dia para efetuar compras.
- **Acompanhamento de Limite**: Barra visual de consumo de limite em tempo real.
- **Baixa Inteligente de Fatura**: Quitação da fatura com débito direto na conta bancária de preferência e alteração do status de todas as compras vinculadas para *Pagas*.

### 5. 🏦 Contas Bancárias, PIX & Carteira Física
- Suporte a Contas Correntes, Contas Digitais, Poupanças, Investimentos e Carteira em Dinheiro Vivo.
- **Transferências Entre Contas**: Movimentação com atualização atômica de saldos.
- **Saques & Pagamentos em Espécie**: Operações de saque transferem saldo da conta para a carteira física; despesas pagas em dinheiro debitam da carteira.

### 6. 📁 Pastas de Projetos & Centros de Custo
- Agrupamento de despesas por contexto (*Reforma*, *Viagem*, *Casamento*, *Veículo*, *Projeto Empresarial*).
- Definição de teto orçamentário com barra de progresso de consumo de verba.

### 7. 📄 Relatórios & Exportação
- **Exportação em PDF**: Documento formal executivo com cabeçalho corporativo, resumo financeiro, tabela zebrada e totalizadores.
- **Exportação em CSV**: Planilha compatível com Microsoft Excel, Google Planilhas e softwares ERP.

### 8. 🔄 Sincronização & Persistência (Cloud Firestore)
- **Painel de Status**:
  - 🟢 **Online / Sincronizado**: Dados espelhados com segurança na nuvem.
  - 🟠 **Offline / Aguardando conexão**: Operação contínua localmente; sincroniza ao reconectar.
  - 🔄 **Sincronizando...**: Envio de operações pendentes.
  - 🔴 **Erro de sincronização**: Tratamento de exceções com preservação do estado local.
- **Backup & Restauração**: Download e upload completo do banco de dados em formato JSON.

---

## 🎯 Modo Demonstração

Para experimentar todas as funcionalidades sem necessidade de criar uma conta ou configurar chaves de API:
1. Abra a aplicação no navegador.
2. Na tela de autenticação, clique em **"Modo Demonstração"**.
3. O sistema carregará um ecossistema completo de dados simulados (contas bancárias, cartões, despesas, rendas e projetos) armazenados **estritamente no armazenamento local do navegador**, com garantia de **zero gravações no servidor de produção**.
4. Um banner superior permite transicionar para o cadastro de conta real a qualquer momento.

---

## 🛠️ Arquitetura do Projeto

```
kipsonflow/
├── public/                       # Assets estáticos, ícones e manifesto PWA
│   ├── favicon.ico
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── manifest.json             # Configuração Progressive Web App
│   └── sw.js                     # Service Worker para cache e modo offline
├── src/
│   ├── services/
│   │   ├── demoMode.js           # Gerador e isolador de dados de demonstração
│   │   └── firebase.js           # Engine Firestore, Auth e Fila Offline-First
│   ├── ui/
│   │   ├── authView.js           # Autenticação (Login, Cadastro, Google, Demo)
│   │   ├── banksView.js          # Gestão bancária, extrato e dinheiro em espécie
│   │   ├── cardsView.js          # Cartões de crédito, limites e faturas
│   │   ├── categoriesModal.js    # Modal de criação e edição de categorias
│   │   ├── configModal.js        # Configurações de backup, JSON e Firebase
│   │   ├── confirmModal.js       # Diálogos de confirmação customizados
│   │   ├── dashboardAnalysisView.js # Métricas analíticas e insights
│   │   ├── dashboardView.js      # Dashboard central, IA Insights e gráficos Chart.js
│   │   ├── expenseModal.js       # Modal de cadastro de despesas
│   │   ├── expensesView.js       # Painel de despesas, abas e filtros
│   │   ├── foldersView.js        # Pastas de projetos e orçamentos
│   │   ├── incomesView.js        # Rendas, salários CLT/PJ e divisão bancária
│   │   ├── navbar.js             # Barra de navegação, status de sync e tema
│   │   ├── reportsView.js        # Emissor de relatórios PDF e planilhas CSV
│   │   └── syncModal.js          # Modal unificado de status de sincronização
│   ├── firebaseconfig.js         # Configurações e credenciais do Firebase
│   ├── index.css                 # Folha de estilo global com Tailwind CSS v4
│   ├── main.js                   # Roteador de telas e ciclo de vida da aplicação
│   ├── state.js                  # Gerenciador de estado reativo global
│   └── utils.js                  # Formatadores (BRL, datas), toasts e helpers
├── DOCUMENTACAO.md               # Especificação técnica e modelos de dados
├── TUTORIAL.md                   # Manual passo a passo para o usuário final
├── firestore.rules               # Regras de segurança granulares do Firestore
├── firebase-blueprint.json       # Blueprint de estrutura do banco de dados
├── package.json                  # Dependências e scripts do ecossistema
└── vite.config.ts                # Configuração do Vite Bundler
```

---

## 💻 Instalação e Configuração

### Pré-requisitos
- **Node.js**: Versão 18.0.0 ou superior
- **NPM** ou **Bun**: Gerenciador de pacotes

### 1. Clonar o Repositório e Instalar Dependências
```bash
# Clone o repositório
git clone https://github.com/seu-usuario/kipsonflow.git

# Acesse o diretório
cd kipsonflow

# Instale as dependências
npm install
```

### 2. Configurar o Firebase e Gemini
Para habilitar a sincronização em nuvem e a Análise por IA:
1. Configure as variáveis no `.env` (ex.: `GEMINI_API_KEY`).
2. Copie suas credenciais Web do Firebase para `src/firebaseconfig.js` ou insira pelas Configurações.

### 3. Executar o Servidor de Desenvolvimento
```bash
npm run dev
```
Acesse a aplicação no navegador em: `http://localhost:3000`

### 4. Build para Produção
```bash
npm run build
```
Os arquivos otimizados e minificados serão gerados no diretório `/dist`.

---

## 🔒 Segurança e Regras do Firestore

O KipsonFlow aplica o princípio do menor privilégio. Nenhum usuário pode ler, editar ou apagar registros pertencentes a outro `userId`.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /users/{userId}/ai_usage/{docId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow write: if false;
    }
  }
}
```

---

## 🤝 Contribuição & Licença

Contribuições são sempre bem-vindas! Sinta-se à vontade para abrir uma *Issue* ou enviar um *Pull Request*.

Distribuído sob a licença **MIT**. Consulte `LICENSE` para mais detalhes.

<div align="center">
  <sub>Desenvolvido com excelência técnica para controle financeiro descomplicado e de alto nível.</sub>
</div>
