/**
 * Tela de Salário e Ganhos - FinanFlow (Vanilla JS)
 * Tema "Professional Polish"
 * Permite cadastrar, editar, excluir e projetar fontes de renda (CLT, PJ, Freelance, etc.)
 */

import { state } from "../state.js";
import { addIncome, updateIncome, deleteIncome, creditIncomeToBanks } from "../services/firebase.js";
import { formatCurrency, formatDate, showToast, escapeHtml } from "../utils.js";
import { showConfirmDialog } from "./confirmModal.js";

let isSavingIncome = false;
let currentModalIncome = null; // null = novo, object = editando
let projectionStartMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
let projectionMonthsCount = 12;

// Constantes Oficiais Tributárias Brasileiras (IRRF & INSS 2026 - Lei nº 15.270/2025 & Portaria MPS/MF nº 13/2026)
export const INSS_CEILING_SALARY = 8475.55;
export const INSS_MAX_CONTRIBUTION = 988.09;
export const INSS_BRACKETS = [
  { limit: 1621.00, rate: 0.075 },
  { limit: 2902.84, rate: 0.09 },
  { limit: 4354.27, rate: 0.12 },
  { limit: 8475.55, rate: 0.14 }
];

export const IRRF_DEPENDENT_DEDUCTION = 189.59;
export const IRRF_SIMPLIFIED_DEDUCTION = 607.20; // 25% de 2.428,80
export const IRRF_BRACKETS = [
  { limit: 2428.80, rate: 0.0, deduction: 0.0 },
  { limit: 2826.65, rate: 0.075, deduction: 182.16 },
  { limit: 3751.05, rate: 0.15, deduction: 394.16 },
  { limit: 4664.68, rate: 0.225, deduction: 675.49 },
  { limit: Infinity, rate: 0.275, deduction: 908.73 }
];

// Cálculo de Contribuição Previdenciária Progressiva (INSS 2026)
export function calculateINSS(grossSalary) {
  const gross = Math.max(0, parseFloat(grossSalary) || 0);
  const sal = Math.min(gross, INSS_CEILING_SALARY);
  if (sal <= 0) return 0;

  let inss = 0;
  let prevLimit = 0;
  for (const b of INSS_BRACKETS) {
    if (sal > prevLimit) {
      const taxableInBracket = Math.min(sal, b.limit) - prevLimit;
      inss += taxableInBracket * b.rate;
      prevLimit = b.limit;
    } else {
      break;
    }
  }
  return Math.min(inss, INSS_MAX_CONTRIBUTION);
}

// Cálculo da Redução Especial do IRRF (Lei nº 15.270/2025 - Vigência 2026)
// Até R$ 5.000,00: redução máxima de até R$ 312,89 (zera o imposto devido)
// De R$ 5.000,01 a R$ 7.350,00: R$ 978,62 - (0,133145 * Rendimentos Tributáveis)
// Acima de R$ 7.350,00: redução = 0
export function calculateIRRFReduction(grossTaxableIncome, rawIRRF) {
  const income = Math.max(0, parseFloat(grossTaxableIncome) || 0);
  const rawTax = Math.max(0, parseFloat(rawIRRF) || 0);
  if (income <= 0 || rawTax <= 0) return 0;

  if (income <= 5000.00) {
    // Redução de até R$ 312,89, zerando o imposto apurado na faixa
    return Math.min(rawTax, 312.89);
  } else if (income <= 7350.00) {
    const calculatedRed = 978.62 - (0.133145 * income);
    const reduction = Math.max(0, calculatedRed);
    return Math.min(rawTax, reduction);
  }
  return 0;
}

// Funções de Cálculo Tributário Brasileiro (Estimativas Realistas CLT & PJ 2026)
export function calculateCLTEstimates(grossSalary, dependents = 0, otherDeductions = 0) {
  const gross = Math.max(0, parseFloat(grossSalary) || 0);
  const depsCount = Math.max(0, parseInt(dependents, 10) || 0);
  const other = Math.max(0, parseFloat(otherDeductions) || 0);

  if (gross <= 0) {
    return {
      grossSalary: 0,
      inss: 0,
      inssRateEffective: "0",
      irrf: 0,
      irrfRaw: 0,
      irrfReduction: 0,
      irrfRateEffective: "0",
      netSalary: 0,
      thirteenth: 0,
      vacationThird: 0,
      annualProjection: 0,
      dependents: 0,
      dependentDeduction: 0,
      otherDeductions: 0,
      legalDeductionsTotal: 0,
      simplifiedDeduction: IRRF_SIMPLIFIED_DEDUCTION,
      deductionMethod: "simplified",
      deductionUsed: 0,
      baseIRRF: 0,
      appliedRate: 0,
      appliedDeduction: 0
    };
  }

  // 1. Tabela Progressiva INSS 2026
  const inssRaw = calculateINSS(gross);
  const inss = Math.round(inssRaw * 100) / 100;

  // 2. Comparativo de Deduções do IRRF 2026 (Regra do Desconto Simplificado Mensal)
  // Cenário A: Deduções Legais (INSS + Dependentes * 189,59 + Outras Deduções Oficiais)
  const dependentDeduction = depsCount * IRRF_DEPENDENT_DEDUCTION;
  const legalDeductionsTotal = inss + dependentDeduction + other;

  // Cenário B: Desconto Simplificado Mensal (R$ 607,20)
  // A legislação oficial estabelece o uso automático da opção mais vantajosa (menor base/imposto).
  const useSimplified = IRRF_SIMPLIFIED_DEDUCTION > legalDeductionsTotal;
  const deductionUsed = useSimplified ? IRRF_SIMPLIFIED_DEDUCTION : legalDeductionsTotal;
  const deductionMethod = useSimplified ? "simplified" : "legal";

  const baseIRRF = Math.max(0, gross - deductionUsed);

  // 3. Tabela Progressiva Mensal do IRRF 2026
  let rawIRRF = 0;
  let appliedRate = 0;
  let appliedDeduction = 0;

  if (baseIRRF > 0) {
    for (const bracket of IRRF_BRACKETS) {
      if (baseIRRF <= bracket.limit) {
        appliedRate = bracket.rate;
        appliedDeduction = bracket.deduction;
        rawIRRF = Math.max(0, (baseIRRF * appliedRate) - appliedDeduction);
        break;
      }
    }
  }
  rawIRRF = Math.round(rawIRRF * 100) / 100;

  // 4. Redução Especial do IRRF (Lei nº 15.270/2025)
  const rawReduction = calculateIRRFReduction(gross, rawIRRF);
  const irrfReduction = Math.round(rawReduction * 100) / 100;
  const irrf = Math.max(0, Math.round((rawIRRF - irrfReduction) * 100) / 100);

  // 5. Salário Líquido (Bruto - INSS - IRRF Final - Outras Deduções)
  const netSalary = Math.max(0, Math.round((gross - inss - irrf - other) * 100) / 100);
  const thirteenth = netSalary;
  const vacationThird = Math.round((netSalary / 3) * 100) / 100;
  const annualProjection = Math.round(((netSalary * 12) + thirteenth + vacationThird) * 100) / 100;

  return {
    grossSalary: gross,
    inss: inss,
    inssRateEffective: gross > 0 ? ((inss / gross) * 100).toFixed(1) : "0",
    irrf: irrf,
    irrfRaw: rawIRRF,
    irrfReduction: irrfReduction,
    irrfRateEffective: gross > 0 ? ((irrf / gross) * 100).toFixed(1) : "0",
    netSalary: netSalary,
    thirteenth: thirteenth,
    vacationThird: vacationThird,
    annualProjection: annualProjection,
    // Metadados transparentes do cálculo:
    dependents: depsCount,
    dependentDeduction: Math.round(dependentDeduction * 100) / 100,
    otherDeductions: other,
    legalDeductionsTotal: Math.round(legalDeductionsTotal * 100) / 100,
    simplifiedDeduction: IRRF_SIMPLIFIED_DEDUCTION,
    deductionMethod: deductionMethod,
    deductionUsed: Math.round(deductionUsed * 100) / 100,
    baseIRRF: Math.round(baseIRRF * 100) / 100,
    appliedRate: appliedRate * 100,
    appliedDeduction: appliedDeduction
  };
}

