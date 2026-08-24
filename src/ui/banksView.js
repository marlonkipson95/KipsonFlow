/**
 * Tela de Bancos, Contas, Saldos, Extratos e PIX - FinanFlow (Vanilla JS)
 * Tema "Professional Polish"
 * Controle de Contas Financeiras, Extrato Cronológico com Saldo Progressivo,
 * Transferências, Saques, PIX (recebido, avulso, vinculado a despesas e faturas) e Carteira em Dinheiro.
 */

import { state } from "../state.js";
import { 
  addBank, 
  updateBank, 
  deleteBank, 
  addBankTransaction, 
  deleteBankTransaction, 
  transferBetweenBanks, 
  withdrawToCash, 
  executePixPayment, 
  executeCashPayment,
  addInvoicePayment
} from "../services/firebase.js";
import { formatCurrency, formatDate, showToast, escapeHtml, getTipoLancamento } from "../utils.js";
import { showConfirmDialog } from "./confirmModal.js";

let selectedBankTab = "all"; // "all" ou ID do banco selecionado para foco
let statementSearch = "";
let statementType = "all"; // "all" | "INCOME" | "EXPENSE" | "PIX" | "SALARIO" | "TRANSFERENCIA" | "FATURA" | "SAQUE"
let statementPeriod = "current_month"; // "current_month" | "last_month" | "last_30_days" | "current_year" | "custom" | "all"
let statementStartDate = "";
let statementEndDate = "";

let editingBank = null;
let activeModal = null; // "bank_form" | "tx_form" | "transfer_form" | "withdraw_form" | "pix_form" | "cash_form"

