/**
 * Modal de Confirmação In-App Reutilizável - KipsonFlow
 * Substitui window.confirm() nativo para funcionamento seguro e compatível com iframes.
 */

let confirmModalContainer = null;

function getModalContainer() {
  if (!confirmModalContainer || !document.body.contains(confirmModalContainer)) {
    confirmModalContainer = document.getElementById("kipsonflow-confirm-modal-root");
    if (!confirmModalContainer) {
      confirmModalContainer = document.createElement("div");
      confirmModalContainer.id = "kipsonflow-confirm-modal-root";
      confirmModalContainer.className = "relative z-[9999]";
      document.body.appendChild(confirmModalContainer);
    }
  }
  return confirmModalContainer;
}

export function closeConfirmDialog() {
  const container = getModalContainer();
  if (container) {
    container.innerHTML = "";
  }
}

/**
 * Exibe um diálogo de confirmação visual no DOM.
 * @param {Object} options
 * @param {string} options.title - Título do diálogo (ex: "Excluir Conta Bancária")
 * @param {string} options.message - Texto descritivo principal
 * @param {string[]|string} [options.details] - Lista de avisos ou detalhes adicionais
 * @param {string} [options.confirmText="Excluir"] - Texto do botão de ação
 * @param {string} [options.cancelText="Cancelar"] - Texto do botão de cancelar
 * @param {boolean} [options.danger=true] - Se ação é destrutiva (vermelho) ou neutra
 * @param {Function} options.onConfirm - Callback assíncrono chamado ao confirmar
 */
export function showConfirmDialog({
  title = "Confirmar ação",
  message = "Deseja realmente continuar?",
  details = null,
  confirmText = "Excluir",
  cancelText = "Cancelar",
  danger = true,
  onConfirm = null
}) {
  const container = getModalContainer();

  let detailsHtml = "";
  if (Array.isArray(details) && details.length > 0) {
    detailsHtml = `
      <div class="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 space-y-1.5 text-left">
        ${details.map(d => `<div class="flex items-start gap-2">${d.startsWith("•") || d.startsWith("⚠️") || d.startsWith("ℹ️") ? "" : "<span class='text-slate-400'>•</span>"}<span>${d}</span></div>`).join("")}
      </div>
    `;
  } else if (typeof details === "string" && details.trim() !== "") {
    detailsHtml = `
      <div class="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 text-left whitespace-pre-line">
        ${details}
      </div>
    `;
  }

  const btnConfirmClasses = danger
    ? "bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-sm shadow-rose-600/20"
    : "bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-sm shadow-indigo-600/20";

  const iconBg = danger
    ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
    : "bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400";

  container.innerHTML = `
    <div id="confirm-modal-backdrop" class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in">
      <div id="confirm-modal-card" class="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-800 p-6 overflow-hidden transform transition-all animate-scale-in">
        
        <div class="flex items-start gap-4">
          <div class="w-11 h-11 rounded-xl ${iconBg} flex items-center justify-center shrink-0">
            ${danger ? `
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            ` : `
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            `}
          </div>

          <div class="flex-1">
            <h3 class="text-base font-bold text-slate-900 dark:text-white leading-tight">
              ${title}
            </h3>
            <p class="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              ${message}
            </p>
            ${detailsHtml}
          </div>
        </div>

        <div class="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" id="btn-cancel-confirm" class="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
            ${cancelText}
          </button>
          <button type="button" id="btn-execute-confirm" class="px-4 py-2 text-xs font-semibold rounded-xl ${btnConfirmClasses} transition-all cursor-pointer flex items-center justify-center gap-2">
            <span id="btn-confirm-text">${confirmText}</span>
          </button>
        </div>

      </div>
    </div>
  `;

  const backdrop = container.querySelector("#confirm-modal-backdrop");
  const card = container.querySelector("#confirm-modal-card");
  const btnCancel = container.querySelector("#btn-cancel-confirm");
  const btnConfirm = container.querySelector("#btn-execute-confirm");
  const confirmTextSpan = container.querySelector("#btn-confirm-text");

  const cleanup = () => {
    document.removeEventListener("keydown", handleKeydown);
    closeConfirmDialog();
  };

  const handleKeydown = (e) => {
    if (e.key === "Escape") {
      cleanup();
    }
  };
  document.addEventListener("keydown", handleKeydown);

  btnCancel.addEventListener("click", () => {
    cleanup();
  });

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) {
      cleanup();
    }
  });

  card.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  btnConfirm.addEventListener("click", async () => {
    if (!onConfirm) {
      cleanup();
      return;
    }

    btnConfirm.disabled = true;
    btnCancel.disabled = true;
    confirmTextSpan.textContent = "Processando...";
    btnConfirm.classList.add("opacity-70", "cursor-not-allowed");

    try {
      await onConfirm();
      cleanup();
    } catch (err) {
      console.error("[ConfirmDialog] Erro na execução da ação:", err);
      btnConfirm.disabled = false;
      btnCancel.disabled = false;
      confirmTextSpan.textContent = confirmText;
      btnConfirm.classList.remove("opacity-70", "cursor-not-allowed");
    }
  });
}