export function calculatePJEstimates(monthlyRevenue, taxRate = 6.0, monthlyCosts = 0, proLabore = 0) {
  const rev = parseFloat(monthlyRevenue) || 0;
  const rate = parseFloat(taxRate) || 0;
  const costs = parseFloat(monthlyCosts) || 0;
  const pl = parseFloat(proLabore) || 0;

  const taxes = (rev * rate) / 100;
  // INSS sobre Pró-Labore (11% retido da empresa + IRRF s/ Pró-labore se aplicável)
  const inssPL = pl > 0 ? pl * 0.11 : 0;
  const netEstimated = Math.max(0, rev - taxes - costs - inssPL);
  const annualRevenue = rev * 12;
  const annualNet = netEstimated * 12;

  return {
    monthlyRevenue: rev,
    taxRate: rate,
    taxAmount: parseFloat(taxes.toFixed(2)),
    costs: costs,
    proLabore: pl,
    inssPL: parseFloat(inssPL.toFixed(2)),
    netAmount: parseFloat(netEstimated.toFixed(2)),
    annualRevenue: parseFloat(annualRevenue.toFixed(2)),
    annualNet: parseFloat(annualNet.toFixed(2))
  };
}

export function renderIncomesView(container) {
  const incomes = state.incomes || [];
  const currentYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

  // 1. Cálculos de Indicadores dos Ganhos
  const monthlyIncomes = state.getIncomesForMonth(currentYM);
  const totalMonthlyNet = monthlyIncomes.reduce((acc, curr) => acc + (parseFloat(curr.calculatedMonthlyAmount) || 0), 0);
  
  const cltIncomes = incomes.filter(i => i.regime === "CLT");
  const pjIncomes = incomes.filter(i => i.regime === "PJ" || i.regime === "Autônomo");
  const otherIncomes = incomes.filter(i => i.regime !== "CLT" && i.regime !== "PJ" && i.regime !== "Autônomo");

  const totalCLTNet = cltIncomes.reduce((acc, curr) => acc + (parseFloat(curr.netAmount) || 0), 0);
  const totalPJNet = pjIncomes.reduce((acc, curr) => acc + (parseFloat(curr.netAmount) || 0), 0);
  const totalOtherNet = otherIncomes.reduce((acc, curr) => acc + (parseFloat(curr.netAmount) || 0), 0);

  // Projeção anual total de ganhos
  const annualProjectionSum = incomes.reduce((acc, curr) => {
    if (curr.regime === "CLT" && curr.cltDetails && curr.cltDetails.annualProjection) {
      return acc + parseFloat(curr.cltDetails.annualProjection);
    }
    if (curr.regime === "PJ" && curr.pjDetails && curr.pjDetails.annualNet) {
      return acc + parseFloat(curr.pjDetails.annualNet);
    }
    const val = parseFloat(curr.netAmount) || parseFloat(curr.grossAmount) || 0;
    if (curr.frequency === "Anual") return acc + val;
    if (curr.frequency === "Única") return acc + val;
    if (curr.frequency === "Semanal") return acc + (val * 52);
    return acc + (val * 12);
  }, 0);

  // 2. Projeção Financeira dos Próximos Meses (Cruzando com Despesas Existentes)
  const projectionList = state.getFinancialProjection(projectionStartMonth, projectionMonthsCount);
  const projTotalIncomes = projectionList.reduce((acc, row) => acc + (parseFloat(row.incomes) || 0), 0);
  const projTotalExpenses = projectionList.reduce((acc, row) => acc + (parseFloat(row.expenses) || 0), 0);
  const projNetResult = projTotalIncomes - projTotalExpenses;
  const projFinalBalance = projectionList.length > 0 ? projectionList[projectionList.length - 1].accumulated : 0;

  container.innerHTML = `
    <section class="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl mx-auto w-full">
      
      <!-- Cabeçalho da Tela -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <span>💰 Salário e Ganhos</span>
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Gerencie suas fontes de renda (CLT, PJ, Freelance), simuladores de descontos e projeção financeira anual
          </p>
        </div>

        <button id="btn-open-add-income" class="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg text-sm font-semibold shadow-sm transition-all flex items-center gap-2 cursor-pointer self-start sm:self-auto active:scale-[0.98]">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
          <span>+ Adicionar ganho</span>
        </button>
      </div>

      <!-- 4 Cards de Resumo Executivo de Ganhos -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <!-- Card 1: Ganhos Líquidos Mensais Atuais -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider mb-1">Renda Mensal Prevista</p>
            <h3 class="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">${formatCurrency(totalMonthlyNet)}</h3>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-3 font-medium">
            ${incomes.length} fonte(s) cadastrada(s)
          </p>
        </div>

        <!-- Card 2: Salários CLT -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-blue-700 dark:text-blue-300 font-bold uppercase tracking-wider mb-1">Total CLT (Líquido)</p>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalCLTNet)}</h3>
          </div>
          <p class="text-xs text-blue-700 dark:text-blue-300 mt-3 font-medium">
            ${cltIncomes.length} contrato(s) CLT
          </p>
        </div>

        <!-- Card 3: PJ / Freelance / Outros -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-indigo-700 dark:text-indigo-300 font-bold uppercase tracking-wider mb-1">PJ & Renda Extra</p>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(totalPJNet + totalOtherNet)}</h3>
          </div>
          <p class="text-xs text-indigo-700 dark:text-indigo-300 mt-3 font-medium">
            ${pjIncomes.length + otherIncomes.length} fonte(s) flexíveis
          </p>
        </div>

        <!-- Card 4: Projeção Anual Estimada -->
        <div class="bg-white dark:bg-slate-900 p-5 border border-emerald-200 dark:border-emerald-900/60 rounded-xl shadow-xs bg-emerald-50/30 dark:bg-emerald-950/20 flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-emerald-800 dark:text-emerald-300 font-bold uppercase tracking-wider mb-1">Projeção Anual (12 Meses)</p>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">${formatCurrency(annualProjectionSum)}</h3>
          </div>
          <p class="text-xs text-emerald-800 dark:text-emerald-300 mt-3 font-medium">
            Inclui 13º e 1/3 férias quando aplicável
          </p>
        </div>

      </div>

      <!-- Seção: Lista de Fontes de Renda Cadastradas -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 class="font-bold text-slate-900 dark:text-white text-base">Fontes de Renda Cadastradas</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Edite, visualize o detalhamento tributário ou cadastre novas receitas</p>
          </div>
          <span class="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
            ${incomes.length} registro(s)
          </span>
        </div>

        ${incomes.length === 0 ? `
          <div class="p-12 text-center flex flex-col items-center justify-center">
            <div class="w-14 h-14 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-full flex items-center justify-center mb-3">
              <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </div>
            <h4 class="font-bold text-slate-800 dark:text-white text-base">Nenhuma fonte de renda cadastrada</h4>
            <p class="text-xs text-slate-400 max-w-sm mt-1 mb-4">Adicione seu salário CLT, contratos PJ, comissões ou receitas extras para ter previsibilidade e projeção financeira.</p>
            <button id="btn-empty-add-income" class="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
              + Cadastrar primeiro ganho
            </button>
          </div>
        ` : `
          <!-- Desktop Table -->
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr class="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th class="py-3.5 px-4">Descrição / Nome</th>
                  <th class="py-3.5 px-4">Regime / Tipo</th>
                  <th class="py-3.5 px-4">Frequência</th>
                  <th class="py-3.5 px-4 text-right">Valor Bruto</th>
                  <th class="py-3.5 px-4 text-right">Valor Líquido</th>
                  <th class="py-3.5 px-4">Destino Bancário</th>
                  <th class="py-3.5 px-4 text-center">Status / Crédito</th>
                  <th class="py-3.5 px-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                ${incomes.map(item => {
                  const isCLT = item.regime === "CLT";
                  const isPJ = item.regime === "PJ";
                  const currentYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
                  
                  // Verifica se já foi creditado no mês atual
                  const hasCreditedThisMonth = (state.bankTransactions || []).some(t => 
                    t.referenceId && t.referenceId.startsWith(`INCOME_${item.id}`) && t.referenceId.includes(currentYM)
                  );

                  // Informações de Destino Bancário
                  let bankDestLabel = "Não vinculado";
                  if (item.bankDestinationType === "split" && Array.isArray(item.splits) && item.splits.length > 0) {
                    const splitNames = item.splits.map(s => {
                      const b = (state.banks || []).find(bank => bank.id === s.bankId);
                      return `${b ? b.name : 'Conta'}: ${formatCurrency(s.amount)}`;
                    }).join(", ");
                    bankDestLabel = `Dividido (${item.splits.length} contas): ${splitNames}`;
                  } else if (item.destinationBankId) {
                    const b = (state.banks || []).find(bank => bank.id === item.destinationBankId);
                    bankDestLabel = b ? b.name : "Conta Bancária";
                  }

                  return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td class="py-3.5 px-4">
                        <div class="font-semibold text-slate-900 dark:text-white">${escapeHtml(item.name)}</div>
                        ${item.notes ? `<div class="text-[11px] text-slate-400 truncate max-w-xs">${escapeHtml(item.notes)}</div>` : ''}
                      </td>
                      <td class="py-3.5 px-4">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${
                            item.regime === 'CLT' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300' :
                            item.regime === 'PJ' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300' :
                            'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                          }">
                            ${item.regime}
                          </span>
                          <span class="text-[11px] text-slate-500 dark:text-slate-400">${item.type}</span>
                        </div>
                      </td>
                      <td class="py-3.5 px-4">
                        <span class="text-slate-700 dark:text-slate-300 font-medium">${item.frequency}</span>
                        ${item.isRecurring ? '<span class="text-[10px] text-emerald-600 dark:text-emerald-400 block font-semibold">● Recorrente</span>' : '<span class="text-[10px] text-slate-400 block">Único</span>'}
                      </td>
                      <td class="py-3.5 px-4 text-right font-medium text-slate-500 dark:text-slate-400">
                        ${formatCurrency(item.grossAmount)}
                      </td>
                      <td class="py-3.5 px-4 text-right">
                        <span class="font-bold text-emerald-600 dark:text-emerald-400">${formatCurrency(item.netAmount)}</span>
                        ${isCLT && item.cltDetails ? `
                          <div class="text-[10px] text-slate-400">INSS: ${formatCurrency(item.cltDetails.inss)} | IRRF: ${formatCurrency(item.cltDetails.irrf)}</div>
                        ` : isPJ && item.pjDetails ? `
                          <div class="text-[10px] text-slate-400">Impostos: ${item.pjDetails.taxRate}% (${formatCurrency(item.pjDetails.taxAmount)})</div>
                        ` : ''}
                      </td>
                      <td class="py-3.5 px-4">
                        <div class="text-xs text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1">
                          <svg class="w-3.5 h-3.5 text-blue-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
                          <span class="truncate max-w-[160px]" title="${escapeHtml(bankDestLabel)}">${escapeHtml(bankDestLabel)}</span>
                        </div>
                      </td>
                      <td class="py-3.5 px-4 text-center">
                        ${hasCreditedThisMonth ? `
                          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>
                            Creditado (${currentYM})
                          </span>
                        ` : `
                          <button type="button" class="btn-credit-income px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:hover:bg-blue-900/60 dark:text-blue-300 text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs" data-id="${item.id}" title="Lançar crédito nas contas bancárias para ${currentYM}">
                            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
                            Creditar no Banco
                          </button>
                        `}
                      </td>
                      <td class="py-3.5 px-4 text-center">
                        <div class="flex items-center justify-center gap-1.5">
                          <button class="btn-edit-income p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer" data-id="${item.id}" title="Editar ganho">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                          </button>
                          <button class="btn-delete-income p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer" data-id="${item.id}" title="Excluir ganho">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>

          <!-- Mobile Cards View -->
          <div class="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            ${incomes.map(item => {
              const isCLT = item.regime === "CLT";
              const isPJ = item.regime === "PJ";
              const currentYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
              const hasCreditedThisMonth = (state.bankTransactions || []).some(t => 
                t.referenceId && t.referenceId.startsWith(`INCOME_${item.id}`) && t.referenceId.includes(currentYM)
              );

              let bankDestLabel = "Não vinculado";
              if (item.bankDestinationType === "split" && Array.isArray(item.splits) && item.splits.length > 0) {
                bankDestLabel = `Dividido (${item.splits.length} contas)`;
              } else if (item.destinationBankId) {
                const b = (state.banks || []).find(bank => bank.id === item.destinationBankId);
                bankDestLabel = b ? b.name : "Conta Bancária";
              }

              return `
                <div class="p-4 space-y-2.5">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <h4 class="text-sm font-semibold text-slate-900 dark:text-white">${escapeHtml(item.name)}</h4>
                      <div class="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.regime === 'CLT' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300' :
                          item.regime === 'PJ' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300' :
                          'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                        }">
                          ${item.regime}
                        </span>
                        <span class="text-[10px] text-slate-500 dark:text-slate-400 font-medium">${item.type}</span>
                        <span class="text-[10px] text-slate-400">• ${item.frequency}</span>
                      </div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                        <span>Destino:</span>
                        <span class="font-semibold text-slate-700 dark:text-slate-300">${escapeHtml(bankDestLabel)}</span>
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <div class="text-base font-bold text-emerald-600 dark:text-emerald-400">${formatCurrency(item.netAmount)}</div>
                      <div class="text-[10px] text-slate-400">Bruto: ${formatCurrency(item.grossAmount)}</div>
                    </div>
                  </div>

                  ${item.notes ? `<p class="text-xs text-slate-400">${escapeHtml(item.notes)}</p>` : ''}

                  <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                    <div>
                      ${hasCreditedThisMonth ? `
                        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                          ✓ Creditado (${currentYM})
                        </span>
                      ` : `
                        <button type="button" class="btn-credit-income px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:hover:bg-blue-900/60 dark:text-blue-300 text-[10px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1" data-id="${item.id}">
                          + Creditar no Banco
                        </button>
                      `}
                    </div>
                    <div class="flex items-center gap-1.5">
                      <button class="btn-edit-income min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-blue-600 dark:text-blue-400 font-semibold cursor-pointer flex items-center gap-1 shadow-xs hover:bg-blue-50 dark:hover:bg-slate-700" data-id="${item.id}">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                        <span>Editar</span>
                      </button>
                      <button class="btn-delete-income min-h-[36px] px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 text-xs text-rose-600 dark:text-rose-400 font-semibold cursor-pointer flex items-center gap-1 shadow-xs hover:bg-rose-100/80 dark:hover:bg-rose-900/50" data-id="${item.id}">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `}
      </div>

      <!-- SEÇÃO: PROJEÇÃO FINANCEIRA COM QUANTIDADE DE MESES CONFIGURÁVEL -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-base flex items-center gap-2">
              <span>📊 Projeção Financeira (${projectionMonthsCount} Meses)</span>
            </h3>
            <p class="text-xs text-slate-400 mt-0.5">
              Cálculo automatizado consultando os ganhos cadastrados e as despesas reais/recorrentes existentes do aplicativo.
            </p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-xs text-slate-500 dark:text-slate-400 font-medium">Início:</span>
            <input type="month" id="input-projection-start" value="${projectionStartMonth}" class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-semibold" />

            <span class="text-xs text-slate-500 dark:text-slate-400 font-medium ml-2">Período:</span>
            <select id="select-projection-months" class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-semibold cursor-pointer">
              <option value="1" ${projectionMonthsCount === 1 ? 'selected' : ''}>1 mês</option>
              <option value="3" ${projectionMonthsCount === 3 ? 'selected' : ''}>3 meses</option>
              <option value="6" ${projectionMonthsCount === 6 ? 'selected' : ''}>6 meses</option>
              <option value="12" ${projectionMonthsCount === 12 ? 'selected' : ''}>12 meses (1 ano)</option>
              <option value="24" ${projectionMonthsCount === 24 ? 'selected' : ''}>24 meses (2 anos)</option>
              <option value="36" ${projectionMonthsCount === 36 ? 'selected' : ''}>36 meses (3 anos)</option>
            </select>
          </div>
        </div>

        <!-- Cards de Resumo da Projeção -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50/50 dark:bg-slate-850/40 border-b border-slate-200 dark:border-slate-800">
          <div class="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
            <p class="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Total de Ganhos</p>
            <p class="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">${formatCurrency(projTotalIncomes)}</p>
          </div>
          <div class="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
            <p class="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Total de Despesas</p>
            <p class="text-base sm:text-lg font-bold text-slate-700 dark:text-slate-300">${formatCurrency(projTotalExpenses)}</p>
          </div>
          <div class="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
            <p class="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Resultado Líquido</p>
            <p class="text-base sm:text-lg font-bold ${projNetResult > 0.001 ? 'text-emerald-600 dark:text-emerald-400' : (projNetResult < -0.001 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300')}">
              ${projNetResult > 0.001 ? '+' : ''}${formatCurrency(projNetResult)}
            </p>
          </div>
          <div class="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
            <p class="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Saldo Final Acumulado</p>
            <p class="text-base sm:text-lg font-bold ${projFinalBalance < -0.001 ? 'text-rose-600 dark:text-rose-400' : (projFinalBalance > 0.001 ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400')}">
              ${formatCurrency(projFinalBalance)}
            </p>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr class="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th class="py-3.5 px-4">Mês</th>
                <th class="py-3.5 px-4 text-right">Ganhos</th>
                <th class="py-3.5 px-4 text-right">Despesas</th>
                <th class="py-3.5 px-4 text-right">Resultado</th>
                <th class="py-3.5 px-4 text-right font-bold">Saldo Acumulado</th>
                <th class="py-3.5 px-4 text-center">Status</th>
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

                const isAccNegative = row.accumulated < -0.001;
                const isAccPositive = row.accumulated > 0.001;
                const accColor = isAccNegative ? 'text-rose-600 dark:text-rose-400' : (isAccPositive ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400');

                return `
                  <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${row.result < -0.001 ? 'bg-rose-50/30 dark:bg-rose-950/10' : ''}">
                    <td class="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                      <span>${row.fullLabel}</span>
                      <span class="text-[10px] text-slate-400 block">${row.yearMonth}</span>
                    </td>
                    <td class="py-3.5 px-4 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      ${formatCurrency(row.incomes)}
                    </td>
                    <td class="py-3.5 px-4 text-right font-medium text-slate-600 dark:text-slate-300">
                      ${formatCurrency(row.expenses)}
                    </td>
                    <td class="py-3.5 px-4 text-right font-bold ${resultColor}">
                      ${resultPrefix}${formatCurrency(row.result)}
                    </td>
                    <td class="py-3.5 px-4 text-right font-bold ${accColor}">
                      ${formatCurrency(row.accumulated)}
                    </td>
                    <td class="py-3.5 px-4 text-center">
                      <span class="px-2 py-0.5 rounded text-[11px] font-bold ${statusBadge}">
                        ${statusLabel}
                      </span>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
            <tfoot class="bg-slate-100/70 dark:bg-slate-800/80 font-bold border-t-2 border-slate-200 dark:border-slate-700 text-xs">
              <tr>
                <td class="py-3.5 px-4 text-slate-900 dark:text-white">Totais Projetados (${projectionList.length} meses)</td>
                <td class="py-3.5 px-4 text-right text-emerald-600 dark:text-emerald-400">${formatCurrency(projTotalIncomes)}</td>
                <td class="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">${formatCurrency(projTotalExpenses)}</td>
                <td class="py-3.5 px-4 text-right ${projNetResult > 0.001 ? 'text-emerald-600 dark:text-emerald-400' : (projNetResult < -0.001 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300')}">
                  ${projNetResult > 0.001 ? '+' : ''}${formatCurrency(projNetResult)}
                </td>
                <td class="py-3.5 px-4 text-right ${projFinalBalance < -0.001 ? 'text-rose-600 dark:text-rose-400' : (projFinalBalance > 0.001 ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400')}">${formatCurrency(projFinalBalance)}</td>
                <td class="py-3.5 px-4 text-center text-slate-500 text-[11px]">Consolidado</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

    </section>

    <!-- MODAL DE CADASTRO / EDIÇÃO DE GANHOS COM SIMULADORES CLT & PJ -->
    <div id="modal-income" class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 hidden">
      <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto flex flex-col">
        
        <!-- Header do Modal -->
        <div class="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div>
            <h3 id="modal-income-title" class="text-lg font-bold text-slate-900 dark:text-white">Adicionar Nova Fonte de Renda</h3>
            <p class="text-xs text-slate-400 mt-0.5">Preencha os dados e utilize os assistentes de cálculo CLT/PJ</p>
          </div>
          <button id="btn-close-income-modal" class="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <!-- Formulário do Modal -->
        <form id="form-income" class="p-6 space-y-4 text-xs sm:text-sm">
          <input type="hidden" id="income-id" value="" />

          <!-- Nome / Descrição -->
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nome / Descrição *</label>
            <input type="text" id="income-name" required placeholder="Ex: Salário Empresa X, Consultoria Tech, Aluguel..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden" />
          </div>

          <!-- Linha: Tipo e Regime -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Tipo de Ganho *</label>
              <select id="income-type" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm">
                <option value="Salário">Salário</option>
                <option value="Renda extra">Renda extra</option>
                <option value="Freelance">Freelance</option>
                <option value="Comissão">Comissão</option>
                <option value="Outros">Outros</option>
              </select>
            </div>

            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Regime de Contratação *</label>
              <select id="income-regime" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                <option value="CLT">CLT (com simulador INSS/IRRF)</option>
                <option value="PJ">PJ (com simulador tributário/custos)</option>
                <option value="Autônomo">Autônomo</option>
                <option value="Outros">Outros</option>
              </select>
            </div>
          </div>

          <!-- ASSISTENTE ESPECÍFICO: SIMULADOR CLT (Aparece dinamicamente quando regime for CLT) -->
          <div id="box-clt-assistant" class="p-4 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                Assistente de Estimativa Salarial CLT
              </span>
              <span class="text-[10px] text-blue-600 dark:text-blue-400 font-medium">Estimativas 2026</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">Dependentes para IRRF</label>
                <input type="number" id="clt-dependents" min="0" value="0" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">Outros Descontos (VT/VR/Plano)</label>
                <input type="number" id="clt-other-deductions" step="0.01" min="0" value="0" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-xs" />
              </div>
            </div>

            <!-- Painel de Resultados CLT -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-blue-200 dark:border-blue-900/60 text-center">
              <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-blue-100 dark:border-blue-900/40">
                <span class="text-[10px] text-slate-400 block">INSS Estimado</span>
                <span id="clt-res-inss" class="text-xs font-bold text-slate-700 dark:text-slate-200">R$ 0,00</span>
              </div>
              <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-blue-100 dark:border-blue-900/40">
                <span class="text-[10px] text-slate-400 block">IRRF Estimado</span>
                <span id="clt-res-irrf" class="text-xs font-bold text-slate-700 dark:text-slate-200">R$ 0,00</span>
              </div>
              <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-blue-100 dark:border-blue-900/40">
                <span class="text-[10px] text-slate-400 block">13º Estimado</span>
                <span id="clt-res-13" class="text-xs font-bold text-emerald-600 dark:text-emerald-400">R$ 0,00</span>
              </div>
              <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-blue-100 dark:border-blue-900/40">
                <span class="text-[10px] text-slate-400 block">Férias + 1/3</span>
                <span id="clt-res-ferias" class="text-xs font-bold text-emerald-600 dark:text-emerald-400">R$ 0,00</span>
              </div>
            </div>

            <!-- Detalhamento Transparente do IRRF 2026 -->
            <div id="clt-irrf-breakdown" class="p-2.5 rounded-lg bg-blue-100/50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/50 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              <div class="flex items-center justify-between font-semibold">
                <span>Base de Cálculo IRRF:</span>
                <span id="clt-res-base-irrf" class="font-bold text-slate-800 dark:text-slate-200">R$ 0,00</span>
              </div>
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                <span>Método mais vantajoso:</span>
                <span id="clt-res-method" class="font-semibold text-blue-600 dark:text-blue-400">Desconto Simplificado</span>
              </div>
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                <span>Alíquota / Parcela a Deduzir:</span>
                <span id="clt-res-rate-deduction" class="font-semibold text-slate-700 dark:text-slate-300">0% (R$ 0,00)</span>
              </div>
              <div id="clt-reduction-row" class="flex items-center justify-between text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                <span>Redução Especial (Lei 15.270):</span>
                <span id="clt-res-reduction">- R$ 0,00</span>
              </div>
            </div>

            <div class="text-[11px] text-blue-700 dark:text-blue-300 font-medium flex items-center justify-between">
              <span>Projeção Anual CLT (13º + Férias):</span>
              <span id="clt-res-annual" class="font-bold text-xs">R$ 0,00</span>
            </div>
          </div>

          <!-- ASSISTENTE ESPECÍFICO: SIMULADOR PJ (Aparece dinamicamente quando regime for PJ) -->
          <div id="box-pj-assistant" class="p-4 bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/60 rounded-xl space-y-3 hidden">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
                Assistente de Estimativa PJ
              </span>
              <span class="text-[10px] text-purple-600 dark:text-purple-400 font-medium">Configurável</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">Alíquota Imposto (%)</label>
                <input type="number" id="pj-tax-rate" step="0.1" min="0" max="50" value="6.0" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">Custos Mensais (R$)</label>
                <input type="number" id="pj-costs" step="0.01" min="0" value="0" placeholder="Contab, tarifas..." class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">Pró-labore (R$)</label>
                <input type="number" id="pj-prolabore" step="0.01" min="0" value="0" placeholder="Opcional" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-xs" />
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-purple-200 dark:border-purple-900/60 text-center">
              <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-purple-100 dark:border-purple-900/40">
                <span class="text-[10px] text-slate-400 block">Impostos Estimados</span>
                <span id="pj-res-taxes" class="text-xs font-bold text-slate-700 dark:text-slate-200">R$ 0,00</span>
              </div>
              <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-purple-100 dark:border-purple-900/40">
                <span class="text-[10px] text-slate-400 block">Faturamento Anual</span>
                <span id="pj-res-annual-rev" class="text-xs font-bold text-purple-600 dark:text-purple-400">R$ 0,00</span>
              </div>
              <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-purple-100 dark:border-purple-900/40">
                <span class="text-[10px] text-slate-400 block">Líquido Anual</span>
                <span id="pj-res-annual-net" class="text-xs font-bold text-emerald-600 dark:text-emerald-400">R$ 0,00</span>
              </div>
            </div>
          </div>

          <!-- Linha: Valor Bruto e Valor Líquido -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor Bruto (R$) *</label>
              <input type="number" id="income-gross" step="0.01" min="0" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor Líquido Recebido (R$) *</label>
              <input type="number" id="income-net" step="0.01" min="0" required placeholder="0.00" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-bold" />
            </div>
          </div>

          <!-- Linha: Frequência, Dia de Recebimento, Início e Término -->
          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Frequência *</label>
              <select id="income-frequency" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm">
                <option value="Mensal">Mensal</option>
                <option value="Semanal">Semanal</option>
                <option value="Anual">Anual</option>
                <option value="Única">Única</option>
              </select>
            </div>

            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1" title="Dia do mês em que o valor entra na conta">Dia Recebimento</label>
              <input type="number" id="income-payment-day" min="1" max="31" placeholder="Ex: 5" value="5" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data de Início *</label>
              <input type="date" id="income-start-date" required value="${new Date().toISOString().split("T")[0]}" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data Término</label>
              <input type="date" id="income-end-date" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm" />
            </div>
          </div>

          <!-- Recorrente Checkbox -->
          <div class="flex items-center gap-2 pt-1">
            <input type="checkbox" id="income-recurring" checked class="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <label for="income-recurring" class="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              Receita recorrente contínua (se repete automaticamente nos próximos meses)
            </label>
          </div>

          <!-- Destinação Bancária / Divisão de Salário -->
          <div class="p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/95 shadow-xs space-y-3">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <div>
                <label class="block font-bold text-slate-900 dark:text-white text-xs sm:text-sm">Destinação da Conta Bancária</label>
                <p class="text-[11px] text-slate-600 dark:text-slate-300">Escolha onde este salário/ganho será creditado ou divida entre contas</p>
              </div>
              <select id="income-bank-dest-type" class="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold cursor-pointer shadow-2xs">
                <option value="single">Conta Única</option>
                <option value="split">Dividir em Múltiplas Contas</option>
                <option value="none">Nenhuma (Apenas informativo)</option>
              </select>
            </div>

            <!-- Destino Único -->
            <div id="box-dest-single" class="pt-1">
              <label class="block font-bold text-slate-800 dark:text-slate-200 text-xs mb-1">Conta de Destino Principal</label>
              <select id="income-destination-bank" class="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs sm:text-sm font-medium">
                <!-- Preenchido dinamicamente -->
              </select>
            </div>

            <!-- Divisão de Contas -->
            <div id="box-dest-split" class="hidden pt-1 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-slate-800 dark:text-slate-200">Divisão do Salário Líquido</span>
                <button type="button" id="btn-add-income-split" class="text-xs text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer flex items-center gap-1">
                  + Adicionar Conta
                </button>
              </div>
              <div id="income-splits-container" class="space-y-2">
                <!-- Linhas de split inseridas dinamicamente -->
              </div>
              <div id="income-split-sum-warning" class="text-xs font-semibold p-2.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hidden"></div>
            </div>
          </div>

          <!-- Observações -->
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observações (Opcional)</label>
            <textarea id="income-notes" rows="2" placeholder="Benefícios, dia do pagamento, dados do contrato..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm"></textarea>
          </div>

          <!-- Footer do Modal com Botões -->
          <div class="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button type="button" id="btn-cancel-income" class="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer">
              Cancelar
            </button>
            <button type="submit" id="btn-submit-income" class="px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all shadow-xs cursor-pointer flex items-center gap-2 active:scale-[0.98]">
              <span>Salvar Ganho</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  `;

  attachIncomesEvents(container);
}

function attachIncomesEvents(container) {
  const modal = container.querySelector("#modal-income");
  const form = container.querySelector("#form-income");
  const modalTitle = container.querySelector("#modal-income-title");
  
  const inputId = container.querySelector("#income-id");
  const inputName = container.querySelector("#income-name");
  const selectType = container.querySelector("#income-type");
  const selectRegime = container.querySelector("#income-regime");
  const inputGross = container.querySelector("#income-gross");
  const inputNet = container.querySelector("#income-net");
  const selectFrequency = container.querySelector("#income-frequency");
  const inputPaymentDay = container.querySelector("#income-payment-day");
  const inputStartDate = container.querySelector("#income-start-date");
  const inputEndDate = container.querySelector("#income-end-date");
  const checkRecurring = container.querySelector("#income-recurring");
  const inputNotes = container.querySelector("#income-notes");

  const boxCLT = container.querySelector("#box-clt-assistant");
  const inputCLTDependents = container.querySelector("#clt-dependents");
  const inputCLTOther = container.querySelector("#clt-other-deductions");
  const cltResINSS = container.querySelector("#clt-res-inss");
  const cltResIRRF = container.querySelector("#clt-res-irrf");
  const cltRes13 = container.querySelector("#clt-res-13");
  const cltResFerias = container.querySelector("#clt-res-ferias");
  const cltResAnnual = container.querySelector("#clt-res-annual");
  const cltResBaseIRRF = container.querySelector("#clt-res-base-irrf");
  const cltResMethod = container.querySelector("#clt-res-method");
  const cltResRateDeduction = container.querySelector("#clt-res-rate-deduction");
  const cltResReduction = container.querySelector("#clt-res-reduction");
  const cltReductionRow = container.querySelector("#clt-reduction-row");

  const boxPJ = container.querySelector("#box-pj-assistant");
  const inputPJTaxRate = container.querySelector("#pj-tax-rate");
  const inputPJCosts = container.querySelector("#pj-costs");
  const inputPJProlabore = container.querySelector("#pj-prolabore");
  const pjResTaxes = container.querySelector("#pj-res-taxes");
  const pjResAnnualRev = container.querySelector("#pj-res-annual-rev");
  const pjResAnnualNet = container.querySelector("#pj-res-annual-net");

  // Função para recalcular simulações ao vivo
  const recalculateAssistants = () => {
    const regime = selectRegime.value;
    const gross = parseFloat(inputGross.value) || 0;

    if (regime === "CLT") {
      boxCLT.classList.remove("hidden");
      boxPJ.classList.add("hidden");

      const deps = parseInt(inputCLTDependents.value, 10) || 0;
      const other = parseFloat(inputCLTOther.value) || 0;
      const clt = calculateCLTEstimates(gross, deps, other);

      cltResINSS.textContent = formatCurrency(clt.inss);
      cltResIRRF.textContent = formatCurrency(clt.irrf);
      cltRes13.textContent = formatCurrency(clt.thirteenth);
      cltResFerias.textContent = formatCurrency(clt.vacationThird);
      cltResAnnual.textContent = formatCurrency(clt.annualProjection);

      if (cltResBaseIRRF) {
        cltResBaseIRRF.textContent = formatCurrency(clt.baseIRRF);
      }
      if (cltResMethod) {
        cltResMethod.textContent = clt.deductionMethod === "simplified"
          ? `Desconto Simplificado (${formatCurrency(clt.simplifiedDeduction)})`
          : `Deduções Legais (${formatCurrency(clt.deductionUsed)})`;
      }
      if (cltResRateDeduction) {
        cltResRateDeduction.textContent = `${clt.appliedRate}% (Ded. ${formatCurrency(clt.appliedDeduction)})`;
      }
      if (cltResReduction && cltReductionRow) {
        if (clt.irrfReduction > 0) {
          cltReductionRow.classList.remove("hidden");
          cltResReduction.textContent = `- ${formatCurrency(clt.irrfReduction)}`;
        } else {
          cltReductionRow.classList.add("hidden");
        }
      }

      if (!inputNet.dataset.manualEdit && clt.netSalary > 0) {
        inputNet.value = clt.netSalary;
      }
    } else if (regime === "PJ") {
      boxCLT.classList.add("hidden");
      boxPJ.classList.remove("hidden");

      const rate = parseFloat(inputPJTaxRate.value) || 6.0;
      const costs = parseFloat(inputPJCosts.value) || 0;
      const pl = parseFloat(inputPJProlabore.value) || 0;
      const pj = calculatePJEstimates(gross, rate, costs, pl);

      pjResTaxes.textContent = formatCurrency(pj.taxAmount);
      pjResAnnualRev.textContent = formatCurrency(pj.annualRevenue);
      pjResAnnualNet.textContent = formatCurrency(pj.annualNet);

      if (!inputNet.dataset.manualEdit && pj.netAmount > 0) {
        inputNet.value = pj.netAmount;
      }
    } else {
      boxCLT.classList.add("hidden");
      boxPJ.classList.add("hidden");
      if (!inputNet.dataset.manualEdit) {
        inputNet.value = gross > 0 ? gross : "";
      }
    }
  };

  selectType.addEventListener("change", () => {
    const tp = selectType.value;
    // Simplifica para Freelance, Comissão, Renda extra ou Outros
    if (tp === "Freelance" || tp === "Comissão" || tp === "Renda extra" || tp === "Outros") {
      if (selectRegime.value === "CLT") {
        selectRegime.value = "Autônomo";
      }
      inputNet.dataset.manualEdit = "";
      recalculateAssistants();
    }
  });

  selectRegime.addEventListener("change", () => {
    inputNet.dataset.manualEdit = "";
    recalculateAssistants();
  });

  inputGross.addEventListener("input", () => {
    const regime = selectRegime.value;
    if (regime !== "CLT" && regime !== "PJ" && !inputNet.dataset.manualEdit) {
      inputNet.value = inputGross.value;
    }
    recalculateAssistants();
  });

  inputNet.addEventListener("input", () => {
    inputNet.dataset.manualEdit = "true";
    const regime = selectRegime.value;
    if (regime !== "CLT" && regime !== "PJ" && (!inputGross.value || inputGross.value === "0")) {
      inputGross.value = inputNet.value;
    }
  });

  if (inputCLTDependents) inputCLTDependents.addEventListener("input", recalculateAssistants);
  if (inputCLTOther) inputCLTOther.addEventListener("input", recalculateAssistants);
  if (inputPJTaxRate) inputPJTaxRate.addEventListener("input", recalculateAssistants);
  if (inputPJCosts) inputPJCosts.addEventListener("input", recalculateAssistants);
  if (inputPJProlabore) inputPJProlabore.addEventListener("input", recalculateAssistants);

  const boxDestSingle = container.querySelector("#box-dest-single");
  const boxDestSplit = container.querySelector("#box-dest-split");
  const selectBankDestType = container.querySelector("#income-bank-dest-type");
  const selectDestBank = container.querySelector("#income-destination-bank");
  const splitsContainer = container.querySelector("#income-splits-container");
  const splitWarning = container.querySelector("#income-split-sum-warning");
  const btnAddSplit = container.querySelector("#btn-add-income-split");

  let currentSplits = [];

  const populateBankSelectOptions = (selectElement, selectedValue = "") => {
    if (!selectElement) return;
    const banks = state.banks || [];
    if (banks.length === 0) {
      selectElement.innerHTML = `<option value="">Nenhuma conta bancária cadastrada</option>`;
      return;
    }
    selectElement.innerHTML = banks.map(b => `
      <option value="${b.id}" ${b.id === selectedValue ? "selected" : ""}>
        ${escapeHtml(b.name)} (${b.accountType})
      </option>
    `).join("");
  };

  const renderSplitsUI = () => {
    if (!splitsContainer) return;
    const banks = state.banks || [];

    if (currentSplits.length === 0) {
      // Cria pelo menos uma linha padrão
      currentSplits = [{ bankId: banks[0]?.id || "", amount: parseFloat(inputNet.value) || 0 }];
    }

    splitsContainer.innerHTML = currentSplits.map((split, index) => `
      <div class="flex items-center gap-2 split-row" data-index="${index}">
        <select class="split-bank-select flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-xs">
          ${banks.map(b => `<option value="${b.id}" ${b.id === split.bankId ? "selected" : ""}>${escapeHtml(b.name)}</option>`).join("")}
        </select>
        <div class="relative w-32">
          <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold">R$</span>
          <input type="number" step="0.01" min="0" value="${split.amount || ''}" class="split-amount-input w-full pl-8 pr-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold text-right" placeholder="0.00" />
        </div>
        ${currentSplits.length > 1 ? `
          <button type="button" class="btn-remove-split p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer" data-index="${index}" title="Remover conta">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        ` : ''}
      </div>
    `).join("");

    // Adiciona listeners para os splits
    splitsContainer.querySelectorAll(".split-bank-select").forEach((sel, idx) => {
      sel.addEventListener("change", (e) => {
        currentSplits[idx].bankId = e.target.value;
      });
    });

    splitsContainer.querySelectorAll(".split-amount-input").forEach((inp, idx) => {
      inp.addEventListener("input", (e) => {
        currentSplits[idx].amount = parseFloat(e.target.value) || 0;
        validateSplitsSum();
      });
    });

    splitsContainer.querySelectorAll(".btn-remove-split").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-index"), 10);
        currentSplits.splice(idx, 1);
        renderSplitsUI();
        validateSplitsSum();
      });
    });

    validateSplitsSum();
  };

  const validateSplitsSum = () => {
    if (!splitWarning) return;
    const netVal = parseFloat(inputNet.value) || 0;
    const totalSplits = currentSplits.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
    const diff = netVal - totalSplits;

    if (Math.abs(diff) < 0.01) {
      splitWarning.className = "text-xs font-semibold p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 block";
      splitWarning.textContent = `✓ Soma distribuída perfeita: ${formatCurrency(totalSplits)} de ${formatCurrency(netVal)}`;
    } else if (diff < 0) {
      splitWarning.className = "text-xs font-semibold p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 block";
      splitWarning.textContent = `⚠️ A soma excede o salário líquido em ${formatCurrency(Math.abs(diff))} (Total: ${formatCurrency(totalSplits)} / Líquido: ${formatCurrency(netVal)})`;
    } else {
      splitWarning.className = "text-xs font-semibold p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 block";
      splitWarning.textContent = `Falta distribuir ${formatCurrency(diff)} para atingir o líquido total (${formatCurrency(totalSplits)} de ${formatCurrency(netVal)})`;
    }
  };

  if (selectBankDestType) {
    selectBankDestType.addEventListener("change", () => {
      const mode = selectBankDestType.value;
      if (mode === "single") {
        boxDestSingle?.classList.remove("hidden");
        boxDestSplit?.classList.add("hidden");
      } else if (mode === "split") {
        boxDestSingle?.classList.add("hidden");
        boxDestSplit?.classList.remove("hidden");
        renderSplitsUI();
      } else {
        boxDestSingle?.classList.add("hidden");
        boxDestSplit?.classList.add("hidden");
      }
    });
  }

  if (btnAddSplit) {
    btnAddSplit.addEventListener("click", () => {
      const banks = state.banks || [];
      const netVal = parseFloat(inputNet.value) || 0;
      const currentSum = currentSplits.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
      const remaining = Math.max(0, netVal - currentSum);
      currentSplits.push({ bankId: banks[0]?.id || "", amount: remaining });
      renderSplitsUI();
    });
  }

  // Abertura do Modal
  const openModal = (income = null) => {
    currentModalIncome = income;
    inputNet.dataset.manualEdit = "";
    populateBankSelectOptions(selectDestBank, income ? income.destinationBankId : (state.banks[0]?.id || ""));

    if (income) {
      modalTitle.textContent = "Editar Fonte de Renda";
      inputId.value = income.id || "";
      inputName.value = income.name || "";
      selectType.value = income.type || "Salário";
      selectRegime.value = income.regime || "CLT";
      inputGross.value = income.grossAmount || "";
      inputNet.value = income.netAmount || "";
      selectFrequency.value = income.frequency || "Mensal";
      if (inputPaymentDay) {
        inputPaymentDay.value = income.paymentDay ? income.paymentDay : (income.startDate ? parseInt(income.startDate.split("-")[2], 10) || 5 : 5);
      }
      inputStartDate.value = income.startDate || new Date().toISOString().split("T")[0];
      inputEndDate.value = income.endDate || "";
      checkRecurring.checked = income.isRecurring !== undefined ? Boolean(income.isRecurring) : true;
      inputNotes.value = income.notes || "";

      if (selectBankDestType) selectBankDestType.value = income.bankDestinationType || "single";
      if (income.bankDestinationType === "split" && Array.isArray(income.splits)) {
        currentSplits = JSON.parse(JSON.stringify(income.splits));
      } else {
        currentSplits = [{ bankId: income.destinationBankId || state.banks[0]?.id || "", amount: income.netAmount || 0 }];
      }

      if (income.cltDetails) {
        if (inputCLTDependents) inputCLTDependents.value = income.cltDetails.dependents || 0;
      }
      if (income.pjDetails) {
        if (inputPJTaxRate) inputPJTaxRate.value = income.pjDetails.taxRate || 6.0;
        if (inputPJCosts) inputPJCosts.value = income.pjDetails.costs || 0;
        if (inputPJProlabore) inputPJProlabore.value = income.pjDetails.proLabore || 0;
      }
    } else {
      modalTitle.textContent = "Adicionar Nova Fonte de Renda";
      form.reset();
      inputId.value = "";
      inputStartDate.value = new Date().toISOString().split("T")[0];
      if (inputPaymentDay) inputPaymentDay.value = 5;
      checkRecurring.checked = true;
      selectRegime.value = "CLT";
      selectType.value = "Salário";
      selectFrequency.value = "Mensal";
      if (selectBankDestType) selectBankDestType.value = "single";
      currentSplits = [{ bankId: state.banks[0]?.id || "", amount: 0 }];
    }

    if (selectBankDestType) {
      const mode = selectBankDestType.value;
      if (mode === "single") {
        boxDestSingle?.classList.remove("hidden");
        boxDestSplit?.classList.add("hidden");
      } else if (mode === "split") {
        boxDestSingle?.classList.add("hidden");
        boxDestSplit?.classList.remove("hidden");
        renderSplitsUI();
      } else {
        boxDestSingle?.classList.add("hidden");
        boxDestSplit?.classList.add("hidden");
      }
    }

    recalculateAssistants();
    modal.classList.remove("hidden");
  };

  const closeModal = () => {
    modal.classList.add("hidden");
    currentModalIncome = null;
  };

  // Botões de Abrir Modal
  const btnOpen = container.querySelector("#btn-open-add-income");
  const btnEmpty = container.querySelector("#btn-empty-add-income");
  const btnClose = container.querySelector("#btn-close-income-modal");
  const btnCancel = container.querySelector("#btn-cancel-income");

  if (btnOpen) btnOpen.addEventListener("click", () => openModal(null));
  if (btnEmpty) btnEmpty.addEventListener("click", () => openModal(null));
  if (btnClose) btnClose.addEventListener("click", closeModal);
  if (btnCancel) btnCancel.addEventListener("click", closeModal);

  // Submissão do Formulário de Ganho
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSavingIncome) return;
    isSavingIncome = true;

    const submitBtn = form.querySelector("#btn-submit-income");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `
        <svg class="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <span>Salvando...</span>
      `;
    }

    try {
      const userId = state.currentUser ? state.currentUser.uid : "demo-user-default";
      const incomeId = inputId.value;
      const name = inputName.value.trim();
      const type = selectType.value;
      const regime = selectRegime.value;
      const grossAmount = parseFloat(inputGross.value) || 0;
      const netAmount = parseFloat(inputNet.value) || grossAmount;
      const frequency = selectFrequency.value;
      const paymentDay = inputPaymentDay ? (parseInt(inputPaymentDay.value, 10) || 5) : 5;
      const startDate = inputStartDate.value;
      const endDate = inputEndDate.value || null;
      const isRecurring = checkRecurring.checked;
      const notes = inputNotes.value.trim();

      const bankDestinationType = selectBankDestType ? selectBankDestType.value : "single";
      const destinationBankId = selectDestBank ? selectDestBank.value : null;
      const splits = currentSplits.map(s => ({ bankId: s.bankId, amount: parseFloat(s.amount) || 0 }));

      // Validação de Splits
      if (bankDestinationType === "split") {
        const totalSplits = splits.reduce((acc, curr) => acc + curr.amount, 0);
        if (totalSplits > netAmount + 0.01) {
          showToast("A soma da divisão entre contas não pode exceder o valor líquido.", "error");
          isSavingIncome = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `<span>Salvar Ganho</span>`;
          }
          return;
        }
      }

      // Detalhes extras
      let cltDetails = null;
      let pjDetails = null;

      if (regime === "CLT") {
        const deps = parseInt(inputCLTDependents?.value, 10) || 0;
        const other = parseFloat(inputCLTOther?.value) || 0;
        cltDetails = {
          ...calculateCLTEstimates(grossAmount, deps, other),
          dependents: deps,
          otherDeductions: other
        };
      } else if (regime === "PJ") {
        const rate = parseFloat(inputPJTaxRate?.value) || 6.0;
        const costs = parseFloat(inputPJCosts?.value) || 0;
        const pl = parseFloat(inputPJProlabore?.value) || 0;
        pjDetails = calculatePJEstimates(grossAmount, rate, costs, pl);
      }

      const payload = {
        name,
        type,
        regime,
        grossAmount,
        netAmount,
        paymentDay,
        frequency,
        startDate,
        endDate,
        isRecurring,
        notes,
        bankDestinationType,
        destinationBankId,
        splits,
        cltDetails,
        pjDetails
      };

      if (incomeId) {
        const res = await updateIncome(userId, incomeId, payload);
        if (res.success) {
          closeModal();
          showToast("Fonte de renda atualizada!", "success");
          const updated = state.incomes.map(i => i.id === incomeId ? { ...i, ...payload } : i);
          state.setIncomes(updated);
        } else {
          showToast(res.error || "Erro ao atualizar ganho.", "error");
        }
      } else {
        const res = await addIncome(userId, payload);
        if (res.success) {
          closeModal();
          showToast("Fonte de renda cadastrada!", "success");
          const newDoc = res.income || { id: res.id, ...payload };
          const updated = [newDoc, ...state.incomes.filter(i => i.id !== newDoc.id)];
          state.setIncomes(updated);
        } else {
          showToast(res.error || "Erro ao cadastrar ganho.", "error");
        }
      }
    } catch (err) {
      console.error("Erro ao salvar ganho:", err);
      showToast("Ocorreu um erro ao salvar o ganho.", "error");
    } finally {
      isSavingIncome = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span>Salvar Ganho</span>`;
      }
    }
  });

  // Ação de Creditar Salário nas Contas Bancárias
  container.querySelectorAll(".btn-credit-income").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      const income = state.incomes.find(i => i.id === id);
      if (!income) return;

      const currentYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
      const userId = state.currentUser ? state.currentUser.uid : "demo-user-default";

      btn.disabled = true;
      btn.textContent = "Creditando...";

      try {
        const res = await creditIncomeToBanks(userId, { income, yearMonth: currentYM });
        if (res.success) {
          showToast(`Salário "${income.name}" creditado com sucesso nas contas!`, "success");
          renderIncomesView(container);
        } else {
          showToast(res.error || "Erro ao creditar salário nas contas.", "error");
          btn.disabled = false;
          btn.textContent = "Creditar no Banco";
        }
      } catch (e) {
        showToast("Erro inesperado ao lançar crédito.", "error");
        btn.disabled = false;
        btn.textContent = "Creditar no Banco";
      }
    });
  });

  // Ações de Editar e Excluir
  container.querySelectorAll(".btn-edit-income").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const income = state.incomes.find(i => i.id === id);
      if (income) openModal(income);
    });
  });

  container.querySelectorAll(".btn-delete-income").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-id");
      const income = (state.incomes || []).find(i => i.id === id);
      if (!income) return;

      const creditedTx = (state.bankTransactions || []).filter(t => 
        t.incomeId === id || t.sourceIncomeId === id || 
        (t.type === "INCOME" && t.description && income.name && t.description.toLowerCase().includes(income.name.toLowerCase()))
      );
      const netVal = parseFloat(income.netAmount || income.grossAmount || 0);

      const detailsList = [
        `Nome: ${income.name}`,
        `Tipo / Regime: ${income.type || "Ganho"} (${income.regime || "Geral"})`,
        `Valor: R$ ${netVal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      ];

      if (creditedTx.length > 0) {
        detailsList.push(`ℹ️ Existem ${creditedTx.length} movimentações já creditadas no seu extrato bancário (permanecerão preservadas).`);
      }
      detailsList.push("ℹ️ Os próximos lançamentos futuros deixarão de ser projetados.");

      showConfirmDialog({
        title: "Excluir Fonte de Renda",
        message: `Deseja realmente excluir o cadastro da renda "${income.name}"?`,
        details: detailsList,
        confirmText: "Excluir Renda",
        cancelText: "Cancelar",
        danger: true,
        onConfirm: async () => {
          const userId = (state.currentUser && state.currentUser.uid) ? state.currentUser.uid : "demo-user-default";
          const res = await deleteIncome(userId, id);
          if (res && res.success) {
            showToast(`Fonte de renda "${income.name}" removida com sucesso!`, "info");
            const updated = (state.incomes || []).filter(i => i.id !== id);
            state.setIncomes(updated);
            renderIncomesView(container);
          } else {
            showToast(res?.error || "Erro ao excluir renda.", "error");
          }
        }
      });
    });
  });

  // Controles de Projeção Financeira
  const inputProjStart = container.querySelector("#input-projection-start");
  const selectProjMonths = container.querySelector("#select-projection-months");

  if (inputProjStart) {
    inputProjStart.addEventListener("change", (e) => {
      projectionStartMonth = e.target.value;
      renderIncomesView(container);
    });
  }

  if (selectProjMonths) {
    selectProjMonths.addEventListener("change", (e) => {
      projectionMonthsCount = parseInt(e.target.value, 10) || 12;
      renderIncomesView(container);
    });
  }
}
