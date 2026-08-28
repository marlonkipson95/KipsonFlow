# 📘 Manual do Usuário & Guia Prático — KipsonFlow

<div align="center">

![KipsonFlow](https://img.shields.io/badge/KipsonFlow-Manual%20do%20Usuário-blue?style=for-the-badge)
![Versão](https://img.shields.io/badge/Versão-2.1.0-emerald?style=for-the-badge)

<p align="center">
  <strong>Guia Completo Passo a Passo para Domínio da sua Gestão Financeira Pessoal e Empresarial</strong>
</p>

</div>

---

## 📑 Índice do Manual

1. [Introdução ao KipsonFlow](#1-introdução-ao-kipsonflow)
2. [Primeiros Passos: Acesso, Cadastro e Modo Demonstração](#2-primeiros-passos-acesso-cadastro-e-modo-demonstração)
3. [Interface e Barra de Navegação](#3-interface-e-barra-de-navegação)
4. [Dashboard & Análise com Inteligência Artificial](#4-dashboard--análise-com-inteligência-artificial)
   - [4.1 Métricas e KPIs Financeiros](#41-métricas-e-kpis-financeiros)
   - [4.2 Consultoria Financeira com IA (Google Gemini)](#42-consultoria-financeira-com-ia-google-gemini)
5. [Módulo de Despesas: Controle Rigoroso de Saídas](#5-módulo-de-despesas-controle-rigoroso-de-saídas)
   - [5.1 Despesas À Vista / Pontuais](#51-despesas-à-vista--pontuais)
   - [5.2 Despesas Parceladas (Motor 1/N)](#52-despesas-parceladas-motor-1n)
   - [5.3 Despesas Fixas e Recorrentes](#53-despesas-fixas-e-recorrentes)
   - [5.4 Filtros, Busca, Ações em Lote e Lixeira](#54-filtros-busca-ações-em-lote-e-lixeira)
6. [Módulo de Rendas & Assistente Salarial (CLT e PJ)](#6-módulo-de-rendas--assistente-salarial-clt-e-pj)
   - [6.1 Cadastro CLT com Deduções Oficiais](#61-cadastro-clt-com-deduções-oficiais)
   - [6.2 Cadastro PJ, Pró-Labore e Lucros](#62-cadastro-pj-pró-labore-e-lucros)
   - [6.3 Divisão de Salário em Múltiplas Contas](#63-divisão-de-salário-em-múltiplas-contas)
   - [6.4 Ação "Creditar no Banco"](#64-ação-creditar-no-banco)
7. [Módulo de Cartões de Crédito & Faturas](#7-módulo-de-cartões-de-crédito--faturas)
   - [7.1 Cadastro de Cartão e Cálculo do Melhor Dia](#71-cadastro-de-cartão-e-cálculo-do-melhor-dia)
   - [7.2 Acompanhamento de Faturas (Aberta, Fechada, Paga)](#72-acompanhamento-de-faturas-aberta-fechada-paga)
   - [7.3 Pagamento e Baixa da Fatura](#73-pagamento-e-baixa-da-fatura)
8. [Módulo de Bancos, Extrato e Carteira Física](#8-módulo-de-bancos-extrato-e-carteira-física)
   - [8.1 Gestão de Contas Correntes, Poupanças e Investimentos](#81-gestão-de-contas-correntes-poupanças-e-investimentos)
   - [8.2 Carteira em Dinheiro Vivo (Espécie)](#82-carteira-em-dinheiro-vivo-espécie)
   - [8.3 Transferências Entre Contas e Operações PIX](#83-transferências-entre-contas-e-operações-pix)
   - [8.4 Saques Bancários e Pagamentos em Dinheiro](#84-saques-bancários-e-pagamentos-em-dinheiro)
9. [Pastas de Projetos & Centros de Custo](#9-pastas-de-projetos--centros-de-custo)
10. [Categorias Personalizadas e Tetos Orçamentários](#10-categorias-personalizadas-e-tetos-orçamentários)
11. [Emissão de Relatórios Executivos (PDF e CSV)](#11-emissão-de-relatórios-executivos-pdf-e-csv)
12. [Sincronização em Nuvem, Backup JSON e PWA Offline](#12-sincronização-em-nuvem-backup-json-e-pwa-offline)
13. [Perguntas Frequentes (FAQ) & Dicas de Especialista](#13-perguntas-frequentes-faq--dicas-de-especialista)

---

## 1. Introdução ao KipsonFlow

O **KipsonFlow** é uma plataforma desenvolvida para proporcionar **clareza financeira absoluta**. Diferente de planilhas complexas ou aplicativos engessados, o KipsonFlow integra **contas bancárias, carteira física, cartões de crédito, parcelamentos futuros, salários detalhados, consultoria inteligente com IA e relatórios executivos** em um ambiente unificado, moderno e ultrarrápido.

---

## 2. Primeiros Passos: Acesso, Cadastro e Modo Demonstração

Ao abrir o KipsonFlow pela primeira vez, você encontrará opções acessíveis na tela inicial:

```
┌─────────────────────────────────────────────────────────────┐
│                         KIPSONFLOW                          │
│                                                             │
│   [ Entrar com E-mail e Senha ]                             │
│   [ Criar Nova Conta ]                                      │
│   [ Entrar com o Google ]                                   │
│                                                             │
│   ─── ou ───                                                │
│                                                             │
│   [ 🎯 Modo Demonstração (Explorar sem Cadastro) ]          │
└─────────────────────────────────────────────────────────────┘
```

1. **Criar Nova Conta**: Preencha seu Nome Completo, E-mail e Senha para criar um cofre individual seguro no Firebase.
2. **Login com Google**: Autenticação com 1 clique usando sua conta Google.
3. **Modo Demonstração**: Permite testar todos os recursos imediatamente com dados simulados pré-carregados (contas, cartões, despesas e rendas). As alterações feitas em modo demo são mantidas localmente no navegador e não afetam dados reais.

---

## 3. Interface e Barra de Navegação

A barra de navegação superior (**Navbar**) acompanha você em todas as telas:

- **Seletor de Mês/Ano**: Navegue entre os meses para conferir o histórico ou o planejamento financeiro futuro.
- **Botão "+ Nova Despesa"**: Atalho global para registrar qualquer despesa de qualquer tela.
- **Pílula de Sincronização**: Exibe o status da conexão com a nuvem (🟢 *Online / Sincronizado*, 🟠 *Offline*, 🔄 *Sincronizando*). Ao clicar, abre o modal detalhado com a data e hora da última sincronização e o botão **"Sincronizar agora"**.
- **Alternador de Tema (Modo Escuro / Modo Claro)**: Alterne com um clique entre o visual dark e o visual light.
- **Menu do Usuário**: Acesso às Configurações de Backup/Restor e opção de Sair (Logout).

---

## 4. Dashboard & Análise com Inteligência Artificial

O **Dashboard** consolida o panorama completo do mês selecionado:

```
┌──────────────────────────────────────────────────────────────────────────┐
│                             SALDOS DISPONÍVEIS                           │
│  Saldo Total: R$ 8.450,00  │  Bancos: R$ 7.900,00  │  Carteira: R$ 550,00│
└──────────────────────────────────────────────────────────────────────────┘
┌───────────────────┬───────────────────┬───────────────────┬──────────────┐
│ Receitas Líquidas │ Total de Despesas │   Total Quitado   │   A Pagar    │
│   R$ 12.500,00    │    R$ 6.230,00    │    R$ 3.800,00    │ R$ 2.430,00  │
└───────────────────┴───────────────────┴───────────────────┴──────────────┘
```

### 4.1 Métricas e KPIs Financeiros
- **Gráfico de Rosca (Categorias)**: Onde seu dinheiro está concentrado (Alimentação, Moradia, Transporte, etc.).
- **Evolução Temporal Diária**: Linha cronológica mostrando os dias de maior desembolso financeiro.
- **Top 5 Maiores Gastos**: Lista das 5 despesas mais pesadas do mês para tomada de decisão imediata.
- **Próximos Vencimentos**: Lista com contagem regressiva (ex: *"Vence hoje"*, *"Em 2 dias"*) para você nunca mais pagar juros por atraso.

### 4.2 Consultoria Financeira com IA (Google Gemini)
No topo do Dashboard, você encontra o card de **Análise Financeira Inteligente**:
- Clique em **"✨ Analisar minhas finanças"** para obter um diagnóstico aprofundado do mês selecionado.
- A IA avalia a relação entre receitas e despesas, o peso de cartões de crédito e as categorias de maior gasto, entregando:
  - 📊 **Diagnóstico Geral da Saúde Financeira**
  - ⚠️ **Pontos de Atenção & Alertas de Risco**
  - 🎯 **Metas Práticas e Ações de Otimização**
- **Cota Diária**: Para garantir estabilidade e alta disponibilidade, cada usuário tem direito a **2 análises por dia**, renovadas à meia-noite (horário de Brasília).

---

## 5. Módulo de Despesas: Controle Rigoroso de Saídas

Acesse o menu **Despesas** para visualizar e gerenciar todos os lançamentos.

### 5.1 Despesas À Vista / Pontuais
1. Clique em **"+ Nova Despesa"**.
2. Insira a **Descrição** (ex: *Farmácia*), **Valor** (ex: *R$ 85,00*), **Data** e **Categoria**.
3. Selecione a **Forma de Pagamento** (*PIX, Débito Bancário, Dinheiro em Espécie*).
4. Defina o status (*Pago* ou *Pendente*).
5. Clique em **"Salvar Despesa"**.

### 5.2 Despesas Parceladas (Motor 1/N)
Ao fazer compras parceladas (ex: *Notebook em 10x de R$ 350,00*):
1. No formulário de despesa, marque o tipo **Parcelada**.
2. Digite a quantidade de parcelas (ex: `10`).
3. O KipsonFlow cria automaticamente as 10 parcelas (`1/10`, `2/10`, ..., `10/10`) distribuídas nos meses seguintes, permitindo que você visualize seu comprometimento de renda a longo prazo.

### 5.3 Despesas Fixas e Recorrentes
Para contas regulares (ex: *Aluguel*, *Internet*, *Condomínio*, *Streaming*):
1. Marque o tipo **Fixa / Recorrente**.
2. O sistema replica o lançamento para os meses subsequentes, garantindo previsão orçamentária sem que você precise recadastrar todo mês.

### 5.4 Filtros, Busca, Ações em Lote e Lixeira
- **Abas Organizadoras**:
  - *Mês Atual*: Despesas do mês em visualização.
  - *Fixas*: Lista de todas as contas recorrentes ativas.
  - *Parceladas*: Visão consolidada de todos os contratos e compras parceladas.
  - *Arquivo Histórico*: Histórico global acumulado.
  - *Lixeira*: Despesas excluídas. Você pode **Restaurar** ou **Excluir Permanentemente**.
- **Ações Rápidas**:
  - Clique na tag de status (*Pendente / Pago*) na tabela para alternar o estado imediatamente.
  - Selecione múltiplas caixas de seleção para **Quitar em Lote** ou **Excluir Selecionados**.

---

## 6. Módulo de Rendas & Assistente Salarial (CLT e PJ)

No menu **Rendas**, cadastre seus proventos com cálculo inteligente de tributos e destinação bancária.

### 6.1 Cadastro CLT com Deduções Oficiais
1. Clique em **"+ Nova Renda"** e escolha o regime **CLT**.
2. Insira seu **Salário Bruto**.
3. O assistente calcula automaticamente o desconto progressivo de **INSS** e a dedução de **IRRF**.
4. Adicione benefícios (ex: *Vale Refeição/Alimentação*) ou deduções adicionais (ex: *Plano de Saúde*).
5. O sistema exibe seu **Salário Líquido Real**.

### 6.2 Cadastro PJ, Pró-Labore e Lucros
1. Selecione o regime **PJ**.
2. Informe o **Faturamento Bruto Mensal** e a alíquota de imposto (**Simples Nacional**).
3. Configure o valor do seu **Pró-Labore** (com INSS) e custos da empresa (contabilidade, ferramentas).
4. O KipsonFlow calcula a **Distribuição de Lucros Isenta** e o valor líquido a receber.

### 6.3 Divisão de Salário em Múltiplas Contas
Deseja aplicar a metodologia dos potes ou divisão orçamentária?
1. Na seção de destino bancário, escolha **"Dividir em Múltiplas Contas"**.
2. Adicione as fatias:
   - *Conta Corrente (Gastos Diários)*: R$ 4.000,00
   - *Conta de Investimentos (Ações/Fundos)*: R$ 1.500,00
   - *Poupança (Reserva de Emergência)*: R$ 500,00
3. O validador confirma visualmente se a soma das parcelas corresponde exatamente a 100% do salário líquido.

### 6.4 Ação "Creditar no Banco"
- Ao receber o salário no dia do pagamento, clique no botão **"Creditar no Banco"**.
- O sistema gera as transações de entrada nas contas bancárias configuradas e atualiza os saldos instantaneamente.
- O botão se transforma no selo **"✓ Creditado (AAAA-MM)"**, prevenindo créditos duplicados no mesmo mês.

---

## 7. Módulo de Cartões de Crédito & Faturas

No menu **Cartões**, você controla seus cartões físicos e virtuais.

```
┌─────────────────────────────────────────────────────────────┐
│ 💳 Nubank Ultravioleta (Mastercard Black)                   │
│ Limite: R$ 15.000,00 │ Utilizado: R$ 3.420,00 │ Disp: R$ 11.580│
│ Fechamento: Dia 25   │ Vencimento: Dia 05                  │
│ ⭐ MELHOR DIA DE COMPRA: DIA 26                              │
└─────────────────────────────────────────────────────────────┘
```

### 7.1 Cadastro de Cartão e Cálculo do Melhor Dia
- Cadastre o nome, bandeira, cor de identificação, limite total, dia de fechamento e dia de vencimento.
- O KipsonFlow calcula automaticamente o **Melhor Dia de Compra** (o dia seguinte ao fechamento), oferecendo até 40 dias de prazo para quitação da compra.

### 7.2 Acompanhamento de Faturas (Aberta, Fechada, Paga)
- As faturas são geradas mês a mês com base na data das despesas vinculadas àquele cartão.
- Despesas feitas após o dia de fechamento entram automaticamente na fatura do mês subsequente.

### 7.3 Pagamento e Baixa da Fatura
1. Quando a fatura fechar, clique em **"Pagar Fatura"**.
2. Selecione a **Conta Bancária** que efetuará o pagamento.
3. O sistema:
   - Debita o valor total da fatura da conta bancária escolhida.
   - Marca todas as compras daquela fatura como **Pagas**.
   - Libera o limite do cartão imediatamente.
   - Não duplica as despesas no balanço geral do Dashboard!

---

## 8. Módulo de Bancos, Extrato e Carteira Física

No menu **Bancos**, gerencie todas as suas instituições financeiras e seu dinheiro físico.

### 8.1 Gestão de Contas Correntes, Poupanças e Investimentos
- Cadastre contas em bancos tradicionais (Itaú, Bradesco, BB) ou digitais (Nubank, Inter, C6, Mercado Pago).
- Acompanhe o saldo em tempo real e o extrato consolidado de entradas e saídas.

### 8.2 Carteira em Dinheiro Vivo (Espécie)
O KipsonFlow inclui uma conta nativa chamada **"Carteira (Dinheiro Físico)"**:
- Permite saber exatamente quanto você tem de dinheiro vivo no bolso ou em casa.

### 8.3 Transferências Entre Contas e Operações PIX
- Clique em **"Nova Transferência"** para mover valores entre suas contas (ex: transferir R$ 1.000 da Conta Corrente para a Poupança).
- O sistema debita a origem e credita o destino mantendo a integridade do seu patrimônio total.

### 8.4 Saques Bancários e Pagamentos em Dinheiro
1. **Fez um Saque no Caixa Eletrônico?**
   - Registre como **Saque Bancário**: o valor é debitado do seu banco e creditado na sua **Carteira Física**.
2. **Pagou uma Despesa em Dinheiro Vivo?**
   - Lance a despesa selecionando a forma de pagamento **Dinheiro**: o valor é automaticamente abatido da sua **Carteira Física**.

---

## 9. Pastas de Projetos & Centros de Custo

No menu **Pastas**, organize despesas por finalidades ou projetos específicos:

- **Exemplos de Pastas**:
  - 🏠 *Reforma do Apartamento* (Meta: R$ 25.000,00)
  - ✈️ *Viagem de Férias* (Meta: R$ 8.000,00)
  - 🚗 *Manutenção do Carro* (Meta: R$ 3.500,00)
  - 💍 *Casamento* (Meta: R$ 30.000,00)
- **Barra de Progresso**: O sistema calcula todas as despesas vinculadas à pasta e exibe a porcentagem do teto orçamentário consumida.

---

## 10. Categorias Personalizadas e Tetos Orçamentários

No menu ou modal de **Categorias**:
- Crie novas categorias com nomes sob medida, cores personalizadas e ícones representativos.
- Defina um **Teto Mensal de Gastos** por categoria (ex: limite de *R$ 1.200,00* para *Alimentação*).
- O Dashboard alertará visualmente caso seus gastos daquela categoria se aproximem ou ultrapassem o limite estipulado.

---

## 11. Emissão de Relatórios Executivos (PDF e CSV)

No menu **Relatórios**, gere relatórios analíticos prontos para tomada de decisão ou contabilidade:

```
┌─────────────────────────────────────────────────────────────┐
│ 📄 RELATÓRIO FINANCEIRO EXECUTIVO — KIPSONFLOW              │
│ Período: 01/08/2026 a 31/08/2026 │ Emitido em: 24/08/2026  │
│                                                             │
│ Resumo:                                                     │
│ (+) Total de Receitas: R$ 12.500,00                         │
│ (-) Total de Despesas: R$ 6.230,00                          │
│ (=) Saldo Operacional: R$ 6.270,00                          │
│                                                             │
│ Detalhamento de Lançamentos:                                │
│ ─────────────────────────────────────────────────────────── │
│ Data       │ Descrição         │ Categoria   │ Valor        │
│ 05/08/2026 │ Salário Principal │ Renda       │ R$ 12.500,00 │
│ 07/08/2026 │ Aluguel           │ Moradia     │ R$ 2.400,00  │
│ 10/08/2026 │ Supermercado      │ Alimentação │ R$ 780,50    │
└─────────────────────────────────────────────────────────────┘
```

1. **Exportação em PDF**: Gera instantaneamente um documento formal com design executivo, pronto para impressão ou envio por e-mail.
2. **Exportação em CSV**: Baixa uma planilha organizada, ideal para abrir no Microsoft Excel ou Google Planilhas.

---

## 12. Sincronização em Nuvem, Backup JSON e PWA Offline

### Sincronização com o Firebase Cloud Firestore
- Seus dados são salvos localmente no navegador e replicados automaticamente no Firestore.
- Para verificar o status, clique no botão de sincronização na barra superior:
  - 🟢 **Online / Sincronizado**: *"Seus dados estão sincronizados com segurança na nuvem e disponíveis nos seus dispositivos."*
  - 🟠 **Offline / Aguardando conexão**: *"Você está offline. As alterações serão sincronizadas automaticamente quando a conexão for restabelecida."*
  - 🔄 **Sincronizando...**: Envio de dados pendentes em andamento.
  - 🔴 **Erro de sincronização**: Aviso em caso de falha de rede temporária.

### Backup e Restauração em JSON
- Acesse as **Configurações (⚙️)** no menu superior:
  - **Exportar Backup JSON**: Salva todo o banco de dados em um arquivo seguro no seu computador/celular.
  - **Importar Backup JSON**: Restaura lançamentos, contas e cartões com validação estrutural.

### Instalação como App (PWA)
- No celular (Android/iOS) ou computador (Chrome/Edge): clique em **"Instalar Aplicativo"** ou **"Adicionar à Tela de Início"** para utilizar o KipsonFlow como aplicativo nativo.

---

## 13. Perguntas Frequentes (FAQ) & Dicas de Especialista

### ❓ P: Ao pagar uma fatura de cartão de crédito, meus gastos do mês duplicam?
**R:** Não! O KipsonFlow possui um algoritmo inteligente de conciliação: a fatura debita da sua conta bancária e marca as compras do cartão como pagas, sem duplicar os valores no cálculo do total de despesas do Dashboard.

### ❓ P: O que acontece se eu cadastrar despesas sem internet?
**R:** A aplicação continua funcionando normalmente. As despesas são salvas no armazenamento do dispositivo e entram na fila de sincronização. Assim que você se conectar à internet, o KipsonFlow envia tudo para o Firestore automaticamente.

### ❓ P: Como faço para migrar do Modo Demonstração para minha conta real?
**R:** Basta clicar no botão **"Criar minha conta"** no banner superior ou na tela de login. Ao registrar sua conta, você terá um cofre limpo e sincronizado nos seus dispositivos.

### 💡 Dica de Ouro:
*Reserve 5 minutos toda sexta-feira para conciliar suas contas e conferir os Próximos Vencimentos no Dashboard. Esse hábito simples garante 100% de controle e elimina juros desnecessários!*

---

<div align="center">
  <strong>KipsonFlow — Excelência, Precisão e Liberdade Financeira.</strong> 🚀
</div>
