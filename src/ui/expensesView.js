/**
 * Tela de Painel de Despesas (CRUD Completo de Gastos) - FinanFlow (Vanilla JS)
 * Tema "Professional Polish" com suporte a Única, Fixa / Recorrente e Parcelada
 */

import { state } from "../state.js";
import { 
  deleteExpense, 
  deleteInstallmentSeries,
  updateExpense, 
  updateRecurrenceStatus,
  addMultipleExpenses 
} from "../services/firebase.js";
import { 
  CATEGORIES, 
  STATUS_LIST, 
  PAYMENT_METHODS, 
  formatCurrency, 
  formatDate, 
  getCategoryInfo, 
  getPaymentMethodInfo,
  getTipoLancamento,
  showToast, 
  escapeHtml 
} from "../utils.js";

export function renderExpensesView(container) {
  const filtered = state.getFilteredExpenses();
  const filters = state.filters;

  // Cálculos dos Totais da Lista Filtrada
  const totalAmount = filtered.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalPaid = filtered.filter(i => i.status === "Pago").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalPending = filtered.filter(i => i.status === "Pendente" || i.status === "Agendado").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  
  const countUnica = filtered.filter(i => getTipoLancamento(i) === "unica").length;
  const countRecorrente = filtered.filter(i => getTipoLancamento(i) === "recorrente").length;
  const countParcelada = filtered.filter(i => getTipoLancamento(i) === "parcelada").length;

  const totalFixed = filtered.filter(i => getTipoLancamento(i) === "recorrente").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

  const hasActiveFilters = Boolean(
    filters.search ||
    (filters.period && filters.period !== "all") ||
    filters.startDate ||
    filters.endDate ||
    (filters.category && filters.category !== "all") ||
    (filters.status && filters.status !== "all") ||
    (filters.paymentMethod && filters.paymentMethod !== "all") ||
    (filters.launchType && filters.launchType !== "all") ||
    (filters.sortBy && filters.sortBy !== "date_desc")
  );

  container.innerHTML = `
    <section class="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl mx-auto w-full">
      
      <!-- Cabeçalho do Painel -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Minhas Despesas</h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">Gerenciamento completo: lançamentos únicos, recorrentes e compras parceladas</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <!-- Input oculto para importação de CSV -->
          <input type="file" id="input-import-csv" accept=".csv,text/csv" class="hidden" />

          <button id="btn-manage-categories" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100/60 dark:hover:bg-indigo-900/50 transition-colors shadow-xs cursor-pointer" title="Gerenciar Categorias de Despesas">
            <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"></path>
            </svg>
            <span>Categorias</span>
          </button>

          <button id="btn-import-csv" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm cursor-pointer" title="Importar despesas a partir de um arquivo CSV">
            <svg class="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path>
            </svg>
            <span>Importar CSV</span>
          </button>

          <button id="btn-export-csv" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm cursor-pointer" title="Exportar despesas em formato CSV com compatibilidade Excel">
            <svg class="w-4 h-4 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
            </svg>
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      <!-- 4 Cards de Resumo da Seleção Atual -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">Total Filtrado</p>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalAmount)}</h3>
          </div>
          <div class="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500 mt-2">
            <span>${filtered.length} registro(s)</span>
            <span>Únicas: ${countUnica} | Parc: ${countParcelada}</span>
          </div>
        </div>

        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">Quitados</p>
            <h3 class="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">${formatCurrency(totalPaid)}</h3>
          </div>
          <p class="text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-medium">● Pagamentos concluídos</p>
        </div>

        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">Pendentes</p>
            <h3 class="text-2xl font-bold text-amber-600 tracking-tight">${formatCurrency(totalPending)}</h3>
          </div>
          <p class="text-xs text-amber-600 dark:text-amber-400 mt-2 font-medium">○ Aguardando liquidação</p>
        </div>

        <div class="bg-white dark:bg-slate-900 p-5 border border-blue-100 dark:border-blue-900/40 rounded-xl shadow-sm bg-blue-50/30 dark:bg-blue-950/20 flex flex-col justify-between">
          <div>
            <p class="text-xs text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider mb-1">Recorrentes / Fixas</p>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalFixed)}</h3>
          </div>
          <p class="text-xs text-blue-600 dark:text-blue-400 mt-2 font-medium">◷ Contas contínuas (${countRecorrente})</p>
        </div>

      </div>

      <!-- Barra de Ferramentas & Filtros Avançados -->
      <div class="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        
        <!-- Linha 1 de Filtros: Busca, Período, Categoria, Status -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          
          <!-- Busca Textual -->
          <div class="lg:col-span-3 relative">
            <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
              </svg>
            </span>
            <input 
              type="text" 
              id="filter-search" 
              placeholder="Buscar descrição ou notas..." 
              value="${escapeHtml(filters.search)}"
              class="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          <!-- Filtro Período -->
          <div class="lg:col-span-3">
            <select id="filter-period" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all">
              <option value="all" ${filters.period === 'all' ? 'selected' : ''}>Todos os Períodos</option>
              <option value="today" ${filters.period === 'today' ? 'selected' : ''}>Hoje</option>
              <option value="last_7_days" ${filters.period === 'last_7_days' ? 'selected' : ''}>Últimos 7 dias</option>
              <option value="last_30_days" ${filters.period === 'last_30_days' ? 'selected' : ''}>Últimos 30 dias</option>
              <option value="current_month" ${filters.period === 'current_month' ? 'selected' : ''}>Este Mês</option>
              <option value="next_month" ${filters.period === 'next_month' ? 'selected' : ''}>Próximo Mês</option>
              <option value="last_month" ${filters.period === 'last_month' ? 'selected' : ''}>Mês Anterior</option>
              <option value="current_year" ${filters.period === 'current_year' ? 'selected' : ''}>Este Ano</option>
              <option value="custom" ${filters.period === 'custom' ? 'selected' : ''}>Período Personalizado</option>
            </select>
          </div>

          <!-- Filtro Categoria -->
          <div class="lg:col-span-3">
            <select id="filter-category" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer">
              <option value="all" ${filters.category === 'all' ? 'selected' : ''}>Todas as Categorias</option>
              ${state.getCategories().map(c => `
                <option value="${c.name || c.id}" ${(filters.category === c.name || filters.category === c.id) ? 'selected' : ''}>${c.name}</option>
              `).join('')}
            </select>
          </div>

          <!-- Filtro Status -->
          <div class="lg:col-span-3">
            <select id="filter-status" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all">
              <option value="all" ${filters.status === 'all' ? 'selected' : ''}>Todos os Status</option>
              ${STATUS_LIST.map(s => `
                <option value="${s.id}" ${filters.status === s.id ? 'selected' : ''}>${s.name}</option>
              `).join('')}
            </select>
          </div>

        </div>

        <!-- Linha 2 de Filtros: Forma de Pagamento, Tipo de Lançamento, Ordenação -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-1">
          
          <!-- Filtro Forma de Pagamento -->
          <div class="lg:col-span-4">
            <select id="filter-payment-method" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all">
              <option value="all" ${filters.paymentMethod === 'all' ? 'selected' : ''}>Todas as Formas de Pagamento</option>
              ${PAYMENT_METHODS.map(m => `
                <option value="${m}" ${filters.paymentMethod === m ? 'selected' : ''}>${m}</option>
              `).join('')}
            </select>
          </div>

          <!-- Filtro Tipo de Lançamento (Única / Recorrente / Parcelada) -->
          <div class="lg:col-span-4">
            <select id="filter-launch-type" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all">
              <option value="all" ${!filters.launchType || filters.launchType === 'all' ? 'selected' : ''}>Todos os Tipos de Lançamento</option>
              <option value="unica" ${filters.launchType === 'unica' ? 'selected' : ''}>Despesas Únicas</option>
              <option value="recorrente" ${filters.launchType === 'recorrente' ? 'selected' : ''}>Fixas / Recorrentes</option>
              <option value="parcelada" ${filters.launchType === 'parcelada' ? 'selected' : ''}>Compras Parceladas</option>
            </select>
          </div>

          <!-- Ordenação -->
          <div class="lg:col-span-4">
            <select id="filter-sort" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all">
              <option value="date_desc" ${filters.sortBy === 'date_desc' || filters.sortBy === 'date-desc' ? 'selected' : ''}>Data: Mais Recente</option>
              <option value="date_asc" ${filters.sortBy === 'date_asc' || filters.sortBy === 'date-asc' ? 'selected' : ''}>Data: Mais Antiga</option>
              <option value="amount_desc" ${filters.sortBy === 'amount_desc' || filters.sortBy === 'amount-desc' ? 'selected' : ''}>Valor: Maior para Menor</option>
              <option value="amount_asc" ${filters.sortBy === 'amount_asc' || filters.sortBy === 'amount-asc' ? 'selected' : ''}>Valor: Menor para Maior</option>
              <option value="desc_asc" ${filters.sortBy === 'desc_asc' ? 'selected' : ''}>Descrição: A → Z</option>
              <option value="desc_desc" ${filters.sortBy === 'desc_desc' ? 'selected' : ''}>Descrição: Z → A</option>
            </select>
          </div>

        </div>

        <!-- Seção de Intervalo Personalizado (Se período custom estiver selecionado) -->
        <div id="container-custom-dates" class="${filters.period === 'custom' ? '' : 'hidden'} grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Data Inicial:</label>
            <input type="date" id="filter-start-date" value="${filters.startDate || ''}" class="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Data Final:</label>
            <input type="date" id="filter-end-date" value="${filters.endDate || ''}" class="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
          </div>
        </div>

        <!-- Barra de Tags de Filtro Rápido & Botão Limpar Filtros -->
        <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div class="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
            <span class="text-slate-400 text-[11px] font-medium shrink-0">Filtro rápido:</span>
            <button class="quick-status-btn px-2.5 py-1 rounded-md text-[11px] font-bold uppercase transition-all cursor-pointer ${filters.status === 'all' ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'}" data-status="all">
              Todos
            </button>
            <button class="quick-status-btn px-2.5 py-1 rounded-md text-[11px] font-bold uppercase transition-all cursor-pointer ${filters.status === 'Pago' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'}" data-status="Pago">
              ● Pago
            </button>
            <button class="quick-status-btn px-2.5 py-1 rounded-md text-[11px] font-bold uppercase transition-all cursor-pointer ${filters.status === 'Pendente' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'}" data-status="Pendente">
              ○ Pendente
            </button>
            <button class="quick-status-btn px-2.5 py-1 rounded-md text-[11px] font-bold uppercase transition-all cursor-pointer ${filters.status === 'Agendado' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'}" data-status="Agendado">
              ◷ Agendado
            </button>
          </div>

          ${hasActiveFilters ? `
            <button id="btn-clear-filters" class="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline font-semibold text-xs shrink-0 cursor-pointer p-1">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              <span>Limpar filtros</span>
            </button>
          ` : ''}
        </div>

      </div>

      <!-- Tabela Principal de Despesas -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        
        <div class="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between sm:items-center gap-2">
          <div class="flex items-center gap-2">
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">Lançamentos Cadastrados</h3>
            <span class="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
              ${filtered.length} ${filtered.length === 1 ? 'despesa' : 'despesas'}
            </span>
            <span class="text-xs text-slate-500 dark:text-slate-400 font-medium">
              | Total: <strong class="text-slate-900 dark:text-white font-bold">${formatCurrency(totalAmount)}</strong>
            </span>
          </div>
          <span class="text-xs text-slate-400 hidden sm:inline">Clique no status para alteração rápida</span>
        </div>

        ${filtered.length === 0 ? `
          <div class="py-14 text-center px-4">
            <div class="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"></path></svg>
            </div>
            <h4 class="text-sm font-bold text-slate-800 dark:text-slate-200">Nenhuma despesa localizada</h4>
            <p class="text-xs text-slate-400 mt-1 max-w-sm mx-auto">Tente ajustar seus filtros de busca ou cadastre uma nova movimentação financeira.</p>
            <button id="btn-empty-add-expense" class="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium text-xs hover:bg-blue-700 transition-all shadow-sm cursor-pointer">
              <span>+ Cadastrar Despesa</span>
            </button>
          </div>
        ` : `
          <!-- Tabela Desktop -->
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead class="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs uppercase font-bold tracking-wider">
                <tr>
                  <th class="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">Data</th>
                  <th class="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">Descrição / Notas</th>
                  <th class="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">Categoria</th>
                  <th class="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">Forma Pagto</th>
                  <th class="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">Tipo de Lançamento</th>
                  <th class="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">Valor</th>
                  <th class="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">Status</th>
                  <th class="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-right">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800/60">
                ${filtered.map(item => {
                  const cat = getCategoryInfo(item.category);
                  const isPaid = item.status === "Pago";
                  const isPending = item.status === "Pendente";
                  const tipo = getTipoLancamento(item);
                  const payMethod = item.paymentMethod || "Pix";
                  const payInfo = getPaymentMethodInfo(payMethod);

                  return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group">
                      <!-- Data -->
                      <td class="px-5 py-3.5 text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        ${formatDate(item.date)}
                      </td>

                      <!-- Descrição / Notas -->
                      <td class="px-5 py-3.5">
                        <div class="font-medium text-slate-900 dark:text-white text-sm">${escapeHtml(item.description)}</div>
                        ${item.notes ? `<div class="text-[11px] text-slate-400 mt-0.5 line-clamp-1">${escapeHtml(item.notes)}</div>` : ''}
                      </td>

                      <!-- Categoria -->
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        <span class="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">
                          ${cat.name}
                        </span>
                      </td>

                      <!-- Forma de Pagamento -->
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        <div class="flex flex-col gap-1 items-start">
                          <span class="px-2 py-0.5 rounded text-[11px] font-medium ${payInfo.badge}">
                            ${payMethod}
                          </span>
                          ${(item.cardName || item.cardId) ? `
                            <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium" title="Cartão vinculado">
                              <svg class="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path></svg>
                              <span class="truncate max-w-[110px]">${escapeHtml(item.cardName || state.getCardById(item.cardId)?.name || 'Cartão')}</span>
                            </span>
                          ` : ''}
                        </div>
                      </td>

                      <!-- Tipo de Lançamento (Única / Recorrente / Parcelada) -->
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        ${tipo === 'parcelada' ? `
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800" title="Parcela ${item.parcelaAtual || 1} de ${item.numeroParcelas || 1} (Total: ${formatCurrency(item.valorTotal || item.amount)})">
                            Parcela ${item.parcelaAtual || 1}/${item.numeroParcelas || 1}
                          </span>
                        ` : tipo === 'recorrente' ? `
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800" title="Recorrente (${item.periodicity || 'Mensal'}) ${item.dueDay ? '- Venc: dia ' + item.dueDay : ''}">
                            Recorrente (${(item.periodicity || 'Mensal').substring(0, 3)})
                          </span>
                        ` : `
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            Única
                          </span>
                        `}
                      </td>

                      <!-- Valor -->
                      <td class="px-5 py-3.5 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        ${formatCurrency(item.amount)}
                      </td>

                      <!-- Status -->
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        <button class="btn-toggle-status text-xs font-semibold transition-transform hover:scale-105 active:scale-95 text-left cursor-pointer" data-id="${item.id}" data-current="${item.status}" title="Clique para alternar o status">
                          ${isPaid ? `
                            <span class="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                              <span class="text-[9px]">●</span> Pago
                            </span>
                          ` : isPending ? `
                            <span class="text-amber-600 dark:text-amber-400 flex items-center gap-1 font-medium">
                              <span class="text-[9px]">○</span> Pendente
                            </span>
                          ` : `
                            <span class="text-sky-600 dark:text-sky-400 flex items-center gap-1 font-medium">
                              <span class="text-[9px]">◷</span> Agendado
                            </span>
                          `}
                        </button>
                      </td>

                      <!-- Ações -->
                      <td class="px-5 py-3.5 text-right whitespace-nowrap">
                        <div class="flex items-center justify-end gap-1 opacity-90 group-hover:opacity-100">
                          <button class="btn-edit-expense p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer" data-id="${item.id}" title="Editar Despesa">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                          </button>
                          <button class="btn-delete-expense p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer" data-id="${item.id}" data-desc="${escapeHtml(item.description)}" title="Excluir Despesa">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <!-- Cards Mobile -->
          <div class="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            ${filtered.map(item => {
              const cat = getCategoryInfo(item.category);
              const isPaid = item.status === "Pago";
              const isPending = item.status === "Pendente";
              const tipo = getTipoLancamento(item);
              const payMethod = item.paymentMethod || "Pix";
              const payInfo = getPaymentMethodInfo(payMethod);

              return `
                <div class="p-4 space-y-2.5">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-1.5">
                      <span class="text-xs text-slate-400 font-medium">${formatDate(item.date)}</span>
                      ${tipo === 'parcelada' ? `
                        <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                          Parc. ${item.parcelaAtual || 1}/${item.numeroParcelas || 1}
                        </span>
                      ` : tipo === 'recorrente' ? `
                        <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                          Recorrente
                        </span>
                      ` : `
                        <span class="px-1.5 py-0.2 rounded text-[9px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500">
                          Única
                        </span>
                      `}
                    </div>
                    <button class="btn-toggle-status text-xs font-semibold cursor-pointer" data-id="${item.id}" data-current="${item.status}">
                      ${isPaid ? `
                        <span class="text-emerald-600 dark:text-emerald-400 font-medium">● Pago</span>
                      ` : isPending ? `
                        <span class="text-amber-600 dark:text-amber-400 font-medium">○ Pendente</span>
                      ` : `
                        <span class="text-sky-600 dark:text-sky-400 font-medium">◷ Agendado</span>
                      `}
                    </button>
                  </div>
                  
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <h4 class="text-sm font-semibold text-slate-900 dark:text-white">${escapeHtml(item.description)}</h4>
                      <div class="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span class="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded text-[10px] font-bold uppercase">
                          ${cat.name}
                        </span>
                        <span class="px-2 py-0.5 rounded text-[10px] font-medium ${payInfo.badge}">
                          ${payMethod}
                        </span>
                        ${(item.cardName || item.cardId) ? `
                          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                            <svg class="w-2.5 h-2.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path></svg>
                            <span>${escapeHtml(item.cardName || state.getCardById(item.cardId)?.name || 'Cartão')}</span>
                          </span>
                        ` : ''}
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <span class="text-base font-bold text-slate-900 dark:text-white">${formatCurrency(item.amount)}</span>
                    </div>
                  </div>

                  ${item.notes ? `<p class="text-xs text-slate-400">${escapeHtml(item.notes)}</p>` : ''}
                  
                  <div class="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                    <button class="btn-edit-expense min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-blue-600 dark:text-blue-400 font-semibold cursor-pointer flex items-center gap-1 shadow-xs hover:bg-blue-50 dark:hover:bg-slate-700" data-id="${item.id}">
                      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                      <span>Editar</span>
                    </button>
                    <button class="btn-delete-expense min-h-[38px] px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 text-xs text-rose-600 dark:text-rose-400 font-semibold cursor-pointer flex items-center gap-1 shadow-xs hover:bg-rose-100/80 dark:hover:bg-rose-900/50" data-id="${item.id}" data-desc="${escapeHtml(item.description)}">
                      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                      <span>Excluir</span>
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}

      </div>

    </section>
  `;

  // Attach Event Listeners
  attachExpensesEvents(container);
}

function attachExpensesEvents(container) {
  // 1. Botões de Nova Despesa e Gerenciador de Categorias
  const btnNewTop = container.querySelector("#btn-new-expense-top");
  const btnEmptyAdd = container.querySelector("#btn-empty-add-expense");
  const btnManageCat = container.querySelector("#btn-manage-categories");

  const openNew = () => {
    window.dispatchEvent(new CustomEvent("open_expense_modal", { detail: { expense: null } }));
  };
  if (btnNewTop) btnNewTop.addEventListener("click", openNew);
  if (btnEmptyAdd) btnEmptyAdd.addEventListener("click", openNew);

  if (btnManageCat) {
    btnManageCat.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("open_categories_modal"));
    });
  }

  // 2. Filtro Busca (Debounce)
  const inputSearch = container.querySelector("#filter-search");
  if (inputSearch) {
    let timeout;
    inputSearch.addEventListener("input", (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        state.setFilters({ search: e.target.value });
      }, 300);
    });
  }

  // 3. Filtro Período
  const selectPeriod = container.querySelector("#filter-period");
  if (selectPeriod) {
    selectPeriod.addEventListener("change", (e) => {
      state.setFilters({ period: e.target.value });
    });
  }

  // 4. Filtro Datas Customizadas
  const inputStartDate = container.querySelector("#filter-start-date");
  const inputEndDate = container.querySelector("#filter-end-date");
  if (inputStartDate) {
    inputStartDate.addEventListener("change", (e) => {
      state.setFilters({ startDate: e.target.value });
    });
  }
  if (inputEndDate) {
    inputEndDate.addEventListener("change", (e) => {
      state.setFilters({ endDate: e.target.value });
    });
  }

  // 5. Filtro Categoria
  const selectCategory = container.querySelector("#filter-category");
  if (selectCategory) {
    selectCategory.addEventListener("change", (e) => {
      state.setFilters({ category: e.target.value });
    });
  }

  // 6. Filtro Status
  const selectStatus = container.querySelector("#filter-status");
  if (selectStatus) {
    selectStatus.addEventListener("change", (e) => {
      state.setFilters({ status: e.target.value });
    });
  }

  // 7. Filtro Forma de Pagamento
  const selectPayment = container.querySelector("#filter-payment-method");
  if (selectPayment) {
    selectPayment.addEventListener("change", (e) => {
      state.setFilters({ paymentMethod: e.target.value });
    });
  }

  // 8. Filtro Tipo de Lançamento (Única, Recorrente, Parcelada)
  const selectLaunchType = container.querySelector("#filter-launch-type");
  if (selectLaunchType) {
    selectLaunchType.addEventListener("change", (e) => {
      state.setFilters({ launchType: e.target.value });
    });
  }

  // 9. Filtro Ordenação
  const selectSort = container.querySelector("#filter-sort");
  if (selectSort) {
    selectSort.addEventListener("change", (e) => {
      state.setFilters({ sortBy: e.target.value });
    });
  }

  // 10. Botões de Status Rápido
  container.querySelectorAll(".quick-status-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const status = btn.getAttribute("data-status");
      state.setFilters({ status });
    });
  });

  // 11. Botão Limpar Filtros
  const btnClearFilters = container.querySelector("#btn-clear-filters");
  if (btnClearFilters) {
    btnClearFilters.addEventListener("click", () => {
      state.resetFilters();
      showToast("Filtros redefinidos para o padrão.", "info");
    });
  }

  // 12. Alternar Status Rápido
  container.querySelectorAll(".btn-toggle-status").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-id");
      const current = btn.getAttribute("data-current");
      const expense = state.expenses.find(i => i.id === id);
      if (!expense) return;

      const nextStatus = current === "Pago" ? "Pendente" : current === "Pendente" ? "Agendado" : "Pago";
      const userId = state.currentUser?.uid;
      if (!userId) return;

      const res = await updateExpense(userId, id, { ...expense, status: nextStatus });
      if (res.success) {
        showToast(`Status atualizado para "${nextStatus}"`, "success");
        const updated = state.expenses.map(i => i.id === id ? { ...i, status: nextStatus } : i);
        state.setExpenses(updated);
      }
    });
  });

  // 13. Editar Despesa
  container.querySelectorAll(".btn-edit-expense").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const expense = state.expenses.find(i => i.id === id);
      if (expense) {
        window.dispatchEvent(new CustomEvent("open_expense_modal", { detail: { expense } }));
      }
    });
  });

  // 14. Exclusão com Suporte a Parcelamento e Recorrência
  container.querySelectorAll(".btn-delete-expense").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      const desc = btn.getAttribute("data-desc");
      const userId = state.currentUser?.uid;
      if (!userId || !id) return;

      const expense = state.expenses.find(i => i.id === id);
      const isParcelada = expense && (expense.tipoLancamento === "parcelada" || expense.idParcelamento);

      if (isParcelada && expense.idParcelamento) {
        // Renderiza modal de confirmação de exclusão de parcelamento
        showDeleteInstallmentModal(userId, expense);
      } else {
        const res = await deleteExpense(userId, id);
        if (res.success) {
          showToast(`Despesa "${desc}" excluída com sucesso.`, "info");
          const updated = state.expenses.filter(i => i.id !== id);
          state.setExpenses(updated);
        } else {
          showToast("Erro ao excluir despesa: " + (res.error || "Tente novamente"), "error");
        }
      }
    });
  });

  // 15. Exportação de CSV Completa
  const btnExportCsv = container.querySelector("#btn-export-csv");
  if (btnExportCsv) {
    btnExportCsv.addEventListener("click", () => {
      const listToExport = state.getFilteredExpenses();
      if (listToExport.length === 0) {
        showToast("Nenhuma despesa para exportar no filtro atual.", "warning");
        return;
      }

      const headers = [
        "Data",
        "Descricao",
        "Valor",
        "Categoria",
        "Status",
        "Forma de Pagamento",
        "Tipo de Lancamento",
        "Parcela Atual",
        "Total Parcelas",
        "Periodicidade",
        "Dia Vencimento",
        "Data Inicio",
        "Data Final",
        "Observacoes"
      ];

      const csvRows = [
        headers.join(";")
      ];

      listToExport.forEach(item => {
        const tipo = getTipoLancamento(item);
        const row = [
          `"${item.date || ''}"`,
          `"${(item.description || '').replace(/"/g, '""')}"`,
          `"${parseFloat(item.amount || 0).toFixed(2).replace('.', ',')}"`,
          `"${item.category || 'Outros'}"`,
          `"${item.status || 'Pendente'}"`,
          `"${item.paymentMethod || 'Pix'}"`,
          `"${tipo}"`,
          `"${item.parcelaAtual || ''}"`,
          `"${item.numeroParcelas || ''}"`,
          `"${item.periodicity || ''}"`,
          `"${item.dueDay || ''}"`,
          `"${item.startDate || ''}"`,
          `"${item.endDate || ''}"`,
          `"${(item.notes || '').replace(/"/g, '""')}"`
        ];
        csvRows.push(row.join(";"));
      });

      const csvString = "\uFEFF" + csvRows.join("\r\n"); // UTF-8 BOM para compatibilidade com Microsoft Excel
      const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `kipsonflow_despesas_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Exportação de ${listToExport.length} despesas concluída!`, "success");
    });
  }

  // 16. Importação de CSV Completa
  const btnImportCsv = container.querySelector("#btn-import-csv");
  const inputImportCsv = container.querySelector("#input-import-csv");
  if (btnImportCsv && inputImportCsv) {
    btnImportCsv.addEventListener("click", () => {
      inputImportCsv.click();
    });

    inputImportCsv.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const text = event.target.result;
          const lines = text.split(/\r\n|\n/).filter(line => line.trim().length > 0);
          if (lines.length <= 1) {
            showToast("Arquivo CSV vazio ou sem dados válidos.", "warning");
            return;
          }

          // Identificar separador (; ou ,)
          const headerLine = lines[0];
          const separator = headerLine.includes(";") ? ";" : ",";
          const rawHeaders = headerLine.split(separator).map(h => h.trim().replace(/^["']|["']$/g, "").toLowerCase());

          const parseIdx = (possibleNames) => {
            return rawHeaders.findIndex(h => possibleNames.some(name => h.includes(name)));
          };

          const idxDate = parseIdx(["data", "date"]);
          const idxDesc = parseIdx(["desc", "descrição", "descricao", "description"]);
          const idxAmount = parseIdx(["valor", "amount", "preco", "preço", "total"]);
          const idxCat = parseIdx(["cat", "categoria", "category"]);
          const idxStatus = parseIdx(["status", "situacao", "situação"]);
          const idxPayment = parseIdx(["forma", "pagamento", "payment"]);
          const idxTipo = parseIdx(["tipo", "tipolancamento", "lançamento"]);
          const idxFixed = parseIdx(["fixa", "recorrente", "fixed"]);
          const idxPeriodicity = parseIdx(["periodicidade", "periodicity", "frequencia"]);
          const idxDueDay = parseIdx(["vencimento", "dia", "dueday"]);
          const idxStart = parseIdx(["inicio", "início", "start"]);
          const idxEnd = parseIdx(["fim", "final", "end"]);
          const idxNotes = parseIdx(["obs", "notas", "notes", "observacao", "observações"]);

          const importedExpenses = [];

          for (let i = 1; i < lines.length; i++) {
            const line = lines[i];
            const regex = new RegExp(`(?:${separator}|^)(?:"([^"]*)"|([^"${separator}]*))`, "g");
            let match;
            const rowValues = [];
            while ((match = regex.exec(line)) !== null) {
              rowValues.push((match[1] !== undefined ? match[1] : match[2] || "").trim());
            }

            if (rowValues.length < 2) continue;

            const dateVal = idxDate !== -1 ? rowValues[idxDate] : "";
            const descVal = idxDesc !== -1 ? rowValues[idxDesc] : "";
            const amountVal = idxAmount !== -1 ? rowValues[idxAmount] : "0";
            const catVal = idxCat !== -1 ? rowValues[idxCat] : "Outros";
            const statusVal = idxStatus !== -1 ? rowValues[idxStatus] : "Pendente";
            const payVal = idxPayment !== -1 ? rowValues[idxPayment] : "Pix";
            const tipoVal = idxTipo !== -1 ? rowValues[idxTipo].toLowerCase() : "";
            const isFixedVal = idxFixed !== -1 ? (rowValues[idxFixed] || "").toLowerCase() : "não";
            const periodicityVal = idxPeriodicity !== -1 ? rowValues[idxPeriodicity] : "Mensal";
            const dueDayVal = idxDueDay !== -1 ? parseInt(rowValues[idxDueDay], 10) : null;
            const startVal = idxStart !== -1 ? rowValues[idxStart] : "";
            const endVal = idxEnd !== -1 ? rowValues[idxEnd] : "";
            const notesVal = idxNotes !== -1 ? rowValues[idxNotes] : "";

            if (!descVal && !amountVal) continue;

            // Formatar data para YYYY-MM-DD
            let formattedDate = dateVal;
            if (dateVal.includes("/")) {
              const dParts = dateVal.split("/");
              if (dParts.length === 3) {
                formattedDate = `${dParts[2]}-${dParts[1].padStart(2, "0")}-${dParts[0].padStart(2, "0")}`;
              }
            } else if (!formattedDate) {
              formattedDate = new Date().toISOString().split("T")[0];
            }

            // Formatar valor
            const cleanAmount = parseFloat(amountVal.replace("R$", "").replace(/\./g, "").replace(",", ".").trim()) || 0;

            const isRecorrente = tipoVal.includes("recorrente") || tipoVal.includes("fixa") || isFixedVal.includes("sim") || isFixedVal.includes("true");

            importedExpenses.push({
              date: formattedDate,
              description: descVal || "Despesa Importada",
              amount: cleanAmount,
              category: catVal || "Outros",
              status: ["Pago", "Pendente", "Agendado"].includes(statusVal) ? statusVal : "Pendente",
              paymentMethod: payVal || "Pix",
              tipoLancamento: isRecorrente ? "recorrente" : (tipoVal.includes("parc") ? "parcelada" : "unica"),
              isFixed: isRecorrente,
              periodicity: isRecorrente ? (periodicityVal || "Mensal") : "",
              dueDay: (!isNaN(dueDayVal) && dueDayVal >= 1 && dueDayVal <= 31) ? dueDayVal : null,
              startDate: startVal || formattedDate,
              endDate: endVal || "",
              notes: notesVal || ""
            });
          }

          if (importedExpenses.length === 0) {
            showToast("Nenhum registro válido pôde ser importado do arquivo CSV.", "warning");
            return;
          }

          const userId = state.currentUser?.uid;
          if (!userId) {
            showToast("Sessão inválida para importação.", "error");
            return;
          }

          showToast(`Importando ${importedExpenses.length} despesas...`, "info");
          const res = await addMultipleExpenses(userId, importedExpenses);
          if (res.success) {
            showToast(`Sucesso! ${res.count || importedExpenses.length} despesas importadas.`, "success");
            if (res.expenses) {
              state.setExpenses([...res.expenses, ...state.expenses]);
            } else {
              state.setExpenses([...importedExpenses, ...state.expenses]);
            }
          } else {
            showToast("Erro ao importar despesas: " + (res.error || "Tente novamente"), "error");
          }

        } catch (err) {
          console.error("Erro ao processar CSV:", err);
          showToast("Erro ao processar o arquivo CSV. Verifique a estrutura do arquivo.", "error");
        } finally {
          inputImportCsv.value = "";
        }
      };

      reader.readAsText(file, "UTF-8");
    });
  }
}

