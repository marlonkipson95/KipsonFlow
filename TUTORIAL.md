# 📘 Guia Completo e Manual de Uso — FinanFlow

Bem-vindo ao **FinanFlow**, seu sistema completo de gestão financeira pessoal e empresarial. Este guia foi elaborado para apresentar todas as funcionalidades da aplicação de forma clara, prática e passo a passo, permitindo que você organize receitas, despesas, cartões de crédito, contas bancárias e relatórios com total precisão.

---

## 📑 Índice

1. [Acesso e Autenticação](#1-acesso-e-autenticação)
2. [Visão Geral e Navegação](#2-visão-geral-e-navegação)
3. [Dashboard Financeiro](#3-dashboard-financeiro)
4. [Gestão de Despesas](#4-gestão-de-despesas)
   - [Tipos de Lançamento (À Vista, Fixa e Parcelada)](#tipos-de-lançamento)
   - [Filtros, Busca e Ações em Lote](#filtros-busca-e-ações-em-lote)
   - [Lixeira e Histórico](#lixeira-e-histórico)
5. [Fontes de Renda e Salários](#5-fontes-de-renda-e-salários)
   - [Regimes CLT, PJ e Outras Rendas](#regimes-clt-pj-e-outras-rendas)
   - [Destinação Bancária e Divisão entre Contas](#destinação-bancária-e-divisão-entre-contas)
   - [Crédito Automático no Banco](#crédito-automático-no-banco)
6. [Cartões de Crédito e Faturas](#6-cartões-de-crédito-e-faturas)
   - [Ciclos de Fatura e Melhor Dia de Compra](#ciclos-de-fatura-e-melhor-dia-de-compra)
   - [Pagamento e Baixa de Faturas](#pagamento-e-baixa-de-faturas)
7. [Bancos, Contas, Extratos e Carteira](#7-bancos-contas-extratos-e-carteira)
   - [Contas Bancárias e Carteira em Dinheiro](#contas-bancárias-e-carteira-em-dinheiro)
   - [Transferências Internas e PIX](#transferências-internas-e-pix)
   - [Saques e Pagamentos em Espécie](#saques-e-pagamentos-em-espécie)
8. [Pastas, Projetos e Orçamentos](#8-pastas-projetos-e-orçamentos)
9. [Categorias Personalizadas](#9-categorias-personalizadas)
10. [Relatórios e Exportação (PDF e CSV)](#10-relatórios-e-exportação-pdf-e-csv)
11. [Configuração do Firebase e Backup](#11-configuração-do-firebase-e-backup)
12. [Dicas e Boas Práticas](#12-dicas-e-boas-práticas)

---

## 1. Acesso e Autenticação

Ao abrir o FinanFlow, você tem opções flexíveis de acesso:

- **Login com E-mail e Senha**: Para usuários já cadastrados no Firebase Authentication.
- **Criar Conta**: Cadastro seguro informando seu Nome Completo, E-mail e Senha.
- **Login com Google**: Autenticação com 1 clique usando sua conta Google institucional ou pessoal.
- **Esqueci Minha Senha**: Envia um e-mail de recuperação seguro do Firebase para redefinição.
- **Modo Demonstração (Testar sem Login)**: Permite explorar todo o app instantaneamente com dados pré-carregados armazenados localmente no seu navegador.

---

## 2. Visão Geral e Navegação

A barra de navegação superior (**Navbar**) dá acesso rápido a todas as áreas:

- **Dashboard**: Painel de indicadores e métricas consolidadas do mês.
- **Despesas**: Listagem completa, filtros, agendamentos e parcelamentos.
- **Rendas**: Cadastro de salários (CLT/PJ) e lançamentos de receitas.
- **Cartões**: Controle de limites, datas de fechamento/vencimento e faturas.
- **Bancos**: Saldos em tempo real, extrato unificado, PIX, transferências e dinheiro em espécie.
- **Pastas**: Organização por projetos ou centros de custo.
- **Relatórios**: Análises avançadas com exportação em PDF e planilha CSV.
- **Botão "+ Nova Despesa"**: Atalho global acessível de qualquer tela.
- **Alternador de Tema (Modo Claro / Modo Escuro)**: Conforto visual ajustável.
- **Configurações e Logout**: Gestão de perfil e credenciais do banco de dados.

---

## 3. Dashboard Financeiro

O **Dashboard** é o seu centro de comando. Ele calcula automaticamente:

1. **Saldos Bancários & Liquidez Disponível**:
   - **Saldo Total Disponível**: Soma real de todas as contas bancárias ativas mais o saldo da carteira física.
   - **Em Contas Bancárias**: Total depositado em contas correntes, digitais, poupanças e investimentos.
   - **Dinheiro em Espécie (Carteira)**: Valor disponível fisicamente em mãos.
   - **Pílulas de Saldos Individuais**: Visualização direta do saldo atual de cada banco.

2. **Cards de Métricas do Mês**:
   - **Total de Receitas (Líquido)**: Total de ganhos previstos/creditados.
   - **Total de Despesas**: Soma de todas as despesas do mês selecionado.
   - **Total Quitado (Pago)**: Quanto já saiu efetivamente das suas contas ou carteira.
   - **Total a Pagar (Pendente / Agendado)**: Compromissos que ainda vão vencer.
   - **Saldo do Mês (Balanço)**: Receitas líquidas subtraídas das despesas.

3. **Gráficos e Alertas**:
   - **Distribuição por Categoria**: Gráfico interativo em rosca mostrando onde seu dinheiro está sendo gasto.
   - **Evolução Temporal dos Gastos**: Gráfico de linha mostrando o fluxo financeiro ao longo dos dias do mês.
   - **Top 5 Maiores Gastos**: As despesas mais significativas do período para tomada de decisão rápida.
   - **Próximos Vencimentos**: Alertas com contagem regressiva para contas prestes a vencer.

---

## 4. Gestão de Despesas

### Tipos de Lançamento
Ao clicar em **"+ Nova Despesa"**, preencha os dados e escolha o tipo adequado:

1. **Despesa À Vista / Única**:
   - Para compras do dia a dia pagas via PIX, Débito, Dinheiro ou Boleto.
   - Selecione a data, o valor, a categoria e a conta bancária de origem.
2. **Despesa Parcelada**:
   - Informe o **Valor Total** ou o **Valor da Parcela** e a quantidade de parcelas (ex: 12x).
   - O FinanFlow gera todas as parcelas automaticamente mês a mês (ex: 1/12, 2/12...), permitindo acompanhar seu fluxo futuro.
3. **Despesa Fixa / Recorrente**:
   - Para contas mensais (aluguel, condomínio, internet, assinaturas de streaming, etc.).
   - São geradas com recorrência automática para os meses seguintes.

### Integração com Cartão de Crédito
- Se a forma de pagamento for **Cartão de Crédito**, selecione o cartão desejado.
- O sistema calcula a fatura correta com base no **Dia de Fechamento** do cartão (compras feitas após o fechamento caem automaticamente na fatura do mês seguinte).

### Filtros, Busca e Abas
- **Abas Organizadoras**:
  - *Mês Atual*: Despesas do período em exibição.
  - *Fixas & Recorrentes*: Todas as despesas configuradas como recorrentes.
  - *Parceladas*: Visão consolidada de todas as compras parceladas e parcelas restantes.
  - *Arquivo / Histórico*: Consulta rápida a despesas de períodos anteriores.
  - *Lixeira*: Itens excluídos com opção de restaurar ou excluir permanentemente.
- **Filtros Avançados**: Filtre por categoria, status (*Pago, Pendente, Agendado*), pasta/projeto e pesquise por qualquer palavra na descrição.
- **Ações Rápidas**:
  - Clique no status para alternar rapidamente entre *Pendente* e *Pago*.
  - Use a seleção múltipla para **Quitar em Lote** ou **Excluir Selecionados**.

---

## 5. Fontes de Renda e Salários

No módulo **Rendas**, você pode cadastrar e administrar todas as suas receitas fixas e variáveis:

### Regimes de Trabalho
- **CLT**: Assistente integrado de cálculo com salário bruto, desconto oficial do INSS, IRRF por faixa e benefícios adicionais (vale alimentação, vale refeição, etc.), calculando o **Salário Líquido Real**.
- **PJ (Pessoa Jurídica)**: Faturamento bruto mensal, alíquota de impostos (Simples Nacional), pró-labore, custos operacionais da empresa e distribuição de lucros isenta.
- **Outras Rendas / Freelance**: Ganhos esporádicos, aluguéis, dividendos e rendimentos de investimentos.

### Destinação Bancária Inteligente
Ao cadastrar uma renda, configure onde o dinheiro será creditado:
- **Conta Única**: Todo o valor líquido é direcionado a uma conta bancária principal (ex: Nubank, Itaú, etc.).
- **Dividir em Múltiplas Contas (Divisão de Salário)**: Permite distribuir o salário líquido entre diferentes contas bancárias com valores definidos (ex: R$ 3.000 para a conta de despesas correntes, R$ 1.500 para a conta de investimentos e R$ 500 para a reserva de emergência). O sistema avisa se a soma bate exatamente com o líquido!

### Ação "Creditar no Banco"
- Com apenas 1 clique no botão **"Creditar no Banco"**, o FinanFlow gera a transação de entrada na(s) conta(s) bancária(s) selecionada(s) e atualiza o saldo imediatamente.
- O sistema detecta o mês correspondente e exibe a etiqueta **"✓ Creditado (AAAA-MM)"**, evitando créditos duplicados no mesmo mês.

---

## 6. Cartões de Crédito e Faturas

No módulo **Cartões**, você visualiza o ciclo de vida completo dos seus cartões de crédito:

### Funcionalidades
1. **Cadastro de Cartões**:
   - Defina o nome do cartão, bandeira, cor visual, limite total, dia de fechamento e dia de vencimento.
2. **Cálculo do "Melhor Dia de Compra"**:
   - O sistema indica exatamente o melhor dia para compras (1 dia após o fechamento), garantindo o prazo máximo para pagamento.
3. **Limite Utilizado e Disponível**:
   - Barra de progresso dinâmica que atualiza conforme você cadastra despesas parceladas ou à vista no cartão.
4. **Agrupamento de Faturas**:
   - Faturas separadas por mês com status claros:
     - 🟡 **Aberta**: Fatura corrente acumulando compras.
     - 🔵 **Fechada**: Fatura fechada aguardando pagamento.
     - 🟢 **Paga**: Fatura liquidada.

### Pagamento e Baixa da Fatura
- Clique em **"Pagar Fatura"** para quitar a fatura do cartão.
- Escolha a **Conta Bancária** de onde sairá o dinheiro.
- O FinanFlow debita o valor da conta bancária no extrato e marca todas as despesas daquela fatura como **Pagas** simultaneamente, sem duplicar despesas no balanço geral!

---

## 7. Bancos, Contas, Extratos e Carteira

O módulo **Bancos** centraliza toda a movimentação financeira com controle rigoroso de saldos:

### Tipos de Conta Suportados
- **Conta Corrente**
- **Conta Salário**
- **Conta Digital / Pagamentos**
- **Poupança / Reserva**
- **Investimentos**
- **Carteira (Dinheiro em Espécie)**: Registra o dinheiro físico que você tem na carteira.

### Extrato Cronológico Unificado
- Veja todas as entradas, saídas, PIX, transferências, salários e saques em uma linha do tempo clara.
- Filtre por conta específica ou veja o consolidado de todas as contas.

### Operações Financeiras Disponíveis

1. **Nova Movimentação (Entrada ou Saída)**:
   - Registre receitas avulsas ou despesas bancárias diretas com atualização imediata do saldo.
2. **Transferência Entre Contas**:
   - Transfere valores de uma conta para outra (ex: do Itaú para o Nubank).
   - O sistema debita a conta de origem e credita a conta de destino mantendo a integridade do seu patrimônio.
3. **PIX (Enviado / Recebido)**:
   - Registro detalhado de transações instantâneas com chave PIX e descrição.
4. **Saque Bancário (Bancos ➔ Dinheiro Físico)**:
   - Realize um saque: o sistema debita da sua conta bancária e **credita automaticamente na sua Carteira de Dinheiro em Espécie**.
5. **Pagamento em Dinheiro (Dinheiro ➔ Despesa)**:
   - Pague despesas em dinheiro vivo: o sistema quita a despesa e **abate o saldo da sua Carteira Física**.

---

## 8. Pastas, Projetos e Orçamentos

No módulo **Pastas**, você categoriza despesas por contextos específicos:

- **Criação de Pastas**: Crie pastas como *"Reforma da Casa"*, *"Viagem de Férias"*, *"Casamento"*, *"Empresa/Projeto X"*, *"Carro"*.
- **Meta de Orçamento (Teto de Gastos)**: Defina um limite máximo para a pasta.
- **Acompanhamento Visual**: Veja quanto já foi consumido do orçamento da pasta e o percentual restante.
- Ao cadastrar qualquer despesa, você pode vinculá-la a uma pasta correspondente.

---

## 9. Categorias Personalizadas

Organize seus lançamentos por categorias coloridas com ícones expressivos:

- **Categorias Padrão**: Alimentação, Moradia, Transporte, Saúde, Educação, Lazer, Vestuário, Assinaturas, Salário, Investimentos, etc.
- **Gerenciador de Categorias**:
  - Crie novas categorias com nomes personalizados.
  - Escolha cores distintas para facilitar a identificação nos gráficos.
  - Defina limites mensais por categoria para receber alertas quando estiver próximo de estourar a meta.

---

## 10. Relatórios e Exportação (PDF e CSV)

No módulo **Relatórios**, você gera relatórios executivos para análise e contabilidade:

### Filtros Personalizados
- Selecione o período (*Mês Atual, Mês Anterior, Últimos 3 meses, Ano Corrente ou Intervalo Customizado*).
- Filtre por tipos (*Despesas, Receitas, Transferências, Faturas*), categorias, contas bancárias e status.

### Exportação em PDF Profissional
- Clique em **"Exportar PDF"** para gerar um documento elegante e pronto para impressão contendo:
  - Cabeçalho executivo com data de emissão e período.
  - Resumo de indicadores financeiros (Total de Entradas, Saídas e Saldo Líquido).
  - Tabela detalhada e zebrada com todas as transações, datas, categorias e valores formatados em Real (BRL).
  - Totalizadores ao final do relatório.

### Exportação em Planilha CSV (Excel / Google Sheets)
- Clique em **"Exportar CSV"** para baixar um arquivo compatível com Excel, Google Planilhas e softwares de contabilidade.

---

## 11. Configuração do Firebase e Backup

O FinanFlow foi projetado para funcionar de forma autônoma e com sincronização em nuvem:

### Modo Demonstração / Local
- Os dados são salvos no armazenamento local (`localStorage`) do navegador, garantindo que você nunca perca suas informações durante testes.

### Conexão com o Firebase Cloud Firestore
Para sincronizar seus dados em múltiplos dispositivos (celular, tablet e computador):
1. Acesse o [Firebase Console](https://console.firebase.google.com/).
2. Crie um projeto gratuito e habilite **Authentication (E-mail/Senha e Google)** e **Cloud Firestore Database**.
3. Obtenha as chaves de configuração Web (`apiKey`, `authDomain`, `projectId`, etc.).
4. Clique no ícone de **Configurações (⚙️)** no topo do app e cole suas credenciais, ou insira no arquivo `firebaseconfig.js`.

### Backup e Restauração de Dados
- Na tela de configurações, você pode:
  - **Exportar Backup JSON**: Salva todo o banco de dados do usuário em um arquivo seguro.
  - **Importar Backup JSON**: Restaura lançamentos, cartões e contas a qualquer momento.

---

## 12. Dicas e Boas Práticas

1. **Rotina Semanal de Conciliação**:
   - Reserve 5 minutos na semana para conferir se todos os gastos do PIX, cartões e dinheiro foram registrados.
2. **Aproveite o Melhor Dia de Compra**:
   - Sempre consulte o card do seu cartão antes de uma compra de maior valor para aproveitar até 40 dias de prazo para pagamento da fatura.
3. **Separe as Rendas por Objetivos**:
   - Utilize a funcionalidade de **Divisão de Salário** nas Rendas para transferir automaticamente valores para a poupança/investimentos assim que o pagamento cair.
4. **Acompanhe o Dashboard no Início e Fim do Mês**:
   - No início do mês, visualize as contas a pagar no widget de métricas. No final do mês, analise o gráfico de rosca para identificar onde economizar no próximo ciclo.

---

**FinanFlow — Seu controle financeiro completo, inteligente e descomplicado.** 🚀
