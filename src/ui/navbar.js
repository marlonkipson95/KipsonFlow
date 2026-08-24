/**
 * Componente de Navegação e Barra Superior - Tema "Professional Polish"
 * Desenvolvido em Vanilla JavaScript
 */

import { state } from "../state.js";
import { logoutUser, getSyncStatus } from "../services/firebase.js";
import { isFirebaseConfigured } from "../firebaseconfig.js";
import { showToast } from "../utils.js";
import { openSyncModal } from "./syncModal.js";
import { isDemoActive, exitDemoMode } from "../services/demoMode.js";

let mobileMenuOpen = false;
let deferredPrompt = null;

// Escuta evento global de instalação PWA
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const installContainer = document.getElementById("pwa-install-container");
  if (installContainer) {
    installContainer.classList.remove("hidden");
  }
});

window.addEventListener("appinstalled", () => {
  deferredPrompt = null;
  const installContainer = document.getElementById("pwa-install-container");
  if (installContainer) {
    installContainer.classList.add("hidden");
  }
  showToast("KipsonFlow instalado com sucesso!", "success");
});

function getSyncBadgeMarkup(user) {
  const syncInfo = getSyncStatus(user?.uid);
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  const isDemo = isDemoActive();

  if (isDemo) {
    return `
      <button id="btn-sync-status-header" class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-all cursor-pointer min-h-[38px]" title="Modo Demonstração ativo (dados locais)">
        <span class="w-2 h-2 rounded-full bg-amber-500"></span>
        <span class="hidden sm:inline">Modo Demo</span>
        <span class="sm:hidden">Demo</span>
      </button>
    `;
  }

  if (!isOnline) {
    return `
      <button id="btn-sync-status-header" class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer min-h-[38px]" title="Dispositivo offline. Clique para ver detalhes.">
        <span class="w-2 h-2 rounded-full bg-slate-400"></span>
        <span class="hidden sm:inline">Offline</span>
      </button>
    `;
  }

  if (syncInfo.status === "syncing") {
    return `
      <button id="btn-sync-status-header" class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-all cursor-pointer min-h-[38px]" title="Sincronizando com a nuvem... Clique para ver detalhes.">
        <span class="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
        <span class="hidden sm:inline">Sincronizando ${syncInfo.pendingCount > 0 ? `(${syncInfo.pendingCount})` : ''}</span>
      </button>
    `;
  }

  if (syncInfo.status === "error") {
    return `
      <button id="btn-sync-status-header" class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-all cursor-pointer min-h-[38px]" title="Aviso na sincronização. Clique para detalhes.">
        <span class="w-2 h-2 rounded-full bg-rose-500"></span>
        <span class="hidden sm:inline">Erro de Sinc</span>
        <span class="sm:hidden">!</span>
      </button>
    `;
  }

  return `
    <button id="btn-sync-status-header" class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-all cursor-pointer min-h-[38px]" title="Dados sincronizados na nuvem. Clique para ver status.">
      <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
      <span class="hidden sm:inline">Sincronizado</span>
    </button>
  `;
}

