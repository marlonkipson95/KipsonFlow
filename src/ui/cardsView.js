/**
 * Tela de Gestão de Cartões ("Meus Cartões") - FinanFlow (Vanilla JS)
 * Gestão de Cartões de Crédito/Débito, Limites, Faturas e Pagamentos Parciais/Totais
 */

import { state } from "../state.js";
import { 
  addCard, 
  updateCard, 
  deleteCard, 
  addInvoicePayment, 
  deleteInvoicePayment 
} from "../services/firebase.js";
import { 
  formatCurrency, 
  formatDate, 
  escapeHtml, 
  showToast, 
  getTipoLancamento 
} from "../utils.js";
import { showConfirmDialog } from "./confirmModal.js";
import { Chart, registerables } from "chart.js";

Chart.register(...registerables);

let cardsChartInstance = null;

const POPULAR_BANKS = [
  "Nubank",
  "Santander",
  "Itaú",
  "Banco do Brasil",
  "Bradesco",
  "Inter",
  "Caixa",
  "C6 Bank",
  "PicPay",
  "Mercado Pago",
  "Sicredi",
  "Outro"
];

const CARD_BRANDS = [
  "Mastercard",
  "Visa",
  "Elo",
  "Hipercard",
  "American Express",
  "Outra"
];

const CARD_COLORS = [
  { name: "Roxo", hex: "#8B5CF6", class: "bg-purple-600" },
  { name: "Azul", hex: "#3B82F6", class: "bg-blue-600" },
  { name: "Índigo", hex: "#6366F1", class: "bg-indigo-600" },
  { name: "Rosa / Carmim", hex: "#EC4899", class: "bg-pink-600" },
  { name: "Laranja", hex: "#F59E0B", class: "bg-amber-500" },
  { name: "Esmeralda", hex: "#10B981", class: "bg-emerald-600" },
  { name: "Grafite / Dark", hex: "#334155", class: "bg-slate-700" }
];

let editingCardData = null;
let isSavingCard = false;
let selectedCardsMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

