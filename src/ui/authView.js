/**
 * Tela de Autenticação (Login / Registro / Google / Recuperação) - Tema "Professional Polish"
 * Desenvolvido em Vanilla JavaScript
 */

import { state } from "../state.js";
import { loginWithEmail, registerWithEmail, loginWithGoogle, resetPassword } from "../services/firebase.js";
import { isFirebaseConfigured } from "../firebaseconfig.js";
import { showToast } from "../utils.js";
import { enterDemoMode } from "../services/demoMode.js";

export function renderAuthView(container) {
  const isConfigured = isFirebaseConfigured();
  const authMode = state.authMode; // "login", "register", "forgot"
  const isDark = state.theme === "dark";

  container.innerHTML = `
    <div class="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 bg-slate-50 dark:bg-slate-950 relative">
      
      <!-- Botão Superior de Alternância de Tema -->
      <div class="absolute top-4 right-4 sm:top-6 sm:right-6">
        <button 
          id="btn-auth-theme" 
          type="button" 
          title="Alternar Tema Claro/Escuro"
          class="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          ${isDark ? `
            <svg class="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
            <span>Tema Claro</span>
          ` : `
            <svg class="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path></svg>
            <span>Tema Escuro</span>
          `}
        </button>
      </div>

      <!-- Card Central - Professional Polish -->
      <div class="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-md border border-slate-200 dark:border-slate-800 p-6 sm:p-8 transition-all">
        
        <!-- Logo e Título -->
        <div class="text-center mb-6">
          <div class="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-blue-600 text-white font-bold text-xl shadow-sm mb-3">
            K
          </div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">KipsonFlow</h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Gestão Financeira & Controle de Gastos</p>
        </div>

        <!-- Indicador de Status Seguro -->
        <div class="mb-5 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span class="font-medium">Autenticação Segura</span>
          </div>
          <span class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">SSL / Cloud</span>
        </div>

        <!-- Abas Login / Cadastro -->
        <div class="flex border-b border-slate-200 dark:border-slate-800 mb-5">
          <button id="tab-login" class="flex-1 pb-2.5 text-sm font-semibold text-center border-b-2 transition-colors cursor-pointer min-h-[40px] ${authMode === 'login' ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400' : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'}">
            Entrar
          </button>
          <button id="tab-register" class="flex-1 pb-2.5 text-sm font-semibold text-center border-b-2 transition-colors cursor-pointer min-h-[40px] ${authMode === 'register' ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400' : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'}">
            Criar Conta
          </button>
        </div>

        <!-- Formulário Dinâmico -->
        ${renderAuthForm(authMode)}

        <!-- Divisor Social -->
        <div class="relative my-5 text-center">
          <div class="absolute inset-0 flex items-center">
            <div class="w-full border-t border-slate-200 dark:border-slate-800"></div>
          </div>
          <span class="relative px-3 bg-white dark:bg-slate-900 text-xs font-medium text-slate-400">Ou continue com</span>
        </div>

        <!-- Botão Google -->
        <button id="btn-google-login" type="button" class="w-full min-h-[44px] flex items-center justify-center gap-3 py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 font-medium text-sm transition-all shadow-xs cursor-pointer active:scale-[0.99]">
          <svg class="w-4 h-4" viewBox="0 0 24 24">
            <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.1 9 5 12 5z"/>
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.6h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.9z"/>
            <path fill="#FBBC05" d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3 0-.8.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12 0 14.5s.7 4.8 1.9 7.2l3.7-2.9z"/>
            <path fill="#34A853" d="M12 23.5c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.1-6.4-5.2L1.9 16.5C3.7 20.2 7.5 23.5 12 23.5z"/>
          </svg>
          <span>Entrar com Google</span>
        </button>

        <!-- Modo Demonstração / Entrada Rápida -->
        <div class="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-center">
          <button id="btn-enter-demo-mode" type="button" class="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-blue-400 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-900/50 font-semibold text-sm transition-all cursor-pointer">
            <span>🎯</span>
            <span>Entrada Rápida / Modo Demonstração</span>
          </button>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
            Experimente o KipsonFlow com dados de teste sem precisar criar conta
          </p>
        </div>

      </div>
    </div>
  `;

  attachAuthEvents(container);
}