export function renderNavbar(sidebarContainer) {
  const headerContainer = document.getElementById("header-container");
  const user = state.currentUser;

  if (!user) {
    sidebarContainer.innerHTML = "";
    if (headerContainer) headerContainer.innerHTML = "";
    return;
  }

  const isConfigured = isFirebaseConfigured();
  const currentView = state.currentView;
  const isDark = state.theme === "dark";

  // Obter iniciais do usuário
  const userInitial = user.displayName ? user.displayName.charAt(0).toUpperCase() : (user.email ? user.email.charAt(0).toUpperCase() : "U");
  const userName = user.displayName || user.email?.split('@')[0] || "Usuário";

  // 1. Renderiza a Barra Lateral (Sidebar)
  sidebarContainer.innerHTML = `
    <!-- Overlay Mobile -->
    <div id="mobile-sidebar-backdrop" class="fixed inset-0 bg-slate-900/60 z-40 md:hidden ${mobileMenuOpen ? 'block' : 'hidden'} transition-opacity"></div>

    <!-- Sidebar Principal (Acompanha a rolagem no desktop com sticky) -->
    <aside id="app-sidebar" class="fixed md:sticky top-0 inset-y-0 left-0 z-50 md:z-30 w-64 bg-slate-900 text-white flex flex-col shrink-0 h-screen border-r border-slate-800 transform ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'} transition-transform duration-200 ease-in-out">
      
      <!-- Brand Header -->
      <div class="p-6 border-b border-slate-800 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-white text-base shadow-sm">
            K
          </div>
          <div>
            <span class="text-xl font-bold tracking-tight text-white">KipsonFlow</span>
            <div class="flex items-center gap-1.5 mt-0.5">
              <span class="w-1.5 h-1.5 rounded-full ${isConfigured ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-400'}"></span>
              <span class="text-[10px] text-slate-400 font-medium">Multi-dispositivo</span>
            </div>
          </div>
        </div>

        <!-- Botão Fechar Mobile -->
        <button id="btn-close-mobile-menu" class="md:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
      </div>

      <!-- Links de Navegação -->
      <nav class="flex-1 p-4 space-y-1.5 overflow-y-auto">
        
        <!-- Dashboard Link -->
        <button id="nav-btn-dashboard" class="w-full min-h-[44px] flex items-center gap-3 p-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${currentView === 'dashboard' ? 'bg-blue-600/20 text-blue-400 font-semibold' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}">
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
          </svg>
          <span>Dashboard</span>
        </button>

        <!-- Minhas Despesas Link -->
        <button id="nav-btn-expenses" class="w-full min-h-[44px] flex items-center gap-3 p-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${currentView === 'expenses' ? 'bg-blue-600/20 text-blue-400 font-semibold' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}">
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"></path>
          </svg>
          <span>Minhas Despesas</span>
        </button>

        <!-- Pastas de Controle Link -->
        <button id="nav-btn-folders" class="w-full min-h-[44px] flex items-center gap-3 p-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${currentView === 'folders' ? 'bg-blue-600/20 text-blue-400 font-semibold' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}">
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
          </svg>
          <span>Pastas de controle</span>
        </button>

        <!-- Meus Cartões Link -->
        <button id="nav-btn-cards" class="w-full min-h-[44px] flex items-center gap-3 p-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${currentView === 'cards' ? 'bg-blue-600/20 text-blue-400 font-semibold' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}">
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path>
          </svg>
          <span>Meus Cartões</span>
        </button>

        <!-- Salário e Ganhos Link -->
        <button id="nav-btn-incomes" class="w-full min-h-[44px] flex items-center gap-3 p-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${currentView === 'incomes' ? 'bg-emerald-600/20 text-emerald-400 font-semibold' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}">
          <svg class="w-5 h-5 shrink-0 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          <span>Salário e Ganhos</span>
        </button>

        <!-- Bancos e Contas Link -->
        <button id="nav-btn-banks" class="w-full min-h-[44px] flex items-center gap-3 p-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${currentView === 'banks' ? 'bg-blue-600/20 text-blue-400 font-semibold' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}">
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"></path>
          </svg>
          <span>Bancos</span>
        </button>

        <!-- Relatórios Link -->
        <button id="nav-btn-reports" class="w-full min-h-[44px] flex items-center gap-3 p-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${currentView === 'reports' ? 'bg-blue-600/20 text-blue-400 font-semibold' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}">
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
          </svg>
          <span>Relatórios</span>
        </button>

      </nav>

      <!-- Botão de Diagnóstico de Sincronização na Sidebar -->
      <div class="px-4 pb-2">
        <button id="nav-btn-sync-sidebar" class="w-full min-h-[38px] flex items-center justify-center gap-2 p-2 rounded-lg text-xs font-semibold bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/50 transition-all cursor-pointer">
          <svg class="w-3.5 h-3.5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
          </svg>
          <span>Sincronização & Nuvem</span>
        </button>
      </div>

      <!-- Botão de Instalar App (PWA) -->
      <div id="pwa-install-container" class="px-4 pb-2">
        <button id="btn-install-pwa" class="w-full min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-lg text-xs font-semibold bg-slate-800/80 hover:bg-blue-600 text-slate-300 hover:text-white border border-slate-700/60 hover:border-blue-500 transition-all cursor-pointer shadow-xs">
          <svg class="w-4 h-4 text-blue-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
          </svg>
          <span>Instalar Aplicativo</span>
        </button>
      </div>

      <!-- User Profile / Footer -->
      <div class="p-4 border-t border-slate-800">
        <div class="flex items-center justify-between p-2 rounded-lg hover:bg-slate-800/60 transition-colors">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
              ${userInitial}
            </div>
            <div class="min-w-0">
              <p class="text-sm font-medium text-white truncate">${userName}</p>
              <button id="nav-btn-logout-sidebar" class="text-xs text-slate-400 hover:text-rose-400 transition-colors block text-left cursor-pointer py-0.5">
                Sair da conta
              </button>
            </div>
          </div>
          <button id="nav-btn-logout-icon" title="Sair da conta" class="text-slate-400 hover:text-rose-400 p-2 rounded-md hover:bg-slate-800 transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
          </button>
        </div>
      </div>

    </aside>
  `;

  // 2. Renderiza a Barra Superior (Header)
  if (headerContainer) {
    const isDemo = isDemoActive();

    headerContainer.innerHTML = `
      ${isDemo ? `
        <!-- Banner de Modo Demonstração -->
        <div id="demo-mode-banner" class="bg-amber-500/10 dark:bg-amber-500/15 border-b border-amber-500/30 px-3 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <div class="flex items-center gap-2 min-w-0">
            <span class="font-bold flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 font-mono text-[11px] shrink-0">
              🎯 Modo Demonstração
            </span>
            <span class="text-amber-800/90 dark:text-amber-200/90 text-xs">
              Você está explorando o KipsonFlow em modo demonstração. Os dados inseridos aqui não serão salvos na sua conta real.
            </span>
          </div>
          <button id="btn-demo-create-account" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0 active:scale-[0.98]">
            <span>Criar minha conta</span>
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
          </button>
        </div>
      ` : ''}

      <header class="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-8 flex items-center justify-between shrink-0 sticky top-0 z-20 transition-colors">
        
        <!-- Lado Esquerdo: Mobile Menu + Título da View -->
        <div class="flex items-center gap-2 sm:gap-3 min-w-0">
          <button id="btn-toggle-mobile-menu" class="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[42px] min-w-[42px] flex items-center justify-center cursor-pointer shrink-0" title="Abrir Menu">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
          </button>
          <h2 class="text-sm sm:text-lg font-semibold text-slate-800 dark:text-white truncate">
            ${currentView === 'dashboard' ? 'Visão Geral' : currentView === 'folders' ? 'Pastas' : currentView === 'cards' ? 'Cartões' : currentView === 'incomes' ? 'Salário & Ganhos' : currentView === 'banks' ? 'Bancos e Contas' : currentView === 'reports' ? 'Relatórios' : 'Despesas'}
          </h2>
        </div>

        <!-- Lado Direito: Ações Principais -->
        <div class="flex items-center gap-1.5 sm:gap-3 shrink-0">
          
          <!-- Botão Nova Despesa -->
          <button id="nav-btn-add-expense" class="bg-blue-600 hover:bg-blue-700 text-white px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold active:scale-[0.98] shadow-xs transition-all flex items-center gap-1.5 min-h-[40px] cursor-pointer">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
            <span class="hidden sm:inline">Nova Despesa</span>
            <span class="sm:hidden">Nova</span>
          </button>

          <!-- Indicador Visual de Sincronização & Nuvem -->
          ${getSyncBadgeMarkup(user)}

          <!-- Alternar Tema Claro/Escuro -->
          <button id="nav-btn-theme" title="Alternar tema" class="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer">
            ${isDark ? `
              <svg class="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
            ` : `
              <svg class="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path></svg>
            `}
          </button>

          <!-- Botão Sair da Conta (Header) -->
          <button id="nav-btn-logout-header" title="Sair da conta" class="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
          </button>

        </div>

      </header>
    `;
  }

  attachNavbarEvents(sidebarContainer, headerContainer);
}

