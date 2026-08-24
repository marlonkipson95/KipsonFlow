/**
 * Tela de Dashboard Analítico Financeiro - FinanFlow (Vanilla JS)
 * Tema "Professional Polish"
 * Utiliza Vanilla JavaScript & Chart.js para gráficos interativos
 */

import { state } from "../state.js";
import { updateExpense } from "../services/firebase.js";
import { renderFinancialAnalysisTab } from "./dashboardAnalysisView.js";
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
    <div class="max-w-7xl mx-auto w-full p-4 sm:p-8 flex flex-col gap-6">
      
      <!-- Sub-abas de Navegação do Dashboard -->
      <div class="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button id="tab-dash-overview" class="px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${currentTab === 'overview' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}">
          📊 Visão Geral
        </button>
        <button id="tab-dash-analysis" class="px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${currentTab === 'financial_analysis' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}">
          📈 Análise Financeira
        </button>
      </div>

      <!-- Container Dinâmico do Conteúdo da Aba -->
      <div id="dashboard-tab-content" class="w-full"></div>
    </div>
  `;

  const contentArea = container.querySelector("#dashboard-tab-content");

  // Eventos de Troca de Aba
  const btnTabOverview = container.querySelector("#tab-dash-overview");
  const btnTabAnalysis = container.querySelector("#tab-dash-analysis");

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

  // 1. Cálculos Financeiros Período Atual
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

  // 3. Agrupamento por Categoria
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

  // 4. Agrupamento por Forma de Pagamento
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

  // 5. Próximos Vencimentos (Contas pendentes ou agendadas ordenadas por vencimento)
  const upcomingBills = state.expenses
    .filter(i => (i.status === "Pendente" || i.status === "Agendado"))
    .map(item => ({
      ...item,
      dueInfo: getDueInfo(item)
    }))
    .filter(i => i.dueInfo !== null)
    .sort((a, b) => a.dueInfo.diffDays - b.dueInfo.diffDays)
    .slice(0, 5);

  // 6. Últimos Lançamentos Recentes
  const recentExpenses = [...filtered]
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 5);

  // 7. Saldos em Bancos, Poupança e Carteira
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
    <section class="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl mx-auto w-full">
      
      <!-- Cabeçalho do Dashboard & Seletor de Período -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 class="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <span>📊 Visão Geral Financeira</span>
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Indicadores executivos, despesas fixas x variáveis, formas de pagamento e próximos vencimentos
          </p>
        </div>

        <!-- Controles de Filtro: Mês de Referência & Personalizado -->
        <div class="flex items-center gap-2.5 flex-wrap">
          <!-- Toggle Mês de Referência / Personalizado -->
          <div class="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0 gap-1">
            <button 
              class="btn-dash-mode px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${period !== 'custom' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" 
              data-mode="month"
            >
              Mês de Referência
            </button>
            <button 
              class="btn-dash-mode px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${period === 'custom' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" 
              data-mode="custom"
            >
              Personalizado
            </button>
          </div>

          ${period !== 'custom' ? `
            <!-- Seletor de Mês de Referência (igual ao da Análise Financeira) -->
            <div class="flex items-center gap-2 flex-wrap">
              <label for="input-dash-month" class="text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">Mês:</label>
              <input 
                type="month" 
                id="input-dash-month" 
                value="${dashboardMonth}" 
                class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold cursor-pointer" 
              />
              <button 
                id="btn-dash-current-month" 
                type="button"
                class="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Mês Atual
              </button>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Barra de Intervalo Personalizado (quando modo Personalizado estiver ativo) -->
      ${period === 'custom' ? `
        <div id="container-dash-custom" class="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div class="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <div class="w-full sm:w-auto flex items-center gap-2">
              <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">De:</label>
              <input type="date" id="dash-start-date" value="${startDate || ''}" class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium" />
            </div>
            <div class="w-full sm:w-auto flex items-center gap-2">
              <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Até:</label>
              <input type="date" id="dash-end-date" value="${endDate || ''}" class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium" />
            </div>
          </div>
          <button id="btn-apply-dash-custom" class="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs">
            Aplicar Filtro
          </button>
        </div>
      ` : ''}

      <!-- Seção Consolidada de Bancos e Saldos Disponíveis (FinanFlow Bancos) -->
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

      <!-- 5 Cards de Métricas Principais (Estilo Executivo Professional Polish) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        
        <!-- Card 1: Total Despesas + Comparativo -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1">
              <p class="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">Total de Despesas</p>
            </div>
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

        <!-- Barra Proporcional Dupla -->
        <div class="w-full bg-slate-100 dark:bg-slate-800 h-4 rounded-full overflow-hidden flex">
          <div class="bg-blue-600 h-full transition-all duration-500" style="width: ${percentFixed}%" title="Despesas Fixas: ${formatCurrency(totalFixed)} (${percentFixed}%)"></div>
          <div class="bg-indigo-500 h-full transition-all duration-500" style="width: ${percentVariable}%" title="Despesas Variáveis: ${formatCurrency(totalVariable)} (${percentVariable}%)"></div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div class="p-3 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30">
            <p class="text-[11px] font-bold text-blue-700 dark:text-blue-300 uppercase">Custos Fixos Totais</p>
            <p class="text-lg font-bold text-slate-900 dark:text-white mt-0.5">${formatCurrency(totalFixed)}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">${fixedExpenses.length} lançamentos recorrentes cadastrados</p>
          </div>

          <div class="p-3 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30">
            <p class="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 uppercase">Custos Variáveis Totais</p>
            <p class="text-lg font-bold text-slate-900 dark:text-white mt-0.5">${formatCurrency(totalVariable)}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">${variableExpenses.length} despesas pontuais ou de consumo</p>
          </div>
        </div>
      </div>

      <!-- Seção Principal de 2 Colunas: Gastos por Categoria + Formas de Pagamento -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <!-- Bloco 1: Gastos por Categoria (com Valor, % e Navegação) -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Gastos por Categoria</h4>
                <p class="text-xs text-slate-400">Total gasto e participação percentual</p>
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

        <!-- Bloco 2: Gastos por Forma de Pagamento -->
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
            <span>Método mais utilizado: <strong class="text-slate-800 dark:text-slate-200">${sortedPayments[0]?.name || 'N/A'}</strong></span>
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

        <!-- Evolução dos Gastos (2 Spans) -->
        <div class="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Evolução Temporal dos Gastos</h4>
                <p class="text-xs text-slate-400">Acompanhamento diário das movimentações registradas</p>
              </div>
              <span class="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                ${filtered.length} lançamentos
              </span>
            </div>

            <div class="relative h-64 w-full">
              <canvas id="chart-timeline"></canvas>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Sincronização em Nuvem: <strong>Cloud Firestore</strong></span>
            <button id="btn-open-new-expense-dash" class="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer">
              + Novo Lançamento
            </button>
          </div>
        </div>

      </div>

      <!-- Tabela de Atividades Recentes -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div class="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <div>
            <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Atividades Recentes</h4>
            <p class="text-xs text-slate-400">Últimos lançamentos financeiros cadastrados</p>
          </div>
          <button id="btn-view-all-expenses-bottom" class="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer">
            Ver todas as despesas &rarr;
          </button>
        </div>
        
        <div class="overflow-x-auto">
          ${recentExpenses.length === 0 ? `
            <div class="p-8 text-center text-xs text-slate-400">
              Nenhuma despesa encontrada para o período selecionado.
            </div>
          ` : `
            <table class="w-full text-sm text-left border-collapse">
              <thead class="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs uppercase font-bold tracking-wider">
                <tr>
                  <th class="px-5 py-3 border-b border-slate-100 dark:border-slate-800">Data</th>
                  <th class="px-5 py-3 border-b border-slate-100 dark:border-slate-800">Descrição</th>
                  <th class="px-5 py-3 border-b border-slate-100 dark:border-slate-800">Categoria</th>
                  <th class="px-5 py-3 border-b border-slate-100 dark:border-slate-800">Forma Pagto</th>
                  <th class="px-5 py-3 border-b border-slate-100 dark:border-slate-800">Tipo de Lançamento</th>
                  <th class="px-5 py-3 border-b border-slate-100 dark:border-slate-800">Valor</th>
                  <th class="px-5 py-3 border-b border-slate-100 dark:border-slate-800">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800/60">
                ${recentExpenses.map(item => {
                  const cat = getCategoryInfo(item.category);
                  const isPaid = item.status === "Pago";
                  const isPending = item.status === "Pendente";
                  const tipo = getTipoLancamento(item);
                  const payMethod = item.paymentMethod || "Pix";
                  const payInfo = getPaymentMethodInfo(payMethod);

                  return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td class="px-5 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap font-medium">
                        ${formatDate(item.date)}
                      </td>
                      <td class="px-5 py-3 font-medium text-slate-800 dark:text-slate-200 text-xs sm:text-sm">
                        ${escapeHtml(item.description)}
                      </td>
                      <td class="px-5 py-3 whitespace-nowrap">
                        <span class="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">
                          ${cat.name}
                        </span>
                      </td>
                      <td class="px-5 py-3 whitespace-nowrap">
                        <span class="px-2 py-0.5 rounded text-[10px] font-medium ${payInfo.badge}">
                          ${payMethod}
                        </span>
                      </td>
                      <td class="px-5 py-3 whitespace-nowrap">
                        ${tipo === 'parcelada' ? `
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                            Parc. ${item.parcelaAtual || 1}/${item.numeroParcelas || 1}
                          </span>
                        ` : tipo === 'recorrente' ? `
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            Recorrente
                          </span>
                        ` : `
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            Única
                          </span>
                        `}
                      </td>
                      <td class="px-5 py-3 font-bold text-slate-900 dark:text-white text-xs sm:text-sm whitespace-nowrap">
                        ${formatCurrency(item.amount)}
                      </td>
                      <td class="px-5 py-3 whitespace-nowrap">
                        ${isPaid ? `
                          <span class="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium text-xs">
                            <span class="text-[9px]">●</span> Pago
                          </span>
                        ` : isPending ? `
                          <span class="text-amber-600 dark:text-amber-400 flex items-center gap-1 font-medium text-xs">
                            <span class="text-[9px]">○</span> Pendente
                          </span>
                        ` : `
                          <span class="text-sky-600 dark:text-sky-400 flex items-center gap-1 font-medium text-xs">
                            <span class="text-[9px]">◷</span> Agendado
                          </span>
                        `}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          `}
        </div>
      </div>

    </section>
  `;

  attachDashboardEvents(container);
  initDashboardCharts(container, filtered, sortedCategories, sortedPayments);
}

function attachDashboardEvents(container) {
  // Modo de Filtro (Mês de Referência vs Personalizado)
  container.querySelectorAll(".btn-dash-mode").forEach(btn => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-mode");
      if (mode === "custom") {
        state.setDashboardPeriod("custom");
      } else {
        state.setDashboardPeriod("month");
      }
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

  // Botão Mês Atual no Seletor de Mês de Referência
  const btnDashCurrentMonth = container.querySelector("#btn-dash-current-month");
  if (btnDashCurrentMonth) {
    btnDashCurrentMonth.addEventListener("click", () => {
      const now = new Date();
      const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      state.setDashboardMonth(currentYM);
    });
  }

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

  // Redirecionamento para a view de despesas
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

  if (btnGoToBanks) {
    btnGoToBanks.addEventListener("click", () => {
      state.setCurrentView("banks");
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
