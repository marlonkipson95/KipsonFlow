# 🚀 KipsonFlow — Registro de Ações de Execução & Engenharia do Sistema

<div align="center">

![KipsonFlow](https://img.shields.io/badge/KipsonFlow-Registro%20de%20Execu%C3%A7%C3%A3o-blue?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-100%25%20Conclu%C3%ADdo-emerald?style=for-the-badge)
![Versão](https://img.shields.io/badge/Vers%C3%A3o-2.1.0-purple?style=for-the-badge)

<p align="center">
  <strong>Relatório Executivo de Desenvolvimento, Arquitetura, Segurança e Entregas do KipsonFlow</strong>
</p>

</div>

---

## 📑 Sumário Executivo

Este documento consolida o registro detalhado de todas as ações de engenharia de software, decisões arquiteturais, padrões de segurança, fluxos operacionais, integração de inteligência artificial financeira e auditorias de código realizadas no **KipsonFlow**.

---

## 1. 🛡️ Segurança, Autenticação & Isolamento de Credenciais

### 1.1 Camada de Credenciais e Variáveis de Ambiente
- **Desacoplamento de Segredos**: Credenciais do Firebase gerenciadas de forma segura e padronizadas no `.env.example`.
- **Injeção Transparente**: O módulo `src/firebaseconfig.js` orquestra a inicialização das credenciais sem expor campos de configuração pública em telas não autorizadas.
- **Protocolo de Comunicação**: Toda comunicação cliente-servidor utiliza HTTPS/WSS com criptografia TLS 1.3 nativa do SDK Firebase v11 modular.
- **Proteção do Gemini API Key**: A chave da API do Google Gemini (`GEMINI_API_KEY`) opera estritamente no backend (servidor Node.js/Express e Netlify Functions), sem exposição de chave no bundle cliente (`VITE_`).

### 1.2 Autenticação Granular (Firebase Auth)
- **Login por E-mail e Senha**: Fluxo completo com sanitização de entradas, tratamento de erros amigável em português e persistência de sessão local (`LOCAL`).
- **Autenticação Social com Google**: Integração via `signInWithPopup(auth, provider)` com detecção de redirecionamento.
- **Registro de Novos Usuários**: Criação atômica de perfil com nome, e-mail, foto e inicialização de categorias e dados padrão.
- **Recuperação de Acesso**: Disparo de e-mail de redefinição através de `sendPasswordResetEmail(auth, email)`.
- **Modo Demonstração (Zero-Writes)**: Motor de simulação ativado diretamente no login, gerando um ambiente isolado em memória e `localStorage` sem registrar chamadas de gravação no Firestore de produção.

### 1.3 Regras de Segurança no Cloud Firestore (`firestore.rules`)
- **Princípio do Menor Privilégio**: As regras de segurança barram qualquer leitura ou escrita não autenticada e garantem que cada usuário acesse estritamente a subárvore `/users/{userId}/**` onde `request.auth.uid == userId`.
- **Proteção da Coleção de Cotas de IA**: O caminho `/users/{userId}/ai_usage/{docId}` possui regra de leitura autenticada (`allow read: if isOwner(userId)`) e bloqueio de escrita direta pelo cliente (`allow write: if false`), garantindo que apenas a camada de backend com privilégio administrativo ou transações atômicas seguras gerencie o consumo diário de análises.

---

## 2. 🧠 Inteligência Artificial Financeira (Google Gemini) & Rate Limit Atômico

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      FLUXO DE ANÁLISE FINANCEIRA COM IA                     │
├─────────────────────────────────────────────────────────────────────────────┤
│ 1. Cliente solicita análise via "✨ Analisar minhas finanças"               │
│ 2. Envio de ID Token (Bearer) para /api/ai/analyze-finances                 │
│ 3. Verificação criptográfica do Token via Firebase Auth                     │
│ 4. Transação Atômica no Firestore: /users/{userId}/ai_usage/daily           │
│    - Fuso horário oficial: America/Sao_Paulo (00:00 Brasília)               │
│    - Limite diário: Máximo de 2 análises por dia                            │
│ 5. Chamada segura ao Gemini 2.5 Flash no Backend (Node.js/Express / Netlify)│
│ 6. Rollback atômico da cota no Firestore em caso de falha técnica           │
│ 7. Retorno do parecer estruturado (Diagnóstico, Pontos de Atenção, Metas)   │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Engenharia de Rate Limit Multi-Instância
- **Eliminação de Estados Voláteis**: Remoção de mutexes em memória RAM e `Map()` locais, migrando o controle de cota diretamente para o documento `/users/{userId}/ai_usage/daily` no Cloud Firestore via SDK `firebase-admin`.
- **Concorrência Otimista**: Transações atômicas (`db.runTransaction`) que garantem consistência estrita mesmo sob múltiplos acessos simultâneos ou escalonamento serverless em containers.
- **Rollback Resiliente**: Caso a API do Gemini apresente indisponibilidade ou falha na resposta, a cota reservada é automaticamente restaurada, evitando que o usuário perca seu limite diário por falhas de infraestrutura.

---

## 3. 🧱 Arquitetura de Software & Padrões Implementados

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           MATRIZ DE ENGENHARIA                              │
├────────────────────────┬──────────────────────────┬─────────────────────────┤
│    DESIGN PATTERN      │        LOCALIZAÇÃO       │        FINALIDADE       │
├────────────────────────┼──────────────────────────┼─────────────────────────┤
│ Observer / Pub-Sub     │ src/state.js             │ Reatividade sem vazar   │
│                        │                          │ memória entre módulos   │
├────────────────────────┼──────────────────────────┼─────────────────────────┤
│ Offline-First & Queue  │ src/services/firebase.js │ Fila assíncrona de sync │
│                        │                          │ com retentativa         │
├────────────────────────┼──────────────────────────┼─────────────────────────┤
│ Atomic Transactions    │ server.ts & netlify/     │ Rate limiting confiável │
│                        │                          │ via Firestore Admin     │
├────────────────────────┼──────────────────────────┼─────────────────────────┤
│ Strategy / Factory     │ src/services/demoMode.js │ Isolamento e geração    │
│                        │                          │ de dados mock no cliente│
├────────────────────────┼──────────────────────────┼─────────────────────────┤
│ Client-side Exporters  │ src/ui/reportsView.js    │ Geração de PDF e CSV    │
│                        │                          │ 100% no navegador       │
└────────────────────────┴──────────────────────────┴─────────────────────────┘
```

### 3.1 Desempenho e Modularidade
- **Vanilla ES6+ Puro**: Sem virtual DOM ou bibliotecas pesadas de terceiros para renderização, proporcionando tempo de resposta (FID) < 10ms e carregamento instantâneo (FCP < 300ms).
- **Tailwind CSS v4**: Compilação via Vite Plugin com suporte dinâmico a classes utilitárias e **Dark Mode** baseado em classe `dark` no elemento raiz `<html>`.
- **Gerenciamento de Pacotes Moderno**: Suporte a npm e Bun com controle rigoroso de versões reproduzíveis (`package-lock.json` e `bun.lock`).

---

## 4. 📦 Detalhamento das Entregas por Módulo

### 4.1 Módulo de Análise Financeira por IA
- Diagnóstico automatizado da saúde orçamentária do usuário com base no mês selecionado.
- Recomendações personalizadas para redução de despesas fixas, quitação de cartões e aumento de reservas.
- Interface com contador de cota diária em tempo real (ex.: *"1/2 restantes hoje"*).

### 4.2 Módulo de Sincronização & Persistência Unificada
- **Status Padronizado em Tempo Real**:
  - 🟢 **Online / Sincronizado**: *"Seus dados estão sincronizados com segurança na nuvem e disponíveis nos seus dispositivos."*
  - 🟠 **Offline / Aguardando conexão**: *"Você está offline. As alterações serão sincronizadas automaticamente quando a conexão for restabelecida."*
  - 🔄 **Sincronizando...**: Operações pendentes sendo processadas e transmitidas.
  - 🔴 **Erro de sincronização**: Tratamento resiliente de falhas de rede.
- **Ações**: Botão de sincronização manual forçada com feedback via Toast e registro de data/hora da última sincronização.

### 4.3 Módulo de Despesas & Motor de Parcelamento
- **Tipos de Lançamento Suportados**:
  1. *À Vista*: Débito direto na conta ou carteira física.
  2. *Parcelada*: Motor automático que fragmenta o valor total em $N$ parcelas (`1/N` até `N/N`), calculando o dia e mês correto para cada lançamento.
  3. *Fixa / Recorrente*: Projeção contínua nos meses futuros com preservação de identificador único.
- **Gestão Organizacional**:
  - Abas: *Mês Atual*, *Fixas*, *Parceladas*, *Arquivo Histórico* e *Lixeira com Restauração*.
  - Ações em lote: Quitação e exclusão múltipla com confirmação modal.
  - Filtros multifatoriais: Busca textual, categoria, status, forma de pagamento, banco, cartão e pasta de projeto.

### 4.4 Módulo de Rendas & Assistente Salarial (CLT / PJ)
- **Simulador CLT**: Apuração das alíquotas progressivas oficiais de INSS e IRRF, dedução de benefícios e apuração do salário líquido.
- **Simulador PJ**: Abatimento de imposto do Simples Nacional, pró-labore, custos operacionais e distribuição de lucros isentos.
- **Divisão Inteligente de Salário**: Distribuição de uma renda em múltiplas contas bancárias por valor fixo ou percentual com validação visual de 100%.
- **Proteção contra Duplo Crédito**: Armazenamento de array de competências (`creditedMonths`) para impedir que o usuário credite o mesmo salário duas vezes no mesmo mês.

### 4.5 Módulo de Cartões de Crédito & Faturas
- **Cálculo do Melhor Dia de Compra**: Identificação automática baseada no dia de fechamento da fatura.
- **Acompanhamento Visual de Limite**: Barra de progresso com cálculo de limite utilizado versus disponível.
- **Baixa Inteligente de Fatura**: Quitação vinculada a uma conta bancária de débito, marcando todas as despesas da fatura como *Pagas* sem duplicar os lançamentos no cálculo de gastos gerais do Dashboard.

### 4.6 Módulo de Bancos, Extrato e Carteira Física
- **Gestão de Contas**: Suporte a Contas Correntes, Digitais, Poupanças e Investimentos.
- **Carteira em Dinheiro Físico (Espécie)**: Rastreamento de dinheiro vivo com suporte a depósitos, saques bancários e pagamentos manuais.
- **Transferências Entre Contas**: Débito e crédito atômico com atualização imediata dos saldos.

### 4.7 Módulo de Pastas de Projetos & Centros de Custo
- Criação de pastas com metas financeiras (*Reforma*, *Viagem*, *Casamento*, *Projetos*).
- Cálculo dinâmico do orçamento consumido com alertas de aproximação do limite.

### 4.8 Módulo de Relatórios Executivos (PDF & CSV)
- **Emissor de PDF Executivo (`jspdf` + `jspdf-autotable`)**: Relatório com layout corporativo, cabeçalho, resumo financeiro consolidado, indicadores de receita/despesa/saldo e tabela de lançamentos zebrada com tipografia executiva.
- **Exportador CSV**: Geração de arquivo tabular compatível com Excel, LibreOffice e Google Planilhas.

---

## 5. 🧹 Auditoria e Limpeza de Código Legado (Câmera & Permissões)

### 5.1 Diagnóstico e Correção de Permissões
- **Remoção de Permissões de Câmera**: Ajustado `metadata.json` para `"requestFramePermissions": []`, eliminando qualquer solicitação indevida de câmera no carregamento do aplicativo em iframes e navegadores.
- **Exclusão de Módulo Legado**: Removido arquivo não utilizado `src/ui/smartExpenseModal.js` que continha chamadas legadas a `navigator.mediaDevices.getUserMedia` e `jsQR`.
- **Desinstalação de Pacotes Desnecessários**: Removido o pacote `jsqr` do `package.json`, garantindo um bundle limpo e sem dependências órfãs.

---

## 6. 📱 PWA (Progressive Web App) & Estratégia de Cache

- **Manifesto Web (`public/manifest.json`)**: Configuração para instalação em dispositivos Android, iOS, Windows e macOS.
- **Service Worker (`public/sw.js`)**: Cache estratégico de ativos críticos (HTML, CSS, JS, ícones) permitindo inicialização instantânea mesmo em modo avião.

---

## 7. ✅ Checklist de Validação & Controle de Qualidade

```
[✔] Compilação e Build de Produção sem Erros (Vite + esbuild)
[✔] Linter e Verificação Estática de Tipagem Aprovados (TypeScript noEmit)
[✔] Análise Financeira por IA com Google Gemini 2.5 Flash
[✔] Rate Limiting Atômico com Firestore Transactions (Máximo 2/dia - Fuso SP)
[✔] Rollback Automático de Cota em caso de Falha de Rede/IA
[✔] Remoção Total de Solicitação e Código Legado de Câmera
[✔] Autenticação Firebase (E-mail/Senha, Google, Logout, Reset de Senha)
[✔] Operações CRUD de Despesas, Rendas, Bancos, Cartões e Categorias
[✔] Motor de Parcelamento 1/N e Despesas Fixas Recorrentes
[✔] Algoritmo de Fechamento de Faturas e Melhor Dia de Compra
[✔] Quitação de Faturas sem Duplicidade de Despesas no Dashboard
[✔] Divisão de Salário CLT/PJ em Múltiplas Contas Bancárias
[✔] Controle de Saques Bancários e Pagamentos em Dinheiro na Carteira
[✔] Fila de Sincronização Offline-First e Reconexão Automática
[✔] Modal de Sincronização Unificado com Mensagens Padronizadas
[✔] Modo Demonstração com Zero-Writes no Banco de Dados
[✔] Geração de Relatórios em PDF e Planilhas CSV
[✔] Backup e Restauração em JSON Estruturado
[✔] Responsividade Total (Mobile-First, Tablet e Desktop)
[✔] Alternância de Tema Escuro / Claro (Dark/Light Mode)
```

---

<div align="center">
  <sub>Registro Oficial de Ações e Engenharia — KipsonFlow v2.1.0</sub>
</div>