function attachNavbarEvents(sidebarContainer, headerContainer) {
  // Troca de Views
  const btnExpenses = sidebarContainer.querySelector("#nav-btn-expenses");
  const btnDashboard = sidebarContainer.querySelector("#nav-btn-dashboard");
  const btnFolders = sidebarContainer.querySelector("#nav-btn-folders");

  if (btnExpenses) {
    btnExpenses.addEventListener("click", () => {
      mobileMenuOpen = false;
      state.setCurrentView("expenses");
    });
  }

  if (btnDashboard) {
    btnDashboard.addEventListener("click", () => {
      mobileMenuOpen = false;
      state.setCurrentView("dashboard");
    });
  }

  if (btnFolders) {
    btnFolders.addEventListener("click", () => {
      mobileMenuOpen = false;
      state.setCurrentView("folders");
    });
  }

  const btnCards = sidebarContainer.querySelector("#nav-btn-cards");
  if (btnCards) {
    btnCards.addEventListener("click", () => {
      mobileMenuOpen = false;
      state.setCurrentView("cards");
    });
  }

  const btnIncomes = sidebarContainer.querySelector("#nav-btn-incomes");
  if (btnIncomes) {
    btnIncomes.addEventListener("click", () => {
      mobileMenuOpen = false;
      state.setCurrentView("incomes");
    });
  }

  const btnBanks = sidebarContainer.querySelector("#nav-btn-banks");
  if (btnBanks) {
    btnBanks.addEventListener("click", () => {
      mobileMenuOpen = false;
      state.setCurrentView("banks");
    });
  }

  const btnReports = sidebarContainer.querySelector("#nav-btn-reports");
  if (btnReports) {
    btnReports.addEventListener("click", () => {
      mobileMenuOpen = false;
      state.setCurrentView("reports");
    });
  }

  // Abertura do Modal de Diagnóstico de Sincronização
  const btnSyncHeader = headerContainer?.querySelector("#btn-sync-status-header");
  const btnSyncSidebar = sidebarContainer.querySelector("#nav-btn-sync-sidebar");
  if (btnSyncHeader) {
    btnSyncHeader.addEventListener("click", () => openSyncModal());
  }
  if (btnSyncSidebar) {
    btnSyncSidebar.addEventListener("click", () => {
      mobileMenuOpen = false;
      renderNavbar(sidebarContainer);
      openSyncModal();
    });
  }

  // Instalação PWA
  const btnInstall = sidebarContainer.querySelector("#btn-install-pwa");
  if (btnInstall) {
    btnInstall.addEventListener("click", async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === "accepted") {
          showToast("Instalação do KipsonFlow iniciada!", "success");
        }
        deferredPrompt = null;
      } else {
        showToast("Para instalar: use o menu do navegador e selecione 'Adicionar à tela inicial' ou 'Instalar aplicativo'.", "info");
      }
    });
  }

  // Abertura do Modal de Nova Despesa
  const btnAdd = headerContainer?.querySelector("#nav-btn-add-expense");
  if (btnAdd) {
    btnAdd.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("open_expense_modal", { detail: { expense: null } }));
    });
  }

  // Toggle do Tema
  const btnTheme = headerContainer?.querySelector("#nav-btn-theme");
  if (btnTheme) {
    btnTheme.addEventListener("click", () => {
      state.toggleTheme();
    });
  }

  // Criar Conta a partir do Modo Demo
  const btnCreateAccountDemo = headerContainer?.querySelector("#btn-demo-create-account");
  if (btnCreateAccountDemo) {
    btnCreateAccountDemo.addEventListener("click", () => {
      exitDemoMode();
      state.setAuthMode("register");
      showToast("Crie sua conta para sincronizar seus dados em todos os seus dispositivos!", "info");
    });
  }

  // Logout
  const handleLogout = async () => {
    mobileMenuOpen = false;
    try {
      await logoutUser();
    } catch (err) {
      console.warn("Logout warning:", err);
    }
    state.setUser(null);
    showToast("Sessão encerrada com sucesso.", "info");
  };

  const btnLogoutSidebar = sidebarContainer.querySelector("#nav-btn-logout-sidebar");
  const btnLogoutIcon = sidebarContainer.querySelector("#nav-btn-logout-icon");
  const btnLogoutHeader = headerContainer?.querySelector("#nav-btn-logout-header");
  if (btnLogoutSidebar) btnLogoutSidebar.addEventListener("click", handleLogout);
  if (btnLogoutIcon) btnLogoutIcon.addEventListener("click", handleLogout);
  if (btnLogoutHeader) btnLogoutHeader.addEventListener("click", handleLogout);

  // Mobile Menu Toggles
  const btnToggleMobile = headerContainer?.querySelector("#btn-toggle-mobile-menu");
  const btnCloseMobile = sidebarContainer.querySelector("#btn-close-mobile-menu");
  const backdrop = sidebarContainer.querySelector("#mobile-sidebar-backdrop");

  if (btnToggleMobile) {
    btnToggleMobile.addEventListener("click", () => {
      mobileMenuOpen = true;
      renderNavbar(sidebarContainer);
    });
  }

  if (btnCloseMobile) {
    btnCloseMobile.addEventListener("click", () => {
      mobileMenuOpen = false;
      renderNavbar(sidebarContainer);
    });
  }

  if (backdrop) {
    backdrop.addEventListener("click", () => {
      mobileMenuOpen = false;
      renderNavbar(sidebarContainer);
    });
  }
}
