/**
 * Aba de Análise Financeira - Integrada ao Dashboard do FinanFlow (Vanilla JS)
 * Tema "Professional Polish"
 * Contém os 5 cards solicitados, filtros independentes, gráficos (Ganhos x Despesas, Saldo Acumulado, Categorias) e Projeção 12 meses
 */

import { state } from "../state.js";
import { aiFinanceModal } from "./aiFinanceModal.js";
import { Chart, registerables } from "chart.js";
import { formatCurrency, formatDate, getCategoryInfo, showToast, escapeHtml } from "../utils.js";

Chart.register(...registerables);

let chartIncomesExpensesInstance = null;
let chartAccumulatedInstance = null;
let chartAnalysisCategoryInstance = null;

let categoryAnalysisPeriod = "month"; // "month" | "sem1" | "sem2" | "year"
let analysisProjectionMonths = 12; // 3 | 6 | 12 | 24 | 36

export function renderFinancialAnalysisTab(contentContainer) {
  const period = state.analysisPeriod || "month";
  const currentYM = state.analysisMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
  const startDate = state.analysisStartDate || "";
  const endDate = state.analysisEndDate || "";
  const [selectedYear, selectedMonthNum] = currentYM.split("-");
  
  const isCustom = period === "custom";

  // 1. Obter Ganhos do Período / Mês
  let monthIncomes = [];
  let totalIncomes = 0;

  if (isCustom && (startDate || endDate)) {
    monthIncomes = state.getIncomesForDateRange(startDate, endDate);
    totalIncomes = monthIncomes.reduce((acc, curr) => acc + (parseFloat(curr.calculatedMonthlyAmount) || parseFloat(curr.amount) || 0), 0);
  } else {
    monthIncomes = state.getIncomesForMonth(currentYM);
    totalIncomes = monthIncomes.reduce((acc, curr) => acc + (parseFloat(curr.calculatedMonthlyAmount) || 0), 0);
  }

  // 2. Obter Despesas do Período / Mês
  let monthExpenses = [];
  if (isCustom && (startDate || endDate)) {
    monthExpenses = state.getExpensesForDateRange(startDate, endDate);
  } else {
    monthExpenses = state.getFolderExpensesForMonth(currentYM);
  }
  const totalExpenses = monthExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

  // 3. Resultado do Mês / Período
  const monthResult = totalIncomes - totalExpenses;
  let resultStatusLabel = "Neutro";
  let resultStatusBadge = "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  let resultTextColor = "text-slate-700 dark:text-slate-300";
  let resultPrefix = "";

  if (monthResult > 0.001) {
    resultStatusLabel = "Positivo";
    resultStatusBadge = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    resultTextColor = "text-emerald-600 dark:text-emerald-400";
    resultPrefix = "+";
  } else if (monthResult < -0.001) {
    resultStatusLabel = "Negativo";
    resultStatusBadge = "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
    resultTextColor = "text-rose-600 dark:text-rose-400";
    resultPrefix = "";
  }

  // 4. Projeção de Meses e Saldo Acumulado
  const projectionList = state.getFinancialProjection(currentYM, analysisProjectionMonths);
  const currentMonthProj = projectionList.find(p => p.yearMonth === currentYM) || projectionList[0];
  const accumulatedBalance = currentMonthProj ? currentMonthProj.accumulated : monthResult;

  // 5. Comprometimento da Renda (Despesas / Ganhos * 100)
  let commitmentRate = 0;
  if (totalIncomes > 0) {
    commitmentRate = Math.min(200, Math.round((totalExpenses / totalIncomes) * 100));
  } else if (totalExpenses > 0) {
    commitmentRate = 100;
  }

  // Classificação do comprometimento
  let commitmentStatus = "Saudável";
  let commitmentColor = "text-emerald-600 dark:text-emerald-400";
  let commitmentBg = "bg-emerald-500";
  let commitmentBadge = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";

  if (commitmentRate >= 80) {
    commitmentStatus = "Alerta (> 80%)";
    commitmentColor = "text-rose-600 dark:text-rose-400";
    commitmentBg = "bg-rose-500";
    commitmentBadge = "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
  } else if (commitmentRate >= 60) {
    commitmentStatus = "Atenção (60-80%)";
    commitmentColor = "text-amber-600 dark:text-amber-400";
    commitmentBg = "bg-amber-500";
    commitmentBadge = "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
  }

  // 6. Agrupamento de Despesas por Categoria para o Gráfico com Período Customizável (Mês / Semestre / Ano / Personalizado)
  let targetCategoryExpenses = [];
  let categoryPeriodLabel = "Mês de Referência";

  if (isCustom && (startDate || endDate)) {
    categoryPeriodLabel = "Período Personalizado";
    targetCategoryExpenses = monthExpenses;
  } else if (categoryAnalysisPeriod === "sem1") {
    categoryPeriodLabel = `1º Semestre ${selectedYear} (Jan-Jun)`;
    for (let m = 1; m <= 6; m++) {
      const ym = `${selectedYear}-${String(m).padStart(2, "0")}`;
      targetCategoryExpenses.push(...state.getFolderExpensesForMonth(ym));
    }
  } else if (categoryAnalysisPeriod === "sem2") {
    categoryPeriodLabel = `2º Semestre ${selectedYear} (Jul-Dez)`;
    for (let m = 7; m <= 12; m++) {
      const ym = `${selectedYear}-${String(m).padStart(2, "0")}`;
      targetCategoryExpenses.push(...state.getFolderExpensesForMonth(ym));
    }
  } else if (categoryAnalysisPeriod === "year") {
    categoryPeriodLabel = `Ano Inteiro ${selectedYear}`;
    for (let m = 1; m <= 12; m++) {
      const ym = `${selectedYear}-${String(m).padStart(2, "0")}`;
      targetCategoryExpenses.push(...state.getFolderExpensesForMonth(ym));
    }
  } else {
    categoryPeriodLabel = `Mês (${currentYM})`;
    targetCategoryExpenses = monthExpenses;
  }

  const catExpensesTotal = targetCategoryExpenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const categoryTotals = {};
  targetCategoryExpenses.forEach(item => {
    const catInfo = getCategoryInfo(item.category || "Outros");
    const cat = catInfo.name || "Outros";
    categoryTotals[cat] = (categoryTotals[cat] || 0) + (parseFloat(item.amount) || 0);
  });
  const sortedCategories = Object.entries(categoryTotals).map(([name, total]) => ({
    name,
    total,
    percent: catExpensesTotal > 0 ? ((total / catExpensesTotal) * 100).toFixed(1) : 0
  })).sort((a, b) => b.total - a.total);

  contentContainer.innerHTML = `
    <div class="flex flex-col gap-6 w-full">
      
      <!-- Banner de Destaque da IA Financeira -->
      <div class="bg-gradient-to-r from-indigo-900/90 via-indigo-800 to-purple-900 rounded-2xl p-5 text-white shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-indigo-700/50">
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-2xl shrink-0 border border-white/20">
            ✨
          </div>
          <div>
            <h4 class="text-base font-extrabold flex items-center gap-2 text-white">
              Análise Preditiva e Diagnóstico com IA
            </h4>
            <p class="text-xs text-indigo-200 mt-0.5 max-w-xl">
              Gere um parecer executivo sobre seus gastos, receitas, comprometimento de renda e alertas de liquidez futuros em segundos.
            </p>
          </div>
        </div>
        <button id="btn-analysis-run-ai" class="px-5 py-2.5 rounded-xl bg-white text-indigo-900 hover:bg-indigo-50 font-bold text-xs shadow-md transition-all active:scale-95 whitespace-nowrap cursor-pointer">
          ✨ Gerar Análise com IA
        </button>
      </div>

      <!-- Barra de Filtros da Análise Financeira -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
            <span>📈 Painel de Análise Financeira</span>
          </h3>
          <p class="text-xs text-slate-400 mt-0.5">
            Balanço comparativo entre receitas líquidas e despesas consolidadas com métricas de saúde financeira
          </p>
        </div>

        <!-- Controles de Filtro: Mês de Referência & Personalizado -->
        <div class="flex items-center gap-2.5 flex-wrap">
          <!-- Toggle Mês de Referência / Personalizado -->
          <div class="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0 gap-1">
            <button 
              class="btn-analysis-mode px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${period !== 'custom' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" 
              data-mode="month"
            >
              Mês de Referência
            </button>
            <button 
              class="btn-analysis-mode px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${period === 'custom' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" 
              data-mode="custom"
            >
              Personalizado
            </button>
          </div>

          ${period !== 'custom' ? `
            <!-- Seletor de Mês / Ano -->
            <div class="flex items-center gap-2 flex-wrap">
              <label for="input-analysis-month" class="text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">Mês:</label>
              <input 
                type="month" 
                id="input-analysis-month" 
                value="${currentYM}" 
                class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold cursor-pointer" 
              />
              <button 
                id="btn-analysis-current-month" 
                type="button"
                class="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Mês Atual
              </button>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Barra de Intervalo Personalizado da Análise Financeira -->
      ${period === 'custom' ? `
        <div id="container-analysis-custom" class="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div class="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <div class="w-full sm:w-auto flex items-center gap-2">
              <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">De:</label>
              <input type="date" id="analysis-start-date" value="${startDate || ''}" class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium" />
            </div>
            <div class="w-full sm:w-auto flex items-center gap-2">
              <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Até:</label>
              <input type="date" id="analysis-end-date" value="${endDate || ''}" class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium" />
            </div>
          </div>
          <button id="btn-apply-analysis-custom" class="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs">
            Aplicar Filtro
          </button>
        </div>
      ` : ''}

      <!-- 5 CARDS OBRIGATÓRIOS DA ANÁLISE FINANCEIRA -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        
        <!-- Card 1: Ganhos do Mês -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1">
              <span class="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">💰 Ganhos do Mês</span>
            </div>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalIncomes)}</h3>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">
            ${monthIncomes.length} receita(s) ativa(s)
          </p>
        </div>

        <!-- Card 2: Despesas do Mês -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1">
              <span class="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">💸 Despesas do Mês</span>
            </div>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalExpenses)}</h3>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">
            ${monthExpenses.length} lançamento(s)
          </p>
        </div>

        <!-- Card 3: Resultado do Mês (Ganhos - Despesas) -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1">
              <span class="text-[11px] font-bold ${resultTextColor} uppercase tracking-wider">📈 Resultado do Mês</span>
            </div>
            <h3 class="text-2xl font-bold ${resultTextColor} tracking-tight">
              ${resultPrefix}${formatCurrency(monthResult)}
            </h3>
          </div>
          <span class="inline-block mt-2 self-start px-2 py-0.5 rounded text-[10px] font-bold ${resultStatusBadge}">
            ${resultStatusLabel}
          </span>
        </div>

        <!-- Card 4: Saldo Acumulado -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1">
              <span class="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">💵 Saldo Acumulado</span>
            </div>
            <h3 class="text-2xl font-bold ${accumulatedBalance < -0.001 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'} tracking-tight">
              ${formatCurrency(accumulatedBalance)}
            </h3>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">
            Projeção acumulada no período
          </p>
        </div>

        <!-- Card 5: Comprometimento da Renda -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1">
              <span class="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">📊 Comprometimento</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${commitmentBadge}">
                ${commitmentStatus}
              </span>
            </div>
            <h3 class="text-2xl font-bold ${commitmentColor} tracking-tight">
              ${commitmentRate}%
            </h3>
          </div>
          <div class="mt-2 w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div class="${commitmentBg} h-full rounded-full transition-all duration-500" style="width: ${Math.min(100, commitmentRate)}%"></div>
          </div>
        </div>

      </div>

      <!-- SEÇÃO DE GRÁFICOS: GANHOS X DESPESAS & SALDO ACUMULADO -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <!-- Gráfico 1: Ganhos x Despesas (Barras Comparativas 12 Meses) -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm">Ganhos × Despesas</h4>
              <p class="text-xs text-slate-400">Comparativo mensal dos próximos 12 meses</p>
            </div>
            <div class="flex items-center gap-3 text-xs">
              <span class="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                <span class="w-3 h-3 rounded-xs bg-emerald-500"></span> Ganhos
              </span>
              <span class="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                <span class="w-3 h-3 rounded-xs bg-rose-500"></span> Despesas
              </span>
            </div>
          </div>
          <div class="h-64 sm:h-72 w-full">
            <canvas id="chart-analysis-incomes-expenses"></canvas>
          </div>
        </div>

        <!-- Gráfico 2: Evolução do Saldo Acumulado (Linha com Preenchimento) -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm">Evolução do Saldo Acumulado</h4>
              <p class="text-xs text-slate-400">Curva de crescimento ou consumo patrimonial</p>
            </div>
          </div>
          <div class="h-64 sm:h-72 w-full">
            <canvas id="chart-analysis-accumulated"></canvas>
          </div>
        </div>

      </div>

      <!-- SEÇÃO INFERIOR: DESPESAS POR CATEGORIA (MÊS / SEMESTRE / ANO) & TABELA DE PROJEÇÃO DINÂMICA -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <!-- Gráfico 3: Despesas por Categoria (Rosca) com Filtro por Mês/Semestre/Ano -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col">
          <div class="flex flex-col gap-2 mb-3">
            <div class="flex items-center justify-between">
              <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm">Despesas por Categoria</h4>
              <span class="text-[11px] font-bold text-slate-500 dark:text-slate-400">${formatCurrency(catExpensesTotal)}</span>
            </div>
            <p class="text-xs text-slate-400">Análise de ${categoryPeriodLabel}</p>
            
            <!-- Botões de Período da Análise de Categorias (Mês / 1º Sem / 2º Sem / Ano) -->
            <div class="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg text-[11px] font-semibold">
              <button type="button" class="btn-cat-period py-1 px-1.5 rounded text-center transition-all cursor-pointer ${categoryAnalysisPeriod === 'month' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-xs font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" data-period="month">Mês</button>
              <button type="button" class="btn-cat-period py-1 px-1.5 rounded text-center transition-all cursor-pointer ${categoryAnalysisPeriod === 'sem1' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-xs font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" data-period="sem1">1º Sem</button>
              <button type="button" class="btn-cat-period py-1 px-1.5 rounded text-center transition-all cursor-pointer ${categoryAnalysisPeriod === 'sem2' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-xs font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" data-period="sem2">2º Sem</button>
              <button type="button" class="btn-cat-period py-1 px-1.5 rounded text-center transition-all cursor-pointer ${categoryAnalysisPeriod === 'year' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-xs font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" data-period="year">Ano</button>
            </div>
          </div>
          
          <div class="h-52 w-full relative flex items-center justify-center">
            ${sortedCategories.length === 0 ? `
              <p class="text-xs text-slate-400">Nenhuma despesa no período selecionado.</p>
            ` : `
              <canvas id="chart-analysis-category"></canvas>
            `}
          </div>

          <div class="mt-4 space-y-2 max-h-40 overflow-y-auto pr-1">
            ${sortedCategories.map(c => {
              const catInfo = getCategoryInfo(c.name);
              return `
                <div class="flex items-center justify-between text-xs">
                  <span class="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                    <span class="w-2.5 h-2.5 rounded-full" style="background-color: ${catInfo.color}"></span>
                    ${escapeHtml(c.name)}
                  </span>
                  <span class="font-bold text-slate-900 dark:text-white">${formatCurrency(c.total)} <span class="text-[10px] text-slate-400 font-normal">(${c.percent}%)</span></span>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <!-- Tabela de Projeção Financeira com Período Customizável (1, 3, 6, 12, 24, 36 Meses) -->
        <div class="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div class="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm">Tabela de Projeção Financeira</h4>
              <p class="text-xs text-slate-400">Previsão mês a mês de receitas, despesas e resultado (${analysisProjectionMonths} meses)</p>
            </div>
            
            <div class="flex items-center gap-2">
              <label class="text-xs font-semibold text-slate-500 dark:text-slate-400">Projetar:</label>
              <select id="select-analysis-proj-months" class="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-semibold cursor-pointer">
                <option value="3" ${analysisProjectionMonths === 3 ? 'selected' : ''}>3 meses</option>
                <option value="6" ${analysisProjectionMonths === 6 ? 'selected' : ''}>6 meses</option>
                <option value="12" ${analysisProjectionMonths === 12 ? 'selected' : ''}>12 meses (1 ano)</option>
                <option value="24" ${analysisProjectionMonths === 24 ? 'selected' : ''}>24 meses (2 anos)</option>
                <option value="36" ${analysisProjectionMonths === 36 ? 'selected' : ''}>36 meses (3 anos)</option>
              </select>
            </div>
          </div>

          <div class="overflow-x-auto max-h-96 overflow-y-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead class="sticky top-0 bg-slate-50 dark:bg-slate-800/90 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
                <tr class="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th class="py-3 px-3.5">Mês</th>
                  <th class="py-3 px-3.5 text-right text-emerald-600 dark:text-emerald-400">Ganhos</th>
                  <th class="py-3 px-3.5 text-right text-rose-600 dark:text-rose-400">Despesas</th>
                  <th class="py-3 px-3.5 text-right">Resultado</th>
                  <th class="py-3 px-3.5 text-right font-bold">Saldo Acumulado</th>
                  <th class="py-3 px-3.5 text-center">Balanço</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                ${projectionList.map(row => {
                  let statusLabel = "Neutro";
                  let statusBadge = "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
                  let resultColor = "text-slate-700 dark:text-slate-300";
                  let resultPrefix = "";

                  if (row.result > 0.001) {
                    statusLabel = "Positivo";
                    statusBadge = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
                    resultColor = "text-emerald-600 dark:text-emerald-400";
                    resultPrefix = "+";
                  } else if (row.result < -0.001) {
                    statusLabel = "Negativo";
                    statusBadge = "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
                    resultColor = "text-rose-600 dark:text-rose-400";
                    resultPrefix = "";
                  }

                  const isAccNeg = row.accumulated < -0.001;
                  const isAccPos = row.accumulated > 0.001;
                  const accColor = isAccNeg ? 'text-rose-600 dark:text-rose-400' : (isAccPos ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400');
                  const isCurrent = row.yearMonth === currentYM;

                  return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${isCurrent ? 'bg-blue-50/40 dark:bg-blue-950/20 font-semibold' : ''}">
                      <td class="py-2.5 px-3.5 whitespace-nowrap">
                        <span class="font-bold text-slate-900 dark:text-white">${row.monthLabel}</span>
                        ${isCurrent ? '<span class="ml-1 text-[9px] px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">Atual</span>' : ''}
                      </td>
                      <td class="py-2.5 px-3.5 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                        ${formatCurrency(row.incomes)}
                      </td>
                      <td class="py-2.5 px-3.5 text-right text-slate-600 dark:text-slate-300">
                        ${formatCurrency(row.expenses)}
                      </td>
                      <td class="py-2.5 px-3.5 text-right font-bold ${resultColor}">
                        ${resultPrefix}${formatCurrency(row.result)}
                      </td>
                      <td class="py-2.5 px-3.5 text-right font-bold ${accColor}">
                        ${formatCurrency(row.accumulated)}
                      </td>
                      <td class="py-2.5 px-3.5 text-center">
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold ${statusBadge}">
                          ${statusLabel}
                        </span>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  `;

  attachAnalysisEvents(contentContainer, projectionList, sortedCategories);
  initAnalysisCharts(contentContainer, projectionList, sortedCategories);
}

function attachAnalysisEvents(container, projectionList, sortedCategories) {
  // Modo de Filtro (Mês de Referência vs Personalizado)
  container.querySelectorAll(".btn-analysis-mode").forEach(btn => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-mode");
      if (mode === "custom") {
        state.setAnalysisPeriod("custom");
      } else {
        state.setAnalysisPeriod("month");
      }
    });
  });

  const inputMonth = container.querySelector("#input-analysis-month");
  const btnCurrentMonth = container.querySelector("#btn-analysis-current-month");

  if (inputMonth) {
    inputMonth.addEventListener("change", (e) => {
      if (e.target.value) {
        state.setAnalysisMonth(e.target.value);
      }
    });
  }

  if (btnCurrentMonth) {
    btnCurrentMonth.addEventListener("click", () => {
      const now = new Date();
      const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      state.setAnalysisMonth(currentYM);
    });
  }

  // Aplicar Filtro Personalizado
  const btnApplyCustom = container.querySelector("#btn-apply-analysis-custom");
  if (btnApplyCustom) {
    btnApplyCustom.addEventListener("click", () => {
      const startInput = container.querySelector("#analysis-start-date");
      const endInput = container.querySelector("#analysis-end-date");
      const s = startInput ? startInput.value : "";
      const e = endInput ? endInput.value : "";
      state.setAnalysisPeriod("custom", null, null, s, e);
    });
  }

  // Filtros de Período por Categoria
  container.querySelectorAll(".btn-cat-period").forEach(btn => {
    btn.addEventListener("click", () => {
      const period = btn.getAttribute("data-period");
      if (period && period !== categoryAnalysisPeriod) {
        categoryAnalysisPeriod = period;
        renderFinancialAnalysisTab(container);
      }
    });
  });

  // Botão de Disparo da Análise com IA
  const btnRunAi = container.querySelector("#btn-analysis-run-ai");
  if (btnRunAi) {
    btnRunAi.addEventListener("click", () => {
      aiFinanceModal.open();
    });
  }

  // Quantidade de Meses da Projeção
  const selectProjMonths = container.querySelector("#select-analysis-proj-months");
  if (selectProjMonths) {
    selectProjMonths.addEventListener("change", (e) => {
      analysisProjectionMonths = parseInt(e.target.value, 10) || 12;
      renderFinancialAnalysisTab(container);
    });
  }
}

