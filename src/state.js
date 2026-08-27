/**
 * Gerenciador de Estado Global da Aplicação FinanFlow (Vanilla JS)
 */

import {
  getTipoLancamento,
  CATEGORIES,
  calculateIncomeOccurrencesInDateRange,
  calculateIncomeAmountForMonth
} from "./utils.js";

class AppState {
  constructor() {
    this.currentUser = null;
    this.expenses = [];
    this.cards = [];
    this.incomes = [];
    this.categories = [];
    this.banks = [];
    this.cardInvoices = [];
    this.bankTransactions = [];
    this.persons = [{ id: "me", name: "Eu", isDefault: true, active: true }];
    this.currentView = "dashboard"; // "expenses" | "dashboard" | "folders" | "cards" | "incomes" | "banks" | "reports"
    this.authMode = "login"; // "login" | "register" | "forgot"
    this.isDemo = typeof localStorage !== "undefined" && localStorage.getItem("kipsonflow_is_demo") === "true";
    this.theme = localStorage.getItem("theme_preference") || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    
    // Configurações das Abas do Dashboard ("overview" | "financial_analysis")
    this.dashboardTab = "overview";
    this.selectedDashboardCardId = typeof localStorage !== "undefined" ? (localStorage.getItem("selected_dash_card_id") || "all") : "all";
    this.dashboardPersonFilter = "all"; // "all" | string (personId) | Array<string>

    // Filtros da Aba de Análise Financeira
    const now = new Date();
    this.analysisYear = now.getFullYear();
    this.analysisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    this.analysisPeriod = "month"; // "month" | "custom"
    this.analysisStartDate = "";
    this.analysisEndDate = "";
    
    // Configurações da Aba "Pastas de Controle"
    this.selectedFolderYear = now.getFullYear();
    this.selectedFolderMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    this.folderSearch = "";
    this.folderStatusFilter = "all"; // "all", "Pago", "Pendente"
    this.folderTypeFilter = "all"; // "all", "unica", "recorrente", "parcelada"

    // Filtros do Painel de Despesas
    this.filters = {
      search: "",
      period: "all", // "all", "today", "last_7_days", "last_30_days", "current_month", "last_month", "current_year", "custom"
      startDate: "",
      endDate: "",
      category: "all",
      status: "all",
      paymentMethod: "all",
      launchType: "all", // "all", "unica", "recorrente", "parcelada"
      expenseType: "all", // mantido para retrocompatibilidade ("all", "fixed", "variable")
      sortBy: "date_desc" // "date_desc", "date_asc", "amount_desc", "amount_asc", "desc_asc", "desc_desc"
    };

    // Filtros do Dashboard Executivo
    this.dashboardPeriod = "month"; // "month" (mês de referência) ou "custom"
    this.dashboardMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    this.dashboardStartDate = "";
    this.dashboardEndDate = "";

    this.editingExpense = null;
    this.isExpenseModalOpen = false;
    this.syncStatus = {
      status: "synced", // "synced" | "syncing" | "error" | "offline"
      pendingCount: 0,
      lastSyncTime: null,
      lastError: null
    };
    this.listeners = new Map();
  }

  setSyncStatus(info) {
    this.syncStatus = {
      ...this.syncStatus,
      ...(info || {})
    };
    this.notify("sync_status_changed", this.syncStatus);
  }

  setExpenseModalOpen(isOpen) {
    this.isExpenseModalOpen = Boolean(isOpen);
  }

  // Registra listener para mudanças
  subscribe(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    return () => this.listeners.get(event).delete(callback);
  }

