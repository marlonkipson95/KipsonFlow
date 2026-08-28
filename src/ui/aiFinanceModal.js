// src/ui/aiFinanceModal.js
// Modal de Apresentação da Análise Financeira por IA ("✨ Analisar minhas finanças")

import { aiFinanceService } from "../services/aiFinanceService.js";
import { aiUsageService } from "../services/aiUsageService.js";

export class AiFinanceModal {
  constructor() {
    this.modalEl = null;
    this.isLoading = false;
    this.analysisData = null;
    this.errorMessage = null;
    this.usageStatus = null;
  }

  async init() {
    if (this.modalEl) return;

    this.modalEl = document.createElement("div");
    this.modalEl.id = "ai-finance-modal-container";
    this.modalEl.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs transition-opacity duration-200 hidden";
    document.body.appendChild(this.modalEl);

    aiUsageService.subscribe(() => {
      this.refreshUsage();
    });
  }

  async refreshUsage() {
    const usage = await aiUsageService.getUsage();
    this.usageStatus = aiUsageService.getRemainingStatus(usage);
  }

  async open() {
    if (this.isLoading) return;
    await this.init();
    await this.refreshUsage();
    this.analysisData = null;
    this.errorMessage = null;

    this.modalEl.classList.remove("hidden");
    document.body.classList.add("overflow-hidden");

    this.runAnalysis();
  }

  close() {
    this.isLoading = false;
    this.analysisData = null;
    this.errorMessage = null;
    if (this.modalEl) {
      this.modalEl.classList.add("hidden");
    }
    document.body.classList.remove("overflow-hidden");
  }

  async runAnalysis() {
    if (this.isRequestInProgress) return;
    this.isRequestInProgress = true;
    this.isLoading = true;
    this.errorMessage = null;
    this.render();

    try {
      const result = await aiFinanceService.requestFinancialAnalysis();
      this.analysisData = result;
      this.isLoading = false;
      this.isRequestInProgress = false;
      await this.refreshUsage();
      this.render();
    } catch (error) {
      this.isLoading = false;
      this.isRequestInProgress = false;
      if (error.message === "LIMITE_ATINGIDO") {
        this.errorMessage = "Você atingiu o limite diário de 2 análises financeiras com IA. Novas análises estarão disponíveis amanhã às 00:00.";
      } else {
        this.errorMessage = error.message || "Ocorreu um erro ao gerar a análise financeira.";
      }
      this.render();
    }
  }

  render() {
    if (!this.modalEl) return;

    const analysisBadge = this.usageStatus ? this.usageStatus.analysisBadgeText : "✨ Análises com IA: 2/2 disponíveis";
    const canUse = this.usageStatus ? this.usageStatus.analysisCanUse : true;

    this.modalEl.innerHTML = `
      <div class="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
        
        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-indigo-50/50 via-purple-50/30 to-white dark:from-indigo-950/30 dark:via-slate-900 dark:to-slate-900">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-xl font-bold shadow-md shadow-indigo-500/20">
              ✨
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                Diagnóstico & Análise Financeira por IA
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Insights baseados exclusivamente nos seus dados consolidados</p>
            </div>
          </div>
          <button id="ai-finance-close-btn" class="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <!-- Quota bar -->
        <div class="px-6 py-2 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-xs">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
            canUse ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20" : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
          }">
            <span class="w-2 h-2 rounded-full ${canUse ? "bg-indigo-500 animate-pulse" : "bg-amber-500"}"></span>
            ${analysisBadge}
          </span>
          <span class="text-slate-500 dark:text-slate-400">Renovação automática diária às 00:00</span>
        </div>

        <!-- Content Area -->
        <div class="p-6 overflow-y-auto flex-1 space-y-6">
          ${this.renderBodyContent()}
        </div>

        <!-- Footer -->
        <div class="px-6 py-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs">
          <span class="text-slate-500">Cálculos matemáticos realizados localmente com precisão pelo KipsonFlow.</span>
          <button id="ai-finance-dismiss-btn" class="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-semibold shadow-sm transition-colors">
            Fechar
          </button>
        </div>

      </div>
    `;

    document.getElementById("ai-finance-close-btn")?.addEventListener("click", () => this.close());
    document.getElementById("ai-finance-dismiss-btn")?.addEventListener("click", () => this.close());
  }