function initAnalysisCharts(container, projection12, sortedCategories) {
  const isDark = state.theme === "dark";
  const textColor = isDark ? "#94A3B8" : "#64748B";
  const gridColor = isDark ? "rgba(51, 65, 85, 0.4)" : "rgba(226, 232, 240, 0.8)";

  const labels = projection12.map(p => p.monthLabel);
  const incomesData = projection12.map(p => p.incomes);
  const expensesData = projection12.map(p => p.expenses);
  const accumulatedData = projection12.map(p => p.accumulated);

  // 1. Gráfico de Ganhos x Despesas
  const canvasIncomesExpenses = container.querySelector("#chart-analysis-incomes-expenses");
  if (canvasIncomesExpenses) {
    if (chartIncomesExpensesInstance) {
      chartIncomesExpensesInstance.destroy();
      chartIncomesExpensesInstance = null;
    }

    chartIncomesExpensesInstance = new Chart(canvasIncomesExpenses, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Ganhos",
            data: incomesData,
            backgroundColor: "#10B981",
            borderRadius: 4,
            barPercentage: 0.6,
            categoryPercentage: 0.8
          },
          {
            label: "Despesas",
            data: expensesData,
            backgroundColor: "#F43F5E",
            borderRadius: 4,
            barPercentage: 0.6,
            categoryPercentage: 0.8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`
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
              callback: (val) => "R$ " + val
            }
          }
        }
      }
    });
  }

  // 2. Gráfico de Saldo Acumulado
  const canvasAccumulated = container.querySelector("#chart-analysis-accumulated");
  if (canvasAccumulated) {
    if (chartAccumulatedInstance) {
      chartAccumulatedInstance.destroy();
      chartAccumulatedInstance = null;
    }

    chartAccumulatedInstance = new Chart(canvasAccumulated, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Saldo Acumulado",
            data: accumulatedData,
            borderColor: "#3B82F6",
            backgroundColor: "rgba(59, 130, 246, 0.1)",
            borderWidth: 3,
            tension: 0.35,
            fill: true,
            pointBackgroundColor: "#3B82F6",
            pointRadius: 4,
            pointHoverRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Saldo: ${formatCurrency(ctx.raw)}`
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
              callback: (val) => "R$ " + val
            }
          }
        }
      }
    });
  }

  // 3. Gráfico de Categorias do Mês
  const canvasCat = container.querySelector("#chart-analysis-category");
  if (canvasCat && sortedCategories.length > 0) {
    if (chartAnalysisCategoryInstance) {
      chartAnalysisCategoryInstance.destroy();
      chartAnalysisCategoryInstance = null;
    }

    const catLabels = sortedCategories.map(c => c.name);
    const catData = sortedCategories.map(c => c.total);
    const catColors = sortedCategories.map(c => getCategoryInfo(c.name).color);

    chartAnalysisCategoryInstance = new Chart(canvasCat, {
      type: "doughnut",
      data: {
        labels: catLabels,
        datasets: [
          {
            data: catData,
            backgroundColor: catColors,
            borderWidth: 2,
            borderColor: isDark ? "#0F172A" : "#FFFFFF"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${formatCurrency(ctx.raw)}`
            }
          }
        }
      }
    });
  }
}
