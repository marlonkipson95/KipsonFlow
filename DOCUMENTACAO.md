# 📊 Documentação da Aplicação Financeira Web

Aplicação web completa para **Gestão Financeira & Despesas**, desenvolvida estritamente com **HTML5, CSS3 e Vanilla JavaScript (JS Puro)**, com integração ao **Firebase Authentication** e **Cloud Firestore**, além de um painel de controle e dashboard analítico interativo.

---

## 🚀 1. Resumo das Ações Geradas e Executadas

Para atender rigorosamente aos requisitos solicitados, foram executadas as seguintes etapas de desenvolvimento:

### ⚙️ Etapa 1: Arquitetura e Configuração do Firebase (`firebaseconfig.js`)
- Criação do arquivo `/firebaseconfig.js` (e `/src/firebaseconfig.js`) contendo a estrutura oficial para inserção das credenciais do projeto Firebase (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
- Implementação de detector inteligente de status: caso o usuário ainda não tenha colado as credenciais no arquivo, a aplicação disponibiliza um **Modo Demonstração (Local Storage)** com dados de exemplo e um modal interativo para colar as credenciais diretamente pela interface se preferir.
- Módulo `/src/services/firebase.js` com funções modulares para autenticação e operações CRUD em tempo real no Cloud Firestore (`addDoc`, `updateDoc`, `deleteDoc`, `getDocs`, `onSnapshot`).

### 🔐 Etapa 2: Tela de Login e Autenticação
- **Autenticação por E-mail e Senha**: Formulário validado para login de usuários existentes.
- **Cadastro de Novos Usuários**: Formulário com campos de Nome Completo, E-mail e Senha (com validação de tamanho mínimo).
- **Login com Google**: Integração via `signInWithPopup` e `GoogleAuthProvider`.
- **Recuperação de Senha**: Envio de e-mail para redefinição de credenciais via `sendPasswordResetEmail`.
- **Acesso Rápido de Teste**: Botão para experimentar todas as funcionalidades instantaneamente com dados pré-carregados.

### 📋 Etapa 3: Tela de Painel de Despesas (CRUD Completo)
- **Campos Obrigatórios e Completos**:
  - **Data**: Seletor de data com formatação brasileira (`DD/MM/AAAA`).
  - **Descrição**: Nome ou detalhe do gasto.
  - **Valor**: Formatação monetária em Reais (`R$ 0,00`).
  - **Categoria**: Categorias coloridas com ícones (*Alimentação, Moradia, Transporte, Saúde, Educação, Lazer, Vestuário, Assinaturas, Outros*).
  - **Status**: Controle visual dos estados (*Pago, Pendente, Agendado*).
  - **Notas / Observações**: Campo opcional para anotações extras.
- **Operações Disponíveis**:
  - ➕ **Cadastrar**: Modal intuitivo com validação em tempo real.
  - ✏️ **Editar**: Alteração rápida de todos os dados do lançamento.
  - 🗑️ **Excluir**: Remoção de despesas com diálogo de confirmação seguro.
  - 🔍 **Busca Textual**: Pesquisa instantânea por descrição, notas ou categoria.
  - 🎛️ **Filtros Avançados**: Filtragem por Categoria e Status de Pagamento.
  - ↕️ **Ordenação**: Por data (recente/antiga) e valor (maior/menor).
  - ⚡ **Toggle Rápido de Status**: Alterna entre Pago, Pendente e Agendado com 1 clique direto na tabela.
  - 📥 **Exportação CSV**: Download de relatório com todas as despesas filtradas.

### 📈 Etapa 4: Tela de Dashboard Analítico Financeiro
- **Indicadores de Desempenho (KPIs)**:
  - Total Geral de Despesas no período selecionado.
  - Total Quitado (com indicador percentual de quitação).
  - Total a Pagar (Pendentes + Agendados).
  - Média Diária de Gastos calculada dinamicamente.
  - Maior Despesa Única identificada no período.
- **Gráficos Interativos (Chart.js)**:
  - 🍩 **Distribuição por Categoria**: Gráfico de rosca com legendas e percentuais.
  - 📈 **Evolução Temporal**: Gráfico de linha/área mostrando os gastos ao longo do tempo.
- **Análises Estratégicas**:
  - 🏆 **Top 5 Maiores Gastos**: Ranking das despesas com maior impacto financeiro.
  - 📊 **Detalhamento por Categorias**: Lista com barras de progresso proporcionais.
  - 📅 **Seletor de Período**: Visualização por Mês Atual, Últimos 30 Dias, Ano Corrente ou Histórico Completo.

### 🎨 Etapa 5: Interface, Usabilidade e Regra Técnica
- Código 100% estruturado em **HTML semântico, CSS (Tailwind) e Vanilla JavaScript modular**.
- Alternância entre **Modo Claro** e **Modo Escuro (Dark Mode)** com persistência de preferência.
- Sistema de notificações flutuantes (**Toast**) para feedback instantâneo de todas as ações.
- Design responsivo adaptado para smartphones, tablets e computadores.

---

## 📁 2. Estrutura de Arquivos do Projeto

```
├── firebaseconfig.js         # 🔑 Arquivo onde você coloca suas credenciais do Firebase
├── index.html                # 🌐 Estrutura HTML principal da aplicação
├── DOCUMENTACAO.md           # 📖 Este documento de especificações e guia de execução
├── package.json              # 📦 Dependências do projeto
├── vite.config.ts            # ⚡ Configuração do servidor de desenvolvimento Vite
└── src/
    ├── firebaseconfig.js     # 🔑 Espelhamento e helpers de armazenamento da configuração
    ├── main.js               # 🚀 Ponto de entrada do Vanilla JavaScript e roteador de telas
    ├── state.js              # 🧠 Gerenciador de estado reativo global
    ├── utils.js              # 🛠️ Formatadores (moeda BRL, datas, categorias, toasts)
    ├── index.css             # 🎨 Estilos globais e animações
    ├── services/
    │   └── firebase.js       # 🔌 Integração completa com Firebase Auth e Firestore (com fallback)
    └── ui/
        ├── authView.js       # 🔒 Interface de Login, Cadastro e Google Sign-In
        ├── navbar.js         # 🧭 Barra de navegação, troca de telas e tema
        ├── expensesView.js   # 📋 Tabela, listagem, filtros e ações de despesas
        ├── dashboardView.js  # 📊 Gráficos Chart.js e indicadores analíticos
        ├── expenseModal.js   # ➕ Modal de cadastro e edição de despesas
        └── configModal.js    # ⚙️ Modal interativo de ajuda e configuração do Firebase
```

---

## 🔑 3. Como Configurar o Firebase Passo a Passo

1. Acesse o [Firebase Console](https://console.firebase.google.com/) com sua conta Google.
2. Clique em **"Adicionar Projeto"** e siga as instruções.
3. No menu lateral esquerdo:
   - Vá em **Criação > Authentication** > Clique em **Começar**.
   - Na aba **Método de login**, ative **E-mail/senha** e **Google**.
   - Vá em **Criação > Cloud Firestore** > Clique em **Criar banco de dados** (escolha o modo de teste ou configure as regras).
4. No menu superior, clique na engrenagem ⚙️ **Configurações do projeto** > aba **Geral**.
5. Na seção *"Seus aplicativos"*, clique no ícone **Web (`</>`)** para registrar um app.
6. Copie o objeto `firebaseConfig` gerado e cole no arquivo `firebaseconfig.js`:

```javascript
// firebaseconfig.js
export const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto-12345",
  storageBucket: "seu-projeto-12345.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef123456"
};
```

> **Dica:** Você também pode colar as credenciais diretamente no aplicativo clicando no botão **"Configurações" / "Configurar Firebase"** na tela de Login ou na barra superior.

---

## 💻 4. Como Executar a Aplicação Localmente

1. Instalar as dependências:
```bash
npm install
```

2. Iniciar o servidor de desenvolvimento:
```bash
npm run dev
```

3. Gerar o build para produção:
```bash
npm run build
```
