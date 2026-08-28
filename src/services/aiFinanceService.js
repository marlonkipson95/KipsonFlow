// src/services/aiFinanceService.js
// Camada de integração com a IA e utilitários locais de decodificação

import { state } from "../state.js";
import { aiUsageService } from "./aiUsageService.js";
import { getFirebaseAuth } from "./firebase.js";

class AiFinanceService {
  /**
   * Constrói o resumo matemático consolidado para envio à IA.
   * Não envia despesas individuais, apenas números e métricas calculadas pelo sistema.
   */
  buildAggregatedSummary() {
    const selectedMonth = state.dashboardMonth || state.selectedMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    const [yearStr, monthStr] = selectedMonth.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);

    const expenses = state.getFilteredExpenses ? state.getFilteredExpenses() : (state.expenses || []);
    
    // Incomes
    const activeIncomes = state.incomes ? state.incomes.filter(i => i.active !== false) : [];
    let totalIncome = 0;
    activeIncomes.forEach(i => {
      totalIncome += parseFloat(i.netSalary || i.netAmount || i.amount || 0);
    });

    // Expenses in period
    let totalExpenses = 0;
    let cardExpenses = 0;
    let myPartExpenses = 0;
    let thirdPartyExpenses = 0;
    const categoryTotals = {};

    expenses.forEach(e => {
      const amt = parseFloat(e.amount) || 0;
      totalExpenses += amt;

      const isCard = Boolean(e.cardId || e.cardName);
      if (isCard) {
        cardExpenses += amt;
      }

      if (e.personId && e.personId !== "me") {
        thirdPartyExpenses += amt;
      } else {
        myPartExpenses += amt;
      }

      const cat = e.category || "Outros";
      categoryTotals[cat] = (categoryTotals[cat] || 0) + amt;
    });

    // Top categories
    const sortedCategories = Object.entries(categoryTotals)
      .map(([cat, amt]) => ({
        category: cat,
        amount: Number(amt.toFixed(2)),
        percentage: totalExpenses > 0 ? Number(((amt / totalExpenses) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.amount - a.amount);

    const balance = totalIncome - totalExpenses;
    const savingsRate = totalIncome > 0 ? Number(((balance / totalIncome) * 100).toFixed(1)) : 0;
    const incomeCommitmentRate = totalIncome > 0 ? Number(((totalExpenses / totalIncome) * 100).toFixed(1)) : 0;

    // Cartões e limites
    const cards = state.cards || [];
    const cardsSummary = cards.map(c => ({
      name: c.name,
      limit: parseFloat(c.limit) || 0
    }));

    // Future installments preview (se disponível)
    const futureExpenses = (state.expenses || []).filter(e => {
      if (!e.date) return false;
      return e.date > `${selectedMonth}-31` || (e.installmentNumber && e.installmentTotal && e.installmentNumber < e.installmentTotal);
    });
    const futureInstallmentsTotal = futureExpenses.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

    return {
      period: selectedMonth,
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      balance: Number(balance.toFixed(2)),
      savingsRate: `${savingsRate}%`,
      incomeCommitmentRate: `${incomeCommitmentRate}%`,
      myPartExpenses: Number(myPartExpenses.toFixed(2)),
      thirdPartyExpenses: Number(thirdPartyExpenses.toFixed(2)),
      cardExpensesTotal: Number(cardExpenses.toFixed(2)),
      topCategories: sortedCategories.slice(0, 5),
      activeCardsCount: cards.length,
      cards: cardsSummary,
      futureInstallmentsTotal: Number(futureInstallmentsTotal.toFixed(2)),
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Executa a Análise Financeira por IA
   */
  async requestFinancialAnalysis() {
    const auth = getFirebaseAuth();
    const currentUser = auth?.currentUser;

    if (!currentUser) {
      throw new Error("Você precisa estar conectado à sua conta para utilizar a Análise Financeira com IA.");
    }

    const canUse = await aiUsageService.canUseFinancialAnalysis();
    if (!canUse) {
      throw new Error("LIMITE_ATINGIDO");
    }

    const idToken = await currentUser.getIdToken(false);
    const summary = this.buildAggregatedSummary();

    const response = await fetch("/api/ai/analyze-finances", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`
      },
      body: JSON.stringify({ summary })
    });

    if (response.status === 401) {
      throw new Error("Sua sessão expirou ou o token é inválido. Por favor, faça login novamente.");
    }

    if (response.status === 429) {
      const errJson = await response.json().catch(() => ({}));
      if (errJson.usage) {
        aiUsageService.setUsageFromServer(errJson.usage);
      }
      throw new Error("LIMITE_ATINGIDO");
    }

    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      throw new Error(errJson.error || `Erro ${response.status} ao solicitar análise.`);
    }

    const data = await response.json();
    if (data.success && data.analysis) {
      if (data.usage) {
        aiUsageService.setUsageFromServer(data.usage);
      }
      return data.analysis;
    }

    throw new Error(data.error || "Falha na interpretação da resposta da IA.");
  }
}

export const aiFinanceService = new AiFinanceService();