function renderAuthForm(mode) {
  if (mode === "forgot") {
    return `
      <form id="form-forgot-password" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">E-mail Cadastrado</label>
          <input type="email" id="forgot-email" required placeholder="seu@email.com" class="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" />
        </div>
        <button type="submit" id="btn-submit-forgot" class="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-xs transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer">
          <span>Enviar Link de Recuperação</span>
        </button>
        <div class="text-center pt-2">
          <button type="button" id="btn-back-to-login" class="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline min-h-[36px] py-1 cursor-pointer">
            Voltar ao Login
          </button>
        </div>
      </form>
    `;
  }

  if (mode === "register") {
    return `
      <form id="form-register" class="space-y-3.5">
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Nome Completo</label>
          <input type="text" id="reg-name" required placeholder="Ex: Ricardo Silva" class="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">E-mail</label>
          <input type="email" id="reg-email" required placeholder="seu@email.com" class="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Senha (Mínimo 6 caracteres)</label>
          <input type="password" id="reg-password" required minlength="6" placeholder="••••••••" class="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" />
        </div>
        <button type="submit" id="btn-submit-register" class="w-full min-h-[44px] mt-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-xs transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer">
          <span>Criar Minha Conta</span>
        </button>
      </form>
    `;
  }

  // Default: Login Form
  return `
    <form id="form-login" class="space-y-3.5">
      <div>
        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">E-mail</label>
        <input type="email" id="login-email" required placeholder="seu@email.com" class="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" />
      </div>
      <div>
        <div class="flex items-center justify-between mb-1">
          <label class="text-xs font-semibold text-slate-700 dark:text-slate-300">Senha</label>
          <button type="button" id="btn-forgot-password" class="text-xs text-blue-600 dark:text-blue-400 hover:underline min-h-[32px] py-1 cursor-pointer">
            Esqueceu a senha?
          </button>
        </div>
        <input type="password" id="login-password" required placeholder="••••••••" class="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" />
      </div>
      <button type="submit" id="btn-submit-login" class="w-full min-h-[44px] mt-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-xs transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer">
        <span>Acessar Painel</span>
      </button>
    </form>
  `;
}

function attachAuthEvents(container) {
  // Alternar Tema
  const btnAuthTheme = container.querySelector("#btn-auth-theme");
  if (btnAuthTheme) {
    btnAuthTheme.addEventListener("click", () => {
      state.toggleTheme();
    });
  }

  // Troca de Abas
  const tabLogin = container.querySelector("#tab-login");
  const tabRegister = container.querySelector("#tab-register");
  const btnForgot = container.querySelector("#btn-forgot-password");
  const btnBackLogin = container.querySelector("#btn-back-to-login");

  if (tabLogin) tabLogin.addEventListener("click", () => state.setAuthMode("login"));
  if (tabRegister) tabRegister.addEventListener("click", () => state.setAuthMode("register"));
  if (btnForgot) btnForgot.addEventListener("click", () => state.setAuthMode("forgot"));
  if (btnBackLogin) btnBackLogin.addEventListener("click", () => state.setAuthMode("login"));

  // Submit Login
  const formLogin = container.querySelector("#form-login");
  if (formLogin) {
    formLogin.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = container.querySelector("#login-email").value.trim();
      const pass = container.querySelector("#login-password").value;
      const btn = container.querySelector("#btn-submit-login");

      btn.disabled = true;
      btn.innerHTML = `<span>Entrando...</span>`;

      const res = await loginWithEmail(email, pass);
      if (res.success) {
        showToast("Login realizado com sucesso!", "success");
        state.setUser(res.user);
      } else {
        showToast("Erro no login: " + res.error, "error");
        btn.disabled = false;
        btn.innerHTML = `<span>Acessar Painel</span>`;
      }
    });
  }

  // Submit Registro
  const formRegister = container.querySelector("#form-register");
  if (formRegister) {
    formRegister.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = container.querySelector("#reg-name").value.trim();
      const email = container.querySelector("#reg-email").value.trim();
      const pass = container.querySelector("#reg-password").value;
      const btn = container.querySelector("#btn-submit-register");

      if (pass.length < 6) {
        showToast("A senha deve ter pelo menos 6 caracteres.", "warning");
        return;
      }

      btn.disabled = true;
      btn.innerHTML = `<span>Criando conta...</span>`;

      const res = await registerWithEmail(name, email, pass);
      if (res.success) {
        showToast("Conta criada com sucesso!", "success");
        state.setUser(res.user);
      } else {
        showToast("Erro ao criar conta: " + res.error, "error");
        btn.disabled = false;
        btn.innerHTML = `<span>Criar Minha Conta</span>`;
      }
    });
  }

  // Submit Esqueci a Senha
  const formForgot = container.querySelector("#form-forgot-password");
  if (formForgot) {
    formForgot.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = container.querySelector("#forgot-email").value.trim();
      const btn = container.querySelector("#btn-submit-forgot");

      btn.disabled = true;
      btn.innerHTML = `<span>Enviando...</span>`;

      const res = await resetPassword(email);
      if (res.success) {
        showToast("E-mail de recuperação enviado! Verifique sua caixa de entrada.", "success");
        state.setAuthMode("login");
      } else {
        showToast("Erro ao enviar e-mail: " + res.error, "error");
        btn.disabled = false;
        btn.innerHTML = `<span>Enviar Link de Recuperação</span>`;
      }
    });
  }

  // Login com Google
  const btnGoogle = container.querySelector("#btn-google-login");
  if (btnGoogle) {
    btnGoogle.addEventListener("click", async () => {
      btnGoogle.disabled = true;
      const res = await loginWithGoogle();
      if (res.success) {
        showToast("Login com Google realizado!", "success");
        state.setUser(res.user);
      } else {
        showToast("Aviso: " + res.error, "warning");
        btnGoogle.disabled = false;
      }
    });
  }

  // Entrada Rápida / Modo Demonstração
  const btnEnterDemo = container.querySelector("#btn-enter-demo-mode");
  if (btnEnterDemo) {
    btnEnterDemo.addEventListener("click", () => {
      enterDemoMode();
      showToast("Bem-vindo ao Modo Demonstração do KipsonFlow!", "success");
    });
  }
}