// Estado do modal de detalhes do cartão
let activeCardDetailId = null;
let activeDetailInvoiceMonth = null;

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export function renderCardsView(container) {
  const [selectedYearStr, selectedMonthNumStr] = selectedCardsMonth.split("-");
  const selectedYear = parseInt(selectedYearStr, 10) || new Date().getFullYear();
  const selectedMonthNum = parseInt(selectedMonthNumStr, 10) || (new Date().getMonth() + 1);
  const formattedMonthName = MONTH_NAMES[selectedMonthNum - 1] || "Mês";
  const formattedPeriodLabel = `${formattedMonthName} de ${selectedYear}`;

  const comparative = state.getCardComparativeMetrics(selectedCardsMonth);
  const cards = state.cards || [];

  container.innerHTML = `
    <section class="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl mx-auto w-full animate-fade-in">
      
      <!-- Cabeçalho de Cartões -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="p-2 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path>
              </svg>
            </span>
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Meus Cartões & Faturas</h1>
          </div>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Gestão inteligente de limites, faturas, pagamentos parciais e controle de gastos em cartões
          </p>
        </div>

        <!-- Seletor de Período e Botão Novo Cartão -->
        <div class="flex items-center gap-3 flex-wrap">
          <div class="flex items-center bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-200 dark:border-slate-800 shadow-xs">
            <button 
              type="button" 
              id="btn-cards-prev-month" 
              class="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Mês Anterior"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"></path></svg>
            </button>
            
            <input 
              type="month" 
              id="input-cards-month" 
              value="${selectedCardsMonth}" 
              class="px-2 py-1 text-xs sm:text-sm font-bold text-slate-800 dark:text-white bg-transparent border-none focus:outline-none cursor-pointer" 
              title="Selecionar Mês e Ano de Competência"
            />
            
            <button 
              type="button" 
              id="btn-cards-next-month" 
              class="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Próximo Mês"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
            </button>
          </div>

          <button 
            id="btn-open-add-card" 
            class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer active:scale-[0.98]"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
            </svg>
            <span>Novo Cartão</span>
          </button>
        </div>
      </div>

      <!-- CARDS DE MÉTRICAS CONSOLIDADAS DOS CARTÕES -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <!-- Limite Total Consolidado -->
        <div class="bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span class="text-xs font-bold uppercase tracking-wider">Limite Total</span>
            <span class="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </span>
          </div>
          <h3 class="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            ${formatCurrency(comparative.totalLimitConsolidated)}
          </h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Soma de limites dos ${cards.length} cartões cadastrados
          </p>
        </div>

        <!-- Limite Disponível & Utilizado -->
        <div class="bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span class="text-xs font-bold uppercase tracking-wider">Limite Disponível</span>
            <span class="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </span>
          </div>
          <h3 class="text-xl sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
            ${formatCurrency(comparative.totalAvailableConsolidated)}
          </h3>
          <div class="mt-2 w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div class="bg-purple-600 h-full rounded-full transition-all duration-500" style="width: ${comparative.averageLimitUsedPercent}%"></div>
          </div>
          <div class="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            <span>Usado: ${formatCurrency(comparative.totalUsedConsolidated)}</span>
            <span class="font-bold text-slate-700 dark:text-slate-300">${comparative.averageLimitUsedPercent}%</span>
          </div>
        </div>

        <!-- Faturas do Mês Selecionado -->
        <div class="bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span class="text-xs font-bold uppercase tracking-wider">Faturas (${formattedMonthName})</span>
            <span class="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
            </span>
          </div>
          <h3 class="text-xl sm:text-2xl font-extrabold text-purple-600 dark:text-purple-400 tracking-tight">
            ${formatCurrency(comparative.totalInvoicesConsolidated)}
          </h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
            <span class="text-emerald-600 dark:text-emerald-400 font-semibold">Pago: ${formatCurrency(comparative.totalPaidConsolidated)}</span>
            <span class="text-amber-600 dark:text-amber-400 font-semibold">Aberto: ${formatCurrency(comparative.totalOpenConsolidated)}</span>
          </p>
        </div>

        <!-- Saúde Financeira dos Cartões -->
        <div class="bg-gradient-to-br from-purple-900 to-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-xs flex flex-col justify-between">
          <div class="flex items-center justify-between text-purple-200">
            <span class="text-xs font-bold uppercase tracking-wider">Uso Global</span>
            <span class="text-xs px-2 py-0.5 rounded-full ${parseFloat(comparative.averageLimitUsedPercent) > 70 ? 'bg-rose-500/30 text-rose-200' : 'bg-emerald-500/30 text-emerald-200'}">
              ${parseFloat(comparative.averageLimitUsedPercent) > 70 ? '⚠️ Alto' : '✓ Controlado'}
            </span>
          </div>
          <div class="my-2">
            <div class="text-2xl font-extrabold tracking-tight">${comparative.averageLimitUsedPercent}%</div>
            <p class="text-xs text-purple-200/80">do limite total comprometido</p>
          </div>
          <p class="text-[11px] text-purple-300/70 border-t border-white/10 pt-1.5">
            Dica: mantenha o uso abaixo de 50% para proteger seu score
          </p>
        </div>
      </div>

      <!-- DASHBOARD COMPARATIVO DETALHADO (TABELA & GRÁFICO) -->
      ${cards.length > 0 ? `
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>📊 Comparativo Completo de Cartões & Faturas</span>
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Detalhamento lado a lado de limites, faturas de <strong class="text-purple-600 dark:text-purple-400 font-semibold">${formattedPeriodLabel}</strong> e status em tempo real
              </p>
            </div>
            <span class="text-xs text-slate-500 dark:text-slate-400 font-medium self-start sm:self-auto">
              Clique em um cartão para ver faturas e lançamentos
            </span>
          </div>

          <!-- Tabela Comparativa -->
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  <th class="py-3 px-3">Cartão / Banco</th>
                  <th class="py-3 px-3">Limite Total</th>
                  <th class="py-3 px-3">Limite Utilizado</th>
                  <th class="py-3 px-3">Disponível</th>
                  <th class="py-3 px-3">% Usado</th>
                  <th class="py-3 px-3">Fatura (${formattedMonthName})</th>
                  <th class="py-3 px-3">Já Pago</th>
                  <th class="py-3 px-3">Em Aberto</th>
                  <th class="py-3 px-3">Status</th>
                  <th class="py-3 px-3 text-center">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                ${comparative.cardsDetails.map(item => renderComparativeRow(item)).join("")}
              </tbody>
            </table>
          </div>

          <!-- Gráfico Comparativo de Gastos e Pagamentos -->
          <div class="pt-2">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-3 flex items-center gap-1.5">
              <span>📈 Gráfico de Distribuição e Pagamentos das Faturas</span>
            </h4>
            <div class="h-64 sm:h-72 w-full">
              <canvas id="chart-cards-comparative"></canvas>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- GRADE DE CARTÕES (CARDS VISUAIS INTERATIVOS) -->
      <div>
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>💳 Cartões Cadastrados</span>
            <span class="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">${cards.length}</span>
          </h2>
        </div>

        ${cards.length === 0 ? `
          <div class="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
            <div class="w-16 h-16 rounded-2xl bg-purple-50 dark:bg-purple-950/50 flex items-center justify-center text-purple-600 dark:text-purple-400 mb-4">
              <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path>
              </svg>
            </div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white mb-1">Nenhum cartão cadastrado</h3>
            <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6">
              Adicione seus cartões do Santander, Nubank, Itaú, Inter ou outros para organizar despesas, gerenciar faturas e registrar pagamentos parciais ou totais.
            </p>
            <button id="btn-empty-add-card" class="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs sm:text-sm transition-all cursor-pointer shadow-xs">
              + Cadastrar Meu Primeiro Cartão
            </button>
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            ${cards.map(card => renderCardItem(card, selectedCardsMonth, formattedMonthName, selectedYear)).join("")}
          </div>
        `}
      </div>

    </section>

    <!-- MODAL DE CADASTRO / EDIÇÃO DE CARTÃO -->
    <div id="card-modal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs hidden animate-fade-in">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
        
        <!-- Modal Header -->
        <div class="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="p-2 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path>
              </svg>
            </span>
            <h2 id="card-modal-title" class="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Cadastrar Cartão</h2>
          </div>
          <button id="btn-close-card-modal" class="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <!-- Modal Body / Form -->
        <form id="form-card" class="p-5 overflow-y-auto space-y-4 flex-1">
          <input type="hidden" id="card-id" value="" />

          <!-- Nome do Cartão -->
          <div>
            <label for="card-name" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Apelido do Cartão <span class="text-rose-500">*</span>
            </label>
            <input 
              type="text" 
              id="card-name" 
              required 
              placeholder="Ex: Nubank Ultravioleta, Santander Elite..." 
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
            />
          </div>

          <!-- Banco e Bandeira -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="card-bank" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Instituição / Banco
              </label>
              <select 
                id="card-bank" 
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all cursor-pointer"
              >
                ${POPULAR_BANKS.map(b => `<option value="${b}">${b}</option>`).join("")}
              </select>
            </div>

            <div>
              <label for="card-brand" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Bandeira
              </label>
              <select 
                id="card-brand" 
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all cursor-pointer"
              >
                ${CARD_BRANDS.map(b => `<option value="${b}">${b}</option>`).join("")}
              </select>
            </div>
          </div>

          <!-- Custom Bank Input if "Outro" -->
          <div id="container-custom-bank" class="hidden">
            <label for="card-custom-bank" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Nome do Banco / Emissor
            </label>
            <input 
              type="text" 
              id="card-custom-bank" 
              placeholder="Digite o nome da instituição..." 
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
            />
          </div>

          <!-- Tipo e Limite Total -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="card-type" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Tipo do Cartão
              </label>
              <select 
                id="card-type" 
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all cursor-pointer"
              >
                <option value="Crédito">Crédito</option>
                <option value="Débito">Débito</option>
                <option value="Crédito e Débito">Crédito e Débito</option>
              </select>
            </div>

            <div>
              <label for="card-limit" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Limite Total (R$)
              </label>
              <input 
                type="number" 
                id="card-limit" 
                step="0.01" 
                min="0" 
                placeholder="0,00" 
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
              />
            </div>
          </div>

          <!-- Dia de Fechamento e Dia de Vencimento -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="card-closing-day" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Dia do Fechamento (1 a 31)
              </label>
              <input 
                type="number" 
                id="card-closing-day" 
                min="1" 
                max="31" 
                value="3" 
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
              />
              <span class="text-[10px] text-slate-400">Data em que a fatura fecha para novas compras</span>
            </div>

            <div>
              <label for="card-due-day" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Dia do Vencimento (1 a 31)
              </label>
              <input 
                type="number" 
                id="card-due-day" 
                min="1" 
                max="31" 
                value="10" 
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
              />
              <span class="text-[10px] text-slate-400">Data limite para pagamento da fatura</span>
            </div>
          </div>

          <!-- Últimos 4 Dígitos & Status Ativo -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="card-last4" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Últimos 4 Dígitos (Opcional)
              </label>
              <input 
                type="text" 
                id="card-last4" 
                maxlength="4" 
                placeholder="Ex: 4892" 
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all font-mono"
              />
            </div>

            <div class="flex items-center gap-3 pt-6">
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" id="card-active" checked class="sr-only peer">
                <div class="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-purple-600"></div>
                <span class="ml-3 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">Cartão Ativo</span>
              </label>
            </div>
          </div>

          <!-- Cor Visual do Cartão -->
          <div>
            <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
              Cor do Cartão
            </label>
            <div class="flex items-center gap-3 flex-wrap" id="card-color-picker">
              ${CARD_COLORS.map((c, i) => `
                <label class="cursor-pointer">
                  <input type="radio" name="card_color_choice" value="${c.hex}" ${i === 0 ? 'checked' : ''} class="sr-only peer" />
                  <div class="w-8 h-8 rounded-full ${c.class} ring-2 ring-transparent peer-checked:ring-offset-2 peer-checked:ring-purple-500 transition-all flex items-center justify-center text-white">
                    <svg class="w-4 h-4 opacity-0 peer-checked:opacity-100" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>
                  </div>
                </label>
              `).join("")}
            </div>
          </div>

          <!-- Observações -->
          <div>
            <label for="card-notes" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Observações (Opcional)
            </label>
            <textarea 
              id="card-notes" 
              rows="2" 
              placeholder="Ex: Cartão para compras do dia a dia, cashback de 1%..." 
              class="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
            ></textarea>
          </div>

          <!-- Botões de Ação do Modal -->
          <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button 
              type="button" 
              id="btn-cancel-card-modal" 
              class="min-h-[42px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              id="btn-submit-card" 
              class="min-h-[42px] px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <span>Salvar Cartão</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL DE DETALHES DO CARTÃO & HISTÓRICO DE FATURAS -->
    <div id="card-detail-modal" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs hidden animate-fade-in">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        <div id="card-detail-content" class="flex-1 overflow-y-auto flex flex-col">
          <!-- Conteúdo gerado dinamicamente via renderCardDetailContent -->
        </div>
      </div>
    </div>

    <!-- MODAL DE REGISTRAR PAGAMENTO DE FATURA -->
    <div id="payment-invoice-modal" class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs hidden animate-fade-in">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col">
        <div class="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
            </span>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Registrar Pagamento de Fatura</h3>
          </div>
          <button id="btn-close-payment-modal" class="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <form id="form-invoice-payment" class="p-5 space-y-4">
          <input type="hidden" id="pay-card-id" value="" />
          <input type="hidden" id="pay-invoice-id" value="" />

          <!-- Resumo da Fatura -->
          <div class="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/40 text-xs">
            <div class="flex justify-between font-bold text-slate-800 dark:text-slate-200">
              <span id="pay-invoice-label">Fatura</span>
              <span id="pay-invoice-open" class="text-purple-600 dark:text-purple-400">Em aberto: R$ 0,00</span>
            </div>
            <div class="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              <span id="pay-invoice-total">Total: R$ 0,00</span>
              <span id="pay-invoice-paid">Já Pago: R$ 0,00</span>
            </div>
          </div>

          <!-- Valor do Pagamento -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label for="pay-amount" class="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Valor do Pagamento (R$) <span class="text-rose-500">*</span>
              </label>
              <button type="button" id="btn-pay-full-amount" class="text-[11px] text-purple-600 dark:text-purple-400 hover:underline font-semibold cursor-pointer">
                Pagar Valor Total
              </button>
            </div>
            <input 
              type="number" 
              id="pay-amount" 
              step="0.01" 
              min="0.01" 
              required 
              placeholder="0,00" 
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            />
          </div>

          <!-- Data do Pagamento -->
          <div>
            <label for="pay-date" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Data do Pagamento
            </label>
            <input 
              type="date" 
              id="pay-date" 
              value="${new Date().toISOString().split("T")[0]}" 
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all cursor-pointer"
            />
          </div>

          <!-- Conta Bancária para Débito -->
          <div>
            <label for="pay-bank-id" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Debitar da Conta / Banco (Opcional)
            </label>
            <select 
              id="pay-bank-id" 
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all cursor-pointer"
            >
              <option value="">Não debitar de conta bancária</option>
              ${(state.getBanks() || []).map(b => {
                const bal = state.getBankBalance(b.id);
                return `<option value="${b.id}">${escapeHtml(b.name)} (Saldo: ${formatCurrency(bal)})</option>`;
              }).join("")}
            </select>
            <span class="text-[10px] text-slate-400">Se selecionado, registrará automaticamente a saída no extrato bancário</span>
          </div>

          <!-- Observação -->
          <div>
            <label for="pay-notes" class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Observação (Opcional)
            </label>
            <input 
              type="text" 
              id="pay-notes" 
              placeholder="Ex: Pagamento parcial via PIX..." 
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
            />
          </div>

          <!-- Botões -->
          <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button 
              type="button" 
              id="btn-cancel-pay-modal" 
              class="min-h-[42px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              id="btn-submit-pay" 
              class="min-h-[42px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <span>Confirmar Pagamento</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  attachCardsEvents(container);
}