  renderBodyContent() {
    if (this.isLoading) {
      return `
        <div class="py-16 flex flex-col items-center justify-center text-center">
          <div class="w-14 h-14 border-4 border-indigo-500/20 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
          <h4 class="text-base font-bold text-slate-800 dark:text-slate-100">Analisando suas finanças...</h4>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
            Cruzando receitas, despesas fixas, cartões, parcelamentos futuros e categorias para gerar insights personalizados.
          </p>
        </div>
      `;
    }

    if (this.errorMessage) {
      return `
        <div class="p-6 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-center space-y-3">
          <div class="text-3xl">⚠️</div>
          <h4 class="text-sm font-bold text-amber-800 dark:text-amber-300">Atenção</h4>
          <p class="text-xs text-amber-700 dark:text-amber-400 max-w-md mx-auto leading-relaxed">
            ${this.errorMessage}
          </p>
        </div>
      `;
    }

    if (!this.analysisData) {
      return `<p class="text-center text-xs text-slate-500">Nenhum dado retornado.</p>`;
    }

    const a = this.analysisData;
    const scoreColor = (a.score || 70) >= 70 ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20" : (a.score || 70) >= 50 ? "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20" : "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20";

    return `
      <!-- Status & Headline -->
      <div class="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Diagnóstico Executivo</span>
          <h4 class="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5 leading-snug">
            ${a.headline || "Resumo Financeiro"}
          </h4>
        </div>
        <div class="flex items-center gap-2 px-3.5 py-1.5 rounded-xl border font-bold text-xs ${scoreColor}">
          <span>Saúde: ${a.healthStatus || "Equilibrada"}</span>
          ${a.score ? `<span class="opacity-80">(${a.score}/100)</span>` : ""}
        </div>
      </div>

      <!-- Resumo Narrativo -->
      <div class="prose prose-sm dark:prose-invert max-w-none text-xs leading-relaxed text-slate-700 dark:text-slate-300">
        <p class="whitespace-pre-line">${a.summaryText || ""}</p>
      </div>

      <!-- Grid de Destaques e Pontos de Atenção -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        <!-- Pontos Fortes / Destaques -->
        <div class="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 space-y-2">
          <h5 class="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
            <span>✨</span> Destaques Fatos & Positivos
          </h5>
          <ul class="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            ${(a.keyHighlights || []).map(item => `
              <li class="flex items-start gap-2">
                <span class="text-emerald-500 font-bold">•</span>
                <span>${item}</span>
              </li>
            `).join("")}
          </ul>
        </div>

        <!-- Pontos de Atenção -->
        <div class="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 space-y-2">
          <h5 class="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <span>⚠️</span> Pontos de Atenção
          </h5>
          <ul class="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            ${(a.attentionPoints || []).map(item => `
              <li class="flex items-start gap-2">
                <span class="text-amber-500 font-bold">•</span>
                <span>${item}</span>
              </li>
            `).join("")}
          </ul>
        </div>

      </div>

      <!-- Plano de Ação Recomendado -->
      <div class="p-5 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 space-y-3">
        <h5 class="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
          <span>🎯</span> Recomendações e Próximos Passos
        </h5>
        <div class="space-y-2 text-xs">
          ${(a.actionPlan || []).map((step, idx) => `
            <div class="flex items-start gap-3 p-2.5 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-indigo-100/60 dark:border-slate-700">
              <span class="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                ${idx + 1}
              </span>
              <span class="text-slate-700 dark:text-slate-300">${step}</span>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }
}

export const aiFinanceModal = new AiFinanceModal();
