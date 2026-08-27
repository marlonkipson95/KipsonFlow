/**
 * Ponto de Entrada Principal da Aplicação (Vanilla JS)
 */

import { state } from "./state.js";
import { 
  subscribeAuthState, 
  subscribeExpenses, 
  subscribeCards, 
  subscribeIncomes, 
  subscribeCategories,
  subscribeCardInvoices,
  subscribeBanks,
  subscribeBankTransactions,
  subscribePersons
} from "./services/firebase.js";
import { renderNavbar } from "./ui/navbar.js";
import { renderAuthView } from "./ui/authView.js";
import { renderExpensesView } from "./ui/expensesView.js";
import { renderDashboardView } from "./ui/dashboardView.js";
import { renderFoldersView } from "./ui/foldersView.js";
import { renderCardsView } from "./ui/cardsView.js";
import { renderIncomesView } from "./ui/incomesView.js";
import { renderBanksView } from "./ui/banksView.js";
import { renderReportsView } from "./ui/reportsView.js";
import { initExpenseModal } from "./ui/expenseModal.js";
import { initConfigModal } from "./ui/configModal.js";
import { initCategoriesModal } from "./ui/categoriesModal.js";
import { initSyncModal } from "./ui/syncModal.js";
import { initPersonsModal } from "./ui/personsModal.js";
import { initLinkPixModal } from "./ui/linkPixModal.js";
import { isDemoActive, initializeDemoData, DEMO_USER } from "./services/demoMode.js";
import "./index.css";

let expensesUnsubscribe = null;
let cardsUnsubscribe = null;
let incomesUnsubscribe = null;
let categoriesUnsubscribe = null;
let cardInvoicesUnsubscribe = null;
let banksUnsubscribe = null;
let bankTransactionsUnsubscribe = null;
let personsUnsubscribe = null;