  notify(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach((cb) => {
        try {
          cb(data);
        } catch (e) {
          console.error("Erro no listener de estado:", e);
        }
      });
    }
  }

  setDemoMode(isDemo) {
    this.isDemo = Boolean(isDemo);
    if (this.isDemo) {
      localStorage.setItem("kipsonflow_is_demo", "true");
    } else {
      localStorage.removeItem("kipsonflow_is_demo");
    }
    this.notify("demo_mode_changed", this.isDemo);
  }

  setUser(user) {
    this.currentUser = user;
    if (user && (user.isDemo || user.uid === "demo-user" || (typeof user.uid === "string" && user.uid.startsWith("demo-")))) {
      this.isDemo = true;
      localStorage.setItem("kipsonflow_is_demo", "true");
    } else if (!user) {
      this.expenses = [];
      this.cards = [];
      this.incomes = [];
      this.categories = [];
      this.banks = [];
      this.cardInvoices = [];
      this.bankTransactions = [];
      this.isDemo = false;
      localStorage.removeItem("kipsonflow_is_demo");
    } else {
      this.isDemo = false;
      localStorage.removeItem("kipsonflow_is_demo");
    }
    this.notify("user_changed", this.currentUser);
  }

  setCategories(categories) {
    this.categories = Array.isArray(categories) ? categories : [];
    this.notify("categories_changed", this.categories);
  }

  setPersons(persons) {
    let cleaned = [];
    if (Array.isArray(persons)) {
      const seenIds = new Set();
      const hasMe = persons.some(p => p && p.id === "me");
      if (!hasMe) {
        cleaned.push({ id: "me", name: "Eu", isDefault: true, active: true });
        seenIds.add("me");
      }

      for (let i = 0; i < persons.length; i++) {
        const item = persons[i];
        if (!item || !item.id) continue;
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        if (item.id === "me") {
          cleaned.push({ id: "me", name: "Eu", isDefault: true, active: true, ...item });
        } else {
          cleaned.push({
            id: item.id,
            name: (item.name || "").trim() || "Pessoa",
            active: item.active !== false,
            color: item.color || "#6366F1",
            createdAt: item.createdAt || new Date().toISOString()
          });
        }
      }
    } else {
      cleaned = [{ id: "me", name: "Eu", isDefault: true, active: true }];
    }
    this.persons = cleaned;
    this.notify("persons_changed", this.persons);
  }

  getPersons(includeInactive = false) {
    const list = Array.isArray(this.persons) && this.persons.length > 0
      ? this.persons
      : [{ id: "me", name: "Eu", isDefault: true, active: true }];
    
    if (includeInactive) return list;
    return list.filter(p => p.active !== false);
  }

  getPersonById(personId) {
    if (!personId || personId === "me") {
      return { id: "me", name: "Eu", isDefault: true, active: true };
    }
    const found = (this.persons || []).find(p => p.id === personId);
    if (found) return found;
    return { id: personId, name: personId === "me" ? "Eu" : (personId || "Outro"), active: true };
  }

  setSelectedDashboardCardId(cardId) {
    this.selectedDashboardCardId = cardId || "all";
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("selected_dash_card_id", this.selectedDashboardCardId);
    }
    this.notify("dashboard_card_changed", this.selectedDashboardCardId);
  }

  setDashboardPersonFilter(filter) {
    this.dashboardPersonFilter = filter || "all";
    this.notify("dashboard_person_filter_changed", this.dashboardPersonFilter);
  }

  getCategories() {
    const standard = CATEGORIES;
    const custom = this.categories || [];
    const seen = new Set();
    const combined = [];

    // Prioriza categorias personalizadas do usuário
    custom.forEach(c => {
      if (!c) return;
      const name = (c.name || c.id || "").trim();
      const lower = name.toLowerCase();
      if (name && !seen.has(lower)) {
        seen.add(lower);
        combined.push({
          id: c.id || name,
          name: name,
          color: c.color || "#6366F1",
          icon: c.icon || "tag",
          bgLight: c.bgLight || "bg-indigo-50 text-indigo-700 border-indigo-200",
          isCustom: true
        });
      }
    });

    // Adiciona categorias padrão do sistema
    standard.forEach(s => {
      if (!s) return;
      const name = (s.name || s.id || "").trim();
      const lower = name.toLowerCase();
      if (name && !seen.has(lower)) {
        seen.add(lower);
        combined.push({
          ...s,
          isCustom: false
        });
      }
    });

    return combined;
  }

  setIncomes(incomes) {
    let cleaned = [];
    if (Array.isArray(incomes)) {
      const seenIds = new Set();
      for (let i = 0; i < incomes.length; i++) {
        const item = incomes[i];
        if (!item || !item.id) continue;
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        cleaned.push(item);
      }
    }
    this.incomes = cleaned;
    this.notify("incomes_changed", this.incomes);
  }

  setDashboardTab(tab) {
    if (["overview", "financial_analysis"].includes(tab)) {
      this.dashboardTab = tab;
      this.notify("dashboard_tab_changed", this.dashboardTab);
    }
  }

  setAnalysisPeriod(period, year = null, month = null, customStart = "", customEnd = "") {
    if (period) this.analysisPeriod = period;
    if (year !== null) this.analysisYear = parseInt(year, 10);
    if (month !== null) this.analysisMonth = month;
    if (customStart !== undefined && customStart !== "") this.analysisStartDate = customStart;
    if (customEnd !== undefined && customEnd !== "") this.analysisEndDate = customEnd;
    this.notify("analysis_period_changed", {
      period: this.analysisPeriod,
      year: this.analysisYear,
      month: this.analysisMonth,
      startDate: this.analysisStartDate,
      endDate: this.analysisEndDate
    });
  }

  setAnalysisMonth(month) {
    if (month) {
      this.analysisMonth = month;
      const [y] = month.split("-");
      if (y) this.analysisYear = parseInt(y, 10);
    }
    this.analysisPeriod = "month";
    this.notify("analysis_period_changed", {
      period: this.analysisPeriod,
      year: this.analysisYear,
      month: this.analysisMonth,
      startDate: this.analysisStartDate,
      endDate: this.analysisEndDate
    });
  }

  // Retorna os ganhos consolidados para um determinado mês (ex: "2026-08")
  getIncomesForMonth(targetYearMonth) {
    if (!targetYearMonth) return [];

    return this.incomes.map(item => {
      if (!item || !item.id) return null;

      // Utiliza a engine precisa de cálculo de ocorrências
      const calculatedAmt = calculateIncomeAmountForMonth(item, targetYearMonth);
      if (calculatedAmt <= 0) return null;

      // Se for CLT e estivermos em Nov/Dez, adiciona 13º
      const isNovember = targetYearMonth.endsWith("-11");
      const isDecember = targetYearMonth.endsWith("-12");
      let bonusAmount = 0;
      if (item.regime === "CLT" && item.cltDetails && item.cltDetails.thirteenth) {
        if (isNovember || isDecember) {
          bonusAmount = (parseFloat(item.cltDetails.thirteenth) || 0) / 2;
        }
      }

      return {
        ...item,
        calculatedMonthlyAmount: calculatedAmt + bonusAmount,
        baseMonthlyAmount: calculatedAmt,
        bonusAmount
      };
    }).filter(Boolean);
  }

  // Retorna todas as ocorrências de ganhos dentro de um intervalo de datas customizado
  getIncomesForDateRange(startDate, endDate) {
    if (!startDate && !endDate) {
      return this.incomes.map(item => {
        const amt = parseFloat(item.netAmount) || parseFloat(item.grossAmount) || 0;
        return { ...item, calculatedMonthlyAmount: amt };
      });
    }

    const sDate = startDate || "2000-01-01";
    const eDate = endDate || "2099-12-31";

    const allOccurrences = [];
    this.incomes.forEach(item => {
      if (!item || !item.id) return;
      const occs = calculateIncomeOccurrencesInDateRange(item, sDate, eDate);
      occs.forEach(occ => {
        allOccurrences.push({
          ...item,
          occurrenceDate: occ.date,
          date: occ.date,
          calculatedMonthlyAmount: occ.amount,
          amount: occ.amount,
          occurrenceDescription: occ.description
        });
      });
    });

    return allOccurrences;
  }

  // Retorna todas as despesas (reais + projetadas de recorrências) dentro de um intervalo de datas
  getExpensesForDateRange(startDate, endDate) {
    const sDate = startDate || "2000-01-01";
    const eDate = endDate || "2099-12-31";

    const resultList = [];
    const seenIds = new Set();
    const processedRecurrenceMonths = new Set();

    // 1. Despesas explícitas que caem no intervalo
    this.expenses.forEach(item => {
      if (!item || !item.id) return;
      const d = item.date || "";
      if (d >= sDate && d <= eDate) {
        seenIds.add(item.id);
        const tipo = getTipoLancamento(item);
        if (tipo === "recorrente" || item.isFixed) {
          const recKey = item.idRecorrencia || item.id;
          const ym = d.substring(0, 7);
          processedRecurrenceMonths.add(`${recKey}_${ym}`);
        }
        resultList.push({
          ...item,
          isProjected: false
        });
      }
    });

    // 2. Projeta ocorrências de despesas recorrentes para cada mês coberto pelo intervalo
    const startY = parseInt(sDate.substring(0, 4), 10);
    const startM = parseInt(sDate.substring(5, 7), 10);
    const endY = parseInt(eDate.substring(0, 4), 10);
    const endM = parseInt(eDate.substring(5, 7), 10);

    let curY = startY;
    let curM = startM;

    while (curY < endY || (curY === endY && curM <= endM)) {
      const ym = `${curY}-${String(curM).padStart(2, "0")}`;
      const lastDayOfMonth = new Date(curY, curM, 0).getDate();

      this.expenses.forEach(item => {
        if (!item || !item.id) return;
        const tipo = getTipoLancamento(item);
        const isFixed = tipo === "recorrente" || Boolean(item.isFixed === true || item.isFixed === "Sim" || item.isFixed === "true" || item.despesaFixa === "Sim");

        if (isFixed) {
          const recKey = item.idRecorrencia || item.id;
          const mapKey = `${recKey}_${ym}`;

          if (processedRecurrenceMonths.has(mapKey)) return;

          const itemStart = item.startDate || item.date || "2000-01-01";
          const itemStartYM = itemStart.substring(0, 7);

          if (ym < itemStartYM) return;

          if (item.endDate) {
            const itemEndYM = item.endDate.substring(0, 7);
            if (ym > itemEndYM) return;
          }

          if (item.statusRecorrencia === "encerrada") {
            const endOrUpdated = (item.endDate || item.updatedAt || "").substring(0, 7);
            if (endOrUpdated && ym > endOrUpdated) return;
          }

          let dayNum = 10;
          if (item.dueDay && item.dueDay >= 1 && item.dueDay <= 31) {
            dayNum = item.dueDay;
          } else if (item.date) {
            const dPart = parseInt(item.date.substring(8, 10), 10);
            if (!isNaN(dPart) && dPart >= 1 && dPart <= 31) dayNum = dPart;
          }
          if (dayNum > lastDayOfMonth) dayNum = lastDayOfMonth;

          const simulatedDate = `${ym}-${String(dayNum).padStart(2, "0")}`;
          if (simulatedDate >= sDate && simulatedDate <= eDate) {
            const projId = `proj_${item.id}_${ym}`;
            if (!seenIds.has(projId) && !seenIds.has(item.id)) {
              seenIds.add(projId);
              processedRecurrenceMonths.add(mapKey);
              resultList.push({
                ...item,
                id: projId,
                originalId: item.id,
                date: simulatedDate,
                isProjected: true,
                status: item.status || "Pendente"
              });
            }
          }
        }
      });

      curM++;
      if (curM > 12) {
        curM = 1;
        curY++;
      }
    }

    return resultList.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  }

  // Projeção Financeira Flexível (Combina Ganhos + Despesas Existentes)
  getFinancialProjection(startYearMonth = null, countMonths = 12) {
    const monthsNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const fullMonthsNames = [
      "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
      "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
    ];

    let baseDate = new Date();
    if (startYearMonth) {
      const [y, m] = startYearMonth.split("-").map(v => parseInt(v, 10));
      if (!isNaN(y) && !isNaN(m)) {
        baseDate = new Date(y, m - 1, 1);
      }
    }

    const totalMonths = Math.max(1, parseInt(countMonths, 10) || 12);
    const projection = [];
    let runningAccumulated = 0;

    for (let i = 0; i < totalMonths; i++) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() + i, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const yearMonth = `${y}-${m}`;
      const monthLabel = `${monthsNames[d.getMonth()]}/${String(y).slice(-2)}`;
      const fullLabel = `${fullMonthsNames[d.getMonth()]} de ${y}`;

      // 1. Total de Ganhos do Mês
      const monthIncomes = this.getIncomesForMonth(yearMonth);
      const totalIncomes = monthIncomes.reduce((acc, curr) => acc + (parseFloat(curr.calculatedMonthlyAmount) || 0), 0);

      // 2. Total de Despesas do Mês
      const monthExpenses = this.getFolderExpensesForMonth(yearMonth);
      const totalExpenses = monthExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

      // 3. Resultado e Saldo Acumulado
      const monthlyResult = totalIncomes - totalExpenses;
      runningAccumulated += monthlyResult;

      const isPositive = monthlyResult > 0.001;
      const isNegative = monthlyResult < -0.001;
      const isNeutral = !isPositive && !isNegative;

      projection.push({
        index: i,
        yearMonth,
        monthLabel,
        fullLabel,
        year: y,
        monthNum: m,
        incomes: totalIncomes,
        expenses: totalExpenses,
        result: monthlyResult,
        accumulated: runningAccumulated,
        isPositive,
        isNegative,
        isNeutral,
        status: isPositive ? "Positivo" : (isNegative ? "Negativo" : "Neutro"),
        isDeficit: isNegative,
        incomesCount: monthIncomes.length,
        expensesCount: monthExpenses.length
      });
    }

    return projection;
  }

  getFinancialProjection12Months(startYearMonth = null) {
    return this.getFinancialProjection(startYearMonth, 12);
  }

  setExpenses(expenses) {
    let cleaned = [];
    if (Array.isArray(expenses)) {
      const seenIds = new Set();
      const seenInstallmentKeys = new Set();

      for (let i = 0; i < expenses.length; i++) {
        const item = expenses[i];
        if (!item || !item.id) continue;
        
        // 1. Deduplicação segura por ID único
        if (seenIds.has(item.id)) continue;

        // 2. Verificação por chave de série de parcelamento (se pertencer à mesma série e mesma parcela)
        if (item.idParcelamento && item.parcelaAtual !== undefined && item.parcelaAtual !== null) {
          const installmentKey = `${item.idParcelamento}_${item.parcelaAtual}`;
          if (seenInstallmentKeys.has(installmentKey)) continue;
          seenInstallmentKeys.add(installmentKey);
        }

        seenIds.add(item.id);
        cleaned.push(item);
      }
    }

    this.expenses = cleaned;
    this.notify("expenses_changed", this.expenses);
  }

  setCards(cards) {
    let cleaned = [];
    if (Array.isArray(cards)) {
      const seenIds = new Set();
      const seenFingerprints = new Set();
      for (let i = 0; i < cards.length; i++) {
        const item = cards[i];
        if (!item || !item.id) continue;
        
        // 1. Deduplicação por ID único
        if (seenIds.has(item.id)) continue;
        
        // 2. Deduplicação por Impressão Digital (Nome + Banco + Tipo)
        const nameKey = (item.name || "").trim().toLowerCase();
        const bankKey = (item.bank || "").trim().toLowerCase();
        const typeKey = (item.type || "").trim().toLowerCase();
        const fingerprint = `${nameKey}_${bankKey}_${typeKey}`;
        
        if (nameKey && seenFingerprints.has(fingerprint)) {
          continue;
        }
        if (nameKey) {
          seenFingerprints.add(fingerprint);
        }

        seenIds.add(item.id);
        cleaned.push(item);
      }
    }

    if (this.cards && this.cards.length === cleaned.length) {
      let isSame = true;
      for (let i = 0; i < cleaned.length; i++) {
        if (
          this.cards[i].id !== cleaned[i].id || 
          this.cards[i].active !== cleaned[i].active ||
          this.cards[i].name !== cleaned[i].name ||
          this.cards[i].bank !== cleaned[i].bank ||
          this.cards[i].dueDay !== cleaned[i].dueDay ||
          this.cards[i].color !== cleaned[i].color
        ) {
          isSame = false;
          break;
        }
      }
      if (isSame) return;
    }

    this.cards = cleaned;
    this.notify("cards_changed", this.cards);
  }

  getActiveCards() {
    return this.cards.filter(c => c.active !== false);
  }

  getCardById(cardId) {
    return this.cards.find(c => c.id === cardId) || null;
  }

  // Resumo de gastos e contas fixas vinculadas a um cartão
  getCardDetails(cardId, currentYearMonth = null) {
    const card = this.getCardById(cardId);
    if (!card) return null;

    const targetMonth = currentYearMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    
    // Todas as despesas vinculadas a este cartão
    const cardExpenses = this.expenses.filter(e => e.cardId === cardId || (e.cardName && card.name && e.cardName.toLowerCase() === card.name.toLowerCase()));

    // Despesas no mês atual
    const monthExpenses = cardExpenses.filter(e => (e.date || "").startsWith(targetMonth));
    const monthTotal = monthExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
    const monthPaid = monthExpenses.filter(e => e.status === "Pago").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
    const monthPending = monthExpenses.filter(e => e.status !== "Pago").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

    // Contas fixas / assinaturas vinculadas
    const fixedSubscriptions = cardExpenses.filter(e => {
      const tipo = getTipoLancamento(e);
      return tipo === "recorrente" || Boolean(e.isFixed === true || e.isFixed === "Sim" || e.isFixed === "true" || e.despesaFixa === "Sim");
    });

    // Deduplica contas fixas por idRecorrencia / descrição
    const uniqueFixed = [];
    const seenRec = new Set();
    fixedSubscriptions.forEach(f => {
      const key = f.idRecorrencia || f.description;
      if (!seenRec.has(key)) {
        seenRec.add(key);
        uniqueFixed.push(f);
      }
    });

    // Compras parceladas ativas
    const installmentExpenses = cardExpenses.filter(e => getTipoLancamento(e) === "parcelada");

    return {
      card,
      monthTotal,
      monthPaid,
      monthPending,
      monthExpenses,
      fixedSubscriptions: uniqueFixed,
      installmentExpenses,
      totalExpensesCount: cardExpenses.length
    };
  }

  setView(view) {
    if (["login", "expenses", "dashboard", "folders", "cards", "incomes", "banks", "reports"].includes(view)) {
      this.currentView = view;
      this.notify("view_changed", this.currentView);
    }
  }

  // -------------------------------------------------------------
  // MÓDULO DE BANCOS E CONTAS
  // -------------------------------------------------------------
  setBanks(banks) {
    let cleaned = [];
    if (Array.isArray(banks)) {
      const seenIds = new Set();
      for (let i = 0; i < banks.length; i++) {
        const item = banks[i];
        if (!item || !item.id) continue;
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        cleaned.push(item);
      }
    }
    this.banks = cleaned;
    this.notify("banks_changed", this.banks);
  }

  getBanks() {
    return this.banks || [];
  }

  getBankById(bankId) {
    return (this.banks || []).find(b => b.id === bankId) || null;
  }

  // Saldo Real / Atual de uma conta bancária:
  // Saldo Inicial + Entradas Efetivadas (date <= today) - Saídas Efetivadas (date <= today)
  getBankBalance(bankId) {
    const bank = this.getBankById(bankId);
    if (!bank) return 0;

    const today = new Date().toISOString().split("T")[0];
    let balance = parseFloat(bank.initialBalance) || 0;
    const txs = (this.bankTransactions || []).filter(t => t.bankId === bankId && (!t.date || t.date <= today));

    txs.forEach(t => {
      const amt = parseFloat(t.amount) || 0;
      if (t.type === "INCOME") {
        balance += amt;
      } else if (t.type === "EXPENSE") {
        balance -= amt;
      }
    });

    return balance;
  }

  // Saldo Projetado de uma conta bancária (Saldo Atual + Entradas Previstas - Saídas Previstas até o fim do período)
  getBankProjectedBalance(bankId, targetYearMonth = null) {
    const bank = this.getBankById(bankId);
    if (!bank) return 0;

    const today = new Date().toISOString().split("T")[0];
    const targetYM = targetYearMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

    let projectedBalance = this.getBankBalance(bankId);

    // 1. Transações futuras já cadastradas para este banco (date > today e dentro do mês alvo)
    const futureTxs = (this.bankTransactions || []).filter(t => t.bankId === bankId && t.date > today && t.date.startsWith(targetYM));
    futureTxs.forEach(t => {
      const amt = parseFloat(t.amount) || 0;
      if (t.type === "INCOME") {
        projectedBalance += amt;
      } else if (t.type === "EXPENSE") {
        projectedBalance -= amt;
      }
    });

    // 2. Ganhos / Salários previstos com data de pagamento futura no mês de competência vinculados a esta conta
    const monthIncomes = this.getIncomesForMonth(targetYM);
    const existingRefIds = new Set((this.bankTransactions || []).map(t => t.referenceId).filter(Boolean));

    monthIncomes.forEach(inc => {
      const pDay = inc.paymentDay ? parseInt(inc.paymentDay, 10) : (inc.startDate ? parseInt(inc.startDate.split("-")[2], 10) || 5 : 5);
      const incDate = `${targetYM}-${String(pDay).padStart(2, "0")}`;

      // Apenas se a data prevista for futura
      if (incDate > today) {
        if (inc.bankDestinationType === "split" && Array.isArray(inc.splits)) {
          inc.splits.forEach((split, sIdx) => {
            if (split.bankId === bankId) {
              const refId = `INCOME_${inc.id}_${bankId}_${targetYM}_${sIdx}`;
              if (!existingRefIds.has(refId)) {
                projectedBalance += (parseFloat(split.amount) || 0);
              }
            }
          });
        } else {
          // Destino único
          let targetBank = inc.destinationBankId;
          if (!targetBank && this.banks && this.banks.length > 0) {
            targetBank = this.banks[0].id;
          }
          if (targetBank === bankId) {
            const refId = `INCOME_${inc.id}_${bankId}_${targetYM}`;
            if (!existingRefIds.has(refId)) {
              projectedBalance += (parseFloat(inc.calculatedMonthlyAmount) || parseFloat(inc.netAmount) || 0);
            }
          }
        }
      }
    });

    // 3. Despesas pendentes agendadas para este mês cujo método/banco coincide
    const monthExpenses = this.getFolderExpensesForMonth(targetYM);
    monthExpenses.forEach(exp => {
      if (exp.status !== "Pago" && (exp.date || "") > today) {
        // Se a despesa tiver bankId explícito ou forma de pagamento via débito/pix vinculada
        if (exp.bankId === bankId) {
          projectedBalance -= (parseFloat(exp.amount) || 0);
        }
      }
    });

    return projectedBalance;
  }

  // Patrimônio Financeiro Disponível Total Real (soma de todas as contas e carteira até hoje)
  getTotalFinancialAssets() {
    return (this.banks || []).reduce((acc, b) => acc + this.getBankBalance(b.id), 0);
  }

  // Patrimônio Financeiro Total Projetado (soma dos saldos projetados de todas as contas)
  getTotalProjectedFinancialAssets(targetYearMonth = null) {
    return (this.banks || []).reduce((acc, b) => acc + this.getBankProjectedBalance(b.id, targetYearMonth), 0);
  }

  // Próximos Lançamentos (Lançamentos Futuros / Previstos / Agendados)
  getUpcomingTransactions(bankId = null, targetYearMonth = null) {
    const today = new Date().toISOString().split("T")[0];
    const targetYM = targetYearMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    const upcoming = [];

    // 1. Transações bancárias futuras registradas
    const futureTxs = (this.bankTransactions || []).filter(t => (!bankId || t.bankId === bankId) && t.date > today && (!targetYearMonth || t.date.startsWith(targetYM)));
    futureTxs.forEach(t => {
      const b = this.getBankById(t.bankId);
      upcoming.push({
        id: t.id,
        date: t.date,
        description: t.description,
        type: t.type,
        amount: parseFloat(t.amount) || 0,
        bankId: t.bankId,
        bankName: b?.name || "Conta",
        bankColor: b?.color || "#3B82F6",
        category: t.category || (t.type === "INCOME" ? "Ganho" : "Despesa"),
        status: "AGENDADO",
        source: "bank_transaction"
      });
    });

    // 2. Salários e Ganhos Futuros do Mês
    const monthIncomes = this.getIncomesForMonth(targetYM);
    const existingRefIds = new Set((this.bankTransactions || []).map(t => t.referenceId).filter(Boolean));

    monthIncomes.forEach(inc => {
      const pDay = inc.paymentDay ? parseInt(inc.paymentDay, 10) : (inc.startDate ? parseInt(inc.startDate.split("-")[2], 10) || 5 : 5);
      const incDate = `${targetYM}-${String(pDay).padStart(2, "0")}`;

      if (incDate > today) {
        if (inc.bankDestinationType === "split" && Array.isArray(inc.splits)) {
          inc.splits.forEach((split, sIdx) => {
            if (!bankId || split.bankId === bankId) {
              const refId = `INCOME_${inc.id}_${split.bankId}_${targetYM}_${sIdx}`;
              if (!existingRefIds.has(refId)) {
                const b = this.getBankById(split.bankId);
                upcoming.push({
                  id: `up_inc_${inc.id}_${split.bankId}_${sIdx}`,
                  date: incDate,
                  description: `Recebimento: ${inc.name} (Divisão)`,
                  type: "INCOME",
                  amount: parseFloat(split.amount) || 0,
                  bankId: split.bankId,
                  bankName: b?.name || "Conta",
                  bankColor: b?.color || "#10B981",
                  category: inc.type || "Salário",
                  status: "PREVISTO",
                  source: "income"
                });
              }
            }
          });
        } else {
          let targetBank = inc.destinationBankId;
          if (!targetBank && this.banks && this.banks.length > 0) {
            targetBank = this.banks[0].id;
          }
          if (!bankId || targetBank === bankId) {
            const refId = `INCOME_${inc.id}_${targetBank}_${targetYM}`;
            if (!existingRefIds.has(refId)) {
              const b = this.getBankById(targetBank);
              upcoming.push({
                id: `up_inc_${inc.id}_${targetBank}`,
                date: incDate,
                description: `Recebimento: ${inc.name}`,
                type: "INCOME",
                amount: parseFloat(inc.calculatedMonthlyAmount) || parseFloat(inc.netAmount) || 0,
                bankId: targetBank,
                bankName: b?.name || "Conta",
                bankColor: b?.color || "#10B981",
                category: inc.type || "Salário",
                status: "PREVISTO",
                source: "income"
              });
            }
          }
        }
      }
    });

    // 3. Despesas e Faturas Pendentes Futuras
    const monthExpenses = this.getFolderExpensesForMonth(targetYM);
    monthExpenses.forEach(exp => {
      if (exp.status !== "Pago" && (exp.date || "") > today) {
        if (!bankId || exp.bankId === bankId) {
          const b = this.getBankById(exp.bankId);
          upcoming.push({
            id: `up_exp_${exp.id}`,
            date: exp.date,
            description: exp.description,
            type: "EXPENSE",
            amount: parseFloat(exp.amount) || 0,
            bankId: exp.bankId || null,
            bankName: b?.name || exp.paymentMethod || "Despesa",
            bankColor: b?.color || "#EF4444",
            category: exp.category || "Despesa",
            status: "AGENDADO",
            source: "expense"
          });
        }
      }
    });

    return upcoming.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  }

  // -------------------------------------------------------------
  // MÓDULO DE MOVIMENTAÇÕES BANCÁRIAS / EXTRATO
  // -------------------------------------------------------------
  setBankTransactions(txs) {
    let cleaned = [];
    if (Array.isArray(txs)) {
      const seenIds = new Set();
      for (let i = 0; i < txs.length; i++) {
        const item = txs[i];
        if (!item || !item.id) continue;
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        cleaned.push(item);
      }
    }
    this.bankTransactions = cleaned;
    this.notify("bank_transactions_changed", this.bankTransactions);
  }

  getBankTransactions(bankId = null) {
    if (bankId) {
      return (this.bankTransactions || []).filter(t => t.bankId === bankId);
    }
    return this.bankTransactions || [];
  }

  // Extrato bancário cronológico com saldo acumulado progressivo por linha
  getBankStatement(bankId = null, { startDate = "", endDate = "", type = "all", search = "" } = {}) {
    let list = bankId ? (this.bankTransactions || []).filter(t => t.bankId === bankId) : [...(this.bankTransactions || [])];

    if (startDate) list = list.filter(t => (t.date || "") >= startDate);
    if (endDate) list = list.filter(t => (t.date || "") <= endDate);
    if (type && type !== "all") list = list.filter(t => t.type === type);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(t => 
        (t.description || "").toLowerCase().includes(q) ||
        (t.category || "").toLowerCase().includes(q) ||
        (t.notes || "").toLowerCase().includes(q)
      );
    }

    // Ordena em ordem cronológica (antigas primeiro) para calcular o saldo acumulado
    list.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.createdAt || "").localeCompare(b.createdAt || ""));

    let runningBalance = bankId ? (parseFloat(this.getBankById(bankId)?.initialBalance) || 0) : 0;
    const computed = list.map(t => {
      const amt = parseFloat(t.amount) || 0;
      if (t.type === "INCOME") {
        runningBalance += amt;
      } else {
        runningBalance -= amt;
      }
      return {
        ...t,
        runningBalance
      };
    });

    // Retorna ordenado do mais recente para o mais antigo para visualização amigável de extrato
    return computed.reverse();
  }

  // -------------------------------------------------------------
  // MÓDULO DE FATURAS E CARTÕES
  // -------------------------------------------------------------
  setCardInvoices(invoices) {
    let cleaned = [];
    if (Array.isArray(invoices)) {
      const seenIds = new Set();
      for (let i = 0; i < invoices.length; i++) {
        const item = invoices[i];
        if (!item || !item.id) continue;
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        cleaned.push(item);
      }
    }
    this.cardInvoices = cleaned;
    this.notify("card_invoices_changed", this.cardInvoices);
  }

  // Identifica a qual ciclo de fatura (YYYY-MM) uma despesa pertence baseado no dia de fechamento do cartão
  getExpenseInvoiceMonth(expenseDate, closingDay = 3) {
    if (!expenseDate) return "";
    const [yStr, mStr, dStr] = expenseDate.split("-");
    let y = parseInt(yStr, 10);
    let m = parseInt(mStr, 10);
    const d = parseInt(dStr, 10);

    // Se o dia da compra for posterior ao dia de fechamento, a compra entra na fatura do mês seguinte
    if (d > closingDay) {
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    return `${y}-${String(m).padStart(2, "0")}`;
  }

  // Calcula com exatidão a fatura de um cartão em um determinado mês de competência (yearMonth: "YYYY-MM")
  calculateCardInvoice(cardId, yearMonth) {
    const card = this.getCardById(cardId);
    if (!card) return null;

    const [yStr, mStr] = (yearMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`).split("-");
    const year = parseInt(yStr, 10);
    const month = parseInt(mStr, 10);
    const closingDay = card.closingDay ? parseInt(card.closingDay, 10) : 3;
    const dueDay = card.dueDay ? parseInt(card.dueDay, 10) : 10;

    // Datas calculadas de fechamento e vencimento da fatura
    const closingDate = `${year}-${String(month).padStart(2, "0")}-${String(closingDay).padStart(2, "0")}`;
    const dueDate = `${year}-${String(month).padStart(2, "0")}-${String(dueDay).padStart(2, "0")}`;
    const invoiceId = `inv_${cardId}_${year}_${String(month).padStart(2, "0")}`;

    // Todas as despesas vinculadas a este cartão
    const allCardExpenses = (this.expenses || []).filter(e => 
      e.cardId === cardId || (e.cardName && card.name && e.cardName.toLowerCase() === card.name.toLowerCase())
    );

    // Despesas que pertencem a este ciclo de fatura:
    // 1. Ou a despesa tem competência no mês (`date.startsWith(yearMonth)` ou cálculo de fechamento)
    // 2. Ou é parcela com vencimento no mês
    const invoiceExpenses = allCardExpenses.filter(e => {
      const tipo = getTipoLancamento(e);
      if (tipo === "parcelada" || tipo === "recorrente") {
        return (e.date || "").startsWith(yearMonth);
      }
      const calculatedYM = this.getExpenseInvoiceMonth(e.date, closingDay);
      return calculatedYM === yearMonth || (e.date || "").startsWith(yearMonth);
    });

    const valorTotal = invoiceExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

    // Pagamentos registrados para esta fatura
    const storedInvoice = (this.cardInvoices || []).find(i => i.id === invoiceId || (i.cardId === cardId && i.yearMonth === yearMonth));
    const payments = storedInvoice && Array.isArray(storedInvoice.payments) ? storedInvoice.payments : [];
    
    // Soma de pagamentos registrados na fatura ou pagamentos diretos marcados nas despesas
    const valorPagoStored = payments.reduce((acc, p) => acc + (parseFloat(p.amount) || 0), 0);
    const valorPagoExpenses = invoiceExpenses.filter(e => e.status === "Pago").reduce((acc, e) => acc + (parseFloat(e.amount) || 0), 0);
    const valorPago = Math.max(valorPagoStored, valorPagoExpenses);

    const valorEmAberto = Math.max(0, valorTotal - valorPago);

    // Cálculo do Status da Fatura
    let status = "ABERTA"; // "ABERTA", "PARCIAL", "PAGA", "VENCIDA", "FUTURA"
    const today = new Date().toISOString().split("T")[0];
    const curYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

    if (valorTotal > 0 && valorPago >= valorTotal) {
      status = "PAGA";
    } else if (valorPago > 0 && valorPago < valorTotal) {
      status = "PARCIAL";
    } else if (valorEmAberto > 0 && today > dueDate) {
      status = "VENCIDA";
    } else if (yearMonth > curYM) {
      status = "FUTURA";
    } else {
      status = "ABERTA";
    }

    return {
      id: invoiceId,
      cardId,
      card,
      year,
      month,
      yearMonth,
      closingDate,
      dueDate,
      closingDay,
      dueDay,
      valorTotal,
      valorPago,
      valorEmAberto,
      status,
      expenses: invoiceExpenses,
      payments,
      storedInvoice
    };
  }

  // Lista todas as faturas disponíveis (mês atual, passados e futuros com lançamentos) para um cartão
  getAllCardInvoices(cardId) {
    const card = this.getCardById(cardId);
    if (!card) return [];

    const monthsSet = new Set();
    const now = new Date();
    const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    monthsSet.add(curYM);

    // Mês seguinte (próxima fatura)
    const nextDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextYM = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;
    monthsSet.add(nextYM);

    // Mês anterior
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevYM = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
    monthsSet.add(prevYM);

    // Coleta meses de despesas do cartão
    const cardExpenses = (this.expenses || []).filter(e => 
      e.cardId === cardId || (e.cardName && card.name && e.cardName.toLowerCase() === card.name.toLowerCase())
    );
    cardExpenses.forEach(e => {
      if (e.date && e.date.length >= 7) {
        monthsSet.add(e.date.slice(0, 7));
      }
    });

    // Coleta meses das faturas já salvas
    (this.cardInvoices || []).filter(i => i.cardId === cardId).forEach(i => {
      if (i.yearMonth) monthsSet.add(i.yearMonth);
    });

    const sortedMonths = Array.from(monthsSet).sort().reverse();
    return sortedMonths.map(ym => this.calculateCardInvoice(cardId, ym));
  }

  // Próxima Fatura (ciclo imediatamente após o mês de referência atual)
  getNextCardInvoice(cardId) {
    const now = new Date();
    const nextDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextYM = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;
    return this.calculateCardInvoice(cardId, nextYM);
  }

  // Métricas comparativas consolidadas para a aba de Cartões
  getCardComparativeMetrics(yearMonth = null) {
    const targetYM = yearMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    const cards = this.getActiveCards();

    let totalLimitConsolidated = 0;
    let totalUsedConsolidated = 0;
    let totalInvoicesConsolidated = 0;
    let totalPaidConsolidated = 0;
    let totalOpenConsolidated = 0;

    const cardsDetails = cards.map(card => {
      const invoice = this.calculateCardInvoice(card.id, targetYM);
      const cardLimit = parseFloat(card.limit) || (parseFloat(card.limite) || 0);
      
      // Limite utilizado = todas as despesas em aberto do cartão em todos os ciclos (parcelas futuras + fatura atual em aberto)
      const allExpenses = (this.expenses || []).filter(e => 
        (e.cardId === card.id || (e.cardName && card.name && e.cardName.toLowerCase() === card.name.toLowerCase())) &&
        e.status !== "Pago"
      );
      const limitUsed = allExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
      const limitAvailable = Math.max(0, cardLimit - limitUsed);
      const limitUsedPercent = cardLimit > 0 ? Math.min(100, ((limitUsed / cardLimit) * 100)).toFixed(1) : "0.0";

      totalLimitConsolidated += cardLimit;
      totalUsedConsolidated += limitUsed;
      totalInvoicesConsolidated += (invoice ? invoice.valorTotal : 0);
      totalPaidConsolidated += (invoice ? invoice.valorPago : 0);
      totalOpenConsolidated += (invoice ? invoice.valorEmAberto : 0);

      const activeInstallmentsCount = (this.expenses || []).filter(e => 
        (e.cardId === card.id || (e.cardName && card.name && e.cardName.toLowerCase() === card.name.toLowerCase())) &&
        getTipoLancamento(e) === "parcelada" &&
        e.status !== "Pago"
      ).length;

      return {
        card,
        invoice,
        limit: cardLimit,
        limitUsed,
        limitAvailable,
        limitUsedPercent,
        activeInstallmentsCount,
        totalExpensesCount: invoice ? invoice.expenses.length : 0
      };
    });

    const totalAvailableConsolidated = Math.max(0, totalLimitConsolidated - totalUsedConsolidated);
    const averageLimitUsedPercent = totalLimitConsolidated > 0 
      ? Math.min(100, ((totalUsedConsolidated / totalLimitConsolidated) * 100)).toFixed(1) 
      : "0.0";

    return {
      targetYM,
      totalLimitConsolidated,
      totalUsedConsolidated,
      totalAvailableConsolidated,
      averageLimitUsedPercent,
      totalInvoicesConsolidated,
      totalPaidConsolidated,
      totalOpenConsolidated,
      cardsDetails
    };
  }

  setCurrentView(view) {
    this.setView(view);
  }

  setSelectedFolderMonth(yearMonth) {
    this.selectedFolderMonth = yearMonth;
    if (yearMonth) {
      const parts = yearMonth.split("-");
      if (parts.length === 2) {
        this.selectedFolderYear = parseInt(parts[0], 10);
      }
    }
    this.notify("folder_month_changed", this.selectedFolderMonth);
  }

  setSelectedFolderYear(year) {
    this.selectedFolderYear = parseInt(year, 10);
    // Atualiza o mês selecionado para manter o mesmo mês dentro do novo ano
    const currentMonthNum = this.selectedFolderMonth ? this.selectedFolderMonth.split("-")[1] : "01";
    this.selectedFolderMonth = `${this.selectedFolderYear}-${currentMonthNum}`;
    this.notify("folder_month_changed", this.selectedFolderMonth);
  }

  setFolderFilters({ search, status, type } = {}) {
    if (search !== undefined) this.folderSearch = search;
    if (status !== undefined) this.folderStatusFilter = status;
    if (type !== undefined) this.folderTypeFilter = type;
    this.notify("folder_filters_changed", {
      search: this.folderSearch,
      status: this.folderStatusFilter,
      type: this.folderTypeFilter
    });
  }

  // Retorna todas as despesas que pertencem ou incidem no mês indicado (ex: "2026-08")
  getFolderExpensesForMonth(targetYearMonth) {
    if (!targetYearMonth) return [];

    const monthStart = `${targetYearMonth}-01`;
    // Pega o último dia do mês
    const parts = targetYearMonth.split("-");
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const lastDayOfMonth = new Date(y, m, 0).getDate();
    const monthEnd = `${targetYearMonth}-${String(lastDayOfMonth).padStart(2, "0")}`;

    const resultList = [];
    const processedRecurrences = new Set();
    const seenIds = new Set();

    // 1. Coleta despesas explícitas que possuem data neste mês (Únicas, Parcelas individuais ou Fixas já registradas neste mês)
    this.expenses.forEach(item => {
      if (!item || !item.id) return;
      const itemDate = item.date || "";
      const tipo = getTipoLancamento(item);
      const isFixed = tipo === "recorrente" || Boolean(item.isFixed === true || item.isFixed === "Sim" || item.isFixed === "true" || item.despesaFixa === "Sim");

      if (itemDate.startsWith(targetYearMonth)) {
        if (isFixed) {
          if (item.id) processedRecurrences.add(item.id);
          if (item.idRecorrencia) processedRecurrences.add(item.idRecorrencia);
        }
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          resultList.push({
            ...item,
            isProjected: false
          });
        }
      }
    });

    // 2. Projeta despesas recorrentes ativas que ainda não possuem um registro explícito neste mês
    this.expenses.forEach(item => {
      if (!item || !item.id) return;
      const tipo = getTipoLancamento(item);
      const isFixed = tipo === "recorrente" || Boolean(item.isFixed === true || item.isFixed === "Sim" || item.isFixed === "true" || item.despesaFixa === "Sim");

      if (isFixed) {
        const recKey = item.idRecorrencia || item.id;
        if (processedRecurrences.has(item.id) || (item.idRecorrencia && processedRecurrences.has(item.idRecorrencia)) || processedRecurrences.has(recKey)) {
          return; // Já incluído como registro explícito deste mês
        }

        const startDate = item.startDate || item.date || "2000-01-01";
        const startYearMonth = startDate.substring(0, 7);

        // Se a recorrência começou após o mês atual, não incide
        if (targetYearMonth < startYearMonth) return;

        // Se tiver data final e a data final for anterior a este mês, não incide
        if (item.endDate) {
          const endYearMonth = item.endDate.substring(0, 7);
          if (targetYearMonth > endYearMonth) return;
        }

        // Se o status da recorrência for 'encerrada', e não é deste mês ou anterior, não incide
        if (item.statusRecorrencia === "encerrada") {
          const endOrUpdated = (item.endDate || item.updatedAt || "").substring(0, 7);
          if (endOrUpdated && targetYearMonth > endOrUpdated) return;
        }

        // Determina o dia de vencimento no mês selecionado
        let dayNum = 10;
        if (item.dueDay && item.dueDay >= 1 && item.dueDay <= 31) {
          dayNum = item.dueDay;
        } else if (item.date) {
          const dPart = parseInt(item.date.substring(8, 10), 10);
          if (!isNaN(dPart) && dPart >= 1 && dPart <= 31) dayNum = dPart;
        }
        // Ajusta para o limite de dias do mês (ex: 28 de Fev, 30 de Abr)
        if (dayNum > lastDayOfMonth) dayNum = lastDayOfMonth;

        const simulatedDate = `${targetYearMonth}-${String(dayNum).padStart(2, "0")}`;
        const projId = `proj_${item.id}_${targetYearMonth}`;

        processedRecurrences.add(item.id);
        if (item.idRecorrencia) processedRecurrences.add(item.idRecorrencia);
        processedRecurrences.add(recKey);

        if (!seenIds.has(projId) && !seenIds.has(item.id)) {
          seenIds.add(projId);
          resultList.push({
            ...item,
            id: projId,
            originalId: item.id,
            date: simulatedDate,
            isProjected: true,
            status: item.status || "Pendente"
          });
        }
      }
    });

    // 3. Aplica filtros rápidos da pasta
    return resultList.filter(item => {
      // Filtro de Busca
      if (this.folderSearch) {
        const q = this.folderSearch.toLowerCase().trim();
        const desc = (item.description || "").toLowerCase();
        const cat = (item.category || "").toLowerCase();
        const pay = (item.paymentMethod || "").toLowerCase();
        if (!desc.includes(q) && !cat.includes(q) && !pay.includes(q)) return false;
      }

      // Filtro de Status
      if (this.folderStatusFilter && this.folderStatusFilter !== "all") {
        if (item.status !== this.folderStatusFilter) return false;
      }

      // Filtro de Tipo
      if (this.folderTypeFilter && this.folderTypeFilter !== "all") {
        const tipo = getTipoLancamento(item);
        if (tipo !== this.folderTypeFilter) return false;
      }

      return true;
    }).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  }

  // Retorna o resumo consolidado de todos os 12 meses do ano informado
  getFolderMonthsSummary(year = this.selectedFolderYear) {
    const months = [
      { num: "01", name: "Janeiro", short: "Jan" },
      { num: "02", name: "Fevereiro", short: "Fev" },
      { num: "03", name: "Março", short: "Mar" },
      { num: "04", name: "Abril", short: "Abr" },
      { num: "05", name: "Maio", short: "Mai" },
      { num: "06", name: "Junho", short: "Jun" },
      { num: "07", name: "Julho", short: "Jul" },
      { num: "08", name: "Agosto", short: "Ago" },
      { num: "09", name: "Setembro", short: "Set" },
      { num: "10", name: "Outubro", short: "Out" },
      { num: "11", name: "Novembro", short: "Nov" },
      { num: "12", name: "Dezembro", short: "Dez" }
    ];

    // Guarda temporariamente os filtros da pasta para pegar totais brutos
    const oldSearch = this.folderSearch;
    const oldStatus = this.folderStatusFilter;
    const oldType = this.folderTypeFilter;
    this.folderSearch = "";
    this.folderStatusFilter = "all";
    this.folderTypeFilter = "all";

    const summaries = months.map(m => {
      const yearMonth = `${year}-${m.num}`;
      const items = this.getFolderExpensesForMonth(yearMonth);
      const total = items.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
      const paid = items.filter(i => i.status === "Pago").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
      const pending = items.filter(i => i.status !== "Pago").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
      
      const fixedCount = items.filter(i => getTipoLancamento(i) === "recorrente").length;
      const installmentCount = items.filter(i => getTipoLancamento(i) === "parcelada").length;
      const singleCount = items.filter(i => getTipoLancamento(i) === "unica").length;

      return {
        yearMonth,
        monthNum: m.num,
        monthName: m.name,
        monthShort: m.short,
        year,
        count: items.length,
        total,
        paid,
        pending,
        fixedCount,
        installmentCount,
        singleCount,
        isCurrentMonth: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}` === yearMonth
      };
    });

    // Restaura os filtros
    this.folderSearch = oldSearch;
    this.folderStatusFilter = oldStatus;
    this.folderTypeFilter = oldType;

    return summaries;
  }

  setAuthMode(mode) {
    this.authMode = mode;
    this.notify("auth_mode_changed", this.authMode);
  }

  setFilters(newFilters) {
    this.filters = { ...this.filters, ...newFilters };
    this.notify("filters_changed", this.filters);
  }

  resetFilters() {
    this.filters = {
      search: "",
      period: "all",
      startDate: "",
      endDate: "",
      category: "all",
      status: "all",
      paymentMethod: "all",
      launchType: "all",
      expenseType: "all",
      sortBy: "date_desc"
    };
    this.notify("filters_changed", this.filters);
  }

  setDashboardPeriod(period, customStart = "", customEnd = "") {
    this.dashboardPeriod = period;
    if (customStart !== undefined && customStart !== "") this.dashboardStartDate = customStart;
    if (customEnd !== undefined && customEnd !== "") this.dashboardEndDate = customEnd;
    this.notify("dashboard_period_changed", {
      period: this.dashboardPeriod,
      month: this.dashboardMonth,
      startDate: this.dashboardStartDate,
      endDate: this.dashboardEndDate
    });
  }

  setDashboardMonth(month) {
    if (month) this.dashboardMonth = month;
    this.dashboardPeriod = "month";
    this.notify("dashboard_period_changed", {
      period: this.dashboardPeriod,
      month: this.dashboardMonth,
      startDate: this.dashboardStartDate,
      endDate: this.dashboardEndDate
    });
  }

  setTheme(theme) {
    this.theme = theme;
    localStorage.setItem("theme_preference", theme);
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    this.notify("theme_changed", this.theme);
  }

  toggleTheme() {
    this.setTheme(this.theme === "dark" ? "light" : "dark");
  }

  setEditingExpense(expense) {
    this.editingExpense = expense;
    this.notify("editing_expense_changed", this.editingExpense);
  }

  // Verifica se uma data pertence a um determinado período
  isDateInPeriod(dateStr, period, customStart = "", customEnd = "") {
    if (!dateStr) return false;

    // Prioridade 1: Intervalo customizado explícito (Data Inicial / Final)
    if (customStart || customEnd) {
      if (customStart && dateStr < customStart) return false;
      if (customEnd && dateStr > customEnd) return false;
      return true;
    }

    if (!period || period === "all") return true;

    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    if (period === "today") {
      return dateStr === todayStr;
    }

    if (period === "last_7_days") {
      const d = new Date(today);
      d.setDate(d.getDate() - 7);
      const startStr = d.toISOString().split("T")[0];
      return dateStr >= startStr && dateStr <= todayStr;
    }

    if (period === "last_30_days") {
      const d = new Date(today);
      d.setDate(d.getDate() - 30);
      const startStr = d.toISOString().split("T")[0];
      return dateStr >= startStr && dateStr <= todayStr;
    }

    if (period === "current_month") {
      const currentYearMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
      return dateStr.startsWith(currentYearMonth);
    }

    if (period === "last_month") {
      const prevDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastYearMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
      return dateStr.startsWith(lastYearMonth);
    }

    if (period === "next_month") {
      const nextDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
      const nextYearMonth = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;
      return dateStr.startsWith(nextYearMonth);
    }

    if (period === "current_year") {
      const currentYear = `${today.getFullYear()}`;
      return dateStr.startsWith(currentYear);
    }

    if (period === "custom") {
      if (customStart && dateStr < customStart) return false;
      if (customEnd && dateStr > customEnd) return false;
      return true;
    }

    return true;
  }

  // Retorna a lista de despesas filtradas e ordenadas para a visão "Minhas Despesas"
  getFilteredExpenses() {
    return this.expenses.filter((item) => {
      // 1. Busca textual
      if (this.filters.search) {
        const query = this.filters.search.toLowerCase().trim();
        const descMatch = item.description?.toLowerCase().includes(query);
        const catMatch = item.category?.toLowerCase().includes(query);
        const notesMatch = item.notes?.toLowerCase().includes(query);
        const paymentMatch = item.paymentMethod?.toLowerCase().includes(query);
        if (!descMatch && !catMatch && !notesMatch && !paymentMatch) return false;
      }

      // 2. Período / Intervalo (Prioridade: Intervalo > Mês/Ano > Período Padrão)
      if (this.filters.startDate || this.filters.endDate) {
        if (this.filters.startDate && item.date < this.filters.startDate) return false;
        if (this.filters.endDate && item.date > this.filters.endDate) return false;
      } else if (this.filters.period && this.filters.period !== "all") {
        if (!this.isDateInPeriod(item.date, this.filters.period, this.filters.startDate, this.filters.endDate)) {
          return false;
        }
      }

      // 3. Categoria
      if (this.filters.category && this.filters.category !== "all" && this.filters.category !== "ALL") {
        if (item.category !== this.filters.category) return false;
      }

      // 4. Status
      if (this.filters.status && this.filters.status !== "all" && this.filters.status !== "ALL") {
        if (item.status !== this.filters.status) return false;
      }

      // 5. Forma de Pagamento
      if (this.filters.paymentMethod && this.filters.paymentMethod !== "all") {
        const currentMethod = item.paymentMethod || "Outro";
        if (currentMethod !== this.filters.paymentMethod) return false;
      }

      // 6. Tipo de Lançamento (Única, Fixa/Recorrente, Parcelada)
      if (this.filters.launchType && this.filters.launchType !== "all") {
        const tipo = getTipoLancamento(item);
        if (tipo !== this.filters.launchType) return false;
      }

      // Retrocompatibilidade: Tipo de Despesa (Fixa x Variável)
      if (this.filters.expenseType && this.filters.expenseType !== "all") {
        const isFixed = Boolean(item.isFixed === true || item.isFixed === "Sim" || item.isFixed === "true");
        if (this.filters.expenseType === "fixed" && !isFixed) return false;
        if (this.filters.expenseType === "variable" && isFixed) return false;
      }

      return true;
    }).sort((a, b) => {
      const sort = this.filters.sortBy;
      if (sort === "date_asc" || sort === "date-asc") {
        return (a.date || "").localeCompare(b.date || "");
      }
      if (sort === "amount_desc" || sort === "amount-desc") {
        return (parseFloat(b.amount) || 0) - (parseFloat(a.amount) || 0);
      }
      if (sort === "amount_asc" || sort === "amount-asc") {
        return (parseFloat(a.amount) || 0) - (parseFloat(b.amount) || 0);
      }
      if (sort === "desc_asc") {
        return (a.description || "").localeCompare(b.description || "");
      }
      if (sort === "desc_desc") {
        return (b.description || "").localeCompare(a.description || "");
      }
      // date_desc padrão
      return (b.date || "").localeCompare(a.date || "");
    });
  }

  // Verifica se uma despesa pertence ao filtro de pessoa selecionado
  isExpenseOfPerson(expense, personFilter = this.dashboardPersonFilter) {
    if (!expense) return false;
    
    // Se o filtro for "todos", inclui tudo
    if (!personFilter || personFilter === "all" || (Array.isArray(personFilter) && personFilter.includes("all"))) {
      return true;
    }

    const isCardExp = Boolean(expense.cardId || expense.cardName);

    if (personFilter === "third_party") {
      // Terceiros: Apenas despesas de cartão com personId explícito diferente de "me"
      return isCardExp && Boolean(expense.personId && expense.personId !== "me");
    }

    if (personFilter === "me") {
      // Gastos próprios: Despesas comuns (não cartão) ou despesas de cartão com personId === "me" (ou sem personId)
      if (!isCardExp) return true;
      return !expense.personId || expense.personId === "me";
    }

    // Se filtrou por uma pessoa específica (terceiro)
    if (Array.isArray(personFilter)) {
      if (personFilter.length === 0) return true;
      return isCardExp && personFilter.includes(expense.personId);
    }

    return isCardExp && expense.personId === personFilter;
  }

  // Resumo do Cartão Selecionado no Dashboard (Total, Minha Parte, Terceiros)
  getDashboardCardSummary(cardId = this.selectedDashboardCardId, { period = this.dashboardPeriod, startDate = this.dashboardStartDate, endDate = this.dashboardEndDate, month = this.dashboardMonth, personFilter = this.dashboardPersonFilter } = {}) {
    if (!cardId || cardId === "all") {
      // Se "Todos os Cartões" selecionado, consolida todos os cartões ativos
      let total = 0;
      let myShare = 0;
      let thirdPartyShare = 0;
      const byPerson = {};

      const expenses = this.expenses.filter(e => {
        if (!e.cardId && !e.cardName) return false;
        // Filtra por período
        if (period === "custom") {
          if (!this.isDateInPeriod(e.date, "custom", startDate, endDate)) return false;
        } else {
          const ym = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
          if (!(e.date || "").startsWith(ym)) return false;
        }
        return this.isExpenseOfPerson(e, personFilter);
      });

      expenses.forEach(e => {
        const amt = parseFloat(e.amount) || 0;
        const isThirdParty = Boolean(e.personId && e.personId !== "me");
        total += amt;
        if (!isThirdParty) {
          myShare += amt;
        } else {
          thirdPartyShare += amt;
          const pId = e.personId;
          const person = this.getPersonById(pId);
          if (!byPerson[pId]) {
            byPerson[pId] = {
              id: pId,
              name: person.name || "Outro",
              total: 0,
              count: 0
            };
          }
          byPerson[pId].total += amt;
          byPerson[pId].count += 1;
        }
      });

      return {
        cardId: "all",
        cardName: "Todos os Cartões",
        card: null,
        total,
        myShare,
        thirdPartyShare,
        byPerson: Object.values(byPerson),
        expensesCount: expenses.length
      };
    }

    const card = this.getCardById(cardId);
    const cardName = card?.name || "Cartão";
    
    // Despesas deste cartão no período
    const cardExpenses = (this.expenses || []).filter(e => {
      const isThisCard = e.cardId === cardId || (e.cardName && card && e.cardName.toLowerCase() === card.name.toLowerCase());
      if (!isThisCard) return false;

      // Filtra por período
      if (period === "custom") {
        if (!this.isDateInPeriod(e.date, "custom", startDate, endDate)) return false;
      } else {
        const ym = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
        if (!(e.date || "").startsWith(ym)) return false;
      }

      return this.isExpenseOfPerson(e, personFilter);
    });

    let total = 0;
    let myShare = 0;
    let thirdPartyShare = 0;
    const byPerson = {};

    cardExpenses.forEach(e => {
      const amt = parseFloat(e.amount) || 0;
      const isThirdParty = Boolean(e.personId && e.personId !== "me");
      total += amt;
      if (!isThirdParty) {
        myShare += amt;
      } else {
        thirdPartyShare += amt;
        const pId = e.personId;
        const person = this.getPersonById(pId);
        if (!byPerson[pId]) {
          byPerson[pId] = {
            id: pId,
            name: person.name || "Outro",
            total: 0,
            count: 0
          };
        }
        byPerson[pId].total += amt;
        byPerson[pId].count += 1;
      }
    });

    const targetYM = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    const invoice = card ? this.calculateCardInvoice(cardId, targetYM) : null;

    return {
      cardId,
      cardName,
      card,
      invoice,
      total,
      myShare,
      thirdPartyShare,
      byPerson: Object.values(byPerson),
      expensesCount: cardExpenses.length
    };
  }

  // Resumo Financeiro por Pessoa no Dashboard (Gastos, Recebido, A Receber, Status)
  // Regra: Somente despesas de cartão com personId explícito de terceiro entram no controle de terceiros
  getDashboardPersonSummary({ period = this.dashboardPeriod, startDate = this.dashboardStartDate, endDate = this.dashboardEndDate, month = this.dashboardMonth, cardId = this.selectedDashboardCardId } = {}) {
    const allPersons = this.getPersons(true); // Inclui pessoas cadastradas
    const personsMap = new Map();

    allPersons.forEach(p => {
      personsMap.set(p.id, {
        id: p.id,
        name: p.name || "Pessoa",
        isDefault: p.id === "me",
        active: p.active !== false,
        color: p.color || "#6366F1",
        spent: 0,
        reimbursed: 0,
        pendingReimbursement: 0,
        expensesCount: 0,
        expenses: []
      });
    });

    // Filtra todas as despesas do período (respeitando o filtro de cartão se ativo)
    const targetExpenses = this.expenses.filter(e => {
      if (cardId && cardId !== "all") {
        const card = this.getCardById(cardId);
        const matchCard = e.cardId === cardId || (card && e.cardName && e.cardName.toLowerCase() === card.name.toLowerCase());
        if (!matchCard) return false;
      }

      if (period === "custom") {
        return this.isDateInPeriod(e.date, "custom", startDate, endDate);
      } else {
        const ym = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
        return (e.date || "").startsWith(ym);
      }
    });

    targetExpenses.forEach(e => {
      const isCardExp = Boolean(e.cardId || e.cardName);
      const amt = parseFloat(e.amount) || 0;

      // Despesa de terceiro: OBRIGATORIAMENTE despesa de cartão + personId de terceiro
      if (isCardExp && e.personId && e.personId !== "me") {
        const pId = e.personId;
        if (!personsMap.has(pId)) {
          personsMap.set(pId, {
            id: pId,
            name: "Pessoa",
            isDefault: false,
            active: true,
            color: "#6366F1",
            spent: 0,
            reimbursed: 0,
            pendingReimbursement: 0,
            expensesCount: 0,
            expenses: []
          });
        }
        const entry = personsMap.get(pId);
        const reimb = parseFloat(e.reimbursedAmount) || (e.status === "Pago" ? amt : 0);
        entry.spent += amt;
        entry.reimbursed += reimb;
        entry.expensesCount += 1;
        entry.expenses.push(e);
      } else {
        // Gasto próprio (Minha parte / Eu): Não-cartão ou cartão próprio
        const meEntry = personsMap.get("me");
        if (meEntry) {
          meEntry.spent += amt;
          meEntry.expensesCount += 1;
          meEntry.expenses.push(e);
        }
      }
    });

    // Calcula pendências e status para cada pessoa
    const summaryList = Array.from(personsMap.values()).map(p => {
      const pending = p.id === "me" ? 0 : Math.max(0, p.spent - p.reimbursed);
      let status = "Sem gastos";
      if (p.spent > 0) {
        if (pending <= 0.001) {
          status = "Quitado";
        } else if (p.reimbursed > 0) {
          status = "Parcial";
        } else {
          status = "Pendente";
        }
      }

      return {
        ...p,
        pendingReimbursement: pending,
        status
      };
    });

    // Coloca "Eu" no topo e depois as pessoas com maior valor a receber ou gastos
    return summaryList.sort((a, b) => {
      if (a.id === "me") return -1;
      if (b.id === "me") return 1;
      return b.pendingReimbursement - a.pendingReimbursement || b.spent - a.spent;
    });
  }

  // Resumo de Movimentações Bancárias do Período para o Dashboard
  getDashboardBankingSummary({ period = this.dashboardPeriod, startDate = this.dashboardStartDate, endDate = this.dashboardEndDate, month = this.dashboardMonth } = {}) {
    const txs = this.bankTransactions || [];
    let filteredTxs = txs;

    if (period === "custom") {
      filteredTxs = txs.filter(t => this.isDateInPeriod(t.date, "custom", startDate, endDate));
    } else {
      const ym = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
      filteredTxs = txs.filter(t => (t.date || "").startsWith(ym));
    }

    let incomeTotal = 0;
    let expenseTotal = 0;
    let pixReceived = 0;
    let pixSent = 0;
    let transferCount = filteredTxs.length;

    filteredTxs.forEach(t => {
      const amt = parseFloat(t.amount) || 0;
      const desc = (t.description || "").toLowerCase();
      const cat = (t.category || "").toLowerCase();
      const isPix = desc.includes("pix") || cat.includes("pix") || (t.paymentMethod && t.paymentMethod.toLowerCase() === "pix");

      if (t.type === "INCOME") {
        incomeTotal += amt;
        if (isPix) pixReceived += amt;
      } else {
        expenseTotal += amt;
        if (isPix) pixSent += amt;
      }
    });

    const netMovement = incomeTotal - expenseTotal;

    return {
      incomeTotal,
      expenseTotal,
      pixReceived,
      pixSent,
      netMovement,
      transferCount,
      transactions: filteredTxs
    };
  }

  // Retorna despesas do Dashboard para o período ativo e período anterior (para comparação)
  getDashboardData() {
    let currentExpenses = [];
    let previousExpenses = [];
    const today = new Date();

    const applyFilters = (list) => {
      return list.filter(item => {
        // Filtro de Cartão
        if (this.selectedDashboardCardId && this.selectedDashboardCardId !== "all") {
          const card = this.getCardById(this.selectedDashboardCardId);
          const matchCard = item.cardId === this.selectedDashboardCardId || (card && item.cardName && item.cardName.toLowerCase() === card.name.toLowerCase());
          if (!matchCard) return false;
        }

        // Filtro de Pessoa
        if (!this.isExpenseOfPerson(item, this.dashboardPersonFilter)) {
          return false;
        }

        return true;
      });
    };

    if (this.dashboardPeriod === "custom") {
      const rawCurrent = this.expenses.filter(item => 
        this.isDateInPeriod(item.date, "custom", this.dashboardStartDate, this.dashboardEndDate)
      );
      currentExpenses = applyFilters(rawCurrent);

      // Se há datas customizadas, calcula período equivalente anterior
      if (this.dashboardStartDate && this.dashboardEndDate) {
        const start = new Date(this.dashboardStartDate);
        const end = new Date(this.dashboardEndDate);
        const diffTime = Math.abs(end - start);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

        const prevEnd = new Date(start);
        prevEnd.setDate(prevEnd.getDate() - 1);
        const prevStart = new Date(prevEnd);
        prevStart.setDate(prevStart.getDate() - diffDays + 1);

        const pStartStr = prevStart.toISOString().split("T")[0];
        const pEndStr = prevEnd.toISOString().split("T")[0];
        const rawPrev = this.expenses.filter(i => (i.date >= pStartStr && i.date <= pEndStr));
        previousExpenses = applyFilters(rawPrev);
      }
    } else {
      // Período "month" (Mês de referência)
      const targetYM = this.dashboardMonth || `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
      const rawCurrent = this.expenses.filter(i => (i.date || "").startsWith(targetYM));
      currentExpenses = applyFilters(rawCurrent);

      // Mês anterior para comparação
      const [y, m] = targetYM.split("-").map(Number);
      const prevDate = new Date(y, (m || 1) - 2, 1);
      const prevMonthStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
      const rawPrev = this.expenses.filter(i => (i.date || "").startsWith(prevMonthStr));
      previousExpenses = applyFilters(rawPrev);
    }

    return {
      currentExpenses,
      previousExpenses
    };
  }
}

export const state = new AppState();
if (typeof window !== "undefined") {
  window._finanFlowState = state;
}
