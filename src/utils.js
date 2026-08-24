/**
 * Utilitários e Formatações para a Aplicação Financeira
 */

export const CATEGORIES = [
  { id: "Alimentação", name: "Alimentação", color: "#F59E0B", icon: "utensils", bgLight: "bg-amber-50 text-amber-700 border-amber-200" },
  { id: "Moradia", name: "Moradia", color: "#3B82F6", icon: "home", bgLight: "bg-blue-50 text-blue-700 border-blue-200" },
  { id: "Transporte", name: "Transporte", color: "#10B981", icon: "car", bgLight: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { id: "Saúde", name: "Saúde", color: "#EF4444", icon: "heart-pulse", bgLight: "bg-rose-50 text-rose-700 border-rose-200" },
  { id: "Educação", name: "Educação", color: "#8B5CF6", icon: "graduation-cap", bgLight: "bg-purple-50 text-purple-700 border-purple-200" },
  { id: "Lazer", name: "Lazer", color: "#EC4899", icon: "film", bgLight: "bg-pink-50 text-pink-700 border-pink-200" },
  { id: "Vestuário", name: "Vestuário", color: "#14B8A6", icon: "shirt", bgLight: "bg-teal-50 text-teal-700 border-teal-200" },
  { id: "Assinaturas", name: "Assinaturas & Contas", color: "#6366F1", icon: "credit-card", bgLight: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { id: "Outros", name: "Outros Gastos", color: "#6B7280", icon: "circle-ellipsis", bgLight: "bg-slate-50 text-slate-700 border-slate-200" }
];

export const WEEK_DAYS = [
  { id: 0, label: "Dom", name: "Domingo" },
  { id: 1, label: "Seg", name: "Segunda" },
  { id: 2, label: "Ter", name: "Terça" },
  { id: 3, label: "Qua", name: "Quarta" },
  { id: 4, label: "Qui", name: "Quinta" },
  { id: 5, label: "Sex", name: "Sexta" },
  { id: 6, label: "Sáb", name: "Sábado" }
];

export const WEEKS_OF_MONTH = [
  { id: 1, label: "1ª semana", short: "1ª sem" },
  { id: 2, label: "2ª semana", short: "2ª sem" },
  { id: 3, label: "3ª semana", short: "3ª sem" },
  { id: 4, label: "4ª semana", short: "4ª sem" },
  { id: 5, label: "5ª semana", short: "5ª sem" }
];

export const STATUS_LIST = [
  { id: "Pago", name: "Pago", color: "emerald", badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800" },
  { id: "Pendente", name: "Pendente", color: "amber", badgeClass: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800" },
  { id: "Agendado", name: "Agendado", color: "sky", badgeClass: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800" }
];

export const PAYMENT_METHODS = [
  "Pix",
  "Cartão de crédito",
  "Cartão de débito",
  "Dinheiro",
  "Boleto",
  "Transferência",
  "Outro"
];

export const PERIODICITIES = [
  "Mensal",
  "Semanal",
  "Anual"
];

export const LAUNCH_TYPES = [
  { id: "unica", name: "Única", badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
  { id: "recorrente", name: "Fixa / Recorrente", badge: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
  { id: "parcelada", name: "Parcelada", badge: "bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300" }
];

export function getTipoLancamento(item) {
  if (!item) return "unica";
  if (item.tipoLancamento) return item.tipoLancamento;
  if (item.idParcelamento || (item.numeroParcelas && item.numeroParcelas > 1)) return "parcelada";
  if (item.isFixed === true || item.isFixed === "Sim" || item.isFixed === "true" || item.despesaFixa === "Sim") return "recorrente";
  return "unica";
}

// Calcula a data de vencimento de um pagamento/fatura no cartão de crédito/débito
// Regra: se a data do cadastro/compra for após o dia de vencimento do cartão, joga para o próximo mês
export function calculateCardPaymentDueDate(baseDateStr, cardDueDay) {
  if (!baseDateStr || !cardDueDay) return baseDateStr || getTodayDateString();
  
  const parts = baseDateStr.split("-");
  if (parts.length !== 3) return baseDateStr;

  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10); // 1-12
  const day = parseInt(parts[2], 10);
  const dueDayNum = parseInt(cardDueDay, 10);

  if (isNaN(dueDayNum) || dueDayNum < 1 || dueDayNum > 31) return baseDateStr;

  // Se o dia da compra/despesa for após o dia de vencimento do cartão:
  // O vencimento cai no mês subsequente
  let targetYear = year;
  let targetMonth = month; // 1-12

  if (day > dueDayNum) {
    targetMonth += 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
  }

  // Ajusta o dia para não estourar o número de dias do mês alvo (ex: 28 em Fev, 30 em Abr)
  const daysInTargetMonth = new Date(targetYear, targetMonth, 0).getDate();
  const finalDay = Math.min(dueDayNum, daysInTargetMonth);

  return `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(finalDay).padStart(2, "0")}`;
}

// Calcula a data de uma parcela somando N meses com tratamento de dias de fim de mês
export function calculateInstallmentDate(startDateStr, installmentIndex) {
  if (!startDateStr) return getTodayDateString();
  const parts = startDateStr.split("-");
  if (parts.length !== 3) return startDateStr;
  
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 0-indexed
  const day = parseInt(parts[2], 10);

  const targetMonthIndex = month + installmentIndex;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = targetMonthIndex % 12;

  const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const targetDay = Math.min(day, daysInTargetMonth);

  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`;
}

export function getPaymentMethodInfo(method) {
  const m = method || "Outro";
  const map = {
    "Pix": { name: "Pix", icon: "zap", color: "#10B981", badge: "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300" },
    "Cartão de crédito": { name: "Cartão de crédito", icon: "credit-card", color: "#8B5CF6", badge: "bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300" },
    "Cartão de débito": { name: "Cartão de débito", icon: "credit-card", color: "#3B82F6", badge: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300" },
    "Dinheiro": { name: "Dinheiro", icon: "banknote", color: "#F59E0B", badge: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300" },
    "Boleto": { name: "Boleto", icon: "barcode", color: "#EC4899", badge: "bg-pink-50 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300" },
    "Transferência": { name: "Transferência", icon: "arrow-left-right", color: "#6366F1", badge: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300" },
    "Outro": { name: "Outro", icon: "circle", color: "#6B7280", badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" }
  };
  return map[m] || { name: m, icon: "circle", color: "#6B7280", badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" };
}

export function getCategoryInfo(categoryName, customList = []) {
  const dynamicCustom = (typeof window !== "undefined" && window._finanFlowState?.categories) ? window._finanFlowState.categories : [];
  const all = [...(customList || []), ...dynamicCustom, ...CATEGORIES];
  
  if (!categoryName) {
    return {
      id: "Outros",
      name: "Outros",
      color: "#6B7280",
      icon: "circle-ellipsis",
      bgLight: "bg-slate-50 text-slate-700 border-slate-200"
    };
  }

  const found = all.find(c => c && (c.id === categoryName || c.name === categoryName || (c.name && c.name.toLowerCase() === String(categoryName).toLowerCase())));
  if (found) {
    return {
      id: found.id || found.name,
      name: found.name,
      color: found.color || "#6366F1",
      icon: found.icon || "tag",
      bgLight: found.bgLight || "bg-indigo-50 text-indigo-700 border-indigo-200"
    };
  }

  // Fallback se for uma categoria personalizada cujo ID foi salvo diretamente
  return {
    id: categoryName,
    name: categoryName,
    color: "#6366F1",
    icon: "tag",
    bgLight: "bg-indigo-50 text-indigo-700 border-indigo-200"
  };
}

export function formatDaysOfWeekList(days) {
  if (!days || !Array.isArray(days) || days.length === 0) return "Todos os dias da semana";
  if (days.length === 7) return "Todos os dias";
  
  const sorted = [...days].sort((a, b) => a - b);
  // Check if Segunda a Sexta (1,2,3,4,5)
  if (sorted.length === 5 && sorted.every((d, i) => d === i + 1)) {
    return "Segunda a sexta";
  }
  // Check if Fim de semana (0, 6)
  if (sorted.length === 2 && sorted.includes(0) && sorted.includes(6)) {
    return "Fim de semana (Sáb e Dom)";
  }

  const names = sorted.map(d => {
    const item = WEEK_DAYS.find(w => w.id === d);
    return item ? item.name : "";
  }).filter(Boolean);

  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export function formatWeeksOfMonthList(weeks) {
  if (!weeks || !Array.isArray(weeks) || weeks.length === 0 || weeks.length === 5) {
    return "Todas as semanas do mês";
  }
  const sorted = [...weeks].sort((a, b) => a - b);
  const labels = sorted.map(w => `${w}ª semana`);
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} e ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")} e ${labels[labels.length - 1]}`;
}

/**
 * Calcula a data de término efetiva de uma renda baseada na duração configurada
 */
export function getIncomeEffectiveEndDate(income) {
  if (!income) return null;
  if (income.endDate) return income.endDate;
  if (!income.startDate) return null;

  const count = parseInt(income.durationCount, 10);
  const unit = income.durationUnit; // "weeks" | "months"

  if (isNaN(count) || count <= 0 || !unit) {
    return null; // Sem data de término (contínuo)
  }

  const [y, m, d] = income.startDate.split("-").map(Number);
  const startObj = new Date(y, m - 1, d);

  if (unit === "weeks") {
    // Adiciona count semanas (dias = count * 7 - 1)
    const endObj = new Date(startObj);
    endObj.setDate(endObj.getDate() + (count * 7) - 1);
    const endY = endObj.getFullYear();
    const endM = String(endObj.getMonth() + 1).padStart(2, "0");
    const endD = String(endObj.getDate()).padStart(2, "0");
    return `${endY}-${endM}-${endD}`;
  } else if (unit === "months") {
    // Adiciona count meses
    const endObj = new Date(y, m - 1 + count, d);
    endObj.setDate(endObj.getDate() - 1);
    const endY = endObj.getFullYear();
    const endM = String(endObj.getMonth() + 1).padStart(2, "0");
    const endD = String(endObj.getDate()).padStart(2, "0");
    return `${endY}-${endM}-${endD}`;
  }

  return null;
}

/**
 * Calcula todas as ocorrências de um ganho dentro de um intervalo de datas [rangeStart, rangeEnd]
 */
export function calculateIncomeOccurrencesInDateRange(income, rangeStart, rangeEnd) {
  if (!income) return [];
  const baseValue = parseFloat(income.grossAmount) || parseFloat(income.netAmount) || 0;
  if (baseValue <= 0) return [];

  const startDateStr = income.startDate || "2000-01-01";
  const effectiveEndDateStr = getIncomeEffectiveEndDate(income) || income.endDate || "2099-12-31";

  // Se o intervalo pedido estiver totalmente fora do período do ganho:
  if (rangeEnd < startDateStr || (effectiveEndDateStr && rangeStart > effectiveEndDateStr)) {
    return [];
  }

  const actualStartStr = startDateStr > rangeStart ? startDateStr : rangeStart;
  const actualEndStr = effectiveEndDateStr < rangeEnd ? effectiveEndDateStr : rangeEnd;

  const frequency = income.frequency || "Mensal";
  const daysOfWeek = Array.isArray(income.daysOfWeek) && income.daysOfWeek.length > 0 ? income.daysOfWeek : null;
  const weeksOfMonth = Array.isArray(income.weeksOfMonth) && income.weeksOfMonth.length > 0 && income.weeksOfMonth.length < 5 ? income.weeksOfMonth : null;

  const occurrences = [];

  if (frequency === "Única") {
    if (startDateStr >= rangeStart && startDateStr <= rangeEnd) {
      occurrences.push({
        date: startDateStr,
        amount: baseValue,
        description: income.name || "Ganho",
        type: income.type,
        incomeId: income.id
      });
    }
    return occurrences;
  }

  if (frequency === "Anual") {
    // Ocorre a cada 1 ano a partir de startDate
    const [startY, startM, startD] = startDateStr.split("-").map(Number);
    const [rangeStartY] = rangeStart.split("-").map(Number);
    const [rangeEndY] = rangeEnd.split("-").map(Number);

    for (let yr = rangeStartY; yr <= rangeEndY; yr++) {
      const occDate = `${yr}-${String(startM).padStart(2, "0")}-${String(startD).padStart(2, "0")}`;
      if (occDate >= actualStartStr && occDate <= actualEndStr && occDate >= rangeStart && occDate <= rangeEnd) {
        occurrences.push({
          date: occDate,
          amount: baseValue,
          description: income.name || "Ganho",
          type: income.type,
          incomeId: income.id
        });
      }
    }
    return occurrences;
  }

  if (frequency === "Semanal" || daysOfWeek) {
    // Itera dia a dia entre actualStartStr e actualEndStr
    const [sY, sM, sD] = actualStartStr.split("-").map(Number);
    const [eY, eM, eD] = actualEndStr.split("-").map(Number);
    
    const curr = new Date(sY, sM - 1, sD);
    const end = new Date(eY, eM - 1, eD);

    while (curr <= end) {
      const dayOfWeek = curr.getDay(); // 0 = Dom, 1 = Seg...
      const dayOfMonth = curr.getDate(); // 1-31
      const weekIndex = Math.min(5, Math.ceil(dayOfMonth / 7)); // 1 a 5

      const matchDay = !daysOfWeek || daysOfWeek.includes(dayOfWeek);
      const matchWeek = !weeksOfMonth || weeksOfMonth.includes(weekIndex);

      if (matchDay && matchWeek) {
        const curY = curr.getFullYear();
        const curM = String(curr.getMonth() + 1).padStart(2, "0");
        const curD = String(curr.getDate()).padStart(2, "0");
        const dateStr = `${curY}-${curM}-${curD}`;

        occurrences.push({
          date: dateStr,
          amount: baseValue,
          description: `${income.name || 'Ganho'} (${WEEK_DAYS.find(w => w.id === dayOfWeek)?.label || ''})`,
          type: income.type,
          incomeId: income.id
        });
      }

      curr.setDate(curr.getDate() + 1);
    }
    return occurrences;
  }

  // Frequência Mensal padrão (CLT, contratos PJ, receitas fixas mensais)
  // Gera 1 ocorrência por mês entre actualStartStr e actualEndStr
  const [sY, sM] = actualStartStr.split("-").map(Number);
  const [eY, eM] = actualEndStr.split("-").map(Number);

  let curYear = sY;
  let curMonth = sM;

  while (curYear < eY || (curYear === eY && curMonth <= eM)) {
    const ymStr = `${curYear}-${String(curMonth).padStart(2, "0")}`;
    const startDay = income.paymentDay ? parseInt(income.paymentDay, 10) : (parseInt(startDateStr.split("-")[2], 10) || 5);
    const daysInMonth = new Date(curYear, curMonth, 0).getDate();
    const targetDay = Math.min(Math.max(1, startDay), daysInMonth);
    const dateStr = `${ymStr}-${String(targetDay).padStart(2, "0")}`;

    if (dateStr >= actualStartStr && dateStr <= actualEndStr && dateStr >= rangeStart && dateStr <= rangeEnd) {
      const netVal = (income.regime === "CLT" || income.regime === "PJ") && income.netAmount ? parseFloat(income.netAmount) : baseValue;
      occurrences.push({
        date: dateStr,
        amount: netVal,
        description: income.name || "Ganho Mensal",
        type: income.type,
        incomeId: income.id
      });
    }

    curMonth++;
    if (curMonth > 12) {
      curMonth = 1;
      curYear++;
    }
  }

  return occurrences;
}

/**
 * Calcula o total projetado de um ganho para um mês específico (YYYY-MM)
 */
export function calculateIncomeAmountForMonth(income, targetYearMonth) {
  if (!income || !targetYearMonth) return 0;
  const [y, m] = targetYearMonth.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const rangeStart = `${targetYearMonth}-01`;
  const rangeEnd = `${targetYearMonth}-${String(daysInMonth).padStart(2, "0")}`;

  const occurrences = calculateIncomeOccurrencesInDateRange(income, rangeStart, rangeEnd);
  return occurrences.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
}

/**
 * Gera texto de resumo antes de salvar ganho
 */
export function getIncomeSummaryPreview({ grossAmount, daysOfWeek, weeksOfMonth, frequency, durationCount, durationUnit }) {
  const val = parseFloat(grossAmount) || 0;
  const valText = formatCurrency(val);
  const daysText = formatDaysOfWeekList(daysOfWeek);
  const weeksText = formatWeeksOfMonthList(weeksOfMonth);
  
  let durText = "Contínuo";
  if (durationCount && durationUnit) {
    durText = `${durationCount} ${durationUnit === 'weeks' ? (durationCount === 1 ? 'semana' : 'semanas') : (durationCount === 1 ? 'mês' : 'meses')}`;
  }

  let text = `Valor: ${valText} | Recorrência: ${frequency || 'Semanal'}`;
  if (frequency === "Semanal" || (daysOfWeek && daysOfWeek.length > 0)) {
    text += ` | Dias: ${daysText}`;
  }
  if (weeksOfMonth && weeksOfMonth.length > 0 && weeksOfMonth.length < 5) {
    text += ` | Semanas: ${weeksText}`;
  }
  text += ` | Duração: ${durText}.`;
  return text;
}

export function getStatusInfo(statusName) {
  return STATUS_LIST.find(s => s.id === statusName) || {
    id: statusName || "Pendente",
    name: statusName || "Pendente",
    color: "slate",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-300"
  };
}

// Formatar valor em Reais (BRL)
export function formatCurrency(value) {
  const num = typeof value === "number" ? value : parseFloat(value) || 0;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(num);
}

// Formatar Data ISO YYYY-MM-DD para DD/MM/AAAA
export function formatDate(dateString) {
  if (!dateString) return "--/--/----";
  try {
    const parts = dateString.split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    const d = new Date(dateString);
    return d.toLocaleDateString("pt-BR");
  } catch (e) {
    return dateString;
  }
}

// Retorna data de hoje no formato YYYY-MM-DD
export function getTodayDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Retorna o primeiro dia do mês anterior
export function getFirstDayOfLastMonth() {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

// Retorna o último dia do mês anterior
export function getLastDayOfLastMonth() {
  const d = new Date();
  d.setDate(0); // Último dia do mês anterior
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Calcula informações de vencimento de uma despesa
export function getDueInfo(expense) {
  if (!expense) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let targetDate = null;

  if (expense.dueDay) {
    const dueDay = parseInt(expense.dueDay, 10);
    if (!isNaN(dueDay) && dueDay >= 1 && dueDay <= 31) {
      const year = today.getFullYear();
      const month = today.getMonth();
      // Se já passou do dia neste mês, calcular para o próximo mês se não pago
      const thisMonthDue = new Date(year, month, dueDay);
      if (thisMonthDue >= today) {
        targetDate = thisMonthDue;
      } else {
        targetDate = new Date(year, month + 1, dueDay);
      }
    }
  }

  if (!targetDate && expense.date) {
    const parts = expense.date.split("-");
    if (parts.length === 3) {
      targetDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
  }

  if (!targetDate) return null;

  const diffTime = targetDate.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  let label = "";
  let urgency = "normal"; // "overdue", "today", "urgent", "normal"

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    label = `venceu há ${abs} ${abs === 1 ? 'dia' : 'dias'}`;
    urgency = "overdue";
  } else if (diffDays === 0) {
    label = "vence hoje";
    urgency = "today";
  } else if (diffDays === 1) {
    label = "vence amanhã (1 dia)";
    urgency = "urgent";
  } else {
    label = `vence em ${diffDays} dias`;
    urgency = diffDays <= 5 ? "urgent" : "normal";
  }

  return {
    targetDate,
    targetDateStr: targetDate.toISOString().split("T")[0],
    diffDays,
    label,
    urgency
  };
}

// Sanitizar string para prevenção XSS
export function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Notificação Toast
export function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  const icons = {
    success: `<svg class="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>`,
    error: `<svg class="w-5 h-5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>`,
    info: `<svg class="w-5 h-5 text-sky-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`,
    warning: `<svg class="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>`
  };

  const bgStyles = {
    success: "border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-100",
    error: "border-rose-500/30 bg-rose-50 dark:bg-rose-950/80 text-rose-900 dark:text-rose-100",
    info: "border-sky-500/30 bg-sky-50 dark:bg-sky-950/80 text-sky-900 dark:text-sky-100",
    warning: "border-amber-500/30 bg-amber-50 dark:bg-amber-950/80 text-amber-900 dark:text-amber-100"
  };

  toast.className = `flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg backdrop-blur-sm transition-all duration-300 transform translate-y-2 opacity-0 text-sm font-medium ${bgStyles[type] || bgStyles.info}`;
  toast.innerHTML = `
    <div class="flex-shrink-0">${icons[type] || icons.info}</div>
    <div class="flex-1">${escapeHtml(message)}</div>
    <button class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1" onclick="this.parentElement.remove()">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
    </button>
  `;

  container.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.remove("translate-y-2", "opacity-0");
  });

  setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-2");
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