/**
 * Modal de Confirmação para Exclusão de Parcelamento
 */
function showDeleteInstallmentModal(userId, expense) {
  let modalContainer = document.getElementById("modal-delete-installment-container");
  if (!modalContainer) {
    modalContainer = document.createElement("div");
    modalContainer.id = "modal-delete-installment-container";
    document.body.appendChild(modalContainer);
  }

  modalContainer.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in">
      <div class="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400 flex items-center justify-center font-bold shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Excluir Parcela</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">Esta despesa faz parte de um parcelamento</p>
          </div>
        </div>

        <p class="text-sm text-slate-600 dark:text-slate-300">
          Você está excluindo a <strong>Parcela ${expense.parcelaAtual || 1} de ${expense.numeroParcelas || 1}</strong> da compra <strong>"${escapeHtml(expense.description)}"</strong>.
        </p>

        <div class="space-y-2 pt-1">
          <label class="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 cursor-pointer text-xs">
            <input type="radio" name="deleteScope" value="single" checked class="text-rose-600 focus:ring-rose-500" />
            <span class="text-slate-800 dark:text-slate-200 font-medium">Excluir somente esta parcela</span>
          </label>

          <label class="flex items-center gap-2 p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 cursor-pointer text-xs">
            <input type="radio" name="deleteScope" value="all" class="text-rose-600 focus:ring-rose-500" />
            <span class="text-rose-800 dark:text-rose-300 font-medium">Excluir todo o parcelamento (${expense.numeroParcelas || 1} parcelas)</span>
          </label>
        </div>

        <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" id="btn-cancel-del-parc" class="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
            Cancelar
          </button>
          <button type="button" id="btn-confirm-del-parc" class="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-all shadow-sm cursor-pointer">
            Confirmar Exclusão
          </button>
        </div>

      </div>
    </div>
  `;

  const btnCancel = modalContainer.querySelector("#btn-cancel-del-parc");
  const btnConfirm = modalContainer.querySelector("#btn-confirm-del-parc");

  const closeModal = () => {
    modalContainer.innerHTML = "";
  };

  btnCancel.addEventListener("click", closeModal);

  btnConfirm.addEventListener("click", async () => {
    const scope = modalContainer.querySelector("input[name='deleteScope']:checked")?.value || "single";
    btnConfirm.disabled = true;
    btnConfirm.textContent = "Excluindo...";

    try {
      if (scope === "all") {
        const res = await deleteInstallmentSeries(userId, expense.idParcelamento);
        if (res.success) {
          showToast(`Todas as ${res.count || 0} parcelas foram excluídas com sucesso.`, "success");
          const updated = state.expenses.filter(i => i.idParcelamento !== expense.idParcelamento);
          state.setExpenses(updated);
          closeModal();
        } else {
          showToast("Erro ao excluir parcelamento: " + (res.error || "Tente novamente"), "error");
          btnConfirm.disabled = false;
          btnConfirm.textContent = "Confirmar Exclusão";
        }
      } else {
        const res = await deleteExpense(userId, expense.id);
        if (res.success) {
          showToast(`Parcela ${expense.parcelaAtual || 1} excluída com sucesso.`, "success");
          const updated = state.expenses.filter(i => i.id !== expense.id);
          state.setExpenses(updated);
          closeModal();
        } else {
          showToast("Erro ao excluir parcela: " + (res.error || "Tente novamente"), "error");
          btnConfirm.disabled = false;
          btnConfirm.textContent = "Confirmar Exclusão";
        }
      }
    } catch (e) {
      showToast("Erro ao processar exclusão: " + e.message, "error");
      btnConfirm.disabled = false;
      btnConfirm.textContent = "Confirmar Exclusão";
    }
  });
}
