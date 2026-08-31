# REGRAS DE NEGÓCIO, CÁLCULOS E MODELAGEM MATEMÁTICA — KIPSONFLOW

> **Versão:** 2.0.0  
> **Status:** MESTRE NORMATIVO  
> **Última Revisão:** 2026-08-30

---

## 1. PRINCÍPIOS FUNDAMENTAIS DE NEGÓCIO

1. **Prioridade Absoluta:** Integridade de Dados > Isolamento Multi-tenant > Exatidão Centesimal > Preservação Histórica > Velocidade de Resposta.
2. **Imutabilidade Destrutiva Proibida:** Nenhuma migração ou operação de limpeza pode apagar documentos legítimos dos usuários no Firestore.
3. **Moeda Padrão:** Real Brasileiro (BRL / R$), com arredondamento centesimal padrão ($\text{half-up}$ para 2 casas decimais).
4. **Tratamento Temporal:** Fuso horário local do usuário com datas salvas no formato canônico `YYYY-MM-DD` e timestamps em padrão ISO 8601 UTC.

---

## 2. REGRAS DE GESTÃO DE DESPESAS (EXPENSES)

### Regra 01: Classificação de Lançamentos
Todo lançamento de despesa deve pertencer estritamente a um dos três tipos:
1. **Única (`unica`):** Compra ou despesa avulsa que ocorre em uma data pontual.
2. **Fixa / Recorrente (`recorrente`):** Compromisso contínuo (aluguel, condomínio, internet, assinaturas) que se repete ao longo do tempo.
3. **Parcelada (`parcelada`):** Compra dividida em $N$ prestações mensais sucessivas.

---

### Regra 02: Geração e Matemática de Parcelamentos
- Ao criar uma despesa parcelada com valor total $V$ e número de parcelas $N$:
  $$\text{Valor da Parcela Base} = \left\lfloor \frac{V}{N} \times 100 \right\rfloor \div 100$$
  $$\text{Resíduo Centesimal} = V - (\text{Valor da Parcela Base} \times N)$$
- O resíduo centesimal é somado à primeira parcela para garantir que $\sum_{i=1}^{N} \text{Parcela}_i = V$ com precisão exata.
- **Tratamento de Calendário:** Se uma compra parcelada é feita no dia 31 de janeiro em 3x:
  - Parcela 1: 31 de janeiro
  - Parcela 2: 28 (ou 29) de fevereiro (último dia do mês)
  - Parcela 3: 31 de março
  O cálculo usa $\text{Math.min}(\text{diaOriginal}, \text{ultimoDiaDoMes})$ para evitar estouros para o mês seguinte.

---

### Regra 03: Projeção Dinâmica de Despesas Recorrentes
- Uma despesa recorrente **não é duplicada fisicamente no banco** para cada mês futuro.
- O motor de projeção `state.getFolderExpensesForMonth(targetYearMonth)` projeta virtualmente a despesa no mês de destino se:
  1. $\text{targetYearMonth} \ge \text{yearMonth}(\text{startDate})$
  2. Caso possua $\text{endDate}$, $\text{targetYearMonth} \le \text{yearMonth}(\text{endDate})$
  3. $\text{recurrenceStatus} \neq \text{'canceled'}$
- A data no mês projetado assume `${targetYearMonth}-${String(dueDay).padStart(2, '0')}` ajustada ao último dia do mês caso o mês tenha menos dias que o `dueDay`.

---

## 3. REGRAS DE CARTÕES DE CRÉDITO E CICLO DE FATURAS

```mermaid
graph LR
    Compra[Data da Compra] --> Condicao{Data <= Dia de Fechamento?}
    Condicao -- Sim --> FaturaMesAtual[Fatura do Mês Corrente]
    Condicao -- Não --> FaturaMesSeguinte[Fatura do Mês Subsequente]
    FaturaMesAtual --> Vencimento[Vencimento no Dia de Vencimento]
    FaturaMesSeguinte --> VencimentoSeguinte[Vencimento no Mês Subsequente]
```

### Regra 04: Atribuição Automática à Fatura
Dado um cartão com dia de fechamento $F$ (`closingDay`) e dia de vencimento $V$ (`dueDay`):
1. Se o dia da compra $D \le F$, a despesa pertence à fatura do mês da compra (`YYYY-MM`).
2. Se o dia da compra $D > F$, a despesa é lançada automaticamente na fatura do mês seguinte ($\text{mês} + 1$).
3. **Melhor Dia de Compra:** O dia imediatamente posterior ao fechamento ($F + 1$).