// Renderiza a linha da tabela comparativa
function renderComparativeRow(item) {
  const card = item.card;
  const inv = item.invoice;
  const statusBadge = getStatusBadge(inv?.status || "ABERTA");
  const cardColor = card.color || "#6366F1";

  return `
    <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
      <td class="py-3 px-3">
        <div class="flex items-center gap-2.5">
          <div class="w-3.5 h-3.5 rounded-full shrink-0" style="background-color: ${cardColor};"></div>
          <div>
            <button type="button" data-card-id="${card.id}" class="btn-open-card-detail font-bold text-slate-900 dark:text-white hover:text-purple-600 dark:hover:text-purple-400 text-left cursor-pointer">
              ${escapeHtml(card.name)}
            </button>
            <div class="text-[11px] text-slate-400">${escapeHtml(card.bank || "Banco")} ${card.last4 ? `• **** ${card.last4}` : ''}</div>
          </div>
        </div>
      </td>
      <td class="py-3 px-3 font-semibold text-slate-700 dark:text-slate-300">
        ${formatCurrency(item.limit)}
      </td>
      <td class="py-3 px-3 font-medium text-slate-600 dark:text-slate-400">
        ${formatCurrency(item.limitUsed)}
      </td>
      <td class="py-3 px-3 font-bold text-emerald-600 dark:text-emerald-400">
        ${formatCurrency(item.limitAvailable)}
      </td>
      <td class="py-3 px-3">
        <div class="flex items-center gap-1.5">
          <div class="w-16 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden shrink-0">
            <div class="bg-purple-600 h-full rounded-full" style="width: ${item.limitUsedPercent}%"></div>
          </div>
          <span class="text-[11px] font-semibold text-slate-600 dark:text-slate-300">${item.limitUsedPercent}%</span>
        </div>
      </td>
      <td class="py-3 px-3 font-bold text-purple-600 dark:text-purple-400">
        ${formatCurrency(inv ? inv.valorTotal : 0)}
      </td>
      <td class="py-3 px-3 font-semibold text-emerald-600 dark:text-emerald-400">
        ${formatCurrency(inv ? inv.valorPago : 0)}
      </td>
      <td class="py-3 px-3 font-bold text-amber-600 dark:text-amber-400">
        ${formatCurrency(inv ? inv.valorEmAberto : 0)}
      </td>
      <td class="py-3 px-3">
        ${statusBadge}
      </td>
      <td class="py-3 px-3 text-center">
        <div class="flex items-center justify-center gap-1">
          <button 
            type="button" 
            data-card-id="${card.id}" 
            class="btn-open-card-detail p-1.5 rounded-lg text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/50 transition-colors cursor-pointer" 
            title="Ver Faturas e Detalhes"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
          </button>
          <button 
            type="button" 
            data-card-id="${card.id}" 
            class="btn-edit-card p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" 
            title="Editar Cartão"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
          </button>
        </div>
      </td>
    </tr>
  `;
}

