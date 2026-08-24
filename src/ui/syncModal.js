/**
 * Modal de Sincronização & Persistência - KipsonFlow
 * Interface limpa, moderna e unificada para todos os usuários (incluindo Usuário Mestre)
 */

import { state } from "../state.js";
import { getSyncStatus, forceSync } from "../services/firebase.js";
import { showToast } from "../utils.js";
import { isDemoActive } from "../services/demoMode.js";

let isModalOpen = false;

export function initSyncModal() {
  const container = document.getElementById("modal-sync-container") || createContainer();

  window.addEventListener("open_sync_modal", () => {
    isModalOpen = true;
    renderSyncModal(container);
  });

  window.addEventListener("close_sync_modal", () => {
    isModalOpen = false;
    container.innerHTML = "";
  });

  // Atualiza modal se estiver aberto e o status mudar
  state.subscribe("sync_status_changed", () => {
    if (isModalOpen) {
      renderSyncModal(container);
    }
  });
}

function createContainer() {
  let el = document.getElementById("modal-sync-container");
  if (!el) {
    el = document.createElement("div");
    el.id = "modal-sync-container";
    document.body.appendChild(el);
  }
  return el;
}

export function openSyncModal() {
  window.dispatchEvent(new CustomEvent("open_sync_modal"));
}

export function closeSyncModal() {
  window.dispatchEvent(new CustomEvent("close_sync_modal"));
}

function formatFriendlyDateTime(timestamp) {
  if (!timestamp) return "Sincronização em andamento";
  try {
    const d = new Date(timestamp);
    const dateStr = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
    const timeStr = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    return `${dateStr} às ${timeStr}`;
  } catch (e) {
    return "Recentemente";
  }
}

function renderSyncModal(container) {
  const user = state.currentUser;
  const isDemo = isDemoActive();
  const syncInfo = getSyncStatus(user?.uid);
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

  let statusBadge = "";
  let statusMessage = "";
  let statusBg = "";

  if (isDemo) {
    statusBadge = `
      <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
        <span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
        <span>🎯 Modo Demonstração</span>
      </div>`;
    statusMessage = "Você está explorando o KipsonFlow em modo demonstração. Seus dados estão salvos com segurança localmente no seu navegador.";
    statusBg = "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/50";
  } else if (!isOnline) {
    statusBadge = `
      <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
        <span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
        <span>🟠 Offline / Aguardando conexão</span>
      </div>`;
    statusMessage = "Você está offline. As alterações serão sincronizadas automaticamente quando a conexão for restabelecida.";
    statusBg = "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/50";
  } else if (syncInfo.status === "syncing") {
    statusBadge = `
      <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
        <span class="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping"></span>
        <span>🔄 Sincronizando...</span>
      </div>`;
    statusMessage = "Sincronizando suas alterações mais recentes com o servidor seguro na nuvem...";
    statusBg = "bg-blue-50/70 dark:bg-blue-950/20 border-blue-200/80 dark:border-blue-800/50";
  } else if (syncInfo.status === "error") {
    statusBadge = `
      <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
        <span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
        <span>🔴 Erro de sincronização</span>
      </div>`;
    statusMessage = "Não foi possível sincronizar no momento. Seus dados continuam salvos com segurança no dispositivo e serão sincronizados automaticamente assim que a conexão for restabelecida.";
    statusBg = "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-800/50";
  } else {
    statusBadge = `
      <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
        <span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
        <span>🟢 Online / Sincronizado</span>
      </div>`;
    statusMessage = "Seus dados estão sincronizados com segurança na nuvem e disponíveis nos seus dispositivos.";
    statusBg = "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/50";
  }

  container.innerHTML = `
    <div id="sync-modal-backdrop" class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
      
      <div id="sync-modal-dialog" class="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto transition-all animate-in fade-in zoom-in-95 duration-150">
        
        <!-- Header -->
        <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
              </svg>
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">Sincronização</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Status da conexão com a nuvem</p>
            </div>
          </div>
          <button id="btn-close-sync-modal" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Fechar">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 space-y-4">
          
          <!-- Card de Status Principal -->
          <div class="p-4 rounded-xl border ${statusBg} space-y-3">
            <div class="flex items-center justify-between">
              ${statusBadge}
            </div>
            <p class="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
              ${statusMessage}
            </p>
          </div>

          <!-- Card de Data e Horário da Última Sincronização -->
          <div class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
              <span class="text-xs text-slate-600 dark:text-slate-300 font-medium">Última sincronização:</span>
            </div>
            <span class="text-xs font-semibold text-slate-800 dark:text-slate-100 text-right">
              ${formatFriendlyDateTime(syncInfo.lastSyncTime)}
            </span>
          </div>

        </div>

        <!-- Footer -->
        <div class="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-end gap-2.5">
          <button id="btn-force-sync-modal" type="button" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-all cursor-pointer min-h-[40px] flex items-center justify-center gap-1.5 active:scale-[0.98]">
            <svg class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
            <span>Sincronizar agora</span>
          </button>

          <button id="btn-close-sync-modal-footer" type="button" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all active:scale-[0.98] cursor-pointer min-h-[40px] flex items-center justify-center">
            Entendido
          </button>
        </div>

      </div>

    </div>
  `;

  attachModalEvents(container, user);
}

function attachModalEvents(container, user) {
  const btnClose = container.querySelector("#btn-close-sync-modal");
  const btnCloseFooter = container.querySelector("#btn-close-sync-modal-footer");
  const backdrop = container.querySelector("#sync-modal-backdrop");
  const btnForceSync = container.querySelector("#btn-force-sync-modal");

  if (btnClose) btnClose.addEventListener("click", closeSyncModal);
  if (btnCloseFooter) btnCloseFooter.addEventListener("click", closeSyncModal);
  if (backdrop) {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeSyncModal();
    });
  }

  if (btnForceSync) {
    btnForceSync.addEventListener("click", async () => {
      btnForceSync.disabled = true;
      btnForceSync.innerHTML = `<span class="animate-pulse">Sincronizando...</span>`;
      const res = await forceSync(user?.uid);
      if (res.success) {
        showToast("Dados sincronizados com sucesso!", "success");
      } else {
        showToast(res.error || "Aviso ao sincronizar dados.", "warning");
      }
      btnForceSync.disabled = false;
      btnForceSync.innerHTML = `
        <svg class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
        <span>Sincronizar agora</span>
      `;
      renderSyncModal(container);
    });
  }
}