---

### Regra 05: Fórmulas de Fatura e Limite
- **Valor Total da Fatura:**
  $$\text{Valor Total} = \sum_{\text{despesas na fatura}} \text{amount}$$
- **Valor em Aberto:**
  $$\text{Valor em Aberto} = \max\left(0, \text{Valor Total} - \sum_{\text{pagamentos registrados}} \text{amount}\right)$$
- **Limite Disponível:**
  $$\text{Limite Disponível} = \text{Limite Total} - \sum_{\text{todas as compras pendentes de quitação}} \text{amount}$$
- **Percentual de Utilização do Limite:**
  $$\% \text{ Usado} = \min\left(100, \left(\frac{\text{Limite Utilizado}}{\text{Limite Total}}\right) \times 100\right)$$

---

### Regra 06: Estados do Ciclo de Vida da Fatura
1. `ABERTA`: Fatura em curso ou fechada com $\text{Valor Pago} = 0$ e data corrente $\le$ Data de Vencimento.
2. `PARCIAL`: $0 < \text{Valor Pago} < \text{Valor Total}$.
3. `PAGA`: $\text{Valor Pago} \ge \text{Valor Total}$.
4. `VENCIDA`: $\text{Valor em Aberto} > 0$ e data corrente $>$ Data de Vencimento.
5. `FUTURA`: Fatura de meses posteriores ao mês corrente.

---

## 4. REGRAS DE CONTAS BANCÁRIAS E LIQUIDEZ

### Regra 07: Saldo Realizado vs. Saldo Projetado
- **Saldo Atual Realizado (Em Caixa Hoje):**
  $$\text{Saldo Atual} = \text{Saldo Inicial} + \sum \text{Entradas Efetivadas até Hoje} - \sum \text{Saídas Efetivadas até Hoje}$$
- **Saldo Projetado (Fim do Mês / Período):**
  $$\text{Saldo Projetado} = \text{Saldo Atual} + \sum_{\text{futuras no mês}} \text{Receitas Previstas} - \sum_{\text{futuras no mês}} \text{Despesas Pendentes/Agendadas}$$

---

### Regra 08: Partidas Dobradas em Transferências
Ao transferir o valor $X$ da Conta $A$ para a Conta $B$:
1. Registra-se uma transação de saída (`EXPENSE`) na Conta $A$ de valor $X$.
2. Registra-se uma transação de entrada (`INCOME`) na Conta $B$ de valor $X$.
3. Ambas compartilham o mesmo `transferGroupKey` no campo `referenceId`.
4. **Conservação Patrimonial:** O patrimônio financeiro líquido global ($\text{Total Contas}$) permanece inalterado ($\Delta = 0$), impedindo receitas ou despesas artificiais nos relatórios.

---

### Regra 09: Saques para Carteira (Dinheiro em Espécie)
- O saque debita a conta bancária de origem e credita a entidade `"Carteira (Dinheiro em Espécie)"`.
- Permite que pagamentos feitos fisicamente com dinheiro em espécie sejam abatidos da carteira sem distorcer o extrato bancário oficial.

---

## 5. REGRAS DE SEGREGAÇÃO PESSOAL vs. TERCEIROS E PIX

### Regra 10: Responsabilidade de Gastos
- Toda despesa possui um `personId`:
  - `personId === 'me'`: Gasto de consumo próprio do titular.
  - `personId !== 'me'`: Gasto realizado para outra pessoa (parente, amigo, colega de trabalho).

---

### Regra 11: Ciclo de Reembolso de Terceiros
Para cada terceiro cadastrado:
$$\text{Total Gasto Terceiro} = \sum_{e \in \text{despesas do terceiro}} e.\text{amount}$$
$$\text{Total Reembolsado} = \sum_{e \in \text{despesas do terceiro}} e.\text{reimbursedAmount}$$
$$\text{Saldo Pendente a Receber} = \text{Total Gasto Terceiro} - \text{Total Reembolsado}$$

- Ao receber um PIX ou transferência do terceiro via `linkPixTransferToExpense()`:
  - O valor recebido abate o saldo pendente da despesa até o teto do valor nominal.
  - Se $\text{Saldo Pendente} \le 0.001 \rightarrow \text{Status} = \text{'settled'}$ (Quitado).
  - Se $0 < \text{Reembolsado} < \text{Total} \rightarrow \text{Status} = \text{'partial'}$ (Parcial).

