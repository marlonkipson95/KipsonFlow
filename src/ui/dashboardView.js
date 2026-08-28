/**
 * Tela de Dashboard Analítico Financeiro - FinanFlow (Vanilla JS)
 * Tema "Professional Polish"
 * Suporte completo a:
 * - Filtros integrados: Mês/Período, Cartão de Crédito e Responsável (Pessoal x Terceiros)
 * - Módulo de Gestão de Gastos de Terceiros e Vinculação de PIX / Reembolsos
 * - Visão de Liquidez Bancária e Movimentações PIX
 * - Gráficos interativos com Chart.js
 */

import { state } from "../state.js";
import { updateExpense } from "../services/firebase.js";
import { renderFinancialAnalysisTab } from "./dashboardAnalysisView.js";
import { openPersonsModal } from "./personsModal.js";
import { openLinkPixModal } from "./linkPixModal.js";
import { aiFinanceModal } from "./aiFinanceModal.js";
import { aiUsageService } from "../services/aiUsageService.js";
import { Chart, registerables } from "chart.js";
import { 
  formatCurrency, 
  formatDate, 
  getCategoryInfo, 
  getPaymentMethodInfo,
  getTipoLancamento,
  getDueInfo,
  showToast,
  escapeHtml
} from "../utils.js";

Chart.register(...registerables);

let categoryChartInstance = null;
let timelineChartInstance = null;
let paymentChartInstance = null;

export function renderDashboardView(container) {
  const currentTab = state.dashboardTab || "overview";

  container.innerHTML = `
    <div class="max-w-7xl mx-auto w-full p-3 sm:p-6 lg:p-8 flex flex-col gap-6">
      
      <!-- Sub-abas de Navegação do Dashboard e Ação IA -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 gap-3">
        <div class="flex items-center gap-2">
          <button id="tab-dash-overview" class="px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${currentTab === 'overview' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}">
            📊 Visão Geral & Controles
          </button>
          <button id="tab-dash-analysis" class="px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${currentTab === 'financial_analysis' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}">
            📈 Análise Financeira
          </button>
        </div>

        <div class="flex items-center gap-2">
          <!-- Botão de IA Financeira com Contador -->
          <button id="btn-dash-ai-analysis" class="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 transition-transform active:scale-95 cursor-pointer">
            <span>✨ Analisar minhas finanças</span>
          </button>

          <!-- Botão de Acesso Rápido para Gerenciamento de Pessoas -->
          <button id="btn-dash-manage-persons" class="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer shadow-xs">
            <svg class="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path>
            </svg>
            <span>Gerenciar Pessoas</span>
          </button>
        </div>
      </div>

      <!-- Container Dinâmico do Conteúdo da Aba -->
      <div id="dashboard-tab-content" class="w-full"></div>
    </div>
  `;

  const contentArea = container.querySelector("#dashboard-tab-content");

  // Eventos de Troca de Aba e IA
  const btnTabOverview = container.querySelector("#tab-dash-overview");
  const btnTabAnalysis = container.querySelector("#tab-dash-analysis");
  const btnManagePersons = container.querySelector("#btn-dash-manage-persons");
  const btnAiAnalysis = container.querySelector("#btn-dash-ai-analysis");

  if (btnTabOverview) {
    btnTabOverview.addEventListener("click", () => {
      state.setDashboardTab("overview");
    });
  }

  if (btnTabAnalysis) {
    btnTabAnalysis.addEventListener("click", () => {
      state.setDashboardTab("financial_analysis");
    });
  }

  if (btnManagePersons) {
    btnManagePersons.addEventListener("click", () => {
      openPersonsModal();
    });
  }

  if (btnAiAnalysis) {
    btnAiAnalysis.addEventListener("click", () => {
      aiFinanceModal.open();
    });
  }

  if (currentTab === "financial_analysis") {
    renderFinancialAnalysisTab(contentArea);
  } else {
    renderOverviewContent(contentArea);
  }
}

