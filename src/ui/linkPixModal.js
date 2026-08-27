/**
 * Modal de Vinculação de PIX / Pagamento Recebido a Despesas de Terceiros - FinanFlow (Vanilla JS)
 * Permite liquidar/abater pagamentos recebidos de terceiros com cálculo automático
 * de Quitado, Parcial ou Pendente.
 */

import { state } from "../state.js";
import { linkPixTransferToExpense } from "../services/firebase.js";
import { formatCurrency, showToast, escapeHtml } from "../utils.js";

let linkPixModalContainer = null;

export function closeLinkPixModal() {
  const container = document.getElementById("modal-link-pix-container");
  if (container) {
    container.innerHTML = "";
  }
  if (linkPixModalContainer) {
    linkPixModalContainer.innerHTML = "";
  }
}

export function initLinkPixModal() {
  linkPixModalContainer = document.getElementById("modal-link-pix-container");
  if (!linkPixModalContainer) {
    linkPixModalContainer = document.createElement("div");
    linkPixModalContainer.id = "modal-link-pix-container";
    document.body.appendChild(linkPixModalContainer);
  }

  window.addEventListener("open_link_pix_modal", (e) => {
    const detail = e.detail || {};
    renderLinkPixModal(detail.expenseId, detail.personId);
  });
}

export function openLinkPixModal(expenseId = null, personId = null) {
  renderLinkPixModal(expenseId, personId);
}