export function renderBanksView(container) {
  const user = state.currentUser;
  if (!user) return;

  // Inicializa datas com base no mês atual caso não estejam definidas
  if (!statementStartDate || !statementEndDate) {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const firstDay = new Date(y, m, 1);
    const lastDay = new Date(y, m + 1, 0);
    statementStartDate = firstDay.toISOString().split("T")[0];
    statementEndDate = lastDay.toISOString().split("T")[0];
  }

  const banks = state.getBanks();
  const now = new Date();
  const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const totalAssets = state.getTotalFinancialAssets();
  const totalProjectedAssets = state.getTotalProjectedFinancialAssets(currentYM);
  const allTxs = state.getBankTransactions();
  const upcomingTxs = state.getUpcomingTransactions(selectedBankTab === "all" ? null : selectedBankTab, currentYM);

  // Filtragem de transações para o extrato
  let filteredTxs = state.getBankStatement(selectedBankTab === "all" ? null : selectedBankTab, {
    startDate: statementPeriod === "custom" ? statementStartDate : (statementPeriod === "current_month" ? statementStartDate : ""),
    endDate: statementPeriod === "custom" ? statementEndDate : (statementPeriod === "current_month" ? statementEndDate : ""),
    type: (statementType === "INCOME" || statementType === "EXPENSE") ? statementType : "all",
    search: statementSearch
  });

  // Filtro extra por origem específica quando selecionado
  if (statementType && statementType !== "all" && statementType !== "INCOME" && statementType !== "EXPENSE") {
    filteredTxs = filteredTxs.filter(t => t.origin === statementType);
  }

  // Se período for last_30_days, last_month, etc.
  if (statementPeriod === "last_30_days") {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    const minDate = d.toISOString().split("T")[0];
    filteredTxs = filteredTxs.filter(t => (t.date || "") >= minDate);
  } else if (statementPeriod === "last_month") {
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevYM = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
    filteredTxs = filteredTxs.filter(t => (t.date || "").startsWith(prevYM));
  } else if (statementPeriod === "current_year") {
    const curYear = `${new Date().getFullYear()}`;
    filteredTxs = filteredTxs.filter(t => (t.date || "").startsWith(curYear));
  }

  // Totais do período filtrado
  const periodIncomes = filteredTxs.filter(t => t.type === "INCOME" && t.origin !== "TRANSFERENCIA").reduce((acc, t) => acc + (parseFloat(t.amount) || 0), 0);
  const periodExpenses = filteredTxs.filter(t => t.type === "EXPENSE" && t.origin !== "TRANSFERENCIA").reduce((acc, t) => acc + (parseFloat(t.amount) || 0), 0);

  const selectedBankObj = selectedBankTab !== "all" ? state.getBankById(selectedBankTab) : null;
  const selectedBankBalance = selectedBankObj ? state.getBankBalance(selectedBankObj.id) : totalAssets;
  const selectedBankProjected = selectedBankObj ? state.getBankProjectedBalance(selectedBankObj.id, currentYM) : totalProjectedAssets;

  container.innerHTML = `
    <section class="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl mx-auto w-full">
      
      <!-- Cabeçalho Principal com Botões de Ação Rápida -->
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <span class="p-2 bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"></path></svg>
            </span>
            <span>Bancos, Saldos e Extratos</span>
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Controle seu dinheiro real em contas correntes, poupança, carteira e movimentações PIX
          </p>
        </div>

        <!-- Ações Principais -->
        <div class="flex items-center gap-2 flex-wrap">
          
          <!-- Botão PIX -->
          <button id="btn-open-pix-modal" class="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
            <span>Central PIX</span>
          </button>

          <!-- Botão Transferência -->
          <button id="btn-open-transfer-modal" class="bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path></svg>
            <span>Transferir</span>
          </button>

          <!-- Botão Saque em Dinheiro -->
          <button id="btn-open-withdraw-modal" class="bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
            <span>Saque</span>
          </button>

          <!-- Botão Nova Movimentação Manual -->
          <button id="btn-open-tx-modal" class="bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
            <span>+ Movimentação</span>
          </button>

          <!-- Botão Nova Conta -->
          <button id="btn-open-add-bank" class="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
            <span>+ Nova Conta</span>
          </button>

        </div>
      </div>

      <!-- CARDS DE RESUMO FINANCEIRO (SALDO ATUAL REAL vs SALDO PROJETADO vs ENTRADAS / SAÍDAS) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <!-- Saldo Financeiro Atual / Realizado -->
        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Saldo Atual Realizado</span>
            <span class="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-lg text-xs font-bold">
              🟢 Em Caixa Hoje
            </span>
          </div>
          <p class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2 tracking-tight">
            ${formatCurrency(totalAssets)}
          </p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Dinheiro efetivo disponível agora (sem limite de cartão)
          </p>
        </div>

        <!-- Saldo Financeiro Projetado (Fim do Mês) -->
        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-purple-200 dark:border-purple-900/60 shadow-xs relative overflow-hidden bg-linear-to-br from-white to-purple-50/30 dark:from-slate-900 dark:to-purple-950/20">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">Saldo Projetado (Mês)</span>
            <span class="p-1.5 bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 rounded-lg text-xs font-bold">
              🔮 Previsão Fim do Mês
            </span>
          </div>
          <p class="text-2xl sm:text-3xl font-extrabold text-purple-600 dark:text-purple-400 mt-2 tracking-tight">
            ${formatCurrency(totalProjectedAssets)}
          </p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Saldo Atual + Entradas Previstas - Saídas Futuras
          </p>
        </div>

        <!-- Entradas no Período -->
        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Entradas Efetivadas</span>
            <span class="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-lg">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 11l5-5m0 0l5 5m-5-5v12"></path></svg>
            </span>
          </div>
          <p class="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
            + ${formatCurrency(periodIncomes)}
          </p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Salários, PIX recebidos e depósitos creditados</p>
        </div>

        <!-- Saídas no Período -->
        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Saídas Efetivadas</span>
            <span class="p-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-lg">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 13l-5 5m0 0l-5-5m5 5V6"></path></svg>
            </span>
          </div>
          <p class="text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400 mt-2">
            - ${formatCurrency(periodExpenses)}
          </p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">PIX enviados, despesas debitadas e faturas pagas</p>
        </div>

      </div>

      <!-- SEÇÃO 1: CARDS DE CONTAS FINANCEIRAS & CARTEIRA (COM SALDO ATUAL E PROJETADO) -->
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between">
          <h2 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>Minhas Contas e Carteiras</span>
            <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              ${banks.length}
            </span>
          </h2>
          <button id="btn-add-bank-shortcut" class="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
            <span>Adicionar Conta</span>
          </button>
        </div>

        ${banks.length === 0 ? `
          <div class="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center flex flex-col items-center justify-center">
            <div class="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center mb-3">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"></path></svg>
            </div>
            <h3 class="text-sm font-bold text-slate-800 dark:text-white">Nenhuma conta financeira cadastrada</h3>
            <p class="text-xs text-slate-400 mt-1 max-w-sm">Cadastre suas contas bancárias (Banco do Brasil, Nubank, Itaú, etc.) ou sua Carteira de Dinheiro para acompanhar saldos e extratos.</p>
            <button id="btn-empty-add-bank" class="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer">
              + Cadastrar Primeira Conta
            </button>
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${banks.map(bank => {
              const bBalance = state.getBankBalance(bank.id);
              const bProjected = state.getBankProjectedBalance(bank.id, currentYM);
              const isSelected = selectedBankTab === bank.id;
              const isCash = bank.accountType === "Carteira/Dinheiro" || bank.name.toLowerCase().includes("dinheiro") || bank.name.toLowerCase().includes("carteira");

              return `
                <div class="bg-white dark:bg-slate-900 rounded-2xl border ${isSelected ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200 dark:border-slate-800'} p-5 shadow-xs flex flex-col justify-between transition-all hover:border-slate-300 dark:hover:border-slate-700">
                  
                  <!-- Topo do Card da Conta -->
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-xs" style="background-color: ${bank.color || '#3B82F6'}">
                        ${isCash ? '💵' : (bank.name.charAt(0).toUpperCase())}
                      </div>
                      <div>
                        <h3 class="text-sm font-bold text-slate-900 dark:text-white">${escapeHtml(bank.name)}</h3>
                        <div class="flex items-center gap-1.5 mt-0.5">
                          <span class="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            ${escapeHtml(bank.accountType || 'Conta Corrente')}
                          </span>
                          ${bank.bankName && bank.bankName !== bank.name ? `
                            <span class="text-[11px] text-slate-400 truncate max-w-[100px]">${escapeHtml(bank.bankName)}</span>
                          ` : ''}
                        </div>
                      </div>
                    </div>

                    <!-- Menu de Ações da Conta -->
                    <div class="flex items-center gap-1">
                      <button data-action="edit-bank" data-bank-id="${bank.id}" title="Editar Conta" class="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
                      </button>
                      <button data-action="delete-bank" data-bank-id="${bank.id}" title="Excluir Conta" class="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                      </button>
                    </div>
                  </div>

                  <!-- Agência / Conta se preenchidos -->
                  ${(bank.agency || bank.accountNumber) ? `
                    <div class="text-[11px] text-slate-400 mt-2 flex items-center gap-3">
                      ${bank.agency ? `<span>Agência: <strong class="text-slate-600 dark:text-slate-300">${escapeHtml(bank.agency)}</strong></span>` : ''}
                      ${bank.accountNumber ? `<span>Conta: <strong class="text-slate-600 dark:text-slate-300">${escapeHtml(bank.accountNumber)}</strong></span>` : ''}
                    </div>
                  ` : ''}

                  <!-- Saldo Atual vs Saldo Projetado -->
                  <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
                    <div>
                      <span class="text-[10px] text-slate-500 dark:text-slate-400 block uppercase tracking-wider font-bold">Saldo Atual</span>
                      <p class="text-base font-extrabold ${bBalance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600'}">
                        ${formatCurrency(bBalance)}
                      </p>
                    </div>

                    <div>
                      <span class="text-[10px] text-purple-600 dark:text-purple-400 block uppercase tracking-wider font-bold">Projetado (Mês)</span>
                      <p class="text-base font-extrabold ${bProjected >= 0 ? 'text-purple-600 dark:text-purple-400' : 'text-rose-600'}">
                        ${formatCurrency(bProjected)}
                      </p>
                    </div>
                  </div>

                  <div class="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/60 flex justify-end">
                    <button data-action="filter-bank" data-bank-id="${bank.id}" class="text-xs font-bold ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600'} px-3 py-1.5 rounded-lg transition-all cursor-pointer w-full text-center">
                      ${isSelected ? '✓ Filtrado no Extrato' : 'Ver Extrato da Conta'}
                    </button>
                  </div>

                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>

      <!-- SEÇÃO NOVA: PRÓXIMOS LANÇAMENTOS (PREVISÕES E AGENDAMENTOS FUTUROS) -->
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col gap-3">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <svg class="w-5 h-5 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              <span>Próximos Lançamentos (Previsões e Agendamentos)</span>
              <span class="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                ${upcomingTxs.length}
              </span>
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Lançamentos futuros que impactam o Saldo Projetado, mas ainda não alteraram o Saldo Realizado de hoje
            </p>
          </div>
        </div>

        ${upcomingTxs.length === 0 ? `
          <div class="py-6 text-center text-xs text-slate-400 italic">
            Nenhum lançamento futuro previsto ou agendado para este período.
          </div>
        ` : `
          <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table class="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr class="bg-slate-50 dark:bg-slate-800/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <th class="py-3 px-4">Data Prevista</th>
                  <th class="py-3 px-4">Descrição</th>
                  <th class="py-3 px-4">Conta / Destino</th>
                  <th class="py-3 px-4">Categoria</th>
                  <th class="py-3 px-4">Tipo</th>
                  <th class="py-3 px-4 text-right">Valor</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                ${upcomingTxs.map(item => {
                  const isInc = item.type === "INCOME";
                  return `
                    <tr class="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td class="py-3 px-4 font-semibold text-slate-900 dark:text-white">${formatDate(item.date)}</td>
                      <td class="py-3 px-4">
                        <span class="font-bold text-slate-900 dark:text-white">${escapeHtml(item.description)}</span>
                      </td>
                      <td class="py-3 px-4">
                        <span class="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <span class="w-2 h-2 rounded-full" style="background-color: ${item.bankColor || '#3B82F6'}"></span>
                          ${escapeHtml(item.bankName || "Conta")}
                        </span>
                      </td>
                      <td class="py-3 px-4 text-slate-500 dark:text-slate-400 text-xs">${escapeHtml(item.category || "-")}</td>
                      <td class="py-3 px-4">
                        <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${isInc ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'}">
                          ${isInc ? '🟢 PREVISTO' : '🔴 AGENDADO'}
                        </span>
                      </td>
                      <td class="py-3 px-4 text-right font-extrabold ${isInc ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}">
                        ${isInc ? '+' : '-'} ${formatCurrency(item.amount)}
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>

      <!-- SEÇÃO 2: PAINEL DE EXTRATO BANCÁRIO DETALHADO -->
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col gap-4">
        
        <!-- Header do Extrato com Filtro de Banco Ativo -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Extrato de Movimentações</span>
              ${selectedBankObj ? `
                <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  ${escapeHtml(selectedBankObj.name)}
                </span>
              ` : `
                <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  Todas as Contas
                </span>
              `}
            </h2>
            <p class="text-xs text-slate-400 mt-0.5">
              ${selectedBankObj ? `Saldo atual da conta: ${formatCurrency(selectedBankBalance)}` : `Patrimônio financeiro total: ${formatCurrency(totalAssets)}`}
            </p>
          </div>

          <!-- Seletor de Foco em Conta -->
          <div class="flex items-center gap-2">
            <select id="select-bank-filter" class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-semibold">
              <option value="all" ${selectedBankTab === 'all' ? 'selected' : ''}>Todas as Contas e Carteira</option>
              ${banks.map(b => `
                <option value="${b.id}" ${selectedBankTab === b.id ? 'selected' : ''}>${escapeHtml(b.name)} (${formatCurrency(state.getBankBalance(b.id))})</option>
              `).join('')}
            </select>
          </div>
        </div>

        <!-- Barra de Filtros do Extrato -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          <!-- Busca Textual -->
          <div>
            <label class="block text-[10px] font-bold text-slate-400 mb-1 uppercase">Buscar no Extrato</label>
            <div class="relative">
              <input type="text" id="input-statement-search" value="${escapeHtml(statementSearch)}" placeholder="Descrição, categoria..." class="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
              <svg class="w-4 h-4 text-slate-400 absolute left-2.5 top-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
            </div>
          </div>

          <!-- Filtro por Período -->
          <div>
            <label class="block text-[10px] font-bold text-slate-400 mb-1 uppercase">Período</label>
            <select id="select-statement-period" class="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs">
              <option value="current_month" ${statementPeriod === 'current_month' ? 'selected' : ''}>Mês Atual</option>
              <option value="last_month" ${statementPeriod === 'last_month' ? 'selected' : ''}>Mês Anterior</option>
              <option value="last_30_days" ${statementPeriod === 'last_30_days' ? 'selected' : ''}>Últimos 30 Dias</option>
              <option value="current_year" ${statementPeriod === 'current_year' ? 'selected' : ''}>Ano Vigente</option>
              <option value="all" ${statementPeriod === 'all' ? 'selected' : ''}>Todo o Histórico</option>
              <option value="custom" ${statementPeriod === 'custom' ? 'selected' : ''}>Intervalo Personalizado</option>
            </select>
          </div>

          <!-- Filtro por Tipo de Operação -->
          <div>
            <label class="block text-[10px] font-bold text-slate-400 mb-1 uppercase">Tipo de Operação</label>
            <select id="select-statement-type" class="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
              <option value="all" ${statementType === 'all' ? 'selected' : ''}>Todas as Movimentações</option>
              <option value="INCOME" ${statementType === 'INCOME' ? 'selected' : ''}>🟢 Apenas Entradas (+)</option>
              <option value="EXPENSE" ${statementType === 'EXPENSE' ? 'selected' : ''}>🔴 Apenas Saídas (-)</option>
              <option value="PIX" ${statementType === 'PIX' ? 'selected' : ''}>⚡ Operações PIX</option>
              <option value="SALARIO" ${statementType === 'SALARIO' ? 'selected' : ''}>💼 Salários e Ganhos</option>
              <option value="FATURA" ${statementType === 'FATURA' ? 'selected' : ''}>💳 Pagamento de Fatura</option>
              <option value="TRANSFERENCIA" ${statementType === 'TRANSFERENCIA' ? 'selected' : ''}>🔄 Transferências</option>
              <option value="SAQUE" ${statementType === 'SAQUE' ? 'selected' : ''}>💵 Saques em Dinheiro</option>
            </select>
          </div>

          <!-- Ação Rápida de Limpar Filtros -->
          <div class="flex items-end">
            <button id="btn-clear-statement-filters" class="w-full py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold transition-colors cursor-pointer">
              Limpar Filtros
            </button>
          </div>

        </div>

        <!-- Se intervalo personalizado estiver ativo, mostra campos de data -->
        ${statementPeriod === "custom" ? `
          <div class="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-3">
            <span class="text-xs font-bold text-slate-600 dark:text-slate-300">Intervalo de Datas:</span>
            <div class="flex items-center gap-2">
              <input type="date" id="input-statement-start" value="${statementStartDate}" class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              <span class="text-xs text-slate-400">até</span>
              <input type="date" id="input-statement-end" value="${statementEndDate}" class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              <button id="btn-apply-custom-dates" class="px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-bold cursor-pointer">
                Aplicar
              </button>
            </div>
          </div>
        ` : ''}

        <!-- TABELA DE EXTRATO FINANCEIRO -->
        <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table class="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr class="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold text-[11px] uppercase">
                <th class="py-3 px-3 sm:px-4">Data</th>
                <th class="py-3 px-3 sm:px-4">Descrição</th>
                <th class="py-3 px-3 sm:px-4">Conta / Banco</th>
                <th class="py-3 px-3 sm:px-4 text-right">Entrada</th>
                <th class="py-3 px-3 sm:px-4 text-right">Saída</th>
                <th class="py-3 px-3 sm:px-4 text-right">Saldo Acumulado</th>
                <th class="py-3 px-2 text-center">Ações</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${filteredTxs.length === 0 ? `
                <tr>
                  <td colspan="7" class="py-8 text-center text-slate-400 text-xs">
                    Nenhuma movimentação encontrada para os filtros selecionados.
                  </td>
                </tr>
              ` : filteredTxs.map(t => {
                const b = state.getBankById(t.bankId);
                const bankName = b ? b.name : "Conta";
                const isIncome = t.type === "INCOME";
                const isTransfer = t.origin === "TRANSFERENCIA";
                const isPix = t.origin === "PIX";
                const isSalary = t.origin === "SALARIO";
                const isInvoice = t.origin === "FATURA";
                const isWithdraw = t.origin === "SAQUE";

                return `
                  <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    
                    <!-- Data -->
                    <td class="py-3 px-3 sm:px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap font-medium text-xs">
                      ${formatDate(t.date)}
                    </td>

                    <!-- Descrição & Tag de Origem -->
                    <td class="py-3 px-3 sm:px-4 text-slate-900 dark:text-white font-medium">
                      <div class="flex items-center gap-2">
                        <span class="truncate max-w-[200px] sm:max-w-xs">${escapeHtml(t.description || 'Movimentação')}</span>
                        ${isPix ? `
                          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">PIX</span>
                        ` : isSalary ? `
                          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">Salário</span>
                        ` : isInvoice ? `
                          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800">Fatura Cartão</span>
                        ` : isTransfer ? `
                          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">Transferência</span>
                        ` : isWithdraw ? `
                          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800">Saque</span>
                        ` : ''}
                      </div>
                      ${t.notes ? `<span class="text-[11px] text-slate-400 block mt-0.5 truncate max-w-xs">${escapeHtml(t.notes)}</span>` : ''}
                    </td>

                    <!-- Conta / Banco -->
                    <td class="py-3 px-3 sm:px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap text-xs">
                      <span class="inline-flex items-center gap-1.5">
                        <span class="w-2 h-2 rounded-full" style="background-color: ${b?.color || '#3B82F6'}"></span>
                        <span>${escapeHtml(bankName)}</span>
                      </span>
                    </td>

                    <!-- Entrada -->
                    <td class="py-3 px-3 sm:px-4 text-right font-bold whitespace-nowrap ${isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-700'}">
                      ${isIncome ? `+ ${formatCurrency(t.amount)}` : '—'}
                    </td>

                    <!-- Saída -->
                    <td class="py-3 px-3 sm:px-4 text-right font-bold whitespace-nowrap ${!isIncome ? 'text-rose-600 dark:text-rose-400' : 'text-slate-300 dark:text-slate-700'}">
                      ${!isIncome ? `- ${formatCurrency(t.amount)}` : '—'}
                    </td>

                    <!-- Saldo Progressivo -->
                    <td class="py-3 px-3 sm:px-4 text-right font-extrabold whitespace-nowrap ${t.runningBalance >= 0 ? 'text-slate-800 dark:text-slate-200' : 'text-rose-600'}">
                      ${t.runningBalance !== undefined ? formatCurrency(t.runningBalance) : '—'}
                    </td>

                    <!-- Ação de Excluir -->
                    <td class="py-3 px-2 text-center whitespace-nowrap">
                      <button data-action="delete-tx" data-tx-id="${t.id}" title="Excluir movimentação" class="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                      </button>
                    </td>

                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

      </div>

    </section>

    <!-- ======================================================== -->
    <!-- MODAIS DE INTERAÇÃO (BANCOS, PIX, TRANSFERÊNCIAS, ETC.) -->
    <!-- ======================================================== -->

    <!-- MODAL 1: CADASTRO / EDIÇÃO DE CONTA FINANCEIRA -->
    <div id="modal-bank" class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 hidden">
      <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90vh] overflow-y-auto flex flex-col">
        <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div>
            <h3 id="modal-bank-title" class="text-base font-bold text-slate-900 dark:text-white">Cadastrar Conta Financeira</h3>
            <p class="text-xs text-slate-400">Gerencie contas correntes, digitais, poupança e carteira</p>
          </div>
          <button id="btn-close-bank-modal" class="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <form id="form-bank" class="p-5 space-y-3.5 text-xs sm:text-sm">
          <input type="hidden" id="bank-form-id" value="" />

          <!-- Nome / Apelido -->
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nome / Apelido da Conta *</label>
            <input type="text" id="bank-form-name" required placeholder="Ex: Nubank Principal, BB Corrente, Carteira..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden" />
          </div>

          <!-- Instituição / Banco -->
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Instituição Financeira</label>
            <input type="text" id="bank-form-institution" placeholder="Ex: Banco do Brasil, Nubank, Itaú, Caixa, Carteira..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm" />
          </div>

          <!-- Tipo de Conta -->
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Tipo de Conta *</label>
            <select id="bank-form-type" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold">
              <option value="Conta Corrente">Conta Corrente</option>
              <option value="Conta Poupança">Conta Poupança</option>
              <option value="Conta Salário">Conta Salário</option>
              <option value="Conta Digital">Conta Digital</option>
              <option value="Carteira/Dinheiro">Carteira / Dinheiro em Espécie</option>
              <option value="Outro">Outro</option>
            </select>
          </div>

          <!-- Agência e Conta -->
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Agência</label>
              <input type="text" id="bank-form-agency" placeholder="Ex: 0001" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nº Conta</label>
              <input type="text" id="bank-form-account" placeholder="Ex: 12345-6" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
            </div>
          </div>

          <!-- Saldo Inicial e Cor -->
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Saldo Inicial (R$) *</label>
              <input type="number" id="bank-form-initial-balance" step="0.01" value="0.00" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Cor do Card</label>
              <input type="color" id="bank-form-color" value="#3B82F6" class="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1 cursor-pointer" />
            </div>
          </div>

          <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button type="button" id="btn-cancel-bank-modal" class="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
              Cancelar
            </button>
            <button type="submit" class="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all shadow-xs cursor-pointer active:scale-[0.98]">
              Salvar Conta
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL 2: CENTRAL PIX COMPLETA -->
    <div id="modal-pix" class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 hidden">
      <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] overflow-y-auto flex flex-col">
        <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="text-emerald-500">⚡</span>
              <span>Central PIX</span>
            </h3>
            <p class="text-xs text-slate-400">Envie, receba e liquide despesas ou faturas via PIX</p>
          </div>
          <button id="btn-close-pix-modal" class="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <div class="p-5 space-y-4 text-xs sm:text-sm">
          
          <!-- Sub-abas do Modal PIX -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button id="tab-pix-received" class="py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs">
              Recebido (+)
            </button>
            <button id="tab-pix-expense" class="py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer text-slate-600 dark:text-slate-400 hover:text-slate-900">
              Pagar Despesas
            </button>
            <button id="tab-pix-invoice" class="py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer text-slate-600 dark:text-slate-400 hover:text-slate-900">
              Pagar Fatura
            </button>
            <button id="tab-pix-sent" class="py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer text-slate-600 dark:text-slate-400 hover:text-slate-900">
              PIX Avulso (-)
            </button>
          </div>

          <!-- Container Dinâmico do Formulário PIX -->
          <form id="form-pix-operation" class="space-y-3.5">
            <div id="pix-dynamic-fields"></div>

            <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              <button type="button" id="btn-cancel-pix-modal" class="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
                Cancelar
              </button>
              <button type="submit" id="btn-submit-pix" class="px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all shadow-xs cursor-pointer active:scale-[0.98]">
                Confirmar PIX
              </button>
            </div>
          </form>

        </div>
      </div>
    </div>

    <!-- MODAL 3: TRANSFERÊNCIA ENTRE CONTAS -->
    <div id="modal-transfer" class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 hidden">
      <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90vh] overflow-y-auto flex flex-col">
        <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="text-indigo-500">🔄</span>
              <span>Transferir Entre Contas</span>
            </h3>
            <p class="text-xs text-slate-400">Movimentação interna sem impacto em receitas/despesas</p>
          </div>
          <button id="btn-close-transfer-modal" class="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <form id="form-transfer" class="p-5 space-y-3.5 text-xs sm:text-sm">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Conta de Origem (Debitar) *</label>
            <select id="transfer-source-bank" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
              ${banks.map(b => `<option value="${b.id}">${escapeHtml(b.name)} (Saldo: ${formatCurrency(state.getBankBalance(b.id))})</option>`).join('')}
            </select>
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Conta de Destino (Creditar) *</label>
            <select id="transfer-dest-bank" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
              ${banks.map((b, idx) => `<option value="${b.id}" ${idx === 1 ? 'selected' : ''}>${escapeHtml(b.name)} (Saldo: ${formatCurrency(state.getBankBalance(b.id))})</option>`).join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor (R$) *</label>
              <input type="number" id="transfer-amount" step="0.01" min="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data *</label>
              <input type="date" id="transfer-date" required value="${new Date().toISOString().split("T")[0]}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Descrição / Motivo</label>
            <input type="text" id="transfer-desc" placeholder="Ex: Reserva Poupança, Cobertura Saldo..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
          </div>

          <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button type="button" id="btn-cancel-transfer-modal" class="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
              Cancelar
            </button>
            <button type="submit" class="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-all shadow-xs cursor-pointer active:scale-[0.98]">
              Confirmar Transferência
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL 4: SAQUE EM DINHEIRO (BANCO -> CARTEIRA) -->
    <div id="modal-withdraw" class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 hidden">
      <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90vh] overflow-y-auto flex flex-col">
        <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="text-amber-500">💵</span>
              <span>Saque em Dinheiro</span>
            </h3>
            <p class="text-xs text-slate-400">Transfere dinheiro da conta bancária para sua Carteira</p>
          </div>
          <button id="btn-close-withdraw-modal" class="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <form id="form-withdraw" class="p-5 space-y-3.5 text-xs sm:text-sm">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Banco de Origem (Onde sacou) *</label>
            <select id="withdraw-source-bank" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
              ${banks.filter(b => b.accountType !== "Carteira/Dinheiro").map(b => `<option value="${b.id}">${escapeHtml(b.name)} (Saldo: ${formatCurrency(state.getBankBalance(b.id))})</option>`).join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor Sacado (R$) *</label>
              <input type="number" id="withdraw-amount" step="0.01" min="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data *</label>
              <input type="date" id="withdraw-date" required value="${new Date().toISOString().split("T")[0]}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observações</label>
            <input type="text" id="withdraw-notes" placeholder="Ex: Saque terminal 24h..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
          </div>

          <div class="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-700 dark:text-amber-300">
            ℹ️ O valor será debitado do banco selecionado e creditado automaticamente na sua Carteira (Dinheiro em Espécie). Não gera despesa extra.
          </div>

          <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button type="button" id="btn-cancel-withdraw-modal" class="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
              Cancelar
            </button>
            <button type="submit" class="px-5 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-all shadow-xs cursor-pointer active:scale-[0.98]">
              Registrar Saque
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL 5: NOVA MOVIMENTAÇÃO MANUAL / AJUSTE DE SALDO -->
    <div id="modal-tx" class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 hidden">
      <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90vh] overflow-y-auto flex flex-col">
        <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Adicionar Movimentação Manual</h3>
            <p class="text-xs text-slate-400">Registre entradas ou saídas diretamente na conta</p>
          </div>
          <button id="btn-close-tx-modal" class="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <form id="form-tx" class="p-5 space-y-3.5 text-xs sm:text-sm">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Tipo *</label>
              <select id="tx-type" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs">
                <option value="INCOME">🟢 Entrada (+)</option>
                <option value="EXPENSE">🔴 Saída (-)</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Conta Bancária *</label>
              <select id="tx-bank-id" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
                ${banks.map(b => `<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Descrição *</label>
            <input type="text" id="tx-desc" required placeholder="Ex: Depósito em cheque, Restituição, Pagamento avulso..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor (R$) *</label>
              <input type="number" id="tx-amount" step="0.01" min="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data *</label>
              <input type="date" id="tx-date" required value="${new Date().toISOString().split("T")[0]}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Categoria</label>
            <input type="text" id="tx-category" placeholder="Ex: Geral, Depósito, Ajuste..." value="Geral" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observações</label>
            <input type="text" id="tx-notes" placeholder="Detalhes opcionais..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
          </div>

          <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button type="button" id="btn-cancel-tx-modal" class="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
              Cancelar
            </button>
            <button type="submit" class="px-5 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-lg transition-all shadow-xs cursor-pointer active:scale-[0.98]">
              Salvar Movimentação
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  attachBanksEvents(container);
}

let activePixSubTab = "RECEIVED"; // "RECEIVED" | "EXPENSE" | "INVOICE" | "SENT"

function renderPixFields(container) {
  const banks = state.getBanks();
  const pendingExpenses = (state.expenses || []).filter(e => e.status !== "Pago");
  const activeCards = state.getActiveCards();
  const currentYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

  if (activePixSubTab === "RECEIVED") {
    container.innerHTML = `
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Conta Destino do PIX *</label>
        <select id="pix-bank-id" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
          ${banks.map(b => `<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
        </select>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor do PIX (R$) *</label>
          <input type="number" id="pix-amount" step="0.01" min="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs" />
        </div>
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data *</label>
          <input type="date" id="pix-date" required value="${new Date().toISOString().split("T")[0]}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
        </div>
      </div>

      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Remetente (Quem pagou?)</label>
        <input type="text" id="pix-recipient" placeholder="Ex: João Silva, Cliente X..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
      </div>

      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Descrição</label>
        <input type="text" id="pix-desc" placeholder="Ex: PIX recebido referente a..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
      </div>
      <p class="text-[11px] text-emerald-600 dark:text-emerald-400">ℹ️ O valor entrará diretamente no saldo da conta selecionada. Não cria despesa.</p>
    `;
  } else if (activePixSubTab === "EXPENSE") {
    container.innerHTML = `
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Conta Pagadora (Debitar) *</label>
        <select id="pix-bank-id" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
          ${banks.map(b => `<option value="${b.id}">${escapeHtml(b.name)} (Saldo: ${formatCurrency(state.getBankBalance(b.id))})</option>`).join('')}
        </select>
      </div>

      <div>
        <div class="flex items-center justify-between mb-1">
          <label class="block font-bold text-slate-700 dark:text-slate-300">Selecione as Despesas Pendentes *</label>
          <span id="pix-selected-count" class="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">0 selecionadas (R$ 0,00)</span>
        </div>

        <div class="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50 dark:bg-slate-800/40 p-2 space-y-1">
          ${pendingExpenses.length === 0 ? `
            <p class="text-center py-4 text-slate-400 text-xs">Nenhuma despesa pendente no momento.</p>
          ` : pendingExpenses.map(exp => `
            <label class="flex items-center justify-between p-2 rounded-lg hover:bg-white dark:hover:bg-slate-700/60 transition-colors cursor-pointer text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <input type="checkbox" name="pix-expense-checkbox" value="${exp.id}" data-amount="${exp.amount}" class="w-4 h-4 rounded text-blue-600 border-slate-300 dark:border-slate-600" />
                <div class="truncate">
                  <span class="font-bold text-slate-800 dark:text-slate-200">${escapeHtml(exp.description)}</span>
                  <span class="text-[10px] text-slate-400 block">${formatDate(exp.date)} • ${escapeHtml(exp.category || 'Geral')}</span>
                </div>
              </div>
              <span class="font-extrabold text-rose-600 dark:text-rose-400 whitespace-nowrap ml-2">
                ${formatCurrency(exp.amount)}
              </span>
            </label>
          `).join('')}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor Total PIX (R$) *</label>
          <input type="number" id="pix-amount" step="0.01" min="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs" />
        </div>
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data do Pagamento *</label>
          <input type="date" id="pix-date" required value="${new Date().toISOString().split("T")[0]}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
        </div>
      </div>

      <p class="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
        ℹ️ <strong>Sem duplicidade:</strong> O status das despesas selecionadas será atualizado para "Pago" e a saída será lançada no extrato bancário.
      </p>
    `;

    // Atualização em tempo real do total selecionado
    const checkboxes = container.querySelectorAll("input[name='pix-expense-checkbox']");
    const amountInput = container.querySelector("#pix-amount");
    const countSpan = container.querySelector("#pix-selected-count");

    checkboxes.forEach(cb => {
      cb.addEventListener("change", () => {
        let total = 0;
        let count = 0;
        checkboxes.forEach(c => {
          if (c.checked) {
            total += (parseFloat(c.dataset.amount) || 0);
            count++;
          }
        });
        if (amountInput) amountInput.value = total.toFixed(2);
        if (countSpan) countSpan.textContent = `${count} selecionada${count !== 1 ? 's' : ''} (${formatCurrency(total)})`;
      });
    });

  } else if (activePixSubTab === "INVOICE") {
    container.innerHTML = `
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Selecione o Cartão de Crédito *</label>
        <select id="pix-card-id" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
          ${activeCards.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}
        </select>
      </div>

      <div id="pix-invoice-details-box" class="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700"></div>

      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Conta Bancária Pagadora *</label>
        <select id="pix-bank-id" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
          ${banks.map(b => `<option value="${b.id}">${escapeHtml(b.name)} (Saldo: ${formatCurrency(state.getBankBalance(b.id))})</option>`).join('')}
        </select>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor do Pagamento (R$) *</label>
          <input type="number" id="pix-amount" step="0.01" min="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs" />
        </div>
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data *</label>
          <input type="date" id="pix-date" required value="${new Date().toISOString().split("T")[0]}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
        </div>
      </div>
    `;

    const cardSelect = container.querySelector("#pix-card-id");
    const invoiceBox = container.querySelector("#pix-invoice-details-box");
    const amountInput = container.querySelector("#pix-amount");

    const updateInvoiceInfo = () => {
      const cardId = cardSelect?.value;
      if (!cardId) return;
      const invoice = state.calculateCardInvoice(cardId, currentYM);
      if (invoice) {
        invoiceBox.innerHTML = `
          <div class="flex items-center justify-between text-xs mb-2">
            <span class="font-bold text-slate-700 dark:text-slate-300">Fatura ${currentYM}</span>
            <span class="font-bold ${invoice.status === 'PAGA' ? 'text-emerald-500' : 'text-amber-500'}">${invoice.status}</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-center text-xs">
            <div class="bg-white dark:bg-slate-900 p-1.5 rounded">
              <span class="text-[10px] text-slate-400 block">Total</span>
              <strong class="text-slate-900 dark:text-white">${formatCurrency(invoice.valorTotal)}</strong>
            </div>
            <div class="bg-white dark:bg-slate-900 p-1.5 rounded">
              <span class="text-[10px] text-slate-400 block">Pago</span>
              <strong class="text-emerald-600">${formatCurrency(invoice.valorPago)}</strong>
            </div>
            <div class="bg-white dark:bg-slate-900 p-1.5 rounded">
              <span class="text-[10px] text-slate-400 block">Em Aberto</span>
              <strong class="text-rose-600">${formatCurrency(invoice.valorEmAberto)}</strong>
            </div>
          </div>
          ${invoice.valorEmAberto > 0 ? `
            <button type="button" id="btn-pay-full-invoice" class="mt-2 w-full py-1 bg-blue-600/10 hover:bg-blue-600/20 text-blue-600 dark:text-blue-400 text-xs font-bold rounded-lg transition-colors cursor-pointer">
              Preencher Fatura Completa (${formatCurrency(invoice.valorEmAberto)})
            </button>
          ` : ''}
        `;

        if (amountInput && invoice.valorEmAberto > 0 && !amountInput.value) {
          amountInput.value = invoice.valorEmAberto.toFixed(2);
        }

        const btnFull = invoiceBox.querySelector("#btn-pay-full-invoice");
        if (btnFull) {
          btnFull.addEventListener("click", () => {
            if (amountInput) amountInput.value = invoice.valorEmAberto.toFixed(2);
          });
        }
      }
    };

    if (cardSelect) {
      cardSelect.addEventListener("change", updateInvoiceInfo);
      updateInvoiceInfo();
    }

  } else {
    // PIX Enviado Avulso
    container.innerHTML = `
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Conta Pagadora (Debitar) *</label>
        <select id="pix-bank-id" required class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold">
          ${banks.map(b => `<option value="${b.id}">${escapeHtml(b.name)} (Saldo: ${formatCurrency(state.getBankBalance(b.id))})</option>`).join('')}
        </select>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor do PIX (R$) *</label>
          <input type="number" id="pix-amount" step="0.01" min="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs" />
        </div>
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data *</label>
          <input type="date" id="pix-date" required value="${new Date().toISOString().split("T")[0]}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
        </div>
      </div>

      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Destinatário (Para quem?)</label>
        <input type="text" id="pix-recipient" placeholder="Ex: Maria, Mecânico, Empréstimo..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
      </div>

      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Descrição</label>
        <input type="text" id="pix-desc" placeholder="Ex: Pagamento PIX avulso..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs" />
      </div>
    `;
  }
}

function attachBanksEvents(container) {
  const userId = (state.currentUser && state.currentUser.uid) ? state.currentUser.uid : "demo-user-default";

  // 1. Modais Elements
  const modalBank = container.querySelector("#modal-bank");
  const modalPix = container.querySelector("#modal-pix");
  const modalTransfer = container.querySelector("#modal-transfer");
  const modalWithdraw = container.querySelector("#modal-withdraw");
  const modalTx = container.querySelector("#modal-tx");

  // 2. Abertura dos Modais
  container.querySelector("#btn-open-add-bank")?.addEventListener("click", () => {
    editingBank = null;
    container.querySelector("#bank-form-id").value = "";
    container.querySelector("#bank-form-name").value = "";
    container.querySelector("#bank-form-institution").value = "";
    container.querySelector("#bank-form-type").value = "Conta Corrente";
    container.querySelector("#bank-form-agency").value = "";
    container.querySelector("#bank-form-account").value = "";
    container.querySelector("#bank-form-initial-balance").value = "0.00";
    container.querySelector("#bank-form-color").value = "#3B82F6";
    container.querySelector("#modal-bank-title").textContent = "Cadastrar Conta Financeira";
    modalBank?.classList.remove("hidden");
  });

  container.querySelector("#btn-empty-add-bank")?.addEventListener("click", () => {
    container.querySelector("#btn-open-add-bank")?.click();
  });

  container.querySelector("#btn-add-bank-shortcut")?.addEventListener("click", () => {
    container.querySelector("#btn-open-add-bank")?.click();
  });

  container.querySelector("#btn-open-pix-modal")?.addEventListener("click", () => {
    modalPix?.classList.remove("hidden");
    const fieldsContainer = container.querySelector("#pix-dynamic-fields");
    if (fieldsContainer) renderPixFields(fieldsContainer);
  });

  container.querySelector("#btn-open-transfer-modal")?.addEventListener("click", () => {
    modalTransfer?.classList.remove("hidden");
  });

  container.querySelector("#btn-open-withdraw-modal")?.addEventListener("click", () => {
    modalWithdraw?.classList.remove("hidden");
  });

  container.querySelector("#btn-open-tx-modal")?.addEventListener("click", () => {
    modalTx?.classList.remove("hidden");
  });

  // 3. Fechamento dos Modais
  container.querySelector("#btn-close-bank-modal")?.addEventListener("click", () => modalBank?.classList.add("hidden"));
  container.querySelector("#btn-cancel-bank-modal")?.addEventListener("click", () => modalBank?.classList.add("hidden"));

  container.querySelector("#btn-close-pix-modal")?.addEventListener("click", () => modalPix?.classList.add("hidden"));
  container.querySelector("#btn-cancel-pix-modal")?.addEventListener("click", () => modalPix?.classList.add("hidden"));

  container.querySelector("#btn-close-transfer-modal")?.addEventListener("click", () => modalTransfer?.classList.add("hidden"));
  container.querySelector("#btn-cancel-transfer-modal")?.addEventListener("click", () => modalTransfer?.classList.add("hidden"));

  container.querySelector("#btn-close-withdraw-modal")?.addEventListener("click", () => modalWithdraw?.classList.add("hidden"));
  container.querySelector("#btn-cancel-withdraw-modal")?.addEventListener("click", () => modalWithdraw?.classList.add("hidden"));

  container.querySelector("#btn-close-tx-modal")?.addEventListener("click", () => modalTx?.classList.add("hidden"));
  container.querySelector("#btn-cancel-tx-modal")?.addEventListener("click", () => modalTx?.classList.add("hidden"));

  // 4. Troca de Abas do Modal PIX
  const tabPixReceived = container.querySelector("#tab-pix-received");
  const tabPixExpense = container.querySelector("#tab-pix-expense");
  const tabPixInvoice = container.querySelector("#tab-pix-invoice");
  const tabPixSent = container.querySelector("#tab-pix-sent");
  const fieldsContainer = container.querySelector("#pix-dynamic-fields");

  const updatePixTabsUI = (activeTab) => {
    activePixSubTab = activeTab;
    [tabPixReceived, tabPixExpense, tabPixInvoice, tabPixSent].forEach(t => {
      if (t) {
        t.className = "py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer text-slate-600 dark:text-slate-400 hover:text-slate-900";
      }
    });
    if (activeTab === "RECEIVED" && tabPixReceived) {
      tabPixReceived.className = "py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs";
    } else if (activeTab === "EXPENSE" && tabPixExpense) {
      tabPixExpense.className = "py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs";
    } else if (activeTab === "INVOICE" && tabPixInvoice) {
      tabPixInvoice.className = "py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-xs";
    } else if (activeTab === "SENT" && tabPixSent) {
      tabPixSent.className = "py-1.5 px-2 rounded-lg text-xs font-bold text-center transition-all cursor-pointer bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-xs";
    }
    if (fieldsContainer) renderPixFields(fieldsContainer);
  };

  tabPixReceived?.addEventListener("click", () => updatePixTabsUI("RECEIVED"));
  tabPixExpense?.addEventListener("click", () => updatePixTabsUI("EXPENSE"));
  tabPixInvoice?.addEventListener("click", () => updatePixTabsUI("INVOICE"));
  tabPixSent?.addEventListener("click", () => updatePixTabsUI("SENT"));

  // 5. Submit Formulário de Conta (Adicionar / Editar)
  const formBank = container.querySelector("#form-bank");
  if (formBank) {
    formBank.addEventListener("submit", async (e) => {
      e.preventDefault();
      const bId = container.querySelector("#bank-form-id").value;
      const bankData = {
        name: container.querySelector("#bank-form-name").value.trim(),
        bankName: container.querySelector("#bank-form-institution").value.trim() || container.querySelector("#bank-form-name").value.trim(),
        accountType: container.querySelector("#bank-form-type").value,
        agency: container.querySelector("#bank-form-agency").value.trim(),
        accountNumber: container.querySelector("#bank-form-account").value.trim(),
        initialBalance: parseFloat(container.querySelector("#bank-form-initial-balance").value) || 0,
        color: container.querySelector("#bank-form-color").value
      };

      if (!bankData.name) {
        showToast("O nome da conta é obrigatório.", "warning");
        return;
      }

      try {
        if (bId) {
          await updateBank(userId, bId, bankData);
          showToast("Conta atualizada com sucesso!", "success");
        } else {
          await addBank(userId, bankData);
          showToast("Conta cadastrada com sucesso!", "success");
        }
        modalBank?.classList.add("hidden");
        renderBanksView(container);
      } catch (err) {
        showToast("Erro ao salvar conta: " + err.message, "error");
      }
    });
  }

  // 6. Submit Operação PIX
  const formPix = container.querySelector("#form-pix-operation");
  if (formPix) {
    formPix.addEventListener("submit", async (e) => {
      e.preventDefault();
      const bankId = container.querySelector("#pix-bank-id")?.value;
      const amount = parseFloat(container.querySelector("#pix-amount")?.value) || 0;
      const date = container.querySelector("#pix-date")?.value || new Date().toISOString().split("T")[0];
      const recipientName = container.querySelector("#pix-recipient")?.value || "";
      const description = container.querySelector("#pix-desc")?.value || "";

      if (amount <= 0) {
        showToast("O valor do PIX deve ser maior que zero.", "warning");
        return;
      }
      if (!bankId && activePixSubTab !== "INVOICE") {
        showToast("Selecione a conta bancária.", "warning");
        return;
      }

      try {
        if (activePixSubTab === "RECEIVED") {
          await executePixPayment(userId, {
            pixType: "RECEIVED",
            bankId,
            amount,
            date,
            recipientName,
            description
          });
          showToast("PIX recebido registrado com sucesso!", "success");
        } else if (activePixSubTab === "EXPENSE") {
          const selectedCheckboxes = Array.from(container.querySelectorAll("input[name='pix-expense-checkbox']:checked"));
          const expenseIds = selectedCheckboxes.map(c => c.value);
          if (expenseIds.length === 0) {
            showToast("Selecione pelo menos uma despesa pendente para liquidar via PIX.", "warning");
            return;
          }
          await executePixPayment(userId, {
            pixType: "EXPENSE_LINKED",
            bankId,
            amount,
            date,
            expenseIds,
            description: description || `Pagamento PIX de ${expenseIds.length} despesa(s)`
          });
          showToast(`Pagamento PIX realizado! ${expenseIds.length} despesa(s) liquidada(s).`, "success");
        } else if (activePixSubTab === "INVOICE") {
          const cardId = container.querySelector("#pix-card-id")?.value;
          const currentYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
          const invoice = state.calculateCardInvoice(cardId, currentYM);
          if (!invoice) {
            showToast("Fatura não encontrada.", "error");
            return;
          }
          await executePixPayment(userId, {
            pixType: "INVOICE_LINKED",
            bankId,
            cardId,
            invoiceId: invoice.id,
            amount,
            date,
            description: `Pagamento Fatura ${cardId} por PIX`
          });
          showToast("Pagamento de fatura via PIX registrado com sucesso!", "success");
        } else {
          // PIX Avulso
          await executePixPayment(userId, {
            pixType: "SENT",
            bankId,
            amount,
            date,
            recipientName,
            description
          });
          showToast("PIX enviado registrado com sucesso!", "success");
        }

        modalPix?.classList.add("hidden");
        renderBanksView(container);
      } catch (err) {
        showToast("Erro ao processar PIX: " + err.message, "error");
      }
    });
  }

  // 7. Submit Transferência entre Contas
  const formTransfer = container.querySelector("#form-transfer");
  if (formTransfer) {
    formTransfer.addEventListener("submit", async (e) => {
      e.preventDefault();
      const sourceBankId = container.querySelector("#transfer-source-bank").value;
      const destinationBankId = container.querySelector("#transfer-dest-bank").value;
      const amount = parseFloat(container.querySelector("#transfer-amount").value) || 0;
      const date = container.querySelector("#transfer-date").value;
      const description = container.querySelector("#transfer-desc").value.trim();

      if (sourceBankId === destinationBankId) {
        showToast("A conta de origem e destino devem ser diferentes.", "warning");
        return;
      }
      if (amount <= 0) {
        showToast("O valor da transferência deve ser maior que zero.", "warning");
        return;
      }

      try {
        await transferBetweenBanks(userId, {
          sourceBankId,
          destinationBankId,
          amount,
          date,
          description: description || "Transferência entre contas"
        });
        showToast("Transferência concluída com sucesso!", "success");
        modalTransfer?.classList.add("hidden");
        renderBanksView(container);
      } catch (err) {
        showToast("Erro ao transferir: " + err.message, "error");
      }
    });
  }

  // 8. Submit Saque em Dinheiro
  const formWithdraw = container.querySelector("#form-withdraw");
  if (formWithdraw) {
    formWithdraw.addEventListener("submit", async (e) => {
      e.preventDefault();
      const sourceBankId = container.querySelector("#withdraw-source-bank").value;
      const amount = parseFloat(container.querySelector("#withdraw-amount").value) || 0;
      const date = container.querySelector("#withdraw-date").value;
      const notes = container.querySelector("#withdraw-notes").value.trim();

      if (amount <= 0) {
        showToast("O valor do saque deve ser maior que zero.", "warning");
        return;
      }

      try {
        await withdrawToCash(userId, {
          sourceBankId,
          amount,
          date,
          notes
        });
        showToast("Saque em dinheiro registrado na sua Carteira!", "success");
        modalWithdraw?.classList.add("hidden");
        renderBanksView(container);
      } catch (err) {
        showToast("Erro ao registrar saque: " + err.message, "error");
      }
    });
  }

  // 9. Submit Movimentação Manual
  const formTx = container.querySelector("#form-tx");
  if (formTx) {
    formTx.addEventListener("submit", async (e) => {
      e.preventDefault();
      const type = container.querySelector("#tx-type").value;
      const bankId = container.querySelector("#tx-bank-id").value;
      const description = container.querySelector("#tx-desc").value.trim();
      const amount = parseFloat(container.querySelector("#tx-amount").value) || 0;
      const date = container.querySelector("#tx-date").value;
      const category = container.querySelector("#tx-category").value.trim() || "Geral";
      const notes = container.querySelector("#tx-notes").value.trim();

      if (!description) {
        showToast("A descrição da movimentação é obrigatória.", "warning");
        return;
      }
      if (amount <= 0) {
        showToast("O valor deve ser maior que zero.", "warning");
        return;
      }

      try {
        await addBankTransaction(userId, {
          type,
          bankId,
          description,
          amount,
          date,
          category,
          origin: "MANUAL",
          notes
        });
        showToast("Movimentação registrada com sucesso!", "success");
        modalTx?.classList.add("hidden");
        renderBanksView(container);
      } catch (err) {
        showToast("Erro ao registrar movimentação: " + err.message, "error");
      }
    });
  }

  // 10. Ações em Contas (Editar / Excluir / Filtrar)
  container.querySelectorAll("[data-action='edit-bank']").forEach(btn => {
    btn.addEventListener("click", () => {
      const bankId = btn.dataset.bankId;
      const b = state.getBankById(bankId);
      if (!b) return;

      editingBank = b;
      container.querySelector("#bank-form-id").value = b.id;
      container.querySelector("#bank-form-name").value = b.name;
      container.querySelector("#bank-form-institution").value = b.bankName || b.name;
      container.querySelector("#bank-form-type").value = b.accountType || "Conta Corrente";
      container.querySelector("#bank-form-agency").value = b.agency || "";
      container.querySelector("#bank-form-account").value = b.accountNumber || "";
      container.querySelector("#bank-form-initial-balance").value = b.initialBalance || "0.00";
      container.querySelector("#bank-form-color").value = b.color || "#3B82F6";
      container.querySelector("#modal-bank-title").textContent = "Editar Conta Financeira";
      modalBank?.classList.remove("hidden");
    });
  });

  container.querySelectorAll("[data-action='delete-bank']").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const bankId = btn.dataset.bankId;
      const b = state.getBankById(bankId);
      if (!b) return;

      const txs = (state.bankTransactions || []).filter(t => t.bankId === bankId || t.sourceBankId === bankId || t.destinationBankId === bankId);
      const linkedExpenses = (state.expenses || []).filter(e => e.bankId === bankId || e.sourceBankId === bankId);
      const todayStr = new Date().toISOString().split("T")[0];
      const futureExpenses = linkedExpenses.filter(e => (e.date || e.data) > todayStr && !e.paid && !e.pago);
      const linkedIncomes = (state.incomes || []).filter(i => i.destinationBankId === bankId || i.bankId === bankId);
      const currentBalance = state.getBankBalance ? state.getBankBalance(bankId) : (parseFloat(b.initialBalance) || 0);

      const detailsList = [
        `Nome: ${b.name} (${b.bankName || b.name})`,
        `Tipo de Conta: ${b.accountType || "Conta Corrente"}`,
        `Saldo Atual: R$ ${currentBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      ];

      if (txs.length > 0) {
        detailsList.push(`⚠️ Possui ${txs.length} movimentações financeiras vinculadas. O histórico será preservado com segurança.`);
      }
      if (futureExpenses.length > 0) {
        detailsList.push(`⚠️ Existem ${futureExpenses.length} despesas futuras vinculadas a esta conta.`);
      }
      if (linkedIncomes.length > 0) {
        detailsList.push(`ℹ️ Existem ${linkedIncomes.length} fontes de renda vinculadas a esta conta.`);
      }

      showConfirmDialog({
        title: "Excluir Conta Bancária",
        message: `Deseja realmente excluir o cadastro da conta "${b.name}"?`,
        details: detailsList,
        confirmText: "Excluir Conta",
        cancelText: "Cancelar",
        danger: true,
        onConfirm: async () => {
          const res = await deleteBank(userId, bankId);
          if (res && res.success) {
            showToast(`Conta "${b.name}" excluída com sucesso.`, "info");
            const updated = (state.banks || []).filter(item => item.id !== bankId);
            state.setBanks(updated);
            if (selectedBankTab === bankId) selectedBankTab = "all";
            renderBanksView(container);
          } else {
            showToast(res?.error || "Erro ao excluir conta bancária.", "error");
          }
        }
      });
    });
  });

  container.querySelectorAll("[data-action='filter-bank']").forEach(btn => {
    btn.addEventListener("click", () => {
      const bankId = btn.dataset.bankId;
      selectedBankTab = (selectedBankTab === bankId) ? "all" : bankId;
      renderBanksView(container);
    });
  });

  // 11. Filtros do Extrato
  const selectBankFilter = container.querySelector("#select-bank-filter");
  if (selectBankFilter) {
    selectBankFilter.addEventListener("change", () => {
      selectedBankTab = selectBankFilter.value;
      renderBanksView(container);
    });
  }

  const inputSearch = container.querySelector("#input-statement-search");
  if (inputSearch) {
    inputSearch.addEventListener("input", (e) => {
      statementSearch = e.target.value;
      renderBanksView(container);
    });
  }

  const selectPeriod = container.querySelector("#select-statement-period");
  if (selectPeriod) {
    selectPeriod.addEventListener("change", () => {
      statementPeriod = selectPeriod.value;
      renderBanksView(container);
    });
  }

  const selectType = container.querySelector("#select-statement-type");
  if (selectType) {
    selectType.addEventListener("change", () => {
      statementType = selectType.value;
      renderBanksView(container);
    });
  }

  const btnClearFilters = container.querySelector("#btn-clear-statement-filters");
  if (btnClearFilters) {
    btnClearFilters.addEventListener("click", () => {
      statementSearch = "";
      statementType = "all";
      statementPeriod = "current_month";
      selectedBankTab = "all";
      renderBanksView(container);
    });
  }

  const btnApplyCustom = container.querySelector("#btn-apply-custom-dates");
  if (btnApplyCustom) {
    btnApplyCustom.addEventListener("click", () => {
      statementStartDate = container.querySelector("#input-statement-start")?.value || "";
      statementEndDate = container.querySelector("#input-statement-end")?.value || "";
      renderBanksView(container);
    });
  }

  // 12. Exclusão de Transação
  container.querySelectorAll("[data-action='delete-tx']").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const txId = btn.dataset.txId;
      if (!txId) return;

      showConfirmDialog({
        title: "Excluir Movimentação",
        message: "Deseja realmente remover esta movimentação do extrato financeiro?",
        details: "Esta ação atualizará o extrato contábil correspondente.",
        confirmText: "Excluir Movimentação",
        cancelText: "Cancelar",
        danger: true,
        onConfirm: async () => {
          const res = await deleteBankTransaction(userId, txId);
          if (res && res.success) {
            showToast("Movimentação removida do extrato.", "info");
            const updated = (state.bankTransactions || []).filter(t => t.id !== txId);
            state.setBankTransactions(updated);
            renderBanksView(container);
          } else {
            showToast(res?.error || "Erro ao excluir movimentação.", "error");
          }
        }
      });
    });
  });
}
