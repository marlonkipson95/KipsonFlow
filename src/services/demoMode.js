/**
 * Módulo de Gerenciamento do Modo Demonstração (Demo Mode) - KipsonFlow
 * Ambiente 100% isolado em memória e cache local, com ZERO chamadas de escrita no Firestore.
 */

import { state } from "../state.js";
import { getTodayDateString } from "../utils.js";

export const DEMO_USER = {
  uid: "demo-user",
  email: "demonstracao@kipsonflow.app",
  displayName: "Visitante Demo",
  photoURL: null,
  isDemo: true
};

export function isDemoActive() {
  if (typeof window === "undefined") return false;
  return state?.isDemo === true || localStorage.getItem("kipsonflow_is_demo") === "true" || state?.currentUser?.isDemo === true;
}

export function isDemoUserId(userId) {
  if (!userId) return false;
  return userId === "demo-user" || userId === "demo-user-default" || userId.startsWith("demo-") || isDemoActive();
}

/**
 * Dados Iniciais Fictícios e Ricos para o Modo Demonstração
 */
export function getInitialDemoData() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = String(now.getMonth() + 1).padStart(2, "0");
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = String(prevMonthDate.getMonth() + 1).padStart(2, "0");

  const banks = [
    {
      id: "bank_demo_1",
      name: "Nubank Demo",
      bankName: "Nubank",
      accountType: "Conta Corrente",
      initialBalance: 2450.00,
      color: "#8A05BE",
      createdAt: new Date().toISOString()
    },
    {
      id: "bank_demo_2",
      name: "Banco Inter Demo",
      bankName: "Inter",
      accountType: "Conta Corrente",
      initialBalance: 1200.00,
      color: "#FF7A00",
      createdAt: new Date().toISOString()
    },
    {
      id: "bank_demo_3",
      name: "Reserva de Emergência Demo",
      bankName: "Nubank",
      accountType: "Poupança/Investimento",
      initialBalance: 8500.00,
      color: "#10B981",
      createdAt: new Date().toISOString()
    }
  ];

  const cards = [
    {
      id: "card_demo_1",
      name: "Mastercard Black Demo",
      bank: "Nubank",
      brand: "Mastercard",
      limit: 10000.00,
      closingDay: 10,
      dueDay: 17,
      color: "#1E293B",
      createdAt: new Date().toISOString()
    },
    {
      id: "card_demo_2",
      name: "Visa Platinum Demo",
      bank: "Inter",
      brand: "Visa",
      limit: 5000.00,
      closingDay: 25,
      dueDay: 5,
      color: "#3B82F6",
      createdAt: new Date().toISOString()
    }
  ];

  const incomes = [
    {
      id: "inc_demo_1",
      name: "Salário Principal",
      type: "Salário",
      regime: "CLT",
      grossAmount: 6800.00,
      netAmount: 5500.00,
      frequency: "Mensal",
      startDate: `${currentYear}-${currentMonth}-05`,
      endDate: null,
      isRecurring: true,
      notes: "Salário mensal líquido creditado no dia 05",
      createdAt: new Date().toISOString()
    },
    {
      id: "inc_demo_2",
      name: "Rendimentos & Dividendos",
      type: "Investimentos",
      regime: "Outro",
      grossAmount: 280.00,
      netAmount: 280.00,
      frequency: "Mensal",
      startDate: `${currentYear}-${currentMonth}-15`,
      endDate: null,
      isRecurring: true,
      notes: "Rendimento mensal da reserva e investimentos",
      createdAt: new Date().toISOString()
    }
  ];

  const categories = [
    { id: "cat_demo_1", name: "Investimentos", color: "#10B981", icon: "trending-up", bgLight: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    { id: "cat_demo_2", name: "Serviços & Assinaturas", color: "#6366F1", icon: "tag", bgLight: "bg-indigo-50 text-indigo-700 border-indigo-200" },
    { id: "cat_demo_3", name: "Educação & Cursos", color: "#F59E0B", icon: "book-open", bgLight: "bg-amber-50 text-amber-700 border-amber-200" }
  ];

  const expenses = [
    {
      id: "exp_demo_1",
      date: `${currentYear}-${currentMonth}-05`,
      description: "Supermercado Mensal",
      amount: 680.50,
      category: "Alimentação",
      status: "Pago",
      paymentMethod: "Cartão de crédito",
      cardId: "card_demo_1",
      cardName: "Mastercard Black Demo",
      cardBank: "Nubank",
      tipoLancamento: "unica",
      isFixed: false,
      notes: "Compras do mês",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_demo_2",
      date: `${currentYear}-${currentMonth}-08`,
      description: "Conta de Energia Elétrica",
      amount: 185.30,
      category: "Moradia",
      status: "Pago",
      paymentMethod: "Pix",
      tipoLancamento: "unica",
      isFixed: false,
      notes: "Fatura de energia",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_demo_3",
      date: `${currentYear}-${currentMonth}-10`,
      description: "Internet Fibra 500MB",
      amount: 119.90,
      category: "Moradia",
      status: "Pago",
      paymentMethod: "Débito em conta",
      tipoLancamento: "recorrente",
      isFixed: true,
      periodicity: "Mensal",
      dueDay: 10,
      notes: "Assinatura mensal",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_demo_4",
      date: `${currentYear}-${currentMonth}-12`,
      description: "Assinatura Streaming & Música",
      amount: 55.90,
      category: "Lazer",
      status: "Pago",
      paymentMethod: "Cartão de crédito",
      cardId: "card_demo_1",
      cardName: "Mastercard Black Demo",
      cardBank: "Nubank",
      tipoLancamento: "recorrente",
      isFixed: true,
      periodicity: "Mensal",
      dueDay: 12,
      notes: "Netflix + Spotify",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_demo_5",
      date: `${currentYear}-${currentMonth}-14`,
      description: "Combustível Posto Ipiranga",
      amount: 220.00,
      category: "Transporte",
      status: "Pago",
      paymentMethod: "Pix",
      tipoLancamento: "unica",
      isFixed: false,
      notes: "Abastecimento do veículo",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_demo_6",
      date: `${currentYear}-${currentMonth}-15`,
      description: "Notebook de Trabalho (Parcela 02/06)",
      amount: 450.00,
      category: "Educação/Trabalho",
      status: "Pendente",
      paymentMethod: "Cartão de crédito",
      cardId: "card_demo_1",
      cardName: "Mastercard Black Demo",
      cardBank: "Nubank",
      tipoLancamento: "parcelada",
      isFixed: false,
      numeroParcelas: 6,
      parcelaAtual: 2,
      valorParcela: 450.00,
      valorTotal: 2700.00,
      idParcelamento: "parc_demo_notebook",
      notes: "Equipamento de home office",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_demo_7",
      date: `${currentYear}-${currentMonth}-20`,
      description: "Mensalidade Academia",
      amount: 120.00,
      category: "Saúde",
      status: "Pendente",
      paymentMethod: "Pix",
      tipoLancamento: "recorrente",
      isFixed: true,
      periodicity: "Mensal",
      dueDay: 20,
      notes: "Plano fitness",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_demo_8",
      date: `${currentYear}-${currentMonth}-22`,
      description: "Jantar Restaurante & Lazer",
      amount: 165.00,
      category: "Alimentação",
      status: "Pendente",
      paymentMethod: "Cartão de crédito",
      cardId: "card_demo_1",
      cardName: "Mastercard Black Demo",
      cardBank: "Nubank",
      tipoLancamento: "unica",
      isFixed: false,
      notes: "Fim de semana",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    // Mês anterior para relatórios comparativos
    {
      id: "exp_demo_prev_1",
      date: `${prevYear}-${prevMonth}-05`,
      description: "Supermercado Mensal",
      amount: 640.00,
      category: "Alimentação",
      status: "Pago",
      paymentMethod: "Cartão de crédito",
      cardId: "card_demo_1",
      cardName: "Mastercard Black Demo",
      cardBank: "Nubank",
      tipoLancamento: "unica",
      isFixed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_demo_prev_2",
      date: `${prevYear}-${prevMonth}-10`,
      description: "Internet Fibra 500MB",
      amount: 119.90,
      category: "Moradia",
      status: "Pago",
      paymentMethod: "Débito em conta",
      tipoLancamento: "recorrente",
      isFixed: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];

  return {
    banks,
    cards,
    incomes,
    categories,
    expenses,
    cardInvoices: [],
    bankTransactions: []
  };
}

/**
 * Inicializa os dados do modo demo no localStorage se não existirem
 */
export function initializeDemoData(userId = "demo-user") {
  const data = getInitialDemoData();

  const keyExpenses = `financial_expenses_${userId}`;
  const keyCards = `financial_cards_${userId}`;
  const keyIncomes = `financial_incomes_${userId}`;
  const keyCategories = `financial_categories_${userId}`;
  const keyBanks = `financial_banks_${userId}`;
  const keyCardInvoices = `financial_card_invoices_${userId}`;
  const keyBankTx = `financial_bank_transactions_${userId}`;

  // Se não existir, salva os dados padrão
  if (!localStorage.getItem(keyExpenses)) {
    localStorage.setItem(keyExpenses, JSON.stringify(data.expenses));
  }
  if (!localStorage.getItem(keyCards)) {
    localStorage.setItem(keyCards, JSON.stringify(data.cards));
  }
  if (!localStorage.getItem(keyIncomes)) {
    localStorage.setItem(keyIncomes, JSON.stringify(data.incomes));
  }
  if (!localStorage.getItem(keyCategories)) {
    localStorage.setItem(keyCategories, JSON.stringify(data.categories));
  }
  if (!localStorage.getItem(keyBanks)) {
    localStorage.setItem(keyBanks, JSON.stringify(data.banks));
  }
  if (!localStorage.getItem(keyCardInvoices)) {
    localStorage.setItem(keyCardInvoices, JSON.stringify(data.cardInvoices));
  }
  if (!localStorage.getItem(keyBankTx)) {
    localStorage.setItem(keyBankTx, JSON.stringify(data.bankTransactions));
  }

  // Carrega no estado global
  try {
    const exp = JSON.parse(localStorage.getItem(keyExpenses) || "[]");
    const crd = JSON.parse(localStorage.getItem(keyCards) || "[]");
    const inc = JSON.parse(localStorage.getItem(keyIncomes) || "[]");
    const cat = JSON.parse(localStorage.getItem(keyCategories) || "[]");
    const bnk = JSON.parse(localStorage.getItem(keyBanks) || "[]");
    const inv = JSON.parse(localStorage.getItem(keyCardInvoices) || "[]");
    const btx = JSON.parse(localStorage.getItem(keyBankTx) || "[]");

    state.setExpenses(exp);
    state.setCards(crd);
    state.setIncomes(inc);
    state.setCategories(cat);
    state.setBanks(bnk);
    state.setCardInvoices(inv);
    state.setBankTransactions(btx);
  } catch (e) {
    console.warn("[DemoMode] Erro ao carregar dados locais:", e);
  }

  state.setSyncStatus({
    status: "synced",
    pendingCount: 0,
    lastSyncTime: Date.now(),
    lastError: null
  });
}

/**
 * Ativa o Modo Demonstração
 */
export function enterDemoMode() {
  localStorage.setItem("kipsonflow_is_demo", "true");
  localStorage.setItem("demo_current_user", JSON.stringify(DEMO_USER));
  
  initializeDemoData(DEMO_USER.uid);

  state.setDemoMode(true);
  state.setUser(DEMO_USER);

  return DEMO_USER;
}

/**
 * Encerra o Modo Demonstração e limpa o estado
 */
export function exitDemoMode() {
  localStorage.removeItem("kipsonflow_is_demo");
  localStorage.removeItem("demo_current_user");
  
  state.setDemoMode(false);
  state.setUser(null);
}