export function renderLinkPixModal(initialExpenseId = null, initialPersonId = null) {
  if (!linkPixModalContainer) {
    initLinkPixModal();
  }

  const userId = state.currentUser?.uid || "demo_user";
  const allExpenses = state.expenses || [];
  
  // Despesas de terceiros que ainda não foram totalmente quitadas
  const eligibleExpenses = allExpenses.filter(e => {
    const isThirdParty = (e.personId && e.personId !== "me") || (initialExpenseId && e.id === initialExpenseId);
    if (!isThirdParty) return false;
    const total = parseFloat(e.amount) || 0;
    const reimb = parseFloat(e.reimbursedAmount) || 0;
    const isPending = (total - reimb) > 0.001 || e.id === initialExpenseId;
    return isPending;
  });

  // Transações bancárias do tipo INCOME (entradas / PIX recebidos)
  const bankTxs = (state.bankTransactions || []).filter(t => t.type === "INCOME");

  const selectedExpense = eligibleExpenses.find(e => e.id === initialExpenseId) || eligibleExpenses[0] || null;
  const remainingValue = selectedExpense ? Math.max(0, (parseFloat(selectedExpense.amount) || 0) - (parseFloat(selectedExpense.reimbursedAmount) || 0)) : 0;

  linkPixModalContainer.innerHTML = `
    <div id="link-pix-backdrop" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in overflow-y-auto">
      
      <div id="link-pix-card" class="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 overflow-hidden my-4 max-h-[90vh] flex flex-col">
        
        <!-- Botão Fechar -->
        <button type="button" id="btn-close-link-pix" class="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Fechar">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>

        <!-- Cabeçalho -->
        <div class="flex items-center gap-3 mb-5 shrink-0">
          <div class="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">
              Vincular Pagamento / PIX Recebido
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Registre a quitação ou reembolso de despesas realizadas para terceiros
            </p>
          </div>
        </div>

        ${eligibleExpenses.length === 0 ? `
          <div class="p-8 text-center bg-slate-50 dark:bg-slate-950/50 rounded-xl border border-slate-200 dark:border-slate-800">
            <svg class="w-10 h-10 text-emerald-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <h3 class="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">Nenhuma despesa pendente de reembolso</h3>
            <p class="text-xs text-slate-500">Todas as despesas de terceiros já estão quitadas ou você não possui lançamentos para outras pessoas.</p>
          </div>
        ` : `
          <form id="form-link-pix" class="space-y-4">
            
            <!-- Seleção da Despesa -->
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Despesa do Responsável <span class="text-rose-500">*</span>
              </label>
              <select id="link-expense-select" required class="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100">
                ${eligibleExpenses.map(e => {
                  const person = state.getPersonById(e.personId);
                  const total = parseFloat(e.amount) || 0;
                  const reimb = parseFloat(e.reimbursedAmount) || 0;
                  const pend = Math.max(0, total - reimb);
                  const isSel = selectedExpense && selectedExpense.id === e.id;
                  return `
                    <option value="${e.id}" data-pending="${pend}" ${isSel ? "selected" : ""}>
                      [${person.name}] ${escapeHtml(e.description)} — Pendente: ${formatCurrency(pend)} (Total: ${formatCurrency(total)})
                    </option>
                  `;
                }).join("")}
              </select>
            </div>

            <!-- Informações da Despesa Selecionada -->
            <div id="link-expense-info" class="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-xs space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="text-slate-500">Valor Total da Despesa:</span>
                <span id="info-total-amt" class="font-bold text-slate-800 dark:text-slate-200">${formatCurrency(selectedExpense ? selectedExpense.amount : 0)}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-500">Já Reembolsado:</span>
                <span id="info-reimb-amt" class="font-semibold text-emerald-600 dark:text-emerald-400">${formatCurrency(selectedExpense ? selectedExpense.reimbursedAmount || 0 : 0)}</span>
              </div>
              <div class="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Saldo Pendente a Receber:</span>
                <span id="info-pending-amt" class="font-bold text-rose-600 dark:text-rose-400">${formatCurrency(remainingValue)}</span>
              </div>
            </div>

            <!-- Seleção de Entrada Bancária (Opcional) ou Valor Direto -->
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Origem do Pagamento (PIX / Depósito)
              </label>
              <select id="link-tx-select" class="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 mb-1.5">
                <option value="">-- Pagamento manual / PIX direto em dinheiro --</option>
                ${bankTxs.slice(0, 15).map(t => `
                  <option value="${t.id}" data-amount="${t.amount}">
                    [${t.date}] ${escapeHtml(t.description || "Entrada")} — ${formatCurrency(t.amount)}
                  </option>
                `).join("")}
              </select>
              <p class="text-[11px] text-slate-500">Selecione um PIX recebido nas suas contas bancárias ou digite o valor recebido abaixo.</p>
            </div>

            <!-- Valor Recebido -->
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Valor Recebido (R$) <span class="text-rose-500">*</span>
              </label>
              <div class="relative">
                <span class="absolute left-3 top-2.5 text-xs font-semibold text-slate-400">R$</span>
                <input 
                  type="number" 
                  id="link-amount-input" 
                  step="0.01" 
                  min="0.01" 
                  required
                  value="${remainingValue > 0 ? remainingValue.toFixed(2) : ""}"
                  placeholder="0,00"
                  class="w-full pl-9 pr-3 py-2 text-sm font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-2">
              <button 
                type="button" 
                id="btn-cancel-link-pix" 
                class="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                id="btn-confirm-link-pix" 
                class="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                </svg>
                <span>Confirmar Quitação / PIX</span>
              </button>
            </div>

          </form>
        `}

      </div>
    </div>
  `;

  const backdrop = document.getElementById("link-pix-backdrop");
  const btnClose = document.getElementById("btn-close-link-pix");
  const btnCancel = document.getElementById("btn-cancel-link-pix");
  const form = document.getElementById("form-link-pix");
  const expenseSelect = document.getElementById("link-expense-select");
  const txSelect = document.getElementById("link-tx-select");
  const amountInput = document.getElementById("link-amount-input");
  const infoTotal = document.getElementById("info-total-amt");
  const infoReimb = document.getElementById("info-reimb-amt");
  const infoPending = document.getElementById("info-pending-amt");

  btnClose?.addEventListener("click", closeLinkPixModal);
  btnCancel?.addEventListener("click", closeLinkPixModal);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) closeLinkPixModal();
  });

  // Atualização dinâmica ao selecionar despesa
  expenseSelect?.addEventListener("change", () => {
    const expId = expenseSelect.value;
    const exp = eligibleExpenses.find(e => e.id === expId);
    if (exp) {
      const tot = parseFloat(exp.amount) || 0;
      const reimb = parseFloat(exp.reimbursedAmount) || 0;
      const pend = Math.max(0, tot - reimb);

      if (infoTotal) infoTotal.textContent = formatCurrency(tot);
      if (infoReimb) infoReimb.textContent = formatCurrency(reimb);
      if (infoPending) infoPending.textContent = formatCurrency(pend);
      if (amountInput) amountInput.value = pend > 0 ? pend.toFixed(2) : "";
    }
  });

  // Atualização ao selecionar transação bancária
  txSelect?.addEventListener("change", () => {
    const selOpt = txSelect.options[txSelect.selectedIndex];
    const txAmt = parseFloat(selOpt?.getAttribute("data-amount")) || 0;
    if (txAmt > 0 && amountInput) {
      amountInput.value = txAmt.toFixed(2);
    }
  });

  // Submissão
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const expId = expenseSelect.value;
    const txId = txSelect.value || null;
    const amountVal = parseFloat(amountInput.value) || 0;

    if (!expId || amountVal <= 0) {
      showToast("Informe um valor válido recebido.", "warning");
      return;
    }

    const res = await linkPixTransferToExpense(userId, {
      expenseId: expId,
      bankTransactionId: txId,
      amountReceived: amountVal
    });

    if (res.success) {
      showToast(`Pagamento de ${formatCurrency(amountVal)} vinculado com sucesso!`, "success");
      closeLinkPixModal();
    } else {
      showToast(res.error || "Erro ao vincular pagamento.", "error");
    }
  });
}