---

## 6. MODELO TRIBUTÁRIO BRASILEIRO E ESTIMATIVAS DE GANHOS (2026)

### Regra 12: Tabela Progressiva do INSS 2026 (CLT)
Portaria Interministerial MPS/MF nº 13/2026:
- Teto Salarial de Contribuição: **R$ 8.475,55**
- Contribuição Máxima: **R$ 988,09**

| Faixa Salarial (R$) | Alíquota | Cálculo da Parcela na Faixa |
| :--- | :--- | :--- |
| Até R$ 1.621,00 | 7,5% | $\text{Salário na Faixa} \times 0,075$ |
| De R$ 1.621,01 até R$ 2.902,84 | 9,0% | $(\text{Salário na Faixa} - 1621,00) \times 0,090$ |
| De R$ 2.902,85 até R$ 4.354,27 | 12,0% | $(\text{Salário na Faixa} - 2902,84) \times 0,120$ |
| De R$ 4.354,28 até R$ 8.475,55 | 14,0% | $(\text{Salário na Faixa} - 4354,27) \times 0,140$ |

---

### Regra 13: Deduções do IRRF 2026 e Desconto Simplificado
O sistema compara automaticamente duas opções e adota a mais vantajosa para o trabalhador:
1. **Deduções Legais:**
   $$\text{Deduções} = \text{INSS} + (\text{Nº Dependentes} \times 189,59) + \text{Outras Deduções Oficiais}$$
2. **Desconto Simplificado Mensal:**
   $$\text{Desconto Simplificado} = \text{R\$} \ 607,20$$
3. **Base de Cálculo do IRRF:**
   $$\text{Base IRRF} = \max(0, \text{Salário Bruto} - \max(\text{Deduções Legais}, \text{Desconto Simplificado}))$$

---

### Regra 14: Tabela Progressiva do IRRF 2026 e Redução Especial (Lei nº 15.270/2025)

| Base de Cálculo Mensal (R$) | Alíquota | Parcela a Deduzir (R$) |
| :--- | :--- | :--- |
| Até R$ 2.428,80 | 0,0% | R$ 0,00 (Isento) |
| De R$ 2.428,81 até R$ 2.826,65 | 7,5% | R$ 182,16 |
| De R$ 2.826,66 até R$ 3.751,05 | 15,0% | R$ 394,16 |
| De R$ 3.751,06 até R$ 4.664,68 | 22,5% | R$ 675,49 |
| Acima de R$ 4.664,68 | 27,5% | R$ 908,73 |

**Redução Especial da Lei nº 15.270/2025:**
- Para rendimentos tributáveis de **até R$ 5.000,00**: redução máxima de **R$ 312,89**, zerando integralmente o imposto retido.
- Para rendimentos de **R$ 5.000,01 até R$ 7.350,00**:
  $$\text{Redução} = \max(0, 978,62 - (0,133145 \times \text{Rendimentos Tributáveis}))$$
- Para rendimentos **acima de R$ 7.350,00**: Redução = R$ 0,00.

---

### Regra 15: Cálculo Salarial Líquido e Projeção Anual CLT
$$\text{Salário Líquido Mensal} = \text{Salário Bruto} - \text{INSS} - \text{IRRF Final} - \text{Outras Deduções}$$
$$\text{13º Salário Estimado} = \text{Salário Líquido Mensal}$$
$$\text{1/3 Constitucional de Férias} = \frac{\text{Salário Líquido Mensal}}{3}$$
$$\text{Projeção Anual CLT} = (\text{Salário Líquido Mensal} \times 12) + \text{13º Salário} + \text{1/3 de Férias}$$

---

## 7. REGRAS DE RATEIO BANCÁRIO DE SALÁRIO (`split`)

### Regra 16: Depósito e Rateio Automático
Ao efetivar o crédito de salário no módulo de ganhos (`creditIncomeToBanks`):
1. **Destino Único (`single`):** Credita 100% do valor líquido na conta bancária vinculada.
2. **Destino Dividido (`split`):** Itera sobre o array de `splits` e gera transações de crédito independentes com `referenceId: INCOME_{incomeId}_{bankId}_{yearMonth}_{index}`.
3. Se o salário do mês já foi creditado (verificado pelo prefixo `INCOME_{incomeId}` no extrato do mês), o botão da interface assume o estado `✓ Creditado (YYYY-MM)` impedindo créditos em duplicidade.