function renderOverviewContent(container) {
  const period = state.dashboardPeriod || "month";
  const dashboardMonth = state.dashboardMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
  const startDate = state.dashboardStartDate;
  const endDate = state.dashboardEndDate;
  const selectedDashCardId = state.selectedDashboardCardId || "all";
  const selectedDashPersonFilter = state.dashboardPersonFilter || "all";

  const [selYearStr, selMonthNumStr] = dashboardMonth.split("-");
  const selYear = parseInt(selYearStr, 10) || new Date().getFullYear();
  const selMonthNum = parseInt(selMonthNumStr, 10) || (new Date().getMonth() + 1);
  const monthNames = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];
  const monthLabel = `${monthNames[selMonthNum - 1] || 'Mês'} de ${selYear}`;

  // Obter dados do período atual e anterior para cálculo comparativo
  const { currentExpenses: filtered, previousExpenses } = state.getDashboardData();

  // 1. Cálculos Financeiros Gerais do Período Filtrado
  const totalAmount = filtered.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const paidExpenses = filtered.filter(i => i.status === "Pago");
  const pendingExpenses = filtered.filter(i => i.status === "Pendente");
  const scheduledExpenses = filtered.filter(i => i.status === "Agendado");

  const totalPaid = paidExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalPending = pendingExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalScheduled = scheduledExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalUnpaid = totalPending + totalScheduled;

  // Despesas Fixas x Variáveis
  const fixedExpenses = filtered.filter(i => Boolean(i.isFixed === true || i.isFixed === "Sim" || i.isFixed === "true"));
  const variableExpenses = filtered.filter(i => !Boolean(i.isFixed === true || i.isFixed === "Sim" || i.isFixed === "true"));

  const totalFixed = fixedExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalVariable = variableExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

  const percentFixed = totalAmount > 0 ? ((totalFixed / totalAmount) * 100).toFixed(1) : "0.0";
  const percentVariable = totalAmount > 0 ? ((totalVariable / totalAmount) * 100).toFixed(1) : "0.0";
  const percentPaid = totalAmount > 0 ? Math.round((totalPaid / totalAmount) * 100) : 0;

  // 2. Cálculo Comparativo com Período Anterior
  const prevTotalAmount = previousExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  let diffPercent = 0;
  let hasComparison = false;

  if (prevTotalAmount > 0) {
    hasComparison = true;
    diffPercent = (((totalAmount - prevTotalAmount) / prevTotalAmount) * 100).toFixed(1);
  }

  // 3. Resumo por Pessoa & Terceiros (Gasto Pessoal vs Gasto de Terceiros e Reembolsos)
  const personSummaryList = state.getDashboardPersonSummary({
    period,
    startDate,
    endDate,
    month: dashboardMonth,
    cardId: selectedDashCardId
  });

  const myPersonSummary = personSummaryList.find(p => p.id === "me") || { spent: 0, reimbursed: 0, pendingReimbursement: 0 };
  const thirdPartiesList = personSummaryList.filter(p => p.id !== "me" && p.spent > 0);
  const totalThirdPartySpent = thirdPartiesList.reduce((acc, p) => acc + p.spent, 0);
  const totalThirdPartyReimbursed = thirdPartiesList.reduce((acc, p) => acc + p.reimbursed, 0);
  const totalThirdPartyPending = thirdPartiesList.reduce((acc, p) => acc + p.pendingReimbursement, 0);

  // 4. Resumo de Cartão Selecionado (caso haja)
  const cardSummary = state.getDashboardCardSummary({
    cardId: selectedDashCardId,
    period,
    startDate,
    endDate,
    month: dashboardMonth,
    personFilter: selectedDashPersonFilter
  });

  // 5. Resumo de Movimentações Bancárias & PIX
  const bankingSummary = state.getDashboardBankingSummary({
    period,
    startDate,
    endDate,
    month: dashboardMonth
  });

  // 6. Agrupamento por Categoria
  const categoryTotals = {};
  filtered.forEach(item => {
    const cat = item.category || "Outros";
    categoryTotals[cat] = (categoryTotals[cat] || 0) + (parseFloat(item.amount) || 0);
  });

  const sortedCategories = Object.entries(categoryTotals)
    .map(([cat, val]) => ({
      name: cat,
      total: val,
      percent: totalAmount > 0 ? ((val / totalAmount) * 100).toFixed(1) : "0.0"
    }))
    .sort((a, b) => b.total - a.total);

  // 7. Agrupamento por Forma de Pagamento
  const paymentTotals = {};
  filtered.forEach(item => {
    const pay = item.paymentMethod || "Pix";
    paymentTotals[pay] = (paymentTotals[pay] || 0) + (parseFloat(item.amount) || 0);
  });

  const sortedPayments = Object.entries(paymentTotals)
    .map(([pay, val]) => ({
      name: pay,
      total: val,
      percent: totalAmount > 0 ? ((val / totalAmount) * 100).toFixed(1) : "0.0"
    }))
    .sort((a, b) => b.total - a.total);

  // 8. Próximos Vencimentos
  const upcomingBills = state.expenses
    .filter(i => (i.status === "Pendente" || i.status === "Agendado"))
    .map(item => ({
      ...item,
      dueInfo: getDueInfo(item)
    }))
    .filter(i => i.dueInfo !== null)
    .sort((a, b) => a.dueInfo.diffDays - b.dueInfo.diffDays)
    .slice(0, 5);

  // 9. Saldos em Bancos e Carteira
  const banksList = state.banks || [];
  let totalBankAssets = 0;
  let totalCashAssets = 0;
  banksList.forEach(b => {
    const bal = state.getBankBalance(b.id);
    if (b.accountType === "Carteira/Dinheiro" || (b.name && (b.name.toLowerCase().includes("carteira") || b.name.toLowerCase().includes("dinheiro")))) {
      totalCashAssets += bal;
    } else {
      totalBankAssets += bal;
    }
  });
  const totalFinancialAssets = totalBankAssets + totalCashAssets;

  container.innerHTML = `
    <section class="flex flex-col gap-6 w-full">
      
      <!-- Barra Superior: Filtros Executivos (Mês, Cartão, Responsável) -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-4">
        
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <span>📊 Dashboard & Controle Executivo</span>
            </h1>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Gastos pessoais, controle de compras para terceiros, cartões e fluxo de pagamentos
            </p>
          </div>

          <!-- Ação Rápida de Adicionar Despesa e Gerenciar Pessoas -->
          <div class="flex items-center gap-2 flex-wrap">
            <button id="btn-open-link-pix-top" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
              <span>Vincular Pagamento / PIX</span>
            </button>
            <button id="btn-open-new-expense-dash" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1">
              <span>+ Nova Despesa</span>
            </button>
          </div>
        </div>

        <!-- Grade de Filtros Integrados -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          
          <!-- Filtro 1: Período / Modo -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Período de Análise
            </label>
            <div class="flex items-center gap-1.5">
              <div class="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0">
                <button 
                  class="btn-dash-mode px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${period !== 'custom' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'}" 
                  data-mode="month"
                >
                  Mês
                </button>
                <button 
                  class="btn-dash-mode px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${period === 'custom' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'}" 
                  data-mode="custom"
                >
                  Personalizado
                </button>
              </div>

              ${period !== 'custom' ? `
                <input 
                  type="month" 
                  id="input-dash-month" 
                  value="${dashboardMonth}" 
                  class="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold cursor-pointer" 
                />
              ` : `
                <span class="text-[11px] text-slate-400">Datas abaixo</span>
              `}
            </div>
          </div>

          <!-- Filtro 2: Cartão de Crédito -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Cartão Vinculado
            </label>
            <select id="select-dash-card" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-semibold cursor-pointer">
              <option value="all" ${selectedDashCardId === 'all' ? 'selected' : ''}>-- Todos os Cartões --</option>
              ${(state.cards || []).map(c => `
                <option value="${c.id}" ${selectedDashCardId === c.id ? 'selected' : ''}>
                  ${escapeHtml(c.name)} (${c.bank || 'Banco'} - Venc. dia ${c.dueDay || 10})
                </option>
              `).join('')}
            </select>
          </div>

          <!-- Filtro 3: Responsável / Pessoa -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Responsável (Pessoal / Terceiros)
            </label>
            <select id="select-dash-person" class="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20 text-slate-900 dark:text-white text-xs font-bold cursor-pointer">
              <option value="all" ${selectedDashPersonFilter === 'all' ? 'selected' : ''}>Todas as Pessoas (Consolidado)</option>
              <option value="me" ${selectedDashPersonFilter === 'me' ? 'selected' : ''}>👤 Apenas Meus Gastos (Eu)</option>
              <option value="third_party" ${selectedDashPersonFilter === 'third_party' ? 'selected' : ''}>👥 Apenas Gastos de Terceiros (Geral)</option>
              ${(state.persons || []).filter(p => p.id !== 'me').map(p => `
                <option value="${p.id}" ${selectedDashPersonFilter === p.id ? 'selected' : ''}>
                  👤 ${escapeHtml(p.name)}
                </option>
              `).join('')}
            </select>
          </div>

          <!-- Status do Filtro & Limpeza -->
          <div class="flex items-end gap-2">
            <button id="btn-reset-dash-filters" class="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer">
              Limpar Filtros
            </button>
          </div>

        </div>

        <!-- Intervalo Personalizado (quando modo Personalizado estiver ativo) -->
        ${period === 'custom' ? `
          <div id="container-dash-custom" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div class="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
              <div class="flex items-center gap-2">
                <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">De:</label>
                <input type="date" id="dash-start-date" value="${startDate || ''}" class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
              </div>
              <div class="flex items-center gap-2">
                <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Até:</label>
                <input type="date" id="dash-end-date" value="${endDate || ''}" class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
              </div>
            </div>
            <button id="btn-apply-dash-custom" class="w-full sm:w-auto px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer">
              Aplicar Intervalo
            </button>
          </div>
        ` : ''}

      </div>

      <!-- PAINEL EXECUTIVO 1: SEPARAÇÃO PESSOAL vs TERCEIROS -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        <!-- Card: Meus Gastos Pessoais Líquidos -->
        <div class="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900/60 rounded-2xl p-5 shadow-xs flex flex-col justify-between relative overflow-hidden">
          <div class="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-bl-full pointer-events-none"></div>
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Meus Gastos Pessoais</span>
              <span class="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold">Eu</span>
            </div>
            <h3 class="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              ${formatCurrency(myPersonSummary.spent)}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Despesas efetivas de consumo próprio
            </p>
          </div>
          <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Total filtrado: <strong>${formatCurrency(totalAmount)}</strong></span>
            <span>${totalAmount > 0 ? ((myPersonSummary.spent / totalAmount) * 100).toFixed(0) : 0}% do total</span>
          </div>
        </div>

        <!-- Card: Gastos Feitos para Terceiros -->
        <div class="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900/60 rounded-2xl p-5 shadow-xs flex flex-col justify-between relative overflow-hidden">
          <div class="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-bl-full pointer-events-none"></div>
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Gastos p/ Terceiros</span>
              <span class="text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold">${thirdPartiesList.length} pessoa(s)</span>
            </div>
            <h3 class="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 tracking-tight">
              ${formatCurrency(totalThirdPartySpent)}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Compras passadas no seu cartão/dinheiro
            </p>
          </div>
          <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
            <span>Já Reembolsado: ${formatCurrency(totalThirdPartyReimbursed)}</span>
            <span>${totalThirdPartySpent > 0 ? ((totalThirdPartyReimbursed / totalThirdPartySpent) * 100).toFixed(0) : 0}%</span>
          </div>
        </div>

        <!-- Card: Saldo Pendente a Receber de Terceiros -->
        <div class="bg-white dark:bg-slate-900 border ${totalThirdPartyPending > 0 ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/10 dark:bg-amber-950/10' : 'border-emerald-200 dark:border-emerald-900/60'} rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-xs font-bold uppercase tracking-wider ${totalThirdPartyPending > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}">
                A Receber / Em Aberto
              </span>
              <span class="text-[11px] px-2 py-0.5 rounded-md ${totalThirdPartyPending > 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'} font-bold">
                ${totalThirdPartyPending > 0 ? 'Pendente' : 'Liquidado'}
              </span>
            </div>
            <h3 class="text-2xl sm:text-3xl font-black ${totalThirdPartyPending > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'} tracking-tight">
              ${formatCurrency(totalThirdPartyPending)}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
              ${totalThirdPartyPending > 0 ? 'Valores a serem pagos por terceiros a você' : 'Todas as despesas de terceiros foram quitadas'}
            </p>
          </div>
          <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button id="btn-quick-link-pix-hero" class="w-full py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
              </svg>
              <span>Vincular PIX / Dar Baixa</span>
            </button>
          </div>
        </div>

      </div>

      <!-- PAINEL EXECUTIVO 2: DETALHAMENTO DE TERCEIROS E STATUS DE REEMBOLSO -->
      ${thirdPartiesList.length > 0 ? `
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>👥 Controle Individual de Terceiros</span>
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Acompanhe o que cada pessoa gastou, o que já pagou e o saldo pendente
              </p>
            </div>
            <button id="btn-open-persons-modal-body" class="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
              + Cadastrar ou editar pessoas &rarr;
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            ${thirdPartiesList.map(person => {
              const isPaid = person.pendingReimbursement <= 0.001;
              const isPartial = person.reimbursed > 0 && !isPaid;
              const statusColor = isPaid 
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' 
                : isPartial 
                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' 
                : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300';

              return `
                <div class="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col justify-between">
                  <div>
                    <div class="flex items-center justify-between mb-2">
                      <div class="flex items-center gap-2">
                        <span class="w-3 h-3 rounded-full" style="background-color: ${person.color || '#6366F1'}"></span>
                        <h4 class="font-bold text-sm text-slate-900 dark:text-white">${escapeHtml(person.name)}</h4>
                      </div>
                      <span class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${statusColor}">
                        ${person.status}
                      </span>
                    </div>

                    <div class="space-y-1 text-xs">
                      <div class="flex items-center justify-between text-slate-500">
                        <span>Total Gasto:</span>
                        <strong class="text-slate-800 dark:text-slate-200">${formatCurrency(person.spent)}</strong>
                      </div>
                      <div class="flex items-center justify-between text-slate-500">
                        <span>Reembolsado:</span>
                        <span class="text-emerald-600 dark:text-emerald-400 font-semibold">${formatCurrency(person.reimbursed)}</span>
                      </div>
                      <div class="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                        <span class="font-semibold text-slate-700 dark:text-slate-300">Pendente:</span>
                        <strong class="${isPaid ? 'text-emerald-600' : 'text-rose-600 dark:text-rose-400'} font-bold">
                          ${formatCurrency(person.pendingReimbursement)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div class="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <span class="text-[11px] text-slate-400">${person.expensesCount} despesa(s)</span>
                    <button 
                      class="btn-link-pix-person text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      data-person-id="${person.id}"
                    >
                      Vincular PIX &rarr;
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <!-- PAINEL EXECUTIVO 3: SEÇÃO DO CARTÃO SELECIONADO (Quando houver cartão ativo no filtro) -->
      ${cardSummary && cardSummary.card ? `
        <div class="bg-gradient-to-br from-purple-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-md border border-purple-800/80">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <div class="flex items-center gap-2">
                <span class="p-1.5 rounded-lg bg-purple-500/20 text-purple-300">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path></svg>
                </span>
                <h3 class="text-base font-bold text-white">${escapeHtml(cardSummary.cardName)} (${escapeHtml(cardSummary.card.bank || 'Banco')})</h3>
              </div>
              <p class="text-xs text-purple-200/70 mt-1">
                Fatura de Vencimento Dia ${cardSummary.card.dueDay || 10} • Fechamento Dia ${cardSummary.card.closingDay || 3}
              </p>
            </div>
            <button id="btn-dash-go-to-cards" class="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 self-start sm:self-auto">
              <span>Gerenciar Cartões</span>
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
            <div class="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p class="text-[11px] uppercase font-bold text-purple-200">Total na Fatura deste Cartão</p>
              <p class="text-2xl font-black text-white mt-1">${formatCurrency(cardSummary.total)}</p>
              <p class="text-[11px] text-purple-200/70 mt-0.5">${cardSummary.expensesCount} lançamento(s)</p>
            </div>

            <div class="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p class="text-[11px] uppercase font-bold text-purple-200">Gasto Pessoal (Eu)</p>
              <p class="text-2xl font-bold text-purple-200 mt-1">${formatCurrency(cardSummary.myShare)}</p>
              <p class="text-[11px] text-purple-200/70 mt-0.5">Sua responsabilidade direta</p>
            </div>

            <div class="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p class="text-[11px] uppercase font-bold text-purple-200">Gasto de Terceiros no Cartão</p>
              <p class="text-2xl font-bold text-amber-300 mt-1">${formatCurrency(cardSummary.thirdPartyShare)}</p>
              <p class="text-[11px] text-purple-200/70 mt-0.5">Valores a serem reembolsados</p>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- PAINEL EXECUTIVO 4: BANCOS & LIQUIDEZ DISPONÍVEL -->
      <div class="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 text-white rounded-2xl p-5 sm:p-6 shadow-md border border-slate-800">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-700/60">
          <div>
            <div class="flex items-center gap-2">
              <span class="p-1.5 rounded-lg bg-blue-500/20 text-blue-400">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
              </span>
              <h3 class="text-sm sm:text-base font-bold tracking-tight text-white">Saldos Bancários & Liquidez Disponível</h3>
            </div>
            <p class="text-xs text-slate-400 mt-1">Patrimônio disponível nas contas correntes, digitais, investimentos e dinheiro em espécie</p>
          </div>
          <button id="btn-dash-go-to-banks" class="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 self-start sm:self-auto">
            <span>Gerenciar Bancos</span>
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
          <div class="p-3.5 rounded-xl bg-white/5 border border-white/10">
            <p class="text-[11px] uppercase font-bold text-slate-400">Saldo Total Disponível</p>
            <p class="text-xl sm:text-2xl font-black ${totalFinancialAssets >= 0 ? 'text-emerald-400' : 'text-rose-400'} mt-1">
              ${formatCurrency(totalFinancialAssets)}
            </p>
            <p class="text-[11px] text-slate-400 mt-0.5">${banksList.length} conta(s) financeira(s) ativa(s)</p>
          </div>

          <div class="p-3.5 rounded-xl bg-white/5 border border-white/10">
            <p class="text-[11px] uppercase font-bold text-slate-400">Em Contas Bancárias</p>
            <p class="text-xl sm:text-2xl font-bold text-blue-300 mt-1">${formatCurrency(totalBankAssets)}</p>
            <p class="text-[11px] text-slate-400 mt-0.5">Corrente, poupança, digital e salário</p>
          </div>

          <div class="p-3.5 rounded-xl bg-white/5 border border-white/10">
            <p class="text-[11px] uppercase font-bold text-slate-400">Dinheiro em Espécie (Carteira)</p>
            <p class="text-xl sm:text-2xl font-bold text-emerald-300 mt-1">${formatCurrency(totalCashAssets)}</p>
            <p class="text-[11px] text-slate-400 mt-0.5">Disponível em mãos para pagamentos</p>
          </div>
        </div>

        <!-- Mini Lista Horizontal de Contas -->
        ${banksList.length > 0 ? `
          <div class="flex items-center gap-2.5 overflow-x-auto pt-4 border-t border-slate-700/40 mt-4 no-scrollbar">
            ${banksList.map(b => {
              const bal = state.getBankBalance(b.id);
              return `
                <div class="px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 flex items-center gap-2 shrink-0">
                  <span class="w-2.5 h-2.5 rounded-full" style="background-color: ${b.color || '#3B82F6'}"></span>
                  <span class="text-xs font-semibold text-slate-200">${escapeHtml(b.name)}:</span>
                  <span class="text-xs font-bold ${bal >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${formatCurrency(bal)}</span>
                </div>
              `;
            }).join("")}
          </div>
        ` : ''}
      </div>

      <!-- 5 Cards de Métricas Principais (Estilo Executivo) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        
        <!-- Card 1: Total Despesas + Comparativo -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">Total de Despesas</p>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalAmount)}</h3>
          </div>
          
          <div class="mt-3">
            ${hasComparison ? `
              <div class="flex items-center gap-1.5 text-xs">
                <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-bold ${parseFloat(diffPercent) <= 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'}">
                  ${parseFloat(diffPercent) <= 0 ? '↓' : '↑'} ${Math.abs(diffPercent)}%
                </span>
                <span class="text-slate-400 dark:text-slate-500 text-[11px] truncate">${period === 'custom' ? 'vs período anterior' : 'vs mês anterior'}</span>
              </div>
            ` : `
              <p class="text-xs text-slate-400 dark:text-slate-500">${filtered.length} despesa(s) ${period === 'custom' ? 'no período' : `em ${monthLabel}`}</p>
            `}
          </div>
        </div>

        <!-- Card 2: Despesas Quitadas -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">Quitadas (Pagas)</p>
            <h3 class="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">${formatCurrency(totalPaid)}</h3>
          </div>
          <p class="text-xs text-emerald-600 dark:text-emerald-400 mt-3 font-medium flex items-center gap-1">
            <span>● ${percentPaid}% liquidado (${paidExpenses.length})</span>
          </p>
        </div>

        <!-- Card 3: Pendentes & Agendadas -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">Pendentes / Agendadas</p>
            <h3 class="text-2xl font-bold text-amber-600 dark:text-amber-400 tracking-tight">${formatCurrency(totalUnpaid)}</h3>
          </div>
          <p class="text-xs text-amber-600 dark:text-amber-400 mt-3 font-medium">
            ○ ${pendingExpenses.length + scheduledExpenses.length} conta(s) a quitar
          </p>
        </div>

        <!-- Card 4: Despesas Fixas -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-blue-100 dark:border-blue-900/40 rounded-xl shadow-sm bg-blue-50/20 dark:bg-blue-950/10 flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider mb-1">Despesas Fixas</p>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalFixed)}</h3>
          </div>
          <div class="flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 mt-3 font-medium">
            <span>${fixedExpenses.length} fixas</span>
            <span>${percentFixed}% do total</span>
          </div>
        </div>

        <!-- Card 5: Despesas Variáveis -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">Despesas Variáveis</p>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalVariable)}</h3>
          </div>
          <div class="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500 mt-3">
            <span>${variableExpenses.length} variáveis</span>
            <span class="font-semibold text-slate-700 dark:text-slate-300">${percentVariable}% do total</span>
          </div>
        </div>

      </div>

      <!-- Seção Comparativa: Despesas Fixas x Variáveis -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Distribuição: Despesas Fixas x Variáveis</h4>
            <p class="text-xs text-slate-400">Proporção dos custos estruturais recorrentes versus gastos eventuais no período</p>
          </div>
          <div class="flex items-center gap-4 text-xs font-semibold">
            <span class="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
              <span class="w-3 h-3 rounded bg-blue-600"></span> Fixas (${percentFixed}%)
            </span>
            <span class="flex items-center gap-1.5 text-indigo-500 dark:text-indigo-400">
              <span class="w-3 h-3 rounded bg-indigo-500"></span> Variáveis (${percentVariable}%)
            </span>
          </div>
        </div>

        <div class="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden flex">
          <div class="bg-blue-600 h-full transition-all duration-500" style="width: ${percentFixed}%"></div>
          <div class="bg-indigo-500 h-full transition-all duration-500" style="width: ${percentVariable}%"></div>
        </div>
      </div>

      <!-- Grade com 2 Blocos: Categorias & Formas de Pagamento -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <!-- Bloco 1: Gastos por Categoria -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Gastos por Categoria</h4>
                <p class="text-xs text-slate-400">Distribuição percentual e valores absolutos</p>
              </div>
              <span class="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                ${sortedCategories.length} categorias
              </span>
            </div>

            <!-- Mini Doughnut Chart -->
            ${sortedCategories.length > 0 ? `
              <div class="relative h-40 w-full mb-4 flex items-center justify-center">
                <canvas id="chart-category"></canvas>
              </div>
            ` : ''}

            <!-- Lista de Categorias -->
            <div class="space-y-3">
              ${sortedCategories.length === 0 ? `
                <p class="text-xs text-slate-400 text-center py-6">Nenhum gasto registrado para o período.</p>
              ` : `
                ${sortedCategories.map(cat => {
                  const info = getCategoryInfo(cat.name);
                  return `
                    <div class="group cursor-pointer p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors btn-category-item" data-category="${info.id}">
                      <div class="flex justify-between text-xs font-bold mb-1">
                        <span class="text-slate-700 dark:text-slate-200 group-hover:text-blue-600 flex items-center gap-1.5">
                          <span class="w-2.5 h-2.5 rounded-full" style="background-color: ${info.color}"></span>
                          ${info.name}
                        </span>
                        <span class="text-slate-900 dark:text-white">${formatCurrency(cat.total)} <span class="text-slate-400 font-normal">(${cat.percent}%)</span></span>
                      </div>
                      <div class="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div class="h-full rounded-full transition-all duration-500" style="width: ${cat.percent}%; background-color: ${info.color}"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              `}
            </div>
          </div>

          <button id="btn-view-expenses-from-cat" class="w-full mt-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
            Gerenciar Despesas por Categoria &rarr;
          </button>
        </div>

        <!-- Bloco 2: Gastos por Forma de Pagamento & PIX -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Gastos por Forma de Pagamento</h4>
                <p class="text-xs text-slate-400">Pix, Cartões, Boletos, Transferências e Dinheiro</p>
              </div>
              <span class="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                ${sortedPayments.length} métodos
              </span>
            </div>

            <!-- Mini Doughnut Chart para Pagamentos -->
            ${sortedPayments.length > 0 ? `
              <div class="relative h-40 w-full mb-4 flex items-center justify-center">
                <canvas id="chart-payment"></canvas>
              </div>
            ` : ''}

            <!-- Lista de Formas de Pagamento -->
            <div class="space-y-3">
              ${sortedPayments.length === 0 ? `
                <p class="text-xs text-slate-400 text-center py-6">Nenhum lançamento com forma de pagamento no período.</p>
              ` : `
                ${sortedPayments.map(pay => {
                  const payInfo = getPaymentMethodInfo(pay.name);
                  return `
                    <div class="p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                      <div class="flex justify-between text-xs font-bold mb-1">
                        <span class="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                          <span class="w-2.5 h-2.5 rounded-full" style="background-color: ${payInfo.color}"></span>
                          ${pay.name}
                        </span>
                        <span class="text-slate-900 dark:text-white">${formatCurrency(pay.total)} <span class="text-slate-400 font-normal">(${pay.percent}%)</span></span>
                      </div>
                      <div class="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div class="h-full rounded-full transition-all duration-500" style="width: ${pay.percent}%; background-color: ${payInfo.color}"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              `}
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Método principal: <strong class="text-slate-800 dark:text-slate-200">${sortedPayments[0]?.name || 'N/A'}</strong></span>
            <span>Total: <strong>${formatCurrency(totalAmount)}</strong></span>
          </div>
        </div>

      </div>

      <!-- Seção: Próximos Vencimentos & Evolução dos Gastos -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <!-- Próximos Vencimentos (1 Span) -->
        <div class="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Próximos Vencimentos</h4>
                <p class="text-xs text-slate-400">Contas pendentes que exigem atenção</p>
              </div>
              <span class="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-bold">
                ${upcomingBills.length}
              </span>
            </div>

            <div class="divide-y divide-slate-100 dark:divide-slate-800">
              ${upcomingBills.length === 0 ? `
                <div class="py-10 text-center">
                  <div class="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 flex items-center justify-center mx-auto mb-2 font-bold">
                    ✓
                  </div>
                  <p class="text-xs font-semibold text-slate-700 dark:text-slate-300">Tudo em dia!</p>
                  <p class="text-[11px] text-slate-400 mt-0.5">Nenhuma despesa pendente ou agendada para os próximos dias.</p>
                </div>
              ` : `
                ${upcomingBills.map(bill => {
                  const cat = getCategoryInfo(bill.category);
                  const isOverdue = bill.dueInfo.urgency === "overdue";
                  const isToday = bill.dueInfo.urgency === "today";
                  const badgeStyle = isOverdue 
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' 
                    : isToday 
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' 
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

                  return `
                    <div class="py-3 flex items-start justify-between gap-2">
                      <div class="flex-1 min-w-0">
                        <h5 class="text-xs font-bold text-slate-900 dark:text-white truncate">${escapeHtml(bill.description)}</h5>
                        <div class="flex items-center gap-1.5 mt-1">
                          <span class="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${badgeStyle}">
                            ${bill.dueInfo.label}
                          </span>
                          <span class="text-[10px] text-slate-400">
                            ${cat.name}
                          </span>
                        </div>
                      </div>

                      <div class="text-right shrink-0">
                        <div class="text-xs font-bold text-slate-900 dark:text-white">${formatCurrency(bill.amount)}</div>
                        <button class="btn-quick-pay text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline mt-1 cursor-pointer block" data-id="${bill.id}">
                          Liquidar
                        </button>
                      </div>
                    </div>
                  `;
                }).join('')}
              `}
            </div>
          </div>

          <button id="btn-view-all-pending" class="w-full mt-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
            Ver Todas as Contas Pendentes &rarr;
          </button>
        </div>

        <!-- Evolução dos Gastos no Tempo (2 Spans) -->
        <div class="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Evolução dos Gastos</h4>
                <p class="text-xs text-slate-400">Distribuição cronológica dos lançamentos no período filtrado</p>
              </div>
            </div>

            <div class="relative h-64 w-full">
              <canvas id="chart-timeline"></canvas>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Média por lançamento: <strong>${filtered.length > 0 ? formatCurrency(totalAmount / filtered.length) : 'R$ 0,00'}</strong></span>
            <button id="btn-view-all-expenses-bottom" class="text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer">
              Ver lista completa de despesas &rarr;
            </button>
          </div>
        </div>

      </div>

    </section>
  `;

  // Inicializa gráficos do Dashboard
  initDashboardCharts(container, filtered, sortedCategories, sortedPayments);

  // Liga os eventos da visão geral
  bindOverviewEvents(container);
}

function bindOverviewEvents(container) {
  // Troca de Modo de Período (Mês de Referência vs Personalizado)
  container.querySelectorAll(".btn-dash-mode").forEach(btn => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-mode");
      state.setDashboardPeriod(mode);
    });
  });

  // Alteração do Mês de Referência
  const inputDashMonth = container.querySelector("#input-dash-month");
  if (inputDashMonth) {
    inputDashMonth.addEventListener("change", (e) => {
      if (e.target.value) {
        state.setDashboardMonth(e.target.value);
      }
    });
  }

  // Filtro de Cartão de Crédito
  const selectDashCard = container.querySelector("#select-dash-card");
  if (selectDashCard) {
    selectDashCard.addEventListener("change", (e) => {
      state.setSelectedDashboardCardId(e.target.value);
    });
  }

  // Filtro de Responsável / Pessoa
  const selectDashPerson = container.querySelector("#select-dash-person");
  if (selectDashPerson) {
    selectDashPerson.addEventListener("change", (e) => {
      state.setDashboardPersonFilter(e.target.value);
    });
  }

  // Limpar Filtros
  const btnResetFilters = container.querySelector("#btn-reset-dash-filters");
  if (btnResetFilters) {
    btnResetFilters.addEventListener("click", () => {
      state.setSelectedDashboardCardId("all");
      state.setDashboardPersonFilter("all");
      const now = new Date();
      const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      state.setDashboardMonth(currentYM);
      state.setDashboardPeriod("month");
    });
  }

  // Modal de Quitação / PIX
  const btnOpenLinkPixTop = container.querySelector("#btn-open-link-pix-top");
  const btnQuickLinkPixHero = container.querySelector("#btn-quick-link-pix-hero");
  if (btnOpenLinkPixTop) btnOpenLinkPixTop.addEventListener("click", () => openLinkPixModal());
  if (btnQuickLinkPixHero) btnQuickLinkPixHero.addEventListener("click", () => openLinkPixModal());

  container.querySelectorAll(".btn-link-pix-person").forEach(btn => {
    btn.addEventListener("click", () => {
      const pId = btn.getAttribute("data-person-id");
      openLinkPixModal(null, pId);
    });
  });

  // Modal de Gerenciar Pessoas
  const btnOpenPersonsBody = container.querySelector("#btn-open-persons-modal-body");
  if (btnOpenPersonsBody) btnOpenPersonsBody.addEventListener("click", () => openPersonsModal());

  // Aplicar Filtro Personalizado
  const btnApplyCustom = container.querySelector("#btn-apply-dash-custom");
  const inputStartDate = container.querySelector("#dash-start-date");
  const inputEndDate = container.querySelector("#dash-end-date");
  if (btnApplyCustom && inputStartDate && inputEndDate) {
    btnApplyCustom.addEventListener("click", () => {
      const start = inputStartDate.value;
      const end = inputEndDate.value;
      if (!start && !end) {
        showToast("Selecione pelo menos uma data para o filtro.", "warning");
        return;
      }
      state.setDashboardPeriod("custom", start, end);
    });
  }

  // Redirecionamentos
  const goToExpenses = (filtersToApply = {}) => {
    if (Object.keys(filtersToApply).length > 0) {
      state.setFilters(filtersToApply);
    }
    state.setCurrentView("expenses");
  };

  const btnViewAllBottom = container.querySelector("#btn-view-all-expenses-bottom");
  const btnViewFromCat = container.querySelector("#btn-view-expenses-from-cat");
  const btnViewAllPending = container.querySelector("#btn-view-all-pending");
  const btnNewExpenseDash = container.querySelector("#btn-open-new-expense-dash");
  const btnGoToBanks = container.querySelector("#btn-dash-go-to-banks");
  const btnGoToCards = container.querySelector("#btn-dash-go-to-cards");

  if (btnGoToBanks) {
    btnGoToBanks.addEventListener("click", () => {
      state.setCurrentView("banks");
    });
  }

  if (btnGoToCards) {
    btnGoToCards.addEventListener("click", () => {
      state.setCurrentView("cards");
    });
  }

  if (btnViewAllBottom) btnViewAllBottom.addEventListener("click", () => goToExpenses());
  if (btnViewFromCat) btnViewFromCat.addEventListener("click", () => goToExpenses());
  if (btnViewAllPending) btnViewAllPending.addEventListener("click", () => goToExpenses({ status: "Pendente" }));
  if (btnNewExpenseDash) {
    btnNewExpenseDash.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("open_expense_modal", { detail: { expense: null } }));
    });
  }

  // Clicar em uma categoria para navegar com filtro aplicado
  container.querySelectorAll(".btn-category-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const catId = btn.getAttribute("data-category");
      goToExpenses({ category: catId });
    });
  });

  // Liquidação Rápida de Vencimento
  container.querySelectorAll(".btn-quick-pay").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      const expense = state.expenses.find(i => i.id === id);
      const userId = state.currentUser?.uid;
      if (!expense || !userId) return;

      const res = await updateExpense(userId, id, { ...expense, status: "Pago" });
      if (res.success) {
        showToast(`Despesa "${expense.description}" marcada como Paga!`, "success");
        const updated = state.expenses.map(i => i.id === id ? { ...i, status: "Pago" } : i);
        state.setExpenses(updated);
      }
    });
  });
}

function initDashboardCharts(container, expenses, sortedCategories, sortedPayments) {
  const isDark = state.theme === "dark";
  const textColor = isDark ? "#94A3B8" : "#64748B";
  const gridColor = isDark ? "rgba(51, 65, 85, 0.4)" : "rgba(226, 232, 240, 0.8)";

  // 1. Gráfico de Rosca: Categorias
  const catCanvas = container.querySelector("#chart-category");
  if (catCanvas && sortedCategories.length > 0) {
    if (categoryChartInstance) {
      categoryChartInstance.destroy();
      categoryChartInstance = null;
    }

    const labels = sortedCategories.map(c => c.name);
    const data = sortedCategories.map(c => c.total);
    const bgColors = sortedCategories.map(c => getCategoryInfo(c.name).color);

    categoryChartInstance = new Chart(catCanvas, {
      type: "doughnut",
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: bgColors,
          borderWidth: 2,
          borderColor: isDark ? "#0F172A" : "#FFFFFF"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => ` ${context.label}: ${formatCurrency(context.raw)}`
            }
          }
        }
      }
    });
  }

  // 2. Gráfico de Rosca: Formas de Pagamento
  const payCanvas = container.querySelector("#chart-payment");
  if (payCanvas && sortedPayments.length > 0) {
    if (paymentChartInstance) {
      paymentChartInstance.destroy();
      paymentChartInstance = null;
    }

    const labels = sortedPayments.map(p => p.name);
    const data = sortedPayments.map(p => p.total);
    const bgColors = sortedPayments.map(p => getPaymentMethodInfo(p.name).color);

    paymentChartInstance = new Chart(payCanvas, {
      type: "doughnut",
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: bgColors,
          borderWidth: 2,
          borderColor: isDark ? "#0F172A" : "#FFFFFF"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => ` ${context.label}: ${formatCurrency(context.raw)}`
            }
          }
        }
      }
    });
  }

  // 3. Gráfico de Linha: Evolução Temporal
  const timeCanvas = container.querySelector("#chart-timeline");
  if (timeCanvas) {
    if (timelineChartInstance) {
      timelineChartInstance.destroy();
      timelineChartInstance = null;
    }

    const dateMap = {};
    const sorted = [...expenses].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    
    sorted.forEach(item => {
      if (item.date) {
        dateMap[item.date] = (dateMap[item.date] || 0) + (parseFloat(item.amount) || 0);
      }
    });

    const labels = Object.keys(dateMap).map(d => formatDate(d));
    const dataValues = Object.values(dateMap);

    timelineChartInstance = new Chart(timeCanvas, {
      type: "line",
      data: {
        labels: labels.length > 0 ? labels : ["Sem lançamentos"],
        datasets: [{
          label: "Gastos (R$)",
          data: dataValues.length > 0 ? dataValues : [0],
          borderColor: "#2563EB",
          backgroundColor: "rgba(37, 99, 235, 0.08)",
          borderWidth: 2.5,
          tension: 0.35,
          fill: true,
          pointBackgroundColor: "#2563EB",
          pointRadius: 3.5,
          pointHoverRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => ` Total: ${formatCurrency(context.raw)}`
            }
          }
        },
        scales: {
          x: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { size: 10 } }
          },
          y: {
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              font: { size: 10 },
              callback: (value) => "R$ " + value
            }
          }
        }
      }
    });
  }
}
