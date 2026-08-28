/**
 * Modal de Cadastro e Edição de Despesa - FinanFlow (Vanilla JS)
 * Suporte completo a: Única, Fixa / Recorrente e Parcelada
 * Inteligência de vínculo com cartões e cálculo automático de vencimento
 */

import { state } from "../state.js";
import { 
  addExpense, 
  updateExpense, 
  updateInstallmentSeries,
  addCategory,
  addPerson
} from "../services/firebase.js";
import { 
  CATEGORIES, 
  STATUS_LIST, 
  PAYMENT_METHODS, 
  PERIODICITIES, 
  getTipoLancamento,
  formatCurrency,
  formatDate,
  getTodayDateString, 
  calculateCardPaymentDueDate,
  calculateInstallmentDate,
  showToast, 
  escapeHtml 
} from "../utils.js";

let modalContainer = null;

export function openExpenseModal(expense = null) {
  renderExpenseModal(expense);
}

export function closeExpenseModal() {
  state.setExpenseModalOpen(false);
  const container = document.getElementById("modal-expense-container");
  if (container) {
    container.innerHTML = "";
  }
  if (modalContainer) {
    modalContainer.innerHTML = "";
  }
}

export function initExpenseModal() {
  modalContainer = document.getElementById("modal-expense-container");
  if (!modalContainer) {
    modalContainer = document.createElement("div");
    modalContainer.id = "modal-expense-container";
    document.body.appendChild(modalContainer);
  }

  window.addEventListener("open_expense_modal", (e) => {
    const expense = e.detail?.expense || null;
    renderExpenseModal(expense);
  });

  window.addEventListener("close_expense_modal", () => {
    closeExpenseModal();
  });
}

