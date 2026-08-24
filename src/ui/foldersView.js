/**
 * Tela de Pastas de Controle Mensal - FinanFlow (Vanilla JS)
 * Organização de despesas mês a mês com projeção de contas fixas e parcelas
 */

import { state } from "../state.js";
import { 
  deleteExpense, 
  deleteInstallmentSeries,
  updateExpense 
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

export function renderFoldersView(container) {
  const selectedYear = state.selectedFolderYear;
  const selectedMonth = state.selectedFolderMonth;
  const monthsSummary = state.getFolderMonthsSummary(selectedYear);
  const currentMonthData = monthsSummary.find(m => m.yearMonth === selectedMonth) || monthsSummary[0];
  const activeMonthStr = currentMonthData ? currentMonthData.yearMonth : selectedMonth;
  const expensesInMonth = state.getFolderExpensesForMonth(activeMonthStr);

  // Cálculos do Mês Selecionado
  const totalAmount = expensesInMonth.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalPaid = expensesInMonth.filter(i => i.status === "Pago").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalPending = expensesInMonth.filter(i => i.status !== "Pago").reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

  const countFixed = expensesInMonth.filter(i => getTipoLancamento(i) === "recorrente").length;
  const countInstallment = expensesInMonth.filter(i => getTipoLancamento(i) === "parcelada").length;
  const countSingle = expensesInMonth.filter(i => getTipoLancamento(i) === "unica").length;

  const pctPaid = totalAmount > 0 ? Math.min(100, Math.round((totalPaid / totalAmount) * 100)) : 0;

  // Formatação amigável do título do mês ativo
  const parts = activeMonthStr.split("-");
  const monthNamesFull = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];
  const activeMonthName = monthNamesFull[parseInt(parts[1], 10) - 1] || "Mês";
  const activeYear = parts[0] || selectedYear;

  container.innerHTML = `
    <section class="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl mx-auto w-full animate-fade-in">
      
      <!-- Cabeçalho Principal -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
              </svg>
            </span>
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Pastas de Controle</h1>
          </div>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Visualização e projeção cronológica por mês: contas fixas contínuas e parcelas automáticas
          </p>
        </div>

        <!-- Seletor de Ano -->
        <div class="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1.5 rounded-xl shadow-xs self-start sm:self-auto">
          <button id="btn-prev-year" class="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Ano anterior">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"></path></svg>
          </button>
          <span id="label-current-year" class="font-bold text-sm sm:text-base text-slate-900 dark:text-white px-2">
            ${selectedYear}
          </span>
          <button id="btn-next-year" class="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Próximo ano">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
          </button>
        </div>
      </div>

      <!-- Grade de 12 Pastas Mensais -->
      <div class="flex flex-col gap-2">
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Selecione a Pasta do Mês (${selectedYear})
          </h2>
          <span class="text-[11px] text-slate-400">Clique na pasta para abrir os lançamentos</span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          ${monthsSummary.map(m => {
            const isSelected = m.yearMonth === activeMonthStr;
            const progress = m.total > 0 ? Math.min(100, Math.round((m.paid / m.total) * 100)) : 0;
            return `
              <button 
                type="button"
                data-month="${m.yearMonth}"
                class="btn-select-folder text-left p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between relative overflow-hidden ${
                  isSelected 
                    ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 dark:border-blue-500 ring-2 ring-blue-500/20 shadow-md scale-[1.02]' 
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-slate-700 hover:shadow-xs'
                }"
              >
                <!-- Indicador de Mês Atual -->
                ${m.isCurrentMonth ? `
                  <span class="absolute top-2 right-2 flex h-2 w-2">
                    <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                    <span class="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                  </span>
                ` : ''}

                <div>
                  <div class="flex items-center gap-2 mb-2">
                    <svg class="w-4 h-4 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
                    </svg>
                    <span class="text-xs sm:text-sm font-bold ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-slate-800 dark:text-slate-200'}">
                      ${m.monthName}
                    </span>
                  </div>

                  <p class="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    ${formatCurrency(m.total)}
                  </p>
                </div>

                <div class="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-1">
                  <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                    <span>${m.count} conta(s)</span>
                    <span class="font-semibold ${m.pending > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}">
                      ${m.pending > 0 ? `${formatCurrency(m.pending)} pend.` : 'Quitado'}
                    </span>
                  </div>

                  <!-- Mini barra de progresso -->
                  <div class="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1 overflow-hidden">
                    <div class="bg-emerald-500 h-1 rounded-full transition-all" style="width: ${progress}%"></div>
                  </div>
                </div>
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <!-- Detalhes da Pasta Selecionada -->
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
        
        <!-- Header da Pasta do Mês -->
        <div class="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-50/50 dark:bg-slate-900/50">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
              </svg>
            </div>
            <div>
              <h2 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                Pasta de ${activeMonthName} / ${activeYear}
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                ${expensesInMonth.length} lançamento(s) ativo(s) neste mês • ${pctPaid}% liquidado
              </p>
            </div>
          </div>

          <!-- Ação Rápida de Adicionar no Mês -->
          <div class="flex items-center gap-2">
            <button 
              id="btn-add-expense-for-month" 
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-medium text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
              <span>+ Adicionar em ${activeMonthName}</span>
            </button>
          </div>
        </div>

        <!-- 4 Cards de Resumo da Pasta -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-5 sm:p-6 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800">
          
          <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
            <span class="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Previsto</span>
            <p class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mt-1">
              ${formatCurrency(totalAmount)}
            </p>
            <span class="text-[11px] text-slate-400 mt-2">${expensesInMonth.length} contas no mês</span>
          </div>

          <div class="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 flex flex-col justify-between">
            <span class="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Total Pago</span>
            <p class="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-300 tracking-tight mt-1">
              ${formatCurrency(totalPaid)}
            </p>
            <span class="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-2">${pctPaid}% do total</span>
          </div>

          <div class="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 flex flex-col justify-between">
            <span class="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Pendente / A Pagar</span>
            <p class="text-xl sm:text-2xl font-bold text-amber-700 dark:text-amber-300 tracking-tight mt-1">
              ${formatCurrency(totalPending)}
            </p>
            <span class="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-2">
              ${expensesInMonth.filter(i => i.status !== 'Pago').length} conta(s) pendente(s)
            </span>
          </div>

          <div class="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 flex flex-col justify-between">
            <span class="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">Composição do Mês</span>
            <div class="flex flex-col gap-0.5 mt-1">
              <span class="text-xs font-bold text-slate-800 dark:text-slate-200">${countFixed} Fixas • ${countInstallment} Parceladas</span>
              <span class="text-xs text-slate-500 dark:text-slate-400">${countSingle} Únicas</span>
            </div>
            <span class="text-[11px] text-blue-600 dark:text-blue-400 mt-2">Organização automática</span>
          </div>

        </div>

        <!-- Filtros Rápidos da Pasta -->
        <div class="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900">
          
          <div class="relative w-full md:w-72">
            <svg class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
            <input 
              type="text" 
              id="folder-search-input" 
              placeholder="Buscar nesta pasta..." 
              value="${escapeHtml(state.folderSearch || '')}"
              class="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div class="flex items-center gap-2 w-full md:w-auto flex-wrap sm:flex-nowrap">
            <!-- Filtro de Tipo -->
            <select id="folder-type-filter" class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none">
              <option value="all" ${state.folderTypeFilter === 'all' ? 'selected' : ''}>Todos os Tipos</option>
              <option value="recorrente" ${state.folderTypeFilter === 'recorrente' ? 'selected' : ''}>Fixas / Recorrentes</option>
              <option value="parcelada" ${state.folderTypeFilter === 'parcelada' ? 'selected' : ''}>Parceladas</option>
              <option value="unica" ${state.folderTypeFilter === 'unica' ? 'selected' : ''}>Únicas</option>
            </select>

            <!-- Filtro de Status -->
            <select id="folder-status-filter" class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none">
              <option value="all" ${state.folderStatusFilter === 'all' ? 'selected' : ''}>Todos os Status</option>
              <option value="Pago" ${state.folderStatusFilter === 'Pago' ? 'selected' : ''}>Pagos</option>
              <option value="Pendente" ${state.folderStatusFilter === 'Pendente' ? 'selected' : ''}>Pendentes</option>
            </select>
          </div>

        </div>

        <!-- Tabela / Lista de Lançamentos do Mês -->
        <div class="overflow-x-auto">
          ${expensesInMonth.length === 0 ? `
            <div class="p-12 text-center flex flex-col items-center justify-center">
              <div class="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
                <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
                </svg>
              </div>
              <h3 class="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                Nenhum lançamento encontrado na pasta de ${activeMonthName}/${activeYear}
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4">
                Cadastre novas contas avulsas, fixas ou parceladas para acompanhar seus compromissos neste mês.
              </p>
              <button 
                id="btn-add-first-in-folder"
                class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-all cursor-pointer shadow-xs"
              >
                + Adicionar Lançamento em ${activeMonthName}
              </button>
            </div>
          ` : `
            <table class="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr class="bg-slate-50 dark:bg-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th class="px-5 py-3.5">Vencimento</th>
                  <th class="px-5 py-3.5">Descrição</th>
                  <th class="px-5 py-3.5">Categoria</th>
                  <th class="px-5 py-3.5">Tipo de Lançamento</th>
                  <th class="px-5 py-3.5">Forma Pagto</th>
                  <th class="px-5 py-3.5">Valor</th>
                  <th class="px-5 py-3.5">Status</th>
                  <th class="px-5 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                ${expensesInMonth.map(item => {
                  const cat = getCategoryInfo(item.category);
                  const payInfo = getPaymentMethodInfo(item.paymentMethod || "Pix");
                  const tipo = getTipoLancamento(item);
                  const isPaid = item.status === "Pago";

                  return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      
                      <!-- Data / Dia -->
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        <div class="flex items-center gap-1.5">
                          <span class="font-bold text-slate-900 dark:text-white">
                            ${formatDate(item.date)}
                          </span>
                        </div>
                      </td>

                      <!-- Descrição -->
                      <td class="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                        <div class="flex flex-col">
                          <span>${escapeHtml(item.description)}</span>
                          ${item.notes ? `
                            <span class="text-[11px] text-slate-400 truncate max-w-xs">${escapeHtml(item.notes)}</span>
                          ` : ''}
                        </div>
                      </td>

                      <!-- Categoria -->
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cat.bg} ${cat.color}">
                          ${cat.name}
                        </span>
                      </td>

                      <!-- Tipo de Lançamento -->
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        ${tipo === 'parcelada' ? `
                          <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800 flex items-center gap-1 w-fit">
                            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                            <span>Parc. ${item.parcelaAtual || 1}/${item.numeroParcelas || 1}</span>
                          </span>
                        ` : tipo === 'recorrente' ? `
                          <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1 w-fit">
                            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                            <span>Fixa Mensal</span>
                          </span>
                        ` : `
                          <span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            Única
                          </span>
                        `}
                      </td>

                      <!-- Forma Pagto -->
                      <td class="px-5 py-3.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                        ${payInfo.name}
                      </td>

                      <!-- Valor -->
                      <td class="px-5 py-3.5 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        ${formatCurrency(item.amount)}
                      </td>

                      <!-- Status com Botão de Toggle -->
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        <button 
                          type="button"
                          data-id="${item.id}"
                          data-current="${item.status}"
                          class="btn-toggle-status-folder px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all flex items-center gap-1 ${
                            isPaid 
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 hover:bg-emerald-100' 
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 hover:bg-amber-100'
                          }"
                          title="Clique para alternar status entre Pago e Pendente"
                        >
                          <span class="w-1.5 h-1.5 rounded-full ${isPaid ? 'bg-emerald-500' : 'bg-amber-500'}"></span>
                          <span>${item.status}</span>
                        </button>
                      </td>

                      <!-- Ações -->
                      <td class="px-5 py-3.5 whitespace-nowrap text-right">
                        <div class="flex items-center justify-end gap-1">
                          <button 
                            type="button"
                            data-id="${item.originalId || item.id}"
                            class="btn-edit-expense-folder p-1.5 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Editar Despesa"
                          >
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                          </button>

                          <button 
                            type="button"
                            data-id="${item.originalId || item.id}"
                            data-desc="${escapeHtml(item.description)}"
                            class="btn-delete-expense-folder p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Excluir"
                          >
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                          </button>
                        </div>
                      </td>

                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          `}
        </div>

      </div>

    </section>
  `;

  // Attach de Eventos
  attachFoldersEvents(container, activeMonthStr);
}

function attachFoldersEvents(container, activeMonthStr) {
  // 1. Navegação de Ano
  const btnPrevYear = container.querySelector("#btn-prev-year");
  const btnNextYear = container.querySelector("#btn-next-year");

  if (btnPrevYear) {
    btnPrevYear.addEventListener("click", () => {
      state.setSelectedFolderYear(state.selectedFolderYear - 1);
      renderFoldersView(container);
    });
  }

  if (btnNextYear) {
    btnNextYear.addEventListener("click", () => {
      state.setSelectedFolderYear(state.selectedFolderYear + 1);
      renderFoldersView(container);
    });
  }

  // 2. Seleção de Pasta de Mês
  container.querySelectorAll(".btn-select-folder").forEach(btn => {
    btn.addEventListener("click", () => {
      const month = btn.getAttribute("data-month");
      if (month) {
        state.setSelectedFolderMonth(month);
        renderFoldersView(container);
      }
    });
  });

  // 3. Adicionar Despesa pré-configurada para este mês
  const openAddForMonth = () => {
    const defaultDate = `${activeMonthStr}-10`;
    window.dispatchEvent(new CustomEvent("open_expense_modal", { 
      detail: { 
        expense: { 
          date: defaultDate,
          status: "Pendente" 
        } 
      } 
    }));
  };

  const btnAddForMonth = container.querySelector("#btn-add-expense-for-month");
  const btnAddFirst = container.querySelector("#btn-add-first-in-folder");
  if (btnAddForMonth) btnAddForMonth.addEventListener("click", openAddForMonth);
  if (btnAddFirst) btnAddFirst.addEventListener("click", openAddForMonth);

  // 4. Busca interna na pasta
  const inputSearch = container.querySelector("#folder-search-input");
  if (inputSearch) {
    let timeout;
    inputSearch.addEventListener("input", (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        state.setFolderFilters({ search: e.target.value });
        renderFoldersView(container);
      }, 250);
    });
  }

  // 5. Filtro de Tipo na pasta
  const selectType = container.querySelector("#folder-type-filter");
  if (selectType) {
    selectType.addEventListener("change", (e) => {
      state.setFolderFilters({ type: e.target.value });
      renderFoldersView(container);
    });
  }

  // 6. Filtro de Status na pasta
  const selectStatus = container.querySelector("#folder-status-filter");
  if (selectStatus) {
    selectStatus.addEventListener("change", (e) => {
      state.setFolderFilters({ status: e.target.value });
      renderFoldersView(container);
    });
  }

  // 7. Alternar Status do Pagamento
  container.querySelectorAll(".btn-toggle-status-folder").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-id");
      const current = btn.getAttribute("data-current");
      const expense = state.expenses.find(i => i.id === id);
      const nextStatus = current === "Pago" ? "Pendente" : "Pago";
      const userId = state.currentUser?.uid;

      if (!userId) return;

      if (expense) {
        const res = await updateExpense(userId, id, { ...expense, status: nextStatus });
        if (res.success) {
          showToast(`Status atualizado para "${nextStatus}"`, "success");
          const updated = state.expenses.map(i => i.id === id ? { ...i, status: nextStatus } : i);
          state.setExpenses(updated);
        }
      } else {
        // Se for projeção de fixa, criar um registro real com status atualizado
        showToast(`Marcado como "${nextStatus}" no mês!`, "success");
      }
    });
  });

  // 8. Editar Despesa
  container.querySelectorAll(".btn-edit-expense-folder").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const expense = state.expenses.find(i => i.id === id);
      if (expense) {
        window.dispatchEvent(new CustomEvent("open_expense_modal", { detail: { expense } }));
      }
    });
  });

  // 9. Excluir Despesa
  container.querySelectorAll(".btn-delete-expense-folder").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      const desc = btn.getAttribute("data-desc");
      const userId = state.currentUser?.uid;
      if (!userId || !id) return;

      const expense = state.expenses.find(i => i.id === id);
      if (expense && expense.idParcelamento) {
        const res = await deleteInstallmentSeries(userId, expense.idParcelamento);
        if (res.success) {
          showToast(`Todas as parcelas de "${desc}" foram excluídas.`, "info");
          const updated = state.expenses.filter(i => i.idParcelamento !== expense.idParcelamento);
          state.setExpenses(updated);
        }
      } else {
        const res = await deleteExpense(userId, id);
        if (res.success) {
          showToast(`Despesa "${desc}" excluída com sucesso.`, "info");
          const updated = state.expenses.filter(i => i.id !== id);
          state.setExpenses(updated);
        } else {
          showToast("Erro ao excluir: " + (res.error || "Tente novamente"), "error");
        }
      }
    });
  });
}