// Badge de status da fatura
function getStatusBadge(status) {
  const norm = (status || "ABERTA").toUpperCase();
  switch (norm) {
    case "PAGA":
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">🟢 PAGA</span>`;
    case "PARCIAL":
    case "PARCIALMENTE_PAGA":
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">🟡 PARCIAL</span>`;
    case "VENCIDA":
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">🔴 VENCIDA</span>`;
    case "FUTURA":
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">🟣 FUTURA</span>`;
    case "ABERTA":
    default:
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">🔵 ABERTA</span>`;
  }
}

// Renderiza o Card Visual na grade
function renderCardItem(card, targetYearMonth, monthName = "", year = "") {
  const invoice = state.calculateCardInvoice(card.id, targetYearMonth);
  const cardLimit = parseFloat(card.limit) || (parseFloat(card.limite) || 0);
  const cardColor = card.color || "#6366F1";
  const isActive = card.active !== false;
  const statusBadge = getStatusBadge(invoice?.status || "ABERTA");
  const closingDay = card.closingDay || card.diaFechamento || 3;
  const dueDay = card.dueDay || card.diaVencimento || 10;
  const bestDay = card.bestDayToBuy || (closingDay + 1 > 31 ? 1 : closingDay + 1);

  // Próxima fatura
  const nextInvoice = state.getNextCardInvoice(card.id);

  return `
    <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden flex flex-col justify-between transition-all hover:shadow-md">
      
      <!-- Cartão Visual Estilo Crédito -->
      <div 
        data-card-id="${card.id}" 
        class="btn-open-card-detail p-5 text-white relative overflow-hidden flex flex-col justify-between h-48 rounded-t-2xl cursor-pointer select-none group" 
        style="background: linear-gradient(135deg, ${cardColor}, #0f172a);"
      >
        <div class="absolute -right-8 -bottom-8 w-36 h-36 rounded-full bg-white/10 blur-xl pointer-events-none group-hover:scale-110 transition-transform"></div>
        
        <!-- Topo do Cartão: Banco, Bandeira e Status -->
        <div class="flex items-center justify-between z-10">
          <div class="flex items-center gap-2">
            <svg class="w-5 h-5 opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path>
            </svg>
            <span class="text-xs font-bold tracking-wider uppercase opacity-90">${escapeHtml(card.bank || "Banco")}</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-[10px] uppercase font-bold tracking-wider opacity-80">${escapeHtml(card.brand || "Mastercard")}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${isActive ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30' : 'bg-rose-500/20 text-rose-200 border border-rose-400/30'}">
              ${isActive ? 'Ativo' : 'Inativo'}
            </span>
          </div>
        </div>

        <!-- Centro: Nome do Cartão e Últimos 4 Dígitos -->
        <div class="z-10 my-auto">
          <h3 class="text-lg font-extrabold tracking-tight text-white drop-shadow-xs">${escapeHtml(card.name)}</h3>
          <p class="text-xs text-white/80 font-medium">${card.last4 ? `•••• •••• •••• ${card.last4}` : card.type || 'Crédito'}</p>
        </div>

        <!-- Rodapé do Cartão: Fechamento, Vencimento & Fatura -->
        <div class="flex items-center justify-between text-xs text-white/90 z-10 pt-2 border-t border-white/15">
          <div>
            <span class="text-[10px] text-white/70 block">Fecha dia ${closingDay} • Vence</span>
            <strong class="font-bold text-white">Dia ${dueDay}</strong>
          </div>
          <div class="text-right">
            <span class="text-[10px] text-white/70 block">Fatura ${monthName.substring(0, 3)}/${String(year).slice(-2)}</span>
            <strong class="font-bold text-white text-sm">${formatCurrency(invoice ? invoice.valorTotal : 0)}</strong>
          </div>
        </div>
      </div>

      <!-- Resumo da Fatura & Ações -->
      <div class="p-5 flex-1 flex flex-col justify-between space-y-4">
        
        <!-- Status e Valores da Fatura Atual -->
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-700 dark:text-slate-300">Fatura Atual (${monthName})</span>
            ${statusBadge}
          </div>
          <div class="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
            <div>
              <span class="text-[10px] text-slate-400 uppercase font-bold block">Pago</span>
              <span class="font-bold text-emerald-600 dark:text-emerald-400">${formatCurrency(invoice ? invoice.valorPago : 0)}</span>
            </div>
            <div>
              <span class="text-[10px] text-slate-400 uppercase font-bold block">Em Aberto</span>
              <span class="font-bold text-amber-600 dark:text-amber-400">${formatCurrency(invoice ? invoice.valorEmAberto : 0)}</span>
            </div>
          </div>
        </div>

        <!-- Próxima Fatura e Melhor Dia de Compra -->
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="p-2.5 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30">
            <span class="text-[10px] text-blue-600 dark:text-blue-400 uppercase font-bold block">Próxima Fatura</span>
            <span class="font-bold text-slate-800 dark:text-slate-200">${formatCurrency(nextInvoice ? nextInvoice.valorTotal : 0)}</span>
          </div>
          <div class="p-2.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
            <span class="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase font-bold block">Melhor Dia Compra</span>
            <span class="font-bold text-slate-800 dark:text-slate-200">Dia ${bestDay}</span>
          </div>
        </div>

        <!-- Botões de Ação do Card -->
        <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <button 
            type="button" 
            data-card-id="${card.id}" 
            class="btn-open-card-detail text-xs font-bold px-3 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
            <span>Ver Faturas</span>
          </button>

          <div class="flex items-center gap-1">
            <button 
              type="button" 
              data-card-id="${card.id}" 
              class="btn-open-pay-modal text-xs font-bold px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer inline-flex items-center gap-1 shadow-xs"
              title="Registrar Pagamento nesta Fatura"
            >
              <span>+ Pagar</span>
            </button>

            <button 
              type="button" 
              data-card-id="${card.id}" 
              class="btn-edit-card p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 transition-colors cursor-pointer" 
              title="Editar Cartão"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
            </button>

            <button 
              type="button" 
              data-card-id="${card.id}" 
              class="btn-delete-card p-2 rounded-xl text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 transition-colors cursor-pointer" 
              title="Excluir Cartão"
            >
              <svg class="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
            </button>
          </div>
        </div>

      </div>

    </div>
  `;
}

