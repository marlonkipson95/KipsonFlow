# FinanzApp - Ações Geradas para Execução do Aplicativo

Este documento detalha a arquitetura, estrutura de segurança, fluxos de execução e recursos implementados no **FinanzApp**, uma aplicação financeira web moderna desenvolvida com **HTML, CSS (Tailwind) e Vanilla JavaScript Puro**.

---

## 1. Segurança & Ocultação de Credenciais de Acesso

As credenciais de acesso do Firebase Authentication e Cloud Firestore foram protegidas e desacopladas do código-fonte público:
- **Variáveis de Ambiente Protegidas**: Configuração gerenciada através do arquivo `.env` e documentada no `.env.example` com os prefixos `VITE_FIREBASE_*`.
- **Injeção Transparente**: O arquivo `src/firebaseconfig.js` consome dinamicamente as variáveis de ambiente sem expor formulários de chaves públicas na interface do usuário.
- **Camada de Conexão Criptografada**: Comunicação direta com a API do Firebase via SSL e SDK oficial v11 modular.

---

## 2. Telas e Funcionalidades Implementadas

### A. Tela de Autenticação (Login, Registro & Recuperação)
- **Login por E-mail e Senha**: Validação de credenciais e mensagens em português.
- **Login Social com Google**: Autenticação via popup do Google (`signInWithPopup`).
- **Cadastro de Novo Usuário**: Criação de conta com nome completo, e-mail e senha.
- **Recuperação de Senha**: Envio de e-mail para redefinição de credenciais (`sendPasswordResetEmail`).
- **Acesso Demonstrativo Instantâneo**: Opção para testar as telas e ferramentas sem necessidade de cadastro prévio.

### B. Painel de Gerenciamento de Despesas (CRUD Completo)
- **Cadastrar Despesa**: Modal com validação de Data, Descrição, Valor, Categoria, Status e Observações.
- **Editar Despesa**: Edição inline e via modal com sincronização imediata.
- **Excluir Despesa**: Exclusão segura com janela de confirmação.
- **Alternar Status com 1 Clique**: Ciclo rápido entre `Pago` (verde) ➔ `Pendente` (amarelo) ➔ `Agendado` (azul).
- **Filtros e Busca**:
  - Busca textual em tempo real por descrição ou notas.
  - Filtro por Categoria e por Status.
  - Ordenação por Data (recente/antiga) e Valor (maior/menor).
- **Exportação CSV**: Download com 1 clique de todas as despesas filtradas em formato compatível com Excel.

### C. Dashboard Analítico & Indicadores Financeiros
- **Cards de Métricas**:
  - Total de Gastos no período selecionado.
  - Total Liquidado e % do orçamento pago.
  - Contagem e soma de despesas Pendentes/Agendadas.
  - Média Diária de gastos e maior despesa individual.
- **Gráficos Interativos (Chart.js)**:
  - **Gráfico de Linha**: Curva de evolução temporal dos gastos.
  - **Gráfico de Rosca (Doughnut)**: Distribuição percentual por categoria com barras proporcionais.
- **Filtros de Período**: Mês Atual, Últimos 30 Dias, Ano Atual e Todos os Registros.
- **Tabela de Últimos Lançamentos**: Acesso rápido às despesas recentes com redirecionamento para o histórico completo.

---

## 3. Design System "Professional Polish"
- Tipografia limpa com hierarquia visual clara.
- Suporte nativo a **Tema Claro (Light)** e **Tema Escuro (Dark Mode)**.
- Layout 100% responsivo para Smartphones, Tablets e Desktops.