function renderExpenseModal(expense) {
  state.setExpenseModalOpen(true);

  const isEditing = Boolean(expense && expense.id);
  const currentTipo = getTipoLancamento(expense);
  const defaultDate = expense ? (expense.date || getTodayDateString()) : getTodayDateString();
  const defaultDesc = expense ? (expense.description || "") : "";
  const defaultAmount = expense ? (expense.amount || "") : "";
  const defaultCategory = expense ? (expense.category || CATEGORIES[0].id) : CATEGORIES[0].id;
  const defaultStatus = expense ? (expense.status || "Pago") : "Pago";
  const defaultPaymentMethod = expense ? (expense.paymentMethod || "Pix") : "Pix";
  
  // Recorrência
  const defaultPeriodicity = expense ? (expense.periodicity || expense.periodicidade || "Mensal") : "Mensal";
  const defaultDueDay = expense && (expense.dueDay || expense.diaVencimento) ? (expense.dueDay || expense.diaVencimento) : "";
  const defaultStartDate = expense && (expense.startDate || expense.dataInicio) ? (expense.startDate || expense.dataInicio) : defaultDate;
  const defaultEndDate = expense && (expense.endDate || expense.dataFinal) ? (expense.endDate || expense.dataFinal) : "";
  const defaultStatusRecorrencia = expense ? (expense.statusRecorrencia || "ativa") : "ativa";

  // Parcelamento
  const defaultNumeroParcelas = expense && expense.numeroParcelas ? expense.numeroParcelas : 2;
  const defaultParcelaAtual = expense && expense.parcelaAtual ? expense.parcelaAtual : 1;
  const defaultValorParcela = expense && expense.valorParcela ? expense.valorParcela : (isEditing ? defaultAmount : "");
  const defaultValorTotal = expense && expense.valorTotal ? expense.valorTotal : (isEditing ? (defaultNumeroParcelas * defaultAmount) : defaultAmount);

  const defaultNotes = expense ? (expense.notes || "") : "";
  const defaultCardId = expense ? (expense.cardId || "") : "";
  const defaultPersonId = expense ? (expense.personId || "me") : "me";
  const defaultReimbursedAmount = expense ? (parseFloat(expense.reimbursedAmount) || 0) : 0;

  modalContainer.innerHTML = `
    <div id="modal-backdrop" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in overflow-y-auto">
      
      <div id="modal-card" class="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-7 overflow-hidden my-4 max-h-[92vh] flex flex-col">
        
        <!-- Botão Fechar -->
        <button type="button" id="btn-close-expense-modal" class="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Fechar">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>

        <!-- Cabeçalho do Modal -->
        <div class="flex items-center gap-3 mb-4 shrink-0">
          <div class="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400 flex items-center justify-center font-bold shrink-0">
            ${isEditing ? `
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
            ` : `
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
            `}
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">
              ${isEditing ? 'Editar Despesa' : 'Cadastrar Nova Despesa'}
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              ${isEditing && currentTipo === 'parcelada' ? `Editando Parcela ${defaultParcelaAtual} de ${defaultNumeroParcelas}` : 'Preencha os dados da movimentação financeira no KipsonFlow'}
            </p>
          </div>
        </div>

        <!-- Formulário com Scroll Interno -->
        <form id="form-expense" class="space-y-4 text-left overflow-y-auto pr-1 flex-1">
          
          <!-- SELETOR: Tipo de Lançamento * -->
          <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
            <label class="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
              Tipo de lançamento <span class="text-rose-500">*</span>
            </label>
            <div class="grid grid-cols-3 gap-1.5 sm:gap-2">
              <label class="flex items-center justify-center gap-1.5 p-2 sm:p-2.5 rounded-lg border cursor-pointer transition-all text-[11px] sm:text-xs font-semibold ${currentTipo === 'unica' ? 'bg-blue-600 text-white border-blue-600 shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'}">
                <input type="radio" name="tipoLancamento" value="unica" class="sr-only" ${currentTipo === 'unica' ? 'checked' : ''} />
                <span>Única</span>
              </label>

              <label class="flex items-center justify-center gap-1.5 p-2 sm:p-2.5 rounded-lg border cursor-pointer transition-all text-[11px] sm:text-xs font-semibold ${currentTipo === 'recorrente' ? 'bg-blue-600 text-white border-blue-600 shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'}">
                <input type="radio" name="tipoLancamento" value="recorrente" class="sr-only" ${currentTipo === 'recorrente' ? 'checked' : ''} />
                <span>Recorrente</span>
              </label>

              <label class="flex items-center justify-center gap-1.5 p-2 sm:p-2.5 rounded-lg border cursor-pointer transition-all text-[11px] sm:text-xs font-semibold ${currentTipo === 'parcelada' ? 'bg-blue-600 text-white border-blue-600 shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'}">
                <input type="radio" name="tipoLancamento" value="parcelada" class="sr-only" ${currentTipo === 'parcelada' ? 'checked' : ''} />
                <span>Parcelada</span>
              </label>
            </div>
          </div>

          <!-- Descrição -->
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Descrição do Gasto <span class="text-rose-500">*</span>
            </label>
            <input 
              type="text" 
              id="exp-desc" 
              required 
              value="${escapeHtml(defaultDesc)}" 
              placeholder="Ex: Supermercado, Aluguel, Academia, Notebook..." 
              class="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" 
            />
          </div>

          <!-- Grid: Valor e Data Base/Compra -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            
            <!-- Valor Total / Valor -->
            <div>
              <label id="lbl-amount" class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ${currentTipo === 'parcelada' ? (isEditing ? 'Valor Desta Parcela (R$)' : 'Valor Total (R$)') : 'Valor (R$)'} <span class="text-rose-500">*</span>
              </label>
              <div class="relative">
                <span class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 text-sm font-semibold">R$</span>
                <input 
                  type="number" 
                  step="0.01" 
                  min="0.01" 
                  id="exp-amount" 
                  required 
                  value="${currentTipo === 'parcelada' && !isEditing && defaultValorTotal ? defaultValorTotal : defaultAmount}" 
                  placeholder="0,00" 
                  class="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" 
                />
              </div>
            </div>

            <!-- Data da Despesa / Data da Compra -->
            <div>
              <label id="lbl-date" class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data do Cadastro / Compra <span class="text-rose-500">*</span>
              </label>
              <input 
                type="date" 
                id="exp-date" 
                required 
                value="${defaultDate}" 
                class="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" 
              />
            </div>

          </div>

          <!-- Grid: Categoria, Status, Forma de Pagamento, Responsável -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            
            <!-- Categoria -->
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Categoria <span class="text-rose-500">*</span>
                </label>
                <button type="button" id="btn-quick-new-cat" class="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer" title="Criar nova categoria personalizada">
                  + Nova
                </button>
              </div>
              <select id="exp-category" required class="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer">
                ${state.getCategories().map(c => `
                  <option value="${c.name || c.id}" ${(c.name === defaultCategory || c.id === defaultCategory) ? 'selected' : ''}>${c.name}</option>
                `).join('')}
              </select>
            </div>

            <!-- Status -->
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status <span class="text-rose-500">*</span>
              </label>
              <select id="exp-status" required class="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all">
                ${STATUS_LIST.map(s => `
                  <option value="${s.id}" ${s.id === defaultStatus ? 'selected' : ''}>${s.name}</option>
                `).join('')}
              </select>
            </div>

            <!-- Forma de Pagamento -->
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Forma de Pagamento <span class="text-rose-500">*</span>
              </label>
              <select id="exp-payment-method" required class="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer">
                ${PAYMENT_METHODS.map(m => `
                  <option value="${m}" ${m === defaultPaymentMethod ? 'selected' : ''}>${m}</option>
                `).join('')}
              </select>
            </div>

            <!-- Responsável (Pessoa / Terceiro) -->
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Responsável <span class="text-rose-500">*</span>
                </label>
                <button type="button" id="btn-quick-new-person" class="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer" title="Cadastrar nova pessoa/rótulo">
                  + Nova
                </button>
              </div>
              <select id="exp-person-id" required class="w-full px-3 py-2.5 rounded-lg border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/40 dark:bg-indigo-950/20 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer">
                ${state.getPersons(true).map(p => `
                  <option value="${p.id}" ${p.id === defaultPersonId ? 'selected' : ''}>
                    ${p.id === 'me' ? 'Eu (Gasto Pessoal)' : p.name}
                  </option>
                `).join('')}
              </select>
            </div>

          </div>

          <!-- BOX DE GASTO DE TERCEIRO (Exibido dinamicamente se Responsável !== 'Eu') -->
          <div id="container-third-party" class="${defaultPersonId !== 'me' ? '' : 'hidden'} p-3.5 rounded-xl border border-indigo-200/90 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-2">
            <div class="flex items-center justify-between">
              <label class="block text-xs font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path>
                </svg>
                <span>Controle de Reembolso / Valor a Receber</span>
              </label>
              <span class="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">Gasto de Terceiro</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Valor Já Reembolsado / Pago pelo Terceiro (R$)
                </label>
                <input 
                  type="number" 
                  step="0.01" 
                  min="0" 
                  id="exp-reimbursed-amount" 
                  value="${defaultReimbursedAmount > 0 ? defaultReimbursedAmount : ''}" 
                  placeholder="0,00 (Deixe em branco se ainda não recebeu)" 
                  class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div class="flex items-center text-xs text-slate-500 dark:text-slate-400 pt-3">
                <span>Você poderá dar baixa e vincular pagamentos PIX diretamente pelo Dashboard Executivo.</span>
              </div>
            </div>
          </div>

          <!-- SELEÇÃO DE CARTÃO VINCULADO (Disponível para qualquer tipo de lançamento) -->
          <div id="container-card-select" class="p-3.5 rounded-xl border border-purple-200/90 dark:border-purple-900/60 bg-purple-50/50 dark:bg-purple-950/20 space-y-2.5">
            <div class="flex items-center justify-between">
              <label class="block text-xs font-bold text-purple-900 dark:text-purple-300 flex items-center gap-1.5">
                <svg class="w-4 h-4 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path>
                </svg>
                <span>Vincular a um Cartão</span>
              </label>
              <span class="text-[11px] text-purple-600 dark:text-purple-400 font-medium">Preenchimento Automático do Vencimento</span>
            </div>

            <div class="flex items-center gap-2">
              <select id="exp-card-id" class="w-full px-3 py-2.5 rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 cursor-pointer">
                <option value="">-- Nenhum Cartão Vinculado --</option>
                ${(state.cards || []).map(c => `
                  <option value="${c.id}" ${(defaultCardId === c.id || (expense && expense.cardName && c.name && expense.cardName.toLowerCase() === c.name.toLowerCase())) ? 'selected' : ''}>
                    ${c.name} (${c.bank || 'Banco'} - Vencimento dia ${c.dueDay || 10})
                  </option>
                `).join('')}
              </select>
            </div>

            <!-- Box Informativo de Ajuste de Vencimento -->
            <div id="card-due-alert" class="hidden p-2.5 rounded-lg text-xs leading-relaxed transition-all"></div>
          </div>

          <!-- SEÇÃO CONDICIONAL: FIXA / RECORRENTE -->
          <div id="section-recorrente" class="${currentTipo === 'recorrente' ? '' : 'hidden'} p-4 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-3">
            <div class="flex items-center justify-between">
              <div>
                <h4 class="text-xs font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <svg class="w-4 h-4 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                  Configurações de Recorrência
                </h4>
                <p class="text-[11px] text-slate-600 dark:text-slate-400">Esta despesa continuará aparecendo nos próximos períodos até ser encerrada</p>
              </div>

              ${isEditing ? `
                <div class="flex items-center gap-1.5">
                  <label class="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Status:</label>
                  <select id="exp-status-recorrencia" class="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                    <option value="ativa" ${defaultStatusRecorrencia === 'ativa' ? 'selected' : ''}>Ativa</option>
                    <option value="pausada" ${defaultStatusRecorrencia === 'pausada' ? 'selected' : ''}>Pausada</option>
                    <option value="encerrada" ${defaultStatusRecorrencia === 'encerrada' ? 'selected' : ''}>Encerrada</option>
                  </select>
                </div>
              ` : ''}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              
              <!-- Periodicidade -->
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Periodicidade <span class="text-rose-500">*</span>
                </label>
                <select id="exp-periodicity" class="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20">
                  ${PERIODICITIES.map(p => `
                    <option value="${p}" ${p === defaultPeriodicity ? 'selected' : ''}>${p}</option>
                  `).join('')}
                </select>
              </div>

              <!-- Dia do Vencimento -->
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dia do Vencimento
                </label>
                <input 
                  type="number" 
                  id="exp-due-day" 
                  min="1" 
                  max="31" 
                  value="${defaultDueDay}" 
                  placeholder="Ex: 10 (1 a 31)" 
                  class="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" 
                />
              </div>

              <!-- Data de Início -->
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data de Início
                </label>
                <input 
                  type="date" 
                  id="exp-start-date" 
                  value="${defaultStartDate}" 
                  class="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" 
                />
              </div>

              <!-- Data Final (Opcional) -->
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data Final (Opcional)
                </label>
                <input 
                  type="date" 
                  id="exp-end-date" 
                  value="${defaultEndDate}" 
                  placeholder="Sem término" 
                  class="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" 
                />
              </div>

            </div>
          </div>

          <!-- SEÇÃO CONDICIONAL: PARCELADA -->
          <div id="section-parcelada" class="${currentTipo === 'parcelada' ? '' : 'hidden'} p-4 rounded-xl border border-purple-200/80 dark:border-purple-900/60 bg-purple-50/40 dark:bg-purple-950/20 space-y-3">
            <div>
              <h4 class="text-xs font-bold text-purple-900 dark:text-purple-300 flex items-center gap-1.5">
                <svg class="w-4 h-4 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                Configurações de Parcelamento
              </h4>
              <p class="text-[11px] text-slate-600 dark:text-slate-400">O KipsonFlow controlará e encerrará automaticamente as parcelas após a última cobrança</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              
              <!-- Número de Parcelas -->
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Número de Parcelas <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="number" 
                  id="exp-num-installments" 
                  min="${isEditing ? 1 : 2}" 
                  max="120" 
                  value="${defaultNumeroParcelas}" 
                  ${isEditing ? 'disabled' : ''} 
                  class="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 disabled:cursor-not-allowed" 
                />
              </div>

              <!-- Primeira Parcela -->
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data da 1ª Parcela <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="date" 
                  id="exp-first-installment-date" 
                  value="${defaultDate}" 
                  ${isEditing ? 'disabled' : ''} 
                  class="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 disabled:cursor-not-allowed" 
                />
              </div>

              <!-- Valor por Parcela (Cálculo Automático) -->
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Valor por Parcela
                </label>
                <div id="display-installment-val" class="w-full px-2.5 py-2 rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 font-bold text-xs flex items-center justify-between">
                  <span>R$ 0,00</span>
                  <span class="text-[10px] font-normal text-slate-400" id="badge-installment-progress">Parcela 1 de 4</span>
                </div>
              </div>

            </div>

            <!-- Resumo das Parcelas -->
            <div id="installment-summary-box" class="p-2.5 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-purple-100 dark:border-purple-900/40 text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <span>Primeira parcela: <strong id="first-parc-summary" class="text-slate-800 dark:text-slate-100">--/--/----</strong></span>
              <span>Última parcela: <strong id="last-parc-summary" class="text-slate-800 dark:text-slate-100">--/--/----</strong></span>
            </div>

            <!-- OPÇÃO DE ESCOPO AO EDITAR PARCELA -->
            ${isEditing && expense.idParcelamento ? `
              <div class="mt-3 p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30">
                <label class="block text-xs font-bold text-amber-900 dark:text-amber-300 mb-1.5">
                  Deseja alterar somente esta parcela ou todas as parcelas futuras?
                </label>
                <div class="flex flex-col sm:flex-row gap-3 text-xs">
                  <label class="flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200">
                    <input type="radio" name="scopeParcela" value="only_this" checked class="text-blue-600 focus:ring-blue-500" />
                    <span>Somente esta parcela (${expense.parcelaAtual}/${expense.numeroParcelas})</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200">
                    <input type="radio" name="scopeParcela" value="this_and_future" class="text-blue-600 focus:ring-blue-500" />
                    <span>Todas as parcelas futuras (${expense.parcelaAtual} até ${expense.numeroParcelas})</span>
                  </label>
                </div>
              </div>
            ` : ''}

          </div>

          <!-- Observações / Notas -->
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Observações (Opcional)
            </label>
            <textarea 
              id="exp-notes" 
              rows="2" 
              placeholder="Ex.: detalhes, fornecedor, número do contrato..." 
              class="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            >${escapeHtml(defaultNotes)}</textarea>
          </div>

          <!-- Botões de Ação -->
          <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
            <button type="button" id="btn-cancel-expense" class="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer">
              Cancelar
            </button>
            <button type="submit" id="btn-save-expense" class="min-h-[42px] px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-xs sm:text-sm font-medium shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer">
              <span id="btn-save-text">${isEditing ? 'Salvar Alterações' : 'Cadastrar Despesa'}</span>
            </button>
          </div>

        </form>

      </div>

    </div>
  `;

  // Elementos do DOM
  const modalBackdrop = modalContainer.querySelector("#modal-backdrop");
  const modalCard = modalContainer.querySelector("#modal-card");
  const btnClose = modalContainer.querySelector("#btn-close-expense-modal");
  const btnCancel = modalContainer.querySelector("#btn-cancel-expense");
  const form = modalContainer.querySelector("#form-expense");
  const radioTipo = modalContainer.querySelectorAll("input[name='tipoLancamento']");
  const sectionRecorrente = modalContainer.querySelector("#section-recorrente");
  const sectionParcelada = modalContainer.querySelector("#section-parcelada");
  const inputAmount = modalContainer.querySelector("#exp-amount");
  const inputDate = modalContainer.querySelector("#exp-date");
  const inputFirstInstallmentDate = modalContainer.querySelector("#exp-first-installment-date");
  const inputNumInstallments = modalContainer.querySelector("#exp-num-installments");
  const displayInstallmentVal = modalContainer.querySelector("#display-installment-val");
  const badgeInstallmentProgress = modalContainer.querySelector("#badge-installment-progress");
  const firstParcSummary = modalContainer.querySelector("#first-parc-summary");
  const lastParcSummary = modalContainer.querySelector("#last-parc-summary");
  const lblAmount = modalContainer.querySelector("#lbl-amount");
  const saveBtn = modalContainer.querySelector("#btn-save-expense");
  const saveBtnText = modalContainer.querySelector("#btn-save-text");
  
  const selectPaymentMethod = modalContainer.querySelector("#exp-payment-method");
  const selectCardId = modalContainer.querySelector("#exp-card-id");
  const selectPersonId = modalContainer.querySelector("#exp-person-id");
  const containerThirdParty = modalContainer.querySelector("#container-third-party");
  const inputReimbursedAmount = modalContainer.querySelector("#exp-reimbursed-amount");
  const cardDueAlert = modalContainer.querySelector("#card-due-alert");
  const inputDueDay = modalContainer.querySelector("#exp-due-day");
  const inputStartDate = modalContainer.querySelector("#exp-start-date");

  // Reatividade de Gasto de Terceiro vs Pessoal
  if (selectPersonId) {
    selectPersonId.addEventListener("change", () => {
      const isThirdParty = selectPersonId.value && selectPersonId.value !== "me";
      if (containerThirdParty) {
        if (isThirdParty) {
          containerThirdParty.classList.remove("hidden");
        } else {
          containerThirdParty.classList.add("hidden");
        }
      }
    });
  }

  // Criação rápida de pessoa / responsável
  const btnQuickNewPerson = modalContainer.querySelector("#btn-quick-new-person");
  if (btnQuickNewPerson) {
    btnQuickNewPerson.addEventListener("click", async () => {
      const name = prompt("Nome da nova pessoa / responsável (ex: João, Maria, Empresa, Amigo):");
      if (!name || !name.trim()) return;
      const cleanName = name.trim();
      const userId = state.currentUser?.uid || "demo_user";
      const res = await addPerson(userId, { name: cleanName });
      if (res.success) {
        showToast(`Pessoa "${cleanName}" adicionada com sucesso!`, "success");
        const updated = [...(state.persons || []), res.person];
        state.setPersons(updated);
        if (selectPersonId) {
          selectPersonId.innerHTML = state.getPersons(true).map(p => `
            <option value="${p.id}" ${p.id === res.person.id ? 'selected' : ''}>
              ${p.id === 'me' ? 'Eu (Gasto Pessoal)' : p.name}
            </option>
          `).join('');
          selectPersonId.value = res.person.id;
          selectPersonId.dispatchEvent(new Event("change"));
        }
      } else {
        showToast("Erro ao adicionar pessoa: " + (res.error || "Tente novamente"), "error");
      }
    });
  }

  // Trava para evitar submissões duplicadas
  let isSubmitting = false;

  const closeModal = () => {
    closeExpenseModal();
    window.removeEventListener("keydown", handleEsc);
  };

  // O modal fecha APENAS ao clicar explicitamente no botão Fechar (X) ou Cancelar
  if (btnClose) btnClose.addEventListener("click", closeModal);
  if (btnCancel) btnCancel.addEventListener("click", closeModal);

  // Bloqueio de propagação para manter a tela aberta com total segurança
  if (modalCard) {
    modalCard.addEventListener("click", (e) => {
      e.stopPropagation();
    });
  }

  // Previne fechamento involuntário por toque/clique de fundo enquanto preenche
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      e.stopPropagation();
    });
  }

  const handleEsc = (e) => {
    if (e.key === "Escape") {
      closeModal();
    }
  };
  window.addEventListener("keydown", handleEsc);

  // Função inteligente para sincronizar datas de acordo com o cartão selecionado
  const syncCardDueDateLogic = () => {
    const cardId = selectCardId?.value || "";
    const activeTipo = modalContainer.querySelector("input[name='tipoLancamento']:checked")?.value || "unica";
    const baseDate = inputDate?.value || getTodayDateString();

    if (!cardId) {
      if (cardDueAlert) {
        cardDueAlert.classList.add("hidden");
        cardDueAlert.innerHTML = "";
      }
      return;
    }

    const card = state.getCardById(cardId);
    if (!card || !card.dueDay) {
      if (cardDueAlert) {
        cardDueAlert.classList.add("hidden");
      }
      return;
    }

    const cardDueDay = parseInt(card.dueDay, 10);
    const parts = baseDate.split("-");
    const baseDay = parts.length === 3 ? parseInt(parts[2], 10) : 1;
    const baseMonth = parts.length === 3 ? parseInt(parts[1], 10) : 1;
    const isPastDueDay = baseDay > cardDueDay;

    const calculatedDueDate = calculateCardPaymentDueDate(baseDate, cardDueDay);
    const formattedCalcDate = formatDate(calculatedDueDate);

    // 1. Aba FIXA / RECORRENTE
    if (activeTipo === "recorrente") {
      if (inputDueDay) {
        inputDueDay.value = cardDueDay;
      }
      if (inputStartDate && !isEditing) {
        inputStartDate.value = calculatedDueDate;
      }

      if (cardDueAlert) {
        cardDueAlert.classList.remove("hidden");
        if (isPastDueDay) {
          cardDueAlert.className = "p-2.5 rounded-lg text-xs leading-relaxed border border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200";
          cardDueAlert.innerHTML = `
            <div class="flex items-start gap-2">
              <span class="text-amber-600 font-bold">ℹ️</span>
              <div>
                <strong>Vencimento no Cartão (${card.name}):</strong> Dia ${cardDueDay}.<br/>
                Como a data do cadastro (<strong>${formatDate(baseDate)}</strong>) é posterior ao vencimento (dia ${cardDueDay}), o 1º pagamento foi programado para a fatura de <strong>${formattedCalcDate}</strong> (mês subsequente).
              </div>
            </div>
          `;
        } else {
          cardDueAlert.className = "p-2.5 rounded-lg text-xs leading-relaxed border border-blue-200 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200";
          cardDueAlert.innerHTML = `
            <div class="flex items-start gap-2">
              <span class="text-blue-600 font-bold">✓</span>
              <div>
                <strong>Cartão Vinculado (${card.name}):</strong> Vencimento no dia <strong>${cardDueDay}</strong> deste mês (${formattedCalcDate}).
              </div>
            </div>
          `;
        }
      }
    } 
    // 2. Aba PARCELADA
    else if (activeTipo === "parcelada") {
      if (inputFirstInstallmentDate && !isEditing) {
        inputFirstInstallmentDate.value = calculatedDueDate;
      }

      if (cardDueAlert) {
        cardDueAlert.classList.remove("hidden");
        if (isPastDueDay) {
          cardDueAlert.className = "p-2.5 rounded-lg text-xs leading-relaxed border border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200";
          cardDueAlert.innerHTML = `
            <div class="flex items-start gap-2">
              <span class="text-amber-600 font-bold">ℹ️</span>
              <div>
                <strong>Fatura do Cartão (${card.name} - Vencimento dia ${cardDueDay}):</strong><br/>
                Compra realizada em ${formatDate(baseDate)}. Como a data é após o vencimento do cartão (dia ${cardDueDay}), a <strong>1ª Parcela</strong> vencerá em <strong>${formattedCalcDate}</strong>.
              </div>
            </div>
          `;
        } else {
          cardDueAlert.className = "p-2.5 rounded-lg text-xs leading-relaxed border border-purple-200 bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200";
          cardDueAlert.innerHTML = `
            <div class="flex items-start gap-2">
              <span class="text-purple-600 font-bold">✓</span>
              <div>
                <strong>Cartão Vinculado (${card.name}):</strong> 1ª Parcela programada para o vencimento de <strong>${formattedCalcDate}</strong>.
              </div>
            </div>
          `;
        }
      }
    } 
    // 3. Aba ÚNICA
    else {
      if (cardDueAlert) {
        cardDueAlert.classList.remove("hidden");
        if (isPastDueDay) {
          cardDueAlert.className = "p-2.5 rounded-lg text-xs leading-relaxed border border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200";
          cardDueAlert.innerHTML = `
            <div class="flex items-start gap-2">
              <span class="text-amber-600 font-bold">ℹ️</span>
              <div>
                <strong>Vencimento da Fatura (${card.name}):</strong> Compra em ${formatDate(baseDate)}. O pagamento ocorrerá na fatura de <strong>${formattedCalcDate}</strong>.
              </div>
            </div>
          `;
        } else {
          cardDueAlert.className = "p-2.5 rounded-lg text-xs leading-relaxed border border-slate-200 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200";
          cardDueAlert.innerHTML = `
            <div class="flex items-start gap-2">
              <span class="text-emerald-600 font-bold">✓</span>
              <div>
                <strong>Cartão ${card.name}:</strong> Fatura com vencimento em <strong>${formattedCalcDate}</strong>.
              </div>
            </div>
          `;
        }
      }
    }

    updateInstallmentCalculations();
  };

  // Sincronização e Cálculo de Parcelas em tempo real
  function updateInstallmentCalculations() {
    const activeTipo = modalContainer.querySelector("input[name='tipoLancamento']:checked")?.value || "unica";
    if (activeTipo !== "parcelada") return;

    const total = parseFloat(inputAmount?.value) || 0;
    const num = parseInt(inputNumInstallments?.value, 10) || 1;
    const perInstallment = num > 0 ? (total / num) : total;

    if (displayInstallmentVal) {
      displayInstallmentVal.firstElementChild.textContent = formatCurrency(perInstallment);
    }
    if (badgeInstallmentProgress) {
      const currentParc = isEditing ? defaultParcelaAtual : 1;
      badgeInstallmentProgress.textContent = `Parcela ${currentParc} de ${num}`;
    }

    const firstDate = inputFirstInstallmentDate?.value || inputDate?.value || getTodayDateString();
    if (firstParcSummary) {
      firstParcSummary.textContent = formatDate(firstDate);
    }
    if (lastParcSummary) {
      const lastDate = calculateInstallmentDate(firstDate, Math.max(0, num - 1));
      lastParcSummary.textContent = formatDate(lastDate);
    }
  }

  // Atualização visual das abas de Tipo de Lançamento
  const handleTipoChange = (tipo) => {
    radioTipo.forEach(radio => {
      const label = radio.closest("label");
      if (radio.value === tipo) {
        radio.checked = true;
        label.className = "flex items-center justify-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all text-xs font-semibold bg-blue-600 text-white border-blue-600 shadow-xs";
      } else {
        radio.checked = false;
        label.className = "flex items-center justify-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400";
      }
    });

    if (tipo === "unica") {
      sectionRecorrente.classList.add("hidden");
      sectionParcelada.classList.add("hidden");
      lblAmount.innerHTML = `Valor (R$) <span class="text-rose-500">*</span>`;
    } else if (tipo === "recorrente") {
      sectionRecorrente.classList.remove("hidden");
      sectionParcelada.classList.add("hidden");
      lblAmount.innerHTML = `Valor da Recorrência (R$) <span class="text-rose-500">*</span>`;
    } else if (tipo === "parcelada") {
      sectionRecorrente.classList.add("hidden");
      sectionParcelada.classList.remove("hidden");
      lblAmount.innerHTML = isEditing ? `Valor Desta Parcela (R$) <span class="text-rose-500">*</span>` : `Valor Total da Compra (R$) <span class="text-rose-500">*</span>`;
    }

    syncCardDueDateLogic();
  };

  radioTipo.forEach(radio => {
    radio.addEventListener("change", (e) => {
      handleTipoChange(e.target.value);
    });
  });

  if (inputAmount) inputAmount.addEventListener("input", updateInstallmentCalculations);
  if (inputNumInstallments) inputNumInstallments.addEventListener("input", updateInstallmentCalculations);
  
  if (inputDate) {
    inputDate.addEventListener("change", () => {
      syncCardDueDateLogic();
    });
  }

  if (inputFirstInstallmentDate) {
    inputFirstInstallmentDate.addEventListener("change", () => {
      updateInstallmentCalculations();
    });
  }

  if (selectCardId) {
    selectCardId.addEventListener("change", () => {
      // Se selecionou um cartão, ajusta automaticamente a forma de pagamento para Cartão se for Pix/Outro
      if (selectCardId.value && selectPaymentMethod) {
        if (!selectPaymentMethod.value.includes("Cartão")) {
          selectPaymentMethod.value = "Cartão de crédito";
        }
      }
      syncCardDueDateLogic();
    });
  }

  if (selectPaymentMethod) {
    selectPaymentMethod.addEventListener("change", (e) => {
      syncCardDueDateLogic();
    });
  }

  // Criação rápida de categoria personalizada
  const btnQuickNewCat = modalContainer.querySelector("#btn-quick-new-cat");
  if (btnQuickNewCat) {
    btnQuickNewCat.addEventListener("click", async () => {
      const newName = prompt("Nome da nova categoria de despesa (ex: Alimentação, Viagens, Estudos, Pet):");
      if (!newName || !newName.trim()) return;
      const cleanName = newName.trim();
      const userId = state.currentUser?.uid || "demo_user";
      const res = await addCategory(userId, { name: cleanName });
      if (res.success) {
        showToast(`Categoria "${cleanName}" criada com sucesso!`, "success");
        const updated = [...(state.categories || []), res.category];
        state.setCategories(updated);
        const selectCat = modalContainer.querySelector("#exp-category");
        if (selectCat) {
          selectCat.innerHTML = state.getCategories().map(c => `
            <option value="${c.name || c.id}" ${(c.name.toLowerCase() === cleanName.toLowerCase() || c.id === res.id) ? 'selected' : ''}>${c.name}</option>
          `).join('');
        }
      } else {
        showToast("Erro ao criar categoria: " + (res.error || "Tente novamente"), "error");
      }
    });
  }

  // Executa o sincronizador inicial
  syncCardDueDateLogic();
  updateInstallmentCalculations();

      // Submissão do Formulário com Proteção Estrita contra Duplicações
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const tStart = performance.now();
      console.log(`[SAVE FLOW][START] Clique no salvar (t=0ms)`);

      if (isSubmitting) return;
      isSubmitting = true;

      const selectedTipo = modalContainer.querySelector("input[name='tipoLancamento']:checked")?.value || "unica";
      const desc = modalContainer.querySelector("#exp-desc")?.value.trim() || "";
      const amountVal = parseFloat(modalContainer.querySelector("#exp-amount")?.value);
      const date = modalContainer.querySelector("#exp-date")?.value || "";
      const category = modalContainer.querySelector("#exp-category")?.value || "Outros";
      const status = modalContainer.querySelector("#exp-status")?.value || "Pendente";
      const paymentMethod = modalContainer.querySelector("#exp-payment-method")?.value || "Pix";
      const notes = modalContainer.querySelector("#exp-notes")?.value.trim() || "";

      // Cartão Vinculado
      const cardId = selectCardId?.value || null;
      let cardName = null;
      let cardBank = null;
      if (cardId) {
        const foundCard = state.getCardById(cardId);
        if (foundCard) {
          cardName = foundCard.name;
          cardBank = foundCard.bank || "Banco";
        }
      }

      // Recorrência
      const periodicity = modalContainer.querySelector("#exp-periodicity")?.value || "Mensal";
      const dueDayRaw = modalContainer.querySelector("#exp-due-day")?.value;
      const dueDay = dueDayRaw ? parseInt(dueDayRaw, 10) : null;
      const startDate = modalContainer.querySelector("#exp-start-date")?.value || date;
      const endDate = modalContainer.querySelector("#exp-end-date")?.value || "";
      const statusRecorrencia = modalContainer.querySelector("#exp-status-recorrencia")?.value || "ativa";

      // Parcelamento
      const numInstallments = parseInt(modalContainer.querySelector("#exp-num-installments")?.value, 10) || 1;
      const firstInstallmentDate = modalContainer.querySelector("#exp-first-installment-date")?.value || date;
      const scopeParcela = modalContainer.querySelector("input[name='scopeParcela']:checked")?.value || "only_this";

      // Responsável / Pessoa e Reembolso
      const personId = selectPersonId?.value || "me";
      const reimbursedAmountVal = parseFloat(inputReimbursedAmount?.value) || 0;

      // 1. Validações de Entrada
      if (!desc || isNaN(amountVal) || amountVal <= 0 || !date) {
        showToast("Por favor, preencha todos os campos obrigatórios corretamente.", "warning");
        isSubmitting = false;
        return;
      }

      if (selectedTipo === "recorrente") {
        if (dueDay !== null && (dueDay < 1 || dueDay > 31)) {
          showToast("O dia do vencimento deve ser um número entre 1 e 31.", "warning");
          isSubmitting = false;
          return;
        }
        if (startDate && endDate && endDate < startDate) {
          showToast("A data final não pode ser anterior à data de início da recorrência.", "warning");
          isSubmitting = false;
          return;
        }
      }

      if (selectedTipo === "parcelada" && !isEditing) {
        if (isNaN(numInstallments) || numInstallments < 2) {
          showToast("Para despesas parceladas, informe no mínimo 2 parcelas.", "warning");
          isSubmitting = false;
          return;
        }
      }

      console.log(`[SAVE FLOW][1] Validação concluída (+${(performance.now() - tStart).toFixed(1)}ms)`);

      const userId = state.currentUser?.uid || "demo_user";

      // 2. Trava e Feedback de Loading
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.classList.add("opacity-70", "cursor-not-allowed");
      }
      if (saveBtnText) {
        saveBtnText.textContent = "Salvando...";
      }

      console.log(`[SAVE FLOW][2] Dados preparados (+${(performance.now() - tStart).toFixed(1)}ms)`);

      try {
        if (isEditing) {
          const targetExpenseId = expense.originalId || expense.id;

          // Edição de Parcela com Escopo Futuro
          if (selectedTipo === "parcelada" && expense.idParcelamento && scopeParcela === "this_and_future") {
            console.log(`[SAVE FLOW][3] Chamada Firestore iniciada (updateInstallmentSeries) (+${(performance.now() - tStart).toFixed(1)}ms)`);
            const res = await updateInstallmentSeries(userId, expense.idParcelamento, expense.parcelaAtual || 1, {
              description: desc,
              category: category,
              paymentMethod: paymentMethod,
              notes: notes,
              amount: amountVal,
              cardId: cardId,
              cardName: cardName,
              cardBank: cardBank,
              personId: personId,
              reimbursedAmount: reimbursedAmountVal
            });
            console.log(`[SAVE FLOW][4] Firestore respondeu (+${(performance.now() - tStart).toFixed(1)}ms)`);

            closeExpenseModal();
            console.log(`[SAVE FLOW][9] Modal fechado (+${(performance.now() - tStart).toFixed(1)}ms)`);

            if (res.success) {
              showToast(`Esta e as parcelas futuras foram atualizadas com sucesso! (${res.count || 0} parcelas)`, "success");
              
              // Atualiza o estado local imediatamente de forma segura
              const updated = state.expenses.map(item => {
                if (item.idParcelamento === expense.idParcelamento && (item.parcelaAtual || 1) >= (expense.parcelaAtual || 1)) {
                  return {
                    ...item,
                    description: desc,
                    category: category,
                    paymentMethod: paymentMethod,
                    notes: notes,
                    amount: amountVal,
                    valorParcela: amountVal,
                    cardId: cardId,
                    cardName: cardName,
                    cardBank: cardBank,
                    personId: personId,
                    reimbursedAmount: reimbursedAmountVal
                  };
                }
                return item;
              });
              state.setExpenses(updated);
              console.log(`[SAVE FLOW][6] Estado atualizado (+${(performance.now() - tStart).toFixed(1)}ms)`);
            } else {
              showToast("Erro ao atualizar parcelas: " + (res.error || "Tente novamente"), "error");
            }
            return;
          }

          // Edição Normal / Recorrente / Parcela Individual
          const updatePayload = {
            description: desc,
            amount: amountVal,
            date: date,
            category: category,
            status: status,
            paymentMethod: paymentMethod,
            cardId: cardId,
            cardName: cardName,
            cardBank: cardBank,
            personId: personId,
            reimbursedAmount: reimbursedAmountVal,
            tipoLancamento: selectedTipo,
            isFixed: selectedTipo === "recorrente",
            periodicity: selectedTipo === "recorrente" ? periodicity : "",
            dueDay: selectedTipo === "recorrente" ? dueDay : null,
            startDate: selectedTipo === "recorrente" ? (startDate || date) : "",
            endDate: selectedTipo === "recorrente" ? endDate : "",
            statusRecorrencia: selectedTipo === "recorrente" ? statusRecorrencia : null,
            notes: notes
          };

          if (selectedTipo === "parcelada") {
            updatePayload.valorParcela = amountVal;
          }

          console.log(`[SAVE FLOW][3] Chamada Firestore iniciada (updateExpense) (+${(performance.now() - tStart).toFixed(1)}ms)`);
          const res = await updateExpense(userId, targetExpenseId, updatePayload);
          console.log(`[SAVE FLOW][4] Firestore respondeu (+${(performance.now() - tStart).toFixed(1)}ms)`);
          
          closeExpenseModal();
          console.log(`[SAVE FLOW][9] Modal fechado (+${(performance.now() - tStart).toFixed(1)}ms)`);

          if (res.success) {
            showToast("Despesa atualizada com sucesso!", "success");
            
            const updatedId = res.id || targetExpenseId;
            const updated = state.expenses.map(item => {
              if (item.id === updatedId || item.id === targetExpenseId || (expense && item.id === expense.id) || (expense && expense.originalId && item.id === expense.originalId)) {
                return { ...item, ...updatePayload, id: item.id };
              }
              return item;
            });
            state.setExpenses(updated);
            console.log(`[SAVE FLOW][6] Estado atualizado (+${(performance.now() - tStart).toFixed(1)}ms)`);
          } else {
            showToast("Erro ao atualizar despesa: " + (res.error || "Tente novamente"), "error");
          }
        } else {
          // Novo Cadastro
          const newExpensePayload = {
            description: desc,
            amount: amountVal,
            date: selectedTipo === "parcelada" ? firstInstallmentDate : (selectedTipo === "recorrente" ? startDate : date),
            category: category,
            status: status,
            paymentMethod: paymentMethod,
            cardId: cardId,
            cardName: cardName,
            cardBank: cardBank,
            personId: personId,
            reimbursedAmount: reimbursedAmountVal,
            tipoLancamento: selectedTipo,
            isFixed: selectedTipo === "recorrente",
            periodicity: selectedTipo === "recorrente" ? periodicity : "",
            dueDay: selectedTipo === "recorrente" ? dueDay : null,
            startDate: selectedTipo === "recorrente" ? startDate : "",
            endDate: selectedTipo === "recorrente" ? endDate : "",
            numeroParcelas: selectedTipo === "parcelada" ? numInstallments : null,
            primeiraParcela: selectedTipo === "parcelada" ? firstInstallmentDate : null,
            notes: notes
          };

          console.log(`[SAVE FLOW][3] Persistência local e sincronização iniciada (addExpense) (+${(performance.now() - tStart).toFixed(1)}ms)`);
          const res = await addExpense(userId, newExpensePayload);
          console.log(`[SAVE FLOW][4] Estado local persistido com ID (+${(performance.now() - tStart).toFixed(1)}ms)`);
          
          closeExpenseModal();
          console.log(`[SAVE FLOW][5] Modal fechado (+${(performance.now() - tStart).toFixed(1)}ms)`);

          if (res.success) {
            if (selectedTipo === "parcelada") {
              showToast(`Despesa parcelada em ${numInstallments}x cadastrada com sucesso! Sincronizando...`, "success");
            } else if (selectedTipo === "recorrente") {
              showToast("Despesa fixa/recorrente cadastrada com sucesso! Sincronizando...", "success");
            } else {
              showToast("Despesa salva com sucesso! Sincronizando...", "success");
            }

            // Atualiza o estado de forma totalmente deduplicada
            if (res.expenses && Array.isArray(res.expenses)) {
              const currentExpenses = state.expenses.filter(e => !res.expenses.some(re => re.id === e.id || (e.idParcelamento && e.idParcelamento === re.idParcelamento && e.parcelaAtual === re.parcelaAtual)));
              state.setExpenses([...res.expenses, ...currentExpenses]);
            } else if (res.expense && res.expense.id) {
              const currentExpenses = state.expenses.filter(e => e.id !== res.expense.id);
              state.setExpenses([res.expense, ...currentExpenses]);
            } else if (res.id) {
              const newObj = { id: res.id, ...newExpensePayload, syncStatus: "pending" };
              const currentExpenses = state.expenses.filter(e => e.id !== res.id);
              state.setExpenses([newObj, ...currentExpenses]);
            }
            console.log(`[SAVE FLOW][6] Estado reativo e interface atualizados (+${(performance.now() - tStart).toFixed(1)}ms)`);
          } else {
            showToast("Erro ao cadastrar despesa: " + (res.error || "Tente novamente"), "error");
          }
        }
      } catch (err) {
        console.error("Erro inesperado ao salvar despesa:", err);
        closeExpenseModal();
        showToast("Ocorreu um erro inesperado ao salvar: " + err.message, "error");
      } finally {
        isSubmitting = false;
        console.log(`[SAVE FLOW][END] Operação concluída (+${(performance.now() - tStart).toFixed(1)}ms)`);
      }
    });
  }
}