// Inicialização da Aplicação
function initApp() {
  const navbarContainer = document.getElementById("navbar-container");
  const headerContainer = document.getElementById("header-container");
  const mainContainer = document.getElementById("main-container");

  // Aplica tema inicial
  state.setTheme(state.theme);

  // Inicializa Modais Globais
  initExpenseModal();
  initConfigModal();
  initCategoriesModal();
  initSyncModal();
  initPersonsModal();
  initLinkPixModal();

  // Função para renderizar a view correta
  const renderCurrentView = () => {
    if (!state.currentUser) {
      if (navbarContainer) navbarContainer.innerHTML = "";
      if (headerContainer) headerContainer.innerHTML = "";
      renderAuthView(mainContainer);
    } else {
      renderNavbar(navbarContainer);
      if (state.currentView === "dashboard") {
        renderDashboardView(mainContainer);
      } else if (state.currentView === "folders") {
        renderFoldersView(mainContainer);
      } else if (state.currentView === "cards") {
        renderCardsView(mainContainer);
      } else if (state.currentView === "incomes") {
        renderIncomesView(mainContainer);
      } else if (state.currentView === "banks") {
        renderBanksView(mainContainer);
      } else if (state.currentView === "reports") {
        renderReportsView(mainContainer);
      } else {
        renderExpensesView(mainContainer);
      }
    }
  };

  // Reatividades de Estado
  state.subscribe("user_changed", (user) => {
    if (expensesUnsubscribe) {
      expensesUnsubscribe();
      expensesUnsubscribe = null;
    }
    if (cardsUnsubscribe) {
      cardsUnsubscribe();
      cardsUnsubscribe = null;
    }
    if (incomesUnsubscribe) {
      incomesUnsubscribe();
      incomesUnsubscribe = null;
    }
    if (categoriesUnsubscribe) {
      categoriesUnsubscribe();
      categoriesUnsubscribe = null;
    }
    if (cardInvoicesUnsubscribe) {
      cardInvoicesUnsubscribe();
      cardInvoicesUnsubscribe = null;
    }
    if (banksUnsubscribe) {
      banksUnsubscribe();
      banksUnsubscribe = null;
    }
    if (bankTransactionsUnsubscribe) {
      bankTransactionsUnsubscribe();
      bankTransactionsUnsubscribe = null;
    }
    if (personsUnsubscribe) {
      personsUnsubscribe();
      personsUnsubscribe = null;
    }

    if (user && user.uid) {
      // Inicia escuta das despesas em tempo real
      expensesUnsubscribe = subscribeExpenses(user.uid, (expenses) => {
        state.setExpenses(expenses);
      });

      // Inicia escuta dos cartões em tempo real
      cardsUnsubscribe = subscribeCards(user.uid, (cards) => {
        state.setCards(cards);
      });

      // Inicia escuta das pessoas em tempo real
      personsUnsubscribe = subscribePersons(user.uid, (persons) => {
        state.setPersons(persons);
      });

      // Inicia escuta das fontes de ganho em tempo real
      incomesUnsubscribe = subscribeIncomes(user.uid, (incomes) => {
        state.setIncomes(incomes);
      });

      // Inicia escuta das categorias personalizadas em tempo real
      categoriesUnsubscribe = subscribeCategories(user.uid, (categories) => {
        state.setCategories(categories);
      });

      // Inicia escuta das faturas de cartões em tempo real
      cardInvoicesUnsubscribe = subscribeCardInvoices(user.uid, (invoices) => {
        state.setCardInvoices(invoices);
      });

      // Inicia escuta das contas bancárias em tempo real
      banksUnsubscribe = subscribeBanks(user.uid, (banks) => {
        state.setBanks(banks);
      });

      // Inicia escuta das transações bancárias em tempo real
      bankTransactionsUnsubscribe = subscribeBankTransactions(user.uid, (txs) => {
        state.setBankTransactions(txs);
      });
    }
    if (!state.isExpenseModalOpen) {
      renderCurrentView();
    }
  });

  state.subscribe("sync_status_changed", () => {
    if (state.currentUser && navbarContainer) {
      renderNavbar(navbarContainer);
    }
  });

  window.addEventListener("online", () => {
    if (state.currentUser && navbarContainer) {
      renderNavbar(navbarContainer);
    }
  });

  window.addEventListener("offline", () => {
    if (state.currentUser && navbarContainer) {
      renderNavbar(navbarContainer);
    }
  });

  state.subscribe("view_changed", () => {
    renderCurrentView();
  });

  state.subscribe("expenses_changed", () => {
    if (state.currentUser && !state.isExpenseModalOpen) {
      renderCurrentView();
    }
  });

  state.subscribe("cards_changed", () => {
    if (state.currentUser && state.currentView === "cards" && !state.isExpenseModalOpen) {
      renderCardsView(mainContainer);
    }
  });

  state.subscribe("card_invoices_changed", () => {
    if (state.currentUser && state.currentView === "cards" && !state.isExpenseModalOpen) {
      renderCardsView(mainContainer);
    }
  });

  state.subscribe("banks_changed", () => {
    if (state.currentUser && (state.currentView === "banks" || state.currentView === "cards" || state.currentView === "dashboard") && !state.isExpenseModalOpen) {
      renderCurrentView();
    }
  });

  state.subscribe("bank_transactions_changed", () => {
    if (state.currentUser && (state.currentView === "banks" || state.currentView === "cards" || state.currentView === "dashboard") && !state.isExpenseModalOpen) {
      renderCurrentView();
    }
  });

  state.subscribe("incomes_changed", () => {
    if (state.currentUser && (state.currentView === "incomes" || state.currentView === "dashboard" || state.currentView === "reports") && !state.isExpenseModalOpen) {
      renderCurrentView();
    }
  });

  state.subscribe("categories_changed", () => {
    if (state.currentUser && (state.currentView === "expenses" || state.currentView === "folders") && !state.isExpenseModalOpen) {
      renderCurrentView();
    }
  });

  state.subscribe("persons_changed", () => {
    if (state.currentUser && state.currentView === "dashboard" && !state.isExpenseModalOpen) {
      renderDashboardView(mainContainer);
    }
  });

  state.subscribe("dashboard_card_changed", () => {
    if (state.currentUser && state.currentView === "dashboard" && !state.isExpenseModalOpen) {
      renderDashboardView(mainContainer);
    }
  });

  state.subscribe("dashboard_person_filter_changed", () => {
    if (state.currentUser && state.currentView === "dashboard" && !state.isExpenseModalOpen) {
      renderDashboardView(mainContainer);
    }
  });

  state.subscribe("dashboard_tab_changed", () => {
    if (state.currentUser && state.currentView === "dashboard" && !state.isExpenseModalOpen) {
      renderDashboardView(mainContainer);
    }
  });

  state.subscribe("analysis_period_changed", () => {
    if (state.currentUser && state.currentView === "dashboard" && !state.isExpenseModalOpen) {
      renderDashboardView(mainContainer);
    }
  });

  state.subscribe("filters_changed", () => {
    if (state.currentUser && state.currentView === "expenses" && !state.isExpenseModalOpen) {
      renderExpensesView(mainContainer);
    }
  });

  state.subscribe("folder_month_changed", () => {
    if (state.currentUser && state.currentView === "folders" && !state.isExpenseModalOpen) {
      renderFoldersView(mainContainer);
    }
  });

  state.subscribe("folder_filters_changed", () => {
    if (state.currentUser && state.currentView === "folders" && !state.isExpenseModalOpen) {
      renderFoldersView(mainContainer);
    }
  });

  state.subscribe("dashboard_period_changed", () => {
    if (state.currentUser && state.currentView === "dashboard" && !state.isExpenseModalOpen) {
      renderDashboardView(mainContainer);
    }
  });

  state.subscribe("auth_mode_changed", () => {
    if (!state.currentUser) {
      renderAuthView(mainContainer);
    }
  });

  state.subscribe("theme_changed", () => {
    if (state.currentUser) {
      renderNavbar(navbarContainer);
      if (state.currentView === "dashboard") {
        renderDashboardView(mainContainer);
      }
    } else {
      renderAuthView(mainContainer);
    }
  });

  state.subscribe("demo_mode_changed", (isDemo) => {
    if (isDemo) {
      if (state.currentUser) {
        initializeDemoData(state.currentUser.uid);
      }
    }
    renderCurrentView();
  });

  // Escuta autenticação do Firebase
  subscribeAuthState((user) => {
    if (user) {
      state.setUser(user);
    } else {
      if (isDemoActive()) {
        initializeDemoData(DEMO_USER.uid);
        state.setDemoMode(true);
        state.setUser(DEMO_USER);
      } else {
        state.setUser(null);
      }
    }
  });

  // Registro do Service Worker para PWA (Offline & App nativo)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js")
        .then((reg) => {
          console.log("[KipsonFlow PWA] Service Worker registrado com sucesso:", reg.scope);
        })
        .catch((err) => {
          console.warn("[KipsonFlow PWA] Falha ao registrar Service Worker:", err);
        });
    });
  }
}

// Inicia quando o DOM estiver pronto
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
