/**
 * Tela de Relatórios Financeiros - FinanFlow (Vanilla JS)
 * Tema "Professional Polish"
 * Filtros avançados por Período, Categoria, Forma de Pagamento, Cartão, Status e Tipo
 * Exportação de PDF profissional com jsPDF & autoTable
 */

import { state } from "../state.js";
import { formatCurrency, formatDate, showToast, escapeHtml, getTipoLancamento, getCategoryInfo } from "../utils.js";

async function getPdfModule() {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable")
  ]);
  return { jsPDF, autoTable };
}

let reportFilters = {
  period: "current_month", // "current_month" | "last_month" | "last_30_days" | "current_year" | "custom" | "all"
  startDate: "",
  endDate: "",
  category: "all",
  paymentMethod: "all",
  cardId: "all",
  status: "all", // "all" | "Pago" | "Pendente"
  launchType: "all", // "all" | "unica" | "recorrente" | "parcelada"
  sortBy: "date_desc" // "date_desc" | "date_asc" | "amount_desc" | "amount_asc"
};

export function renderReportsView(container) {
  // Inicializa datas com base no período atual caso não definidas
  if (!reportFilters.startDate || !reportFilters.endDate) {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const firstDay = new Date(y, m, 1);
    const lastDay = new Date(y, m + 1, 0);
    reportFilters.startDate = firstDay.toISOString().split("T")[0];
    reportFilters.endDate = lastDay.toISOString().split("T")[0];
  }

  const expenses = state.expenses || [];
  const cards = state.cards || [];
  const incomes = state.incomes || [];

  // Obter categorias únicas existentes (padrão, personalizadas e dos lançamentos)
  const categoriesSet = new Set();
  state.getCategories().forEach(c => {
    if (c.name) categoriesSet.add(c.name);
  });
  expenses.forEach(e => {
    if (e.category) {
      const catInfo = getCategoryInfo(e.category);
      categoriesSet.add(catInfo.name);
    }
  });
  const categories = Array.from(categoriesSet).sort();

  // Filtragem dos lançamentos
  const filtered = filterExpensesForReport(expenses, reportFilters);

  // Cálculos do Resumo Executivo
  const totalAmount = filtered.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalCount = filtered.length;
  const avgAmount = totalCount > 0 ? totalAmount / totalCount : 0;
  
  const paidCount = filtered.filter(e => e.status === "Pago").length;
  const paidAmount = filtered.filter(e => e.status === "Pago").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  
  const pendingCount = filtered.filter(e => e.status === "Pendente").length;
  const pendingAmount = filtered.filter(e => e.status === "Pendente").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

  // Maior e menor valor
  let maxExpense = filtered.length > 0 ? filtered[0] : null;
  let minExpense = filtered.length > 0 ? filtered[0] : null;
  filtered.forEach(e => {
    const val = parseFloat(e.amount) || 0;
    if (maxExpense && val > parseFloat(maxExpense.amount)) maxExpense = e;
    if (minExpense && val < parseFloat(minExpense.amount)) minExpense = e;
  });

  // Agrupamento por Categoria
  const categorySummary = {};
  filtered.forEach(e => {
    const catInfo = getCategoryInfo(e.category || "Outros");
    const cat = catInfo.name || "Outros";
    if (!categorySummary[cat]) categorySummary[cat] = { count: 0, total: 0 };
    categorySummary[cat].count += 1;
    categorySummary[cat].total += (parseFloat(e.amount) || 0);
  });
  const categoryArray = Object.entries(categorySummary).map(([name, data]) => ({
    name,
    count: data.count,
    total: data.total,
    percentage: totalAmount > 0 ? ((data.total / totalAmount) * 100).toFixed(1) : 0
  })).sort((a, b) => b.total - a.total);

  // Agrupamento por Cartão
  const cardSummary = {};
  filtered.filter(e => e.cardId).forEach(e => {
    const cardObj = cards.find(c => c.id === e.cardId);
    const cardName = cardObj ? cardObj.name : "Cartão";
    if (!cardSummary[cardName]) cardSummary[cardName] = { count: 0, total: 0, color: cardObj?.color || "#3B82F6" };
    cardSummary[cardName].count += 1;
    cardSummary[cardName].total += (parseFloat(e.amount) || 0);
  });

  container.innerHTML = `
    <section class="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl mx-auto w-full">
      
      <!-- Cabeçalho da Tela com Ações de Exportação -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <span>📄 Relatórios Financeiros</span>
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Analise despesas por múltiplos filtros combinados e exporte relatórios em PDF de alta qualidade
          </p>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <button id="btn-export-pdf-report" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-2 cursor-pointer active:scale-[0.98]">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            <span>Gerar PDF do Relatório</span>
          </button>
          
          <button id="btn-export-full-pdf" class="bg-slate-800 hover:bg-slate-700 text-white dark:bg-slate-700 dark:hover:bg-slate-600 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
            <svg class="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            <span>PDF Executivo Completo</span>
          </button>
        </div>
      </div>

      <!-- PAINEL DE FILTROS AVANÇADOS -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
        
        <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <span class="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <svg class="w-4 h-4 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"></path></svg>
            Filtros do Relatório
          </span>
          <button id="btn-reset-report-filters" class="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer">
            Limpar Filtros
          </button>
        </div>

        <!-- Linha 1: Período e Datas -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Período Pré-definido</label>
            <select id="filter-rep-period" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-medium">
              <option value="current_month" ${reportFilters.period === 'current_month' ? 'selected' : ''}>Mês Atual</option>
              <option value="last_month" ${reportFilters.period === 'last_month' ? 'selected' : ''}>Mês Anterior</option>
              <option value="last_30_days" ${reportFilters.period === 'last_30_days' ? 'selected' : ''}>Últimos 30 Dias</option>
              <option value="current_year" ${reportFilters.period === 'current_year' ? 'selected' : ''}>Ano Atual</option>
              <option value="custom" ${reportFilters.period === 'custom' ? 'selected' : ''}>Personalizado</option>
              <option value="all" ${reportFilters.period === 'all' ? 'selected' : ''}>Todo o Histórico</option>
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Data Inicial</label>
            <input type="date" id="filter-rep-start-date" value="${reportFilters.startDate}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs" />
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Data Final</label>
            <input type="date" id="filter-rep-end-date" value="${reportFilters.endDate}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs" />
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Ordenar por</label>
            <select id="filter-rep-sort" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-medium">
              <option value="date_desc" ${reportFilters.sortBy === 'date_desc' ? 'selected' : ''}>Data (Mais Recentes)</option>
              <option value="date_asc" ${reportFilters.sortBy === 'date_asc' ? 'selected' : ''}>Data (Mais Antigos)</option>
              <option value="amount_desc" ${reportFilters.sortBy === 'amount_desc' ? 'selected' : ''}>Valor (Maior para Menor)</option>
              <option value="amount_asc" ${reportFilters.sortBy === 'amount_asc' ? 'selected' : ''}>Valor (Menor para Maior)</option>
            </select>
          </div>
        </div>

        <!-- Linha 2: Categoria, Pagamento, Cartão, Status e Tipo -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Categoria</label>
            <select id="filter-rep-category" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs">
              <option value="all">Todas as Categorias</option>
              ${categories.map(cat => `<option value="${cat}" ${reportFilters.category === cat ? 'selected' : ''}>${cat}</option>`).join("")}
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Forma de Pagamento</label>
            <select id="filter-rep-payment" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs">
              <option value="all">Todas as Formas</option>
              <option value="Cartão de Crédito" ${reportFilters.paymentMethod === 'Cartão de Crédito' ? 'selected' : ''}>Cartão de Crédito</option>
              <option value="PIX" ${reportFilters.paymentMethod === 'PIX' ? 'selected' : ''}>PIX</option>
              <option value="Boleto" ${reportFilters.paymentMethod === 'Boleto' ? 'selected' : ''}>Boleto</option>
              <option value="Débito" ${reportFilters.paymentMethod === 'Débito' ? 'selected' : ''}>Débito em Conta</option>
              <option value="Dinheiro" ${reportFilters.paymentMethod === 'Dinheiro' ? 'selected' : ''}>Dinheiro</option>
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Cartão de Crédito</label>
            <select id="filter-rep-card" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs">
              <option value="all">Todos os Cartões</option>
              ${cards.map(c => `<option value="${c.id}" ${reportFilters.cardId === c.id ? 'selected' : ''}>${c.name}</option>`).join("")}
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Status</label>
            <select id="filter-rep-status" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs">
              <option value="all">Todos os Status</option>
              <option value="Pago" ${reportFilters.status === 'Pago' ? 'selected' : ''}>Pago</option>
              <option value="Pendente" ${reportFilters.status === 'Pendente' ? 'selected' : ''}>Pendente</option>
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Tipo de Lançamento</label>
            <select id="filter-rep-launch-type" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs">
              <option value="all">Todos os Tipos</option>
              <option value="unica" ${reportFilters.launchType === 'unica' ? 'selected' : ''}>Despesa Única</option>
              <option value="recorrente" ${reportFilters.launchType === 'recorrente' ? 'selected' : ''}>Fixa / Recorrente</option>
              <option value="parcelada" ${reportFilters.launchType === 'parcelada' ? 'selected' : ''}>Parcelada</option>
            </select>
          </div>

        </div>

      </div>

      <!-- 4 CARDS DE RESUMO ESTATÍSTICO DO RELATÓRIO -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <!-- Card 1: Total Filtrado -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs">
          <p class="text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-1">Total das Despesas Filtradas</p>
          <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalAmount)}</h3>
          <p class="text-xs text-slate-500 mt-2 font-medium">${totalCount} lançamentos encontrados</p>
        </div>

        <!-- Card 2: Pago vs Pendente -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs">
          <p class="text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-1">Status de Pagamento</p>
          <div class="flex items-center justify-between mt-1">
            <div>
              <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400">Pago: ${formatCurrency(paidAmount)}</span>
              <span class="text-[10px] text-slate-400 block">${paidCount} itens</span>
            </div>
            <div class="text-right">
              <span class="text-xs font-bold text-amber-600 dark:text-amber-400">Pendente: ${formatCurrency(pendingAmount)}</span>
              <span class="text-[10px] text-slate-400 block">${pendingCount} itens</span>
            </div>
          </div>
        </div>

        <!-- Card 3: Ticket Médio -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs">
          <p class="text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-1">Média por Lançamento</p>
          <h3 class="text-2xl font-bold text-blue-600 dark:text-blue-400 tracking-tight">${formatCurrency(avgAmount)}</h3>
          <p class="text-xs text-slate-400 mt-2">Ticket médio de gastos</p>
        </div>

        <!-- Card 4: Maior e Menor Despesa -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <p class="text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-1">Extremos de Gastos</p>
          <div class="space-y-1 mt-1">
            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-400">Maior:</span>
              <span class="font-bold text-rose-600 dark:text-rose-400">${maxExpense ? formatCurrency(maxExpense.amount) : 'R$ 0,00'}</span>
            </div>
            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-400">Menor:</span>
              <span class="font-bold text-slate-700 dark:text-slate-300">${minExpense ? formatCurrency(minExpense.amount) : 'R$ 0,00'}</span>
            </div>
          </div>
        </div>

      </div>

      <!-- SEÇÃO EM GRID: DETALHAMENTO POR CATEGORIA & CARTÕES -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <!-- Bloco 1: Distribuição por Categoria -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm mb-4">Despesas por Categoria</h4>
          <div class="space-y-3">
            ${categoryArray.length === 0 ? '<p class="text-xs text-slate-400">Nenhuma despesa para exibir.</p>' : categoryArray.map(item => `
              <div>
                <div class="flex items-center justify-between text-xs mb-1">
                  <span class="font-semibold text-slate-700 dark:text-slate-300">${escapeHtml(item.name)} (${item.count})</span>
                  <span class="font-bold text-slate-900 dark:text-white">${formatCurrency(item.total)} <span class="text-[10px] text-slate-400 font-normal">(${item.percentage}%)</span></span>
                </div>
                <div class="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="bg-blue-600 h-full rounded-full" style="width: ${item.percentage}%"></div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>

        <!-- Bloco 2: Gastos por Cartão de Crédito -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <h4 class="font-bold text-slate-800 dark:text-slate-100 text-sm mb-4">Gastos nos Cartões de Crédito</h4>
          <div class="space-y-3">
            ${Object.keys(cardSummary).length === 0 ? '<p class="text-xs text-slate-400">Nenhum gasto em cartão no filtro selecionado.</p>' : Object.entries(cardSummary).map(([cName, cData]) => {
              const cardPercent = totalAmount > 0 ? ((cData.total / totalAmount) * 100).toFixed(1) : 0;
              return `
                <div>
                  <div class="flex items-center justify-between text-xs mb-1">
                    <span class="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <span class="w-2.5 h-2.5 rounded-full" style="background-color: ${cData.color}"></span>
                      ${escapeHtml(cName)} (${cData.count} compras)
                    </span>
                    <span class="font-bold text-slate-900 dark:text-white">${formatCurrency(cData.total)} <span class="text-[10px] text-slate-400 font-normal">(${cardPercent}%)</span></span>
                  </div>
                  <div class="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div class="h-full rounded-full" style="width: ${cardPercent}%; background-color: ${cData.color}"></div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>

      </div>

      <!-- TABELA DE RESULTADOS DO RELATÓRIO -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-base">Lançamentos Filtrados</h3>
            <p class="text-xs text-slate-400">Exibindo ${filtered.length} registro(s) correspondente(s) aos critérios</p>
          </div>
        </div>

        ${filtered.length === 0 ? `
          <div class="p-12 text-center text-slate-400 text-xs">
            Nenhum lançamento corresponde aos filtros selecionados. Tente ampliar o intervalo de datas ou selecionar "Todas as categorias".
          </div>
        ` : `
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr class="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th class="py-3.5 px-4">Data</th>
                  <th class="py-3.5 px-4">Descrição</th>
                  <th class="py-3.5 px-4">Categoria</th>
                  <th class="py-3.5 px-4">Pagamento / Cartão</th>
                  <th class="py-3.5 px-4">Tipo</th>
                  <th class="py-3.5 px-4 text-center">Status</th>
                  <th class="py-3.5 px-4 text-right font-bold">Valor</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                ${filtered.map(item => {
                  const launchType = getTipoLancamento(item);
                  const isPaid = item.status === "Pago";
                  const card = cards.find(c => c.id === item.cardId);

                  return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td class="py-3.5 px-4 font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        ${formatDate(item.date)}
                      </td>
                      <td class="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        ${escapeHtml(item.description)}
                        ${item.notes ? `<div class="text-[11px] text-slate-400 truncate max-w-xs font-normal">${escapeHtml(item.notes)}</div>` : ''}
                      </td>
                      <td class="py-3.5 px-4">
                        <span class="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          ${escapeHtml(item.category || "Outros")}
                        </span>
                      </td>
                      <td class="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        <span>${escapeHtml(item.paymentMethod || "Não informado")}</span>
                        ${card ? `
                          <div class="text-[10px] text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-1">
                            <span class="w-2 h-2 rounded-full" style="background-color: ${card.color || '#3B82F6'}"></span>
                            ${escapeHtml(card.name)}
                          </div>
                        ` : ''}
                      </td>
                      <td class="py-3.5 px-4">
                        <span class="text-[11px] font-medium ${
                          launchType === 'recorrente' ? 'text-indigo-600 dark:text-indigo-400 font-semibold' :
                          launchType === 'parcelada' ? 'text-purple-600 dark:text-purple-400 font-semibold' :
                          'text-slate-500'
                        }">
                          ${launchType === 'recorrente' ? '● Fixa / Recorrente' : launchType === 'parcelada' ? `Parcela ${item.parcelaAtual || 1}/${item.numeroParcelas || item.totalParcelas || 1}` : 'Única'}
                        </span>
                      </td>
                      <td class="py-3.5 px-4 text-center">
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          isPaid ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' :
                          'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }">
                          ${isPaid ? 'Pago' : 'Pendente'}
                        </span>
                      </td>
                      <td class="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                        ${formatCurrency(item.amount)}
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>

    </section>
  `;

  attachReportsEvents(container, filtered, totalAmount, totalCount, paidAmount, pendingAmount, categoryArray, cardSummary);
}

function filterExpensesForReport(expenses, filters) {
  let result = [...expenses];

  // 1. Filtro por Data
  if (filters.startDate && filters.endDate) {
    result = result.filter(e => {
      const d = (e.date || "").substring(0, 10);
      return d >= filters.startDate && d <= filters.endDate;
    });
  }

  // 2. Filtro por Categoria
  if (filters.category && filters.category !== "all") {
    result = result.filter(e => {
      const catInfo = getCategoryInfo(e.category);
      return e.category === filters.category || catInfo.name === filters.category || catInfo.id === filters.category;
    });
  }

  // 3. Filtro por Forma de Pagamento
  if (filters.paymentMethod && filters.paymentMethod !== "all") {
    result = result.filter(e => e.paymentMethod === filters.paymentMethod);
  }

  // 4. Filtro por Cartão
  if (filters.cardId && filters.cardId !== "all") {
    result = result.filter(e => e.cardId === filters.cardId);
  }

  // 5. Filtro por Status
  if (filters.status && filters.status !== "all") {
    result = result.filter(e => e.status === filters.status);
  }

  // 6. Filtro por Tipo de Lançamento
  if (filters.launchType && filters.launchType !== "all") {
    result = result.filter(e => {
      const t = getTipoLancamento(e);
      return t === filters.launchType;
    });
  }

  // 7. Ordenação
  result.sort((a, b) => {
    if (filters.sortBy === "date_desc") {
      return (b.date || "").localeCompare(a.date || "");
    }
    if (filters.sortBy === "date_asc") {
      return (a.date || "").localeCompare(b.date || "");
    }
    if (filters.sortBy === "amount_desc") {
      return (parseFloat(b.amount) || 0) - (parseFloat(a.amount) || 0);
    }
    if (filters.sortBy === "amount_asc") {
      return (parseFloat(a.amount) || 0) - (parseFloat(b.amount) || 0);
    }
    return 0;
  });

  return result;
}

function attachReportsEvents(container, filtered, totalAmount, totalCount, paidAmount, pendingAmount, categoryArray, cardSummary) {
  const selectPeriod = container.querySelector("#filter-rep-period");
  const inputStart = container.querySelector("#filter-rep-start-date");
  const inputEnd = container.querySelector("#filter-rep-end-date");
  const selectCategory = container.querySelector("#filter-rep-category");
  const selectPayment = container.querySelector("#filter-rep-payment");
  const selectCard = container.querySelector("#filter-rep-card");
  const selectStatus = container.querySelector("#filter-rep-status");
  const selectLaunchType = container.querySelector("#filter-rep-launch-type");
  const selectSort = container.querySelector("#filter-rep-sort");
  const btnReset = container.querySelector("#btn-reset-report-filters");
  const btnExportPDF = container.querySelector("#btn-export-pdf-report");
  const btnExportFull = container.querySelector("#btn-export-full-pdf");

  // Ajusta datas quando muda período rápido
  selectPeriod.addEventListener("change", (e) => {
    const period = e.target.value;
    reportFilters.period = period;
    const now = new Date();

    if (period === "current_month") {
      const y = now.getFullYear();
      const m = now.getMonth();
      reportFilters.startDate = new Date(y, m, 1).toISOString().split("T")[0];
      reportFilters.endDate = new Date(y, m + 1, 0).toISOString().split("T")[0];
    } else if (period === "last_month") {
      const y = now.getFullYear();
      const m = now.getMonth() - 1;
      reportFilters.startDate = new Date(y, m, 1).toISOString().split("T")[0];
      reportFilters.endDate = new Date(y, m + 1, 0).toISOString().split("T")[0];
    } else if (period === "last_30_days") {
      const past = new Date();
      past.setDate(now.getDate() - 30);
      reportFilters.startDate = past.toISOString().split("T")[0];
      reportFilters.endDate = now.toISOString().split("T")[0];
    } else if (period === "current_year") {
      const y = now.getFullYear();
      reportFilters.startDate = `${y}-01-01`;
      reportFilters.endDate = `${y}-12-31`;
    } else if (period === "all") {
      reportFilters.startDate = "2020-01-01";
      reportFilters.endDate = "2030-12-31";
    }

    renderReportsView(container);
  });

  inputStart.addEventListener("change", (e) => {
    reportFilters.startDate = e.target.value;
    reportFilters.period = "custom";
    renderReportsView(container);
  });

  inputEnd.addEventListener("change", (e) => {
    reportFilters.endDate = e.target.value;
    reportFilters.period = "custom";
    renderReportsView(container);
  });

  selectCategory.addEventListener("change", (e) => {
    reportFilters.category = e.target.value;
    renderReportsView(container);
  });

  selectPayment.addEventListener("change", (e) => {
    reportFilters.paymentMethod = e.target.value;
    renderReportsView(container);
  });

  selectCard.addEventListener("change", (e) => {
    reportFilters.cardId = e.target.value;
    renderReportsView(container);
  });

  selectStatus.addEventListener("change", (e) => {
    reportFilters.status = e.target.value;
    renderReportsView(container);
  });

  selectLaunchType.addEventListener("change", (e) => {
    reportFilters.launchType = e.target.value;
    renderReportsView(container);
  });

  selectSort.addEventListener("change", (e) => {
    reportFilters.sortBy = e.target.value;
    renderReportsView(container);
  });

  btnReset.addEventListener("click", () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    reportFilters = {
      period: "current_month",
      startDate: new Date(y, m, 1).toISOString().split("T")[0],
      endDate: new Date(y, m + 1, 0).toISOString().split("T")[0],
      category: "all",
      paymentMethod: "all",
      cardId: "all",
      status: "all",
      launchType: "all",
      sortBy: "date_desc"
    };
    renderReportsView(container);
  });

  // Exportação em PDF do Relatório Filtrado
  btnExportPDF.addEventListener("click", () => {
    exportFilteredPDF(filtered, reportFilters, totalAmount, totalCount, paidAmount, pendingAmount, categoryArray);
  });

  // Exportação em PDF Executivo Completo
  btnExportFull.addEventListener("click", () => {
    exportFullFinancialPDF(filtered, reportFilters, totalAmount, totalCount, categoryArray, cardSummary);
  });
}

/**
 * GERAÇÃO DE PDF PROFISSIONAL COM JSPDF & AUTOTABLE
 */
async function exportFilteredPDF(items, filters, totalAmount, totalCount, paidAmount, pendingAmount, categories) {
  try {
    showToast("Preparando relatório em PDF...", "info");
    const { jsPDF, autoTable } = await getPdfModule();
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    // 1. Cabeçalho KIPSONFLOW
    doc.setFillColor(30, 41, 59); // Slate-800
    doc.rect(0, 0, 210, 26, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text("KIPSONFLOW", 14, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);
    doc.text("Relatório Analítico de Despesas", 14, 18);

    doc.setFontSize(8);
    const dateStr = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    doc.text(`Gerado em: ${dateStr}`, 196, 15, { align: "right" });

    // 2. Metadados e Filtros Aplicados
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text("Parâmetros do Filtro", 14, 34);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Intervalo: ${formatDate(filters.startDate)} até ${formatDate(filters.endDate)}`, 14, 40);
    doc.text(`Categoria: ${filters.category === 'all' ? 'Todas' : filters.category} | Pagamento: ${filters.paymentMethod === 'all' ? 'Todos' : filters.paymentMethod}`, 14, 45);
    doc.text(`Status: ${filters.status === 'all' ? 'Todos' : filters.status} | Tipo: ${filters.launchType === 'all' ? 'Todos' : filters.launchType}`, 14, 50);

    // 3. Resumo Executivo em Boxes
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 55, 182, 20, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("TOTAL FILTRADO", 20, 62);
    doc.text("LANÇAMENTOS", 70, 62);
    doc.text("TOTAL PAGO", 120, 62);
    doc.text("TOTAL PENDENTE", 160, 62);

    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(formatCurrency(totalAmount), 20, 70);
    doc.text(String(totalCount), 70, 70);
    
    doc.setTextColor(16, 185, 129);
    doc.text(formatCurrency(paidAmount), 120, 70);

    doc.setTextColor(217, 119, 6);
    doc.text(formatCurrency(pendingAmount), 160, 70);

    // 4. Tabela de Lançamentos com autoTable
    const tableData = items.map(i => {
      const launchType = getTipoLancamento(i);
      let tipoStr = "Única";
      if (launchType === "recorrente") {
        tipoStr = "Fixa";
      } else if (launchType === "parcelada") {
        tipoStr = `Parc ${i.parcelaAtual || 1}/${i.numeroParcelas || i.totalParcelas || 1}`;
      }

      return [
        formatDate(i.date),
        i.description || "Sem descrição",
        i.category || "Outros",
        i.paymentMethod || "Outro",
        tipoStr,
        i.status || "Pendente",
        formatCurrency(i.amount)
      ];
    });

    autoTable(doc, {
      startY: 80,
      head: [["Data", "Descrição", "Categoria", "Pagamento", "Tipo/Parc", "Status", "Valor"]],
      body: tableData,
      theme: "striped",
      styles: {
        fontSize: 8,
        cellPadding: 2.5
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: 255,
        fontStyle: "bold"
      },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 50 },
        2: { cellWidth: 28 },
        3: { cellWidth: 26 },
        4: { cellWidth: 22, halign: "center" },
        5: { cellWidth: 18, halign: "center" },
        6: { cellWidth: 24, halign: "right", fontStyle: "bold" }
      }
    });

    // Numeração de páginas precisa em todas as páginas (Multi-página corrigida)
    const pageCount = doc.internal.getNumberOfPages();
    for (let p = 1; p <= pageCount; p++) {
      doc.setPage(p);
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(`KipsonFlow - Página ${p} de ${pageCount}`, 196, 290, { align: "right" });
    }

    doc.save(`KipsonFlow_Relatorio_${filters.startDate}_${filters.endDate}.pdf`);
    showToast("PDF gerado com sucesso!", "success");
  } catch (e) {
    console.error("Erro ao gerar PDF:", e);
    showToast("Erro ao exportar PDF.", "error");
  }
}

async function exportFullFinancialPDF(items, filters, totalAmount, totalCount, categories, cardSummary) {
  try {
    showToast("Preparando PDF Executivo...", "info");
    const { jsPDF, autoTable } = await getPdfModule();
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    // 1. Cabeçalho Executivo
    doc.setFillColor(15, 23, 42); // Slate-900
    doc.rect(0, 0, 210, 28, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text("KIPSONFLOW", 14, 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text("Relatório Executivo e Projeção Financeira", 14, 20);

    const dateStr = new Date().toLocaleDateString("pt-BR");
    doc.setFontSize(8);
    doc.text(`Data: ${dateStr}`, 196, 15, { align: "right" });

    // 2. Ganhos vs Despesas
    const currentYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    const monthlyIncomes = state.getIncomesForMonth(currentYM);
    const totalIncomes = monthlyIncomes.reduce((acc, curr) => acc + (parseFloat(curr.calculatedMonthlyAmount) || 0), 0);
    const monthlyResult = totalIncomes - totalAmount;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text("Resumo de Balanço do Período", 14, 38);

    doc.setFillColor(241, 245, 249);
    doc.roundedRect(14, 42, 182, 22, 2, 2, "F");

    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("RECEITAS PREVISTAS", 20, 48);
    doc.text("DESPESAS TOTAL", 75, 48);
    doc.text("RESULTADO LÍQUIDO", 130, 48);

    doc.setFontSize(11);
    doc.setTextColor(16, 185, 129);
    doc.text(formatCurrency(totalIncomes), 20, 57);

    doc.setTextColor(225, 29, 72);
    doc.text(formatCurrency(totalAmount), 75, 57);

    doc.setTextColor(monthlyResult >= 0 ? 16 : 225, monthlyResult >= 0 ? 185 : 29, monthlyResult >= 0 ? 129 : 72);
    doc.text(`${monthlyResult >= 0 ? '+' : ''}${formatCurrency(monthlyResult)}`, 130, 57);

    // 3. Tabela de Categorias
    const catRows = categories.map(c => [
      c.name,
      String(c.count),
      `${c.percentage}%`,
      formatCurrency(c.total)
    ]);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Distribuição por Categoria", 14, 72);

    autoTable(doc, {
      startY: 75,
      head: [["Categoria", "Qtd Itens", "% do Total", "Total Gasto"]],
      body: catRows,
      theme: "grid",
      headStyles: { fillColor: [51, 65, 85] },
      columnStyles: {
        0: { cellWidth: 80 },
        1: { cellWidth: 30, halign: "center" },
        2: { cellWidth: 30, halign: "center" },
        3: { cellWidth: 42, halign: "right", fontStyle: "bold" }
      }
    });

    const finalY = doc.lastAutoTable.finalY + 10;

    // 4. Projeção 12 Meses
    const proj12 = state.getFinancialProjection(currentYM, 12);
    const projRows = proj12.slice(0, 12).map(p => [
      p.monthLabel,
      formatCurrency(p.incomes),
      formatCurrency(p.expenses),
      `${p.result >= 0 ? '+' : ''}${formatCurrency(p.result)}`,
      formatCurrency(p.accumulated)
    ]);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Projeção Financeira dos Próximos Meses", 14, finalY);

    autoTable(doc, {
      startY: finalY + 4,
      head: [["Mês", "Ganhos", "Despesas", "Resultado", "Acumulado"]],
      body: projRows,
      theme: "striped",
      headStyles: { fillColor: [16, 185, 129] },
      columnStyles: {
        0: { cellWidth: 30 },
        1: { cellWidth: 38, halign: "right" },
        2: { cellWidth: 38, halign: "right" },
        3: { cellWidth: 38, halign: "right", fontStyle: "bold" },
        4: { cellWidth: 38, halign: "right", fontStyle: "bold" }
      }
    });

    // Numeração de páginas em todas as páginas
    const fullPageCount = doc.internal.getNumberOfPages();
    for (let p = 1; p <= fullPageCount; p++) {
      doc.setPage(p);
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(`KipsonFlow - Página ${p} de ${fullPageCount}`, 196, 290, { align: "right" });
    }

    doc.save(`KipsonFlow_Executivo_Completo_${dateStr}.pdf`);
    showToast("Relatório Executivo PDF exportado com sucesso!", "success");
  } catch (e) {
    console.error("Erro ao gerar PDF completo:", e);
    showToast("Erro ao exportar PDF completo.", "error");
  }
}