// Renderiza o conteúdo do modal de detalhes completos do cartão e histórico de faturas
function renderCardDetailContent(container, cardId, targetYearMonth) {
  const card = state.getCardById(cardId);
  if (!card) return;

  const currentYM = targetYearMonth || selectedCardsMonth;
  const invoice = state.calculateCardInvoice(cardId, currentYM);
  const allInvoices = state.getAllCardInvoices(cardId);
  const cardColor = card.color || "#6366F1";
  const cardLimit = parseFloat(card.limit) || (parseFloat(card.limite) || 0);
  const closingDay = card.closingDay || card.diaFechamento || 3;
  const dueDay = card.dueDay || card.diaVencimento || 10;
  const bestDay = card.bestDayToBuy || (closingDay + 1 > 31 ? 1 : closingDay + 1);

  const [yStr, mStr] = currentYM.split("-");
  const monthName = MONTH_NAMES[parseInt(mStr, 10) - 1] || "Mês";
  const formattedInvoiceLabel = `${monthName} de ${yStr}`;

  container.innerHTML = `
    <!-- Topo do Modal de Detalhes -->
    <div class="p-5 text-white flex flex-col justify-between" style="background: linear-gradient(135deg, ${cardColor}, #0f172a);">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="text-xs uppercase font-bold tracking-wider opacity-80">${escapeHtml(card.bank || "Banco")}</span>
          <span>•</span>
          <span class="text-xs font-semibold opacity-90">${escapeHtml(card.brand || "Mastercard")}</span>
        </div>
        <button id="btn-close-detail-modal" class="p-1.5 rounded-lg bg-black/20 hover:bg-black/40 text-white transition-colors cursor-pointer">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
      </div>

      <div class="my-3">
        <h2 class="text-2xl font-extrabold tracking-tight text-white drop-shadow-xs">${escapeHtml(card.name)}</h2>
        <p class="text-xs text-white/80">${card.last4 ? `•••• •••• •••• ${card.last4}` : card.type || 'Crédito'}</p>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/20 text-xs">
        <div>
          <span class="text-[10px] text-white/70 block uppercase font-bold">Limite Total</span>
          <strong class="text-white font-bold">${formatCurrency(cardLimit)}</strong>
        </div>
        <div>
          <span class="text-[10px] text-white/70 block uppercase font-bold">Fechamento</span>
          <strong class="text-white font-bold">Todo dia ${closingDay}</strong>
        </div>
        <div>
          <span class="text-[10px] text-white/70 block uppercase font-bold">Vencimento</span>
          <strong class="text-white font-bold">Todo dia ${dueDay}</strong>
        </div>
        <div>
          <span class="text-[10px] text-white/70 block uppercase font-bold">Melhor Dia de Compra</span>
          <strong class="text-emerald-300 font-bold">Dia ${bestDay}</strong>
        </div>
      </div>
    </div>

    <!-- Corpo do Modal -->
    <div class="p-5 space-y-6">
      
      <!-- Lista Padronizada de Seleção de Faturas -->
      <div class="space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <svg class="w-4 h-4 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              <span>Faturas do Cartão ${escapeHtml(card.name)}</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              Clique em uma fatura para selecioná-la e visualizar os detalhes e lançamentos
            </p>
          </div>

          <button 
            id="btn-detail-add-payment" 
            class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.98]"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
            <span>Registrar Pagamento</span>
          </button>
        </div>

        <!-- Grade Visual de Seleção de Faturas Padronizada -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          ${allInvoices.map(inv => {
            const isSelected = inv.yearMonth === currentYM;
            const [iy, im] = inv.yearMonth.split("-");
            const iname = MONTH_NAMES[parseInt(im, 10) - 1];
            const dueFormatted = inv.dueDate ? formatDate(inv.dueDate) : `Dia ${dueDay}/${im}/${iy}`;

            return `
              <div 
                data-invoice-ym="${inv.yearMonth}"
                class="btn-select-invoice-card p-3.5 rounded-xl border transition-all cursor-pointer relative ${
                  isSelected 
                    ? 'border-purple-500 bg-purple-50/90 dark:bg-purple-950/40 shadow-sm ring-2 ring-purple-400/50' 
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/50 dark:hover:bg-slate-800/30'
                }"
              >
                ${isSelected ? `
                  <div class="absolute -top-2 -right-2 bg-purple-600 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wider">
                    Ativa
                  </div>
                ` : ''}

                <div class="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">${escapeHtml(card.name)}</span>
                    <strong class="text-sm font-extrabold text-slate-900 dark:text-white">${iname} / ${iy}</strong>
                  </div>
                  <div>${getStatusBadge(inv.status)}</div>
                </div>

                <div class="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span class="text-slate-500 dark:text-slate-400 block text-[10px] font-medium">Vencimento</span>
                    <strong class="font-bold text-slate-800 dark:text-slate-200">${dueFormatted}</strong>
                  </div>
                  <div>
                    <span class="text-slate-500 dark:text-slate-400 block text-[10px] font-medium">Valor Total</span>
                    <strong class="font-extrabold text-purple-600 dark:text-purple-400">${formatCurrency(inv.valorTotal)}</strong>
                  </div>
                  <div>
                    <span class="text-slate-500 dark:text-slate-400 block text-[10px] font-medium">Valor Pago</span>
                    <strong class="font-bold text-emerald-600 dark:text-emerald-400">${formatCurrency(inv.valorPago)}</strong>
                  </div>
                  <div>
                    <span class="text-slate-500 dark:text-slate-400 block text-[10px] font-medium">Em Aberto</span>
                    <strong class="font-bold text-amber-600 dark:text-amber-400">${formatCurrency(inv.valorEmAberto)}</strong>
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <!-- Resumo da Fatura Selecionada -->
      <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span class="text-[10px] font-bold text-slate-400 uppercase block">Valor Total (${formattedInvoiceLabel})</span>
          <span class="text-lg font-extrabold text-purple-600 dark:text-purple-400">${formatCurrency(invoice ? invoice.valorTotal : 0)}</span>
        </div>
        <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span class="text-[10px] font-bold text-slate-400 uppercase block">Valor Pago</span>
          <span class="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">${formatCurrency(invoice ? invoice.valorPago : 0)}</span>
        </div>
        <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span class="text-[10px] font-bold text-slate-400 uppercase block">Valor em Aberto</span>
          <span class="text-lg font-extrabold text-amber-600 dark:text-amber-400">${formatCurrency(invoice ? invoice.valorEmAberto : 0)}</span>
        </div>
        <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <span class="text-[10px] font-bold text-slate-400 uppercase block">Status da Fatura</span>
          <div class="mt-1">${getStatusBadge(invoice?.status || "ABERTA")}</div>
        </div>
      </div>

      <!-- Histórico de Pagamentos da Fatura -->
      <div>
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2 flex items-center justify-between">
          <span>💳 Pagamentos Registrados nesta Fatura (${(invoice?.payments || []).length})</span>
        </h4>
        ${(!invoice?.payments || invoice.payments.length === 0) ? `
          <p class="text-xs text-slate-400 italic bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
            Nenhum pagamento registrado ainda para esta fatura. Clique em "+ Registrar Pagamento" para quitar total ou parcialmente.
          </p>
        ` : `
          <div class="space-y-2">
            ${invoice.payments.map(p => `
              <div class="flex items-center justify-between p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-xs">
                <div class="flex items-center gap-2">
                  <span class="p-1 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                  </span>
                  <div>
                    <span class="font-bold text-slate-900 dark:text-white">${formatCurrency(p.amount)}</span>
                    <span class="text-slate-500 dark:text-slate-400 ml-2">em ${formatDate(p.date)}</span>
                    ${p.notes ? `<div class="text-[11px] text-slate-500">${escapeHtml(p.notes)}</div>` : ''}
                  </div>
                </div>
                <button 
                  type="button" 
                  data-payment-id="${p.id}" 
                  class="btn-delete-invoice-payment text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 p-1.5 rounded-lg transition-colors cursor-pointer" 
                  title="Excluir Pagamento"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                </button>
              </div>
            `).join("")}
          </div>
        `}
      </div>

      <!-- Compras / Lançamentos desta Fatura -->
      <div>
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
          <span>🛒 Despesas Vinculadas a esta Fatura (${(invoice?.expenses || []).length})</span>
        </h4>
        ${(!invoice?.expenses || invoice.expenses.length === 0) ? `
          <p class="text-xs text-slate-400 italic bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
            Nenhuma despesa vinculada a esta fatura no momento.
          </p>
        ` : `
          <div class="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                <tr>
                  <th class="py-2.5 px-3">Data</th>
                  <th class="py-2.5 px-3">Descrição</th>
                  <th class="py-2.5 px-3">Categoria</th>
                  <th class="py-2.5 px-3">Tipo</th>
                  <th class="py-2.5 px-3 text-right">Valor</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                ${invoice.expenses.map(e => `
                  <tr class="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td class="py-2.5 px-3 text-slate-600 dark:text-slate-400">${formatDate(e.date)}</td>
                    <td class="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">${escapeHtml(e.description)}</td>
                    <td class="py-2.5 px-3 text-slate-600 dark:text-slate-400">${escapeHtml(e.category || "Outros")}</td>
                    <td class="py-2.5 px-3">
                      <span class="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        ${getTipoLancamento(e)}
                      </span>
                    </td>
                    <td class="py-2.5 px-3 text-right font-bold text-purple-600 dark:text-purple-400">${formatCurrency(e.amount)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>

    </div>
  `;

  // Eventos do Modal de Detalhes
  const btnClose = container.querySelector("#btn-close-detail-modal");
  if (btnClose) {
    btnClose.addEventListener("click", () => {
      const detailModal = document.querySelector("#card-detail-modal");
      if (detailModal) detailModal.classList.add("hidden");
    });
  }

  // Seleção de faturas via clique nos cards visuais
  container.querySelectorAll(".btn-select-invoice-card").forEach(cardBtn => {
    cardBtn.addEventListener("click", () => {
      const invYM = cardBtn.getAttribute("data-invoice-ym");
      if (invYM) {
        activeDetailInvoiceMonth = invYM;
        renderCardDetailContent(container, cardId, activeDetailInvoiceMonth);
      }
    });
  });

  const selectInv = container.querySelector("#select-detail-invoice");
  if (selectInv) {
    selectInv.addEventListener("change", (e) => {
      activeDetailInvoiceMonth = e.target.value;
      renderCardDetailContent(container, cardId, activeDetailInvoiceMonth);
    });
  }

  const btnAddPay = container.querySelector("#btn-detail-add-payment");
  if (btnAddPay) {
    btnAddPay.addEventListener("click", () => {
      openPaymentModal(cardId, invoice);
    });
  }

  container.querySelectorAll(".btn-delete-invoice-payment").forEach(btn => {
    btn.addEventListener("click", () => {
      const paymentId = btn.getAttribute("data-payment-id");
      if (!paymentId || !invoice) return;

      showConfirmDialog({
        title: "Remover Pagamento de Fatura",
        message: "Deseja realmente estornar/remover este registro de pagamento da fatura?",
        details: "O saldo da fatura será recalculado automaticamente.",
        confirmText: "Remover Pagamento",
        cancelText: "Cancelar",
        danger: true,
        onConfirm: async () => {
          const userId = state.currentUser ? state.currentUser.uid : "demo-user-default";
          const res = await deleteInvoicePayment(userId, { invoiceId: invoice.id, paymentId });
          if (res.success) {
            showToast("Pagamento de fatura excluído com sucesso!", "success");
            // Recarrega o modal de detalhes
            renderCardDetailContent(container, cardId, activeDetailInvoiceMonth || currentYM);
          } else {
            showToast(res.error || "Erro ao excluir pagamento.", "error");
          }
        }
      });
    });
  });
}

// Abre o modal de registrar pagamento de fatura
function openPaymentModal(cardId, invoice) {
  const card = state.getCardById(cardId);
  if (!card || !invoice) return;

  const modal = document.querySelector("#payment-invoice-modal");
  if (!modal) return;

  const inputCardId = modal.querySelector("#pay-card-id");
  const inputInvoiceId = modal.querySelector("#pay-invoice-id");
  const inputAmount = modal.querySelector("#pay-amount");
  const inputDate = modal.querySelector("#pay-date");
  const inputNotes = modal.querySelector("#pay-notes");
  const labelInvoice = modal.querySelector("#pay-invoice-label");
  const labelOpen = modal.querySelector("#pay-invoice-open");
  const labelTotal = modal.querySelector("#pay-invoice-total");
  const labelPaid = modal.querySelector("#pay-invoice-paid");

  const [yStr, mStr] = invoice.yearMonth.split("-");
  const monthName = MONTH_NAMES[parseInt(mStr, 10) - 1];

  inputCardId.value = cardId;
  inputInvoiceId.value = invoice.id;
  inputAmount.value = invoice.valorEmAberto > 0 ? invoice.valorEmAberto.toFixed(2) : invoice.valorTotal.toFixed(2);
  inputDate.value = new Date().toISOString().split("T")[0];
  inputNotes.value = `Pagamento fatura ${monthName}/${yStr}`;

  labelInvoice.textContent = `Fatura ${escapeHtml(card.name)} (${monthName}/${yStr})`;
  labelOpen.textContent = `Em aberto: ${formatCurrency(invoice.valorEmAberto)}`;
  labelTotal.textContent = `Total: ${formatCurrency(invoice.valorTotal)}`;
  labelPaid.textContent = `Já Pago: ${formatCurrency(invoice.valorPago)}`;

  const btnFull = modal.querySelector("#btn-pay-full-amount");
  if (btnFull) {
    btnFull.onclick = () => {
      inputAmount.value = invoice.valorEmAberto > 0 ? invoice.valorEmAberto.toFixed(2) : invoice.valorTotal.toFixed(2);
    };
  }

  modal.classList.remove("hidden");
  inputAmount.focus();
}

function attachCardsEvents(container) {
  const cards = state.cards || [];
  const modal = container.querySelector("#card-modal");
  const form = container.querySelector("#form-card");
  const modalTitle = container.querySelector("#card-modal-title");
  const inputId = container.querySelector("#card-id");
  const inputName = container.querySelector("#card-name");
  const selectBank = container.querySelector("#card-bank");
  const selectBrand = container.querySelector("#card-brand");
  const containerCustomBank = container.querySelector("#container-custom-bank");
  const inputCustomBank = container.querySelector("#card-custom-bank");
  const selectType = container.querySelector("#card-type");
  const inputLimit = container.querySelector("#card-limit");
  const inputClosingDay = container.querySelector("#card-closing-day");
  const inputDueDay = container.querySelector("#card-due-day");
  const inputLast4 = container.querySelector("#card-last4");
  const checkboxActive = container.querySelector("#card-active");
  const inputNotes = container.querySelector("#card-notes");
  const colorRadios = container.querySelectorAll("input[name='card_color_choice']");

  // Modal de Detalhes
  const detailModal = container.querySelector("#card-detail-modal");
  const detailContent = container.querySelector("#card-detail-content");

  // Modal de Pagamento
  const payModal = container.querySelector("#payment-invoice-modal");
  const formPay = container.querySelector("#form-invoice-payment");

  const openCardDetail = (cardId) => {
    activeCardDetailId = cardId;
    activeDetailInvoiceMonth = selectedCardsMonth;
    renderCardDetailContent(detailContent, cardId, selectedCardsMonth);
    detailModal.classList.remove("hidden");
  };

  const openModal = (card = null) => {
    editingCardData = card;
    if (card) {
      modalTitle.textContent = "Editar Cartão";
      inputId.value = card.id || "";
      inputName.value = card.name || "";
      
      const isKnownBank = POPULAR_BANKS.includes(card.bank);
      if (isKnownBank) {
        selectBank.value = card.bank;
        containerCustomBank.classList.add("hidden");
        inputCustomBank.value = "";
      } else {
        selectBank.value = "Outro";
        containerCustomBank.classList.remove("hidden");
        inputCustomBank.value = card.bank || "";
      }

      selectBrand.value = card.brand || "Mastercard";
      selectType.value = card.type || "Crédito";
      inputLimit.value = card.limit || card.limite || "";
      inputClosingDay.value = card.closingDay || card.diaFechamento || 3;
      inputDueDay.value = card.dueDay || card.diaVencimento || 10;
      inputLast4.value = card.last4 || "";
      checkboxActive.checked = card.active !== false;
      inputNotes.value = card.notes || "";

      // Seleciona cor
      const targetColor = card.color || "#8B5CF6";
      let matched = false;
      colorRadios.forEach(radio => {
        if (radio.value === targetColor) {
          radio.checked = true;
          matched = true;
        }
      });
      if (!matched && colorRadios.length > 0) {
        colorRadios[0].checked = true;
      }
    } else {
      modalTitle.textContent = "Cadastrar Novo Cartão";
      form.reset();
      inputId.value = "";
      selectBank.value = "Nubank";
      selectBrand.value = "Mastercard";
      containerCustomBank.classList.add("hidden");
      inputCustomBank.value = "";
      selectType.value = "Crédito";
      inputLimit.value = "";
      inputClosingDay.value = "3";
      inputDueDay.value = "10";
      inputLast4.value = "";
      checkboxActive.checked = true;
      inputNotes.value = "";
      if (colorRadios.length > 0) colorRadios[0].checked = true;
    }
    modal.classList.remove("hidden");
    inputName.focus();
  };

  const closeModal = () => {
    modal.classList.add("hidden");
    editingCardData = null;
    isSavingCard = false;
  };

  // Botões de Abrir Modal de Novo Cartão
  const btnOpen = container.querySelector("#btn-open-add-card");
  if (btnOpen) btnOpen.addEventListener("click", () => openModal());

  const btnEmpty = container.querySelector("#btn-empty-add-card");
  if (btnEmpty) btnEmpty.addEventListener("click", () => openModal());

  // Fechar Modal de Cartão
  const btnClose = container.querySelector("#btn-close-card-modal");
  if (btnClose) btnClose.addEventListener("click", closeModal);

  const btnCancel = container.querySelector("#btn-cancel-card-modal");
  if (btnCancel) btnCancel.addEventListener("click", closeModal);

  // Fechar Modal de Pagamento
  const btnClosePay = container.querySelector("#btn-close-payment-modal");
  if (btnClosePay) btnClosePay.addEventListener("click", () => payModal.classList.add("hidden"));

  const btnCancelPay = container.querySelector("#btn-cancel-pay-modal");
  if (btnCancelPay) btnCancelPay.addEventListener("click", () => payModal.classList.add("hidden"));

  // Alternar campo de banco customizado
  if (selectBank) {
    selectBank.addEventListener("change", () => {
      if (selectBank.value === "Outro") {
        containerCustomBank.classList.remove("hidden");
        inputCustomBank.focus();
      } else {
        containerCustomBank.classList.add("hidden");
      }
    });
  }

  // Submit do formulário de Cartão
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSavingCard) return;
      isSavingCard = true;

      const submitBtn = form.querySelector("#btn-submit-card");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span>Salvando...</span>`;
      }

      try {
        const userId = state.currentUser ? state.currentUser.uid : "demo-user-default";
        const cardId = inputId.value;
        const name = inputName.value.trim();
        const selectedBank = selectBank.value === "Outro" ? (inputCustomBank.value.trim() || "Outro") : selectBank.value;
        const brand = selectBrand.value;
        const type = selectType.value;
        const limit = parseFloat(inputLimit.value) || 0;
        const closingDay = parseInt(inputClosingDay.value, 10) || 3;
        const dueDay = parseInt(inputDueDay.value, 10) || 10;
        const last4 = inputLast4.value.trim().slice(-4);
        const active = checkboxActive.checked;
        const notes = inputNotes.value.trim();

        let chosenColor = "#8B5CF6";
        const checkedRadio = container.querySelector("input[name='card_color_choice']:checked");
        if (checkedRadio) chosenColor = checkedRadio.value;

        const payload = {
          name,
          bank: selectedBank,
          brand,
          type,
          limit,
          closingDay,
          dueDay,
          last4,
          active,
          color: chosenColor,
          notes
        };

        if (cardId) {
          const res = await updateCard(userId, cardId, payload);
          if (res.success) {
            closeModal();
            showToast("Cartão atualizado com sucesso!", "success");
            const currentCards = state.cards.map(c => c.id === cardId ? { ...c, ...payload } : c);
            state.setCards(currentCards);
            renderCardsView(container);
          } else {
            showToast(res.error || "Erro ao atualizar cartão.", "error");
          }
        } else {
          const res = await addCard(userId, payload);
          if (res.success) {
            closeModal();
            showToast("Cartão cadastrado com sucesso!", "success");
            const newCard = res.card || { id: res.id, ...payload };
            const currentCards = [newCard, ...state.cards.filter(c => c.id !== newCard.id)];
            state.setCards(currentCards);
            renderCardsView(container);
          } else {
            showToast(res.error || "Erro ao cadastrar cartão.", "error");
          }
        }
      } catch (err) {
        console.error("Erro ao salvar cartão:", err);
        showToast("Ocorreu um erro ao salvar o cartão.", "error");
      } finally {
        isSavingCard = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `<span>Salvar Cartão</span>`;
        }
      }
    });
  }

  // Submit do formulário de Pagamento de Fatura
  if (formPay) {
    formPay.addEventListener("submit", async (e) => {
      e.preventDefault();
      const cardId = formPay.querySelector("#pay-card-id").value;
      const invoiceId = formPay.querySelector("#pay-invoice-id").value;
      const amount = parseFloat(formPay.querySelector("#pay-amount").value);
      const date = formPay.querySelector("#pay-date").value;
      const bankId = formPay.querySelector("#pay-bank-id").value || null;
      const notes = formPay.querySelector("#pay-notes").value;

      if (!amount || amount <= 0) {
        showToast("Informe um valor válido para o pagamento.", "error");
        return;
      }

      const submitBtn = formPay.querySelector("#btn-submit-pay");
      if (submitBtn) submitBtn.disabled = true;

      try {
        const userId = state.currentUser ? state.currentUser.uid : "demo-user-default";
        const res = await addInvoicePayment(userId, {
          cardId,
          invoiceId,
          amount,
          date,
          bankId,
          notes,
          paymentMethod: "PIX"
        });

        if (res.success) {
          payModal.classList.add("hidden");
          showToast(`Pagamento de ${formatCurrency(amount)} registrado com sucesso!`, "success");
          
          // Se o modal de detalhes estiver aberto, atualiza
          if (!detailModal.classList.contains("hidden") && activeCardDetailId) {
            renderCardDetailContent(detailContent, activeCardDetailId, activeDetailInvoiceMonth);
          }
          renderCardsView(container);
        } else {
          showToast(res.error || "Erro ao registrar pagamento.", "error");
        }
      } catch (err) {
        console.error("Erro ao registrar pagamento:", err);
        showToast("Ocorreu um erro ao registrar pagamento.", "error");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  // Eventos de Ações em cada Cartão
  container.querySelectorAll(".btn-open-card-detail").forEach(btn => {
    btn.addEventListener("click", () => {
      const cardId = btn.getAttribute("data-card-id");
      if (cardId) openCardDetail(cardId);
    });
  });

  container.querySelectorAll(".btn-open-pay-modal").forEach(btn => {
    btn.addEventListener("click", () => {
      const cardId = btn.getAttribute("data-card-id");
      const invoice = state.calculateCardInvoice(cardId, selectedCardsMonth);
      if (cardId && invoice) openPaymentModal(cardId, invoice);
    });
  });

  container.querySelectorAll(".btn-edit-card").forEach(btn => {
    btn.addEventListener("click", () => {
      const cardId = btn.getAttribute("data-card-id");
      const card = state.getCardById(cardId);
      if (card) openModal(card);
    });
  });

  container.querySelectorAll(".btn-delete-card").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const cardId = btn.getAttribute("data-card-id");
      const card = state.getCardById(cardId);
      if (!card) return;

      const linkedExpenses = (state.expenses || []).filter(exp => 
        exp.cardId === cardId || (!exp.cardId && exp.cardName && card.name && exp.cardName.toLowerCase() === card.name.toLowerCase())
      );
      const pendingExpenses = linkedExpenses.filter(exp => !exp.paid && !exp.pago);
      const allInvoices = state.getAllCardInvoices ? state.getAllCardInvoices(cardId) : [];
      const paidInvoices = allInvoices.filter(inv => inv.status === "PAID");
      const openInvoices = allInvoices.filter(inv => inv.status !== "PAID");
      const cardLimit = parseFloat(card.limit) || (parseFloat(card.limite) || 0);

      const detailsList = [
        `Nome: ${card.name} (${card.bank || card.brand || "Cartão de Crédito"})`,
        `Limite: R$ ${cardLimit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      ];

      if (linkedExpenses.length > 0) {
        detailsList.push(`⚠️ Possui ${linkedExpenses.length} despesas vinculadas (${pendingExpenses.length} pendentes/futuras). Registros serão preservados.`);
      }
      if (allInvoices.length > 0) {
        detailsList.push(`⚠️ Possui ${allInvoices.length} faturas registradas (${paidInvoices.length} quitadas, ${openInvoices.length} abertas).`);
      }
      detailsList.push("ℹ️ O histórico de compras e faturas NÃO será apagado.");

      showConfirmDialog({
        title: "Excluir Cartão de Crédito",
        message: `Deseja realmente excluir o cadastro do cartão "${card.name}"?`,
        details: detailsList,
        confirmText: "Excluir Cartão",
        cancelText: "Cancelar",
        danger: true,
        onConfirm: async () => {
          const userId = (state.currentUser && state.currentUser.uid) ? state.currentUser.uid : "demo-user-default";
          const res = await deleteCard(userId, cardId);
          if (res && res.success) {
            showToast(`Cartão "${card.name}" excluído com sucesso!`, "info");
            const currentCards = (state.cards || []).filter(c => c.id !== cardId);
            state.setCards(currentCards);
            renderCardsView(container);
          } else {
            showToast(res?.error || "Erro ao excluir cartão.", "error");
          }
        }
      });
    });
  });

  // Filtros de Mês e Ano do Comparativo de Cartões
  const inputCardsMonth = container.querySelector("#input-cards-month");
  if (inputCardsMonth) {
    inputCardsMonth.addEventListener("change", (e) => {
      if (e.target.value) {
        selectedCardsMonth = e.target.value;
        renderCardsView(container);
      }
    });
  }

  const btnCardsPrevMonth = container.querySelector("#btn-cards-prev-month");
  if (btnCardsPrevMonth) {
    btnCardsPrevMonth.addEventListener("click", () => {
      const [y, m] = selectedCardsMonth.split("-").map(Number);
      const prevDate = new Date(y, m - 2, 1);
      selectedCardsMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
      renderCardsView(container);
    });
  }

  const btnCardsNextMonth = container.querySelector("#btn-cards-next-month");
  if (btnCardsNextMonth) {
    btnCardsNextMonth.addEventListener("click", () => {
      const [y, m] = selectedCardsMonth.split("-").map(Number);
      const nextDate = new Date(y, m, 1);
      selectedCardsMonth = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;
      renderCardsView(container);
    });
  }

  // Inicializa o gráfico comparativo de cartões
  initCardsComparativeChart(container, cards, selectedCardsMonth);
}

function initCardsComparativeChart(container, cards, targetYearMonth) {
  const canvas = container.querySelector("#chart-cards-comparative");
  if (!canvas || !cards || cards.length === 0) return;

  if (cardsChartInstance) {
    cardsChartInstance.destroy();
    cardsChartInstance = null;
  }

  const isDark = state.theme === "dark";
  const textColor = isDark ? "#94A3B8" : "#64748B";
  const gridColor = isDark ? "rgba(51, 65, 85, 0.4)" : "rgba(226, 232, 240, 0.8)";

  const labels = [];
  const totals = [];
  const paids = [];
  const pendings = [];
  const colors = [];

  cards.forEach(c => {
    const inv = state.calculateCardInvoice(c.id, targetYearMonth);
    labels.push(c.name || "Cartão");
    totals.push(inv ? inv.valorTotal : 0);
    paids.push(inv ? inv.valorPago : 0);
    pendings.push(inv ? inv.valorEmAberto : 0);
    colors.push(c.color || "#8B5CF6");
  });

  cardsChartInstance = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Total Fatura",
          data: totals,
          backgroundColor: colors,
          borderRadius: 6,
          barPercentage: 0.5,
          categoryPercentage: 0.8
        },
        {
          label: "Pago",
          data: paids,
          backgroundColor: "#10B981",
          borderRadius: 6,
          barPercentage: 0.5,
          categoryPercentage: 0.8
        },
        {
          label: "Em Aberto",
          data: pendings,
          backgroundColor: "#F59E0B",
          borderRadius: 6,
          barPercentage: 0.5,
          categoryPercentage: 0.8
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: "top",
          labels: {
            color: textColor,
            font: { size: 11, weight: "bold" },
            boxWidth: 12
          }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { color: gridColor },
          ticks: { color: textColor, font: { size: 11, weight: "bold" } }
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
