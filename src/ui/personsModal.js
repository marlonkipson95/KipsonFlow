/**
 * Modal de Gerenciamento de Pessoas / Rótulos - FinanFlow (Vanilla JS)
 * Permite cadastrar e gerenciar responsáveis (ex: "Eu", "Maria", "João")
 * com preservação histórica de integridade.
 */

import { state } from "../state.js";
import { 
  addPerson, 
  updatePerson, 
  deletePerson 
} from "../services/firebase.js";
import { showToast, escapeHtml } from "../utils.js";
import { showConfirmDialog } from "./confirmModal.js";

let personsModalContainer = null;

export function closePersonsModal() {
  const container = document.getElementById("modal-persons-container");
  if (container) {
    container.innerHTML = "";
  }
  if (personsModalContainer) {
    personsModalContainer.innerHTML = "";
  }
}

export function initPersonsModal() {
  personsModalContainer = document.getElementById("modal-persons-container");
  if (!personsModalContainer) {
    personsModalContainer = document.createElement("div");
    personsModalContainer.id = "modal-persons-container";
    document.body.appendChild(personsModalContainer);
  }

  window.addEventListener("open_persons_modal", () => {
    renderPersonsModal();
  });
}

export function openPersonsModal() {
  renderPersonsModal();
}

export function renderPersonsModal() {
  if (!personsModalContainer) {
    initPersonsModal();
  }

  const userId = state.currentUser?.uid || "demo_user";
  const personsList = state.getPersons(true); // Inclui todas (ativas e inativas)

  const PRESET_COLORS = [
    { name: "Azul", hex: "#3B82F6" },
    { name: "Índigo", hex: "#6366F1" },
    { name: "Púrpura", hex: "#8B5CF6" },
    { name: "Rosa", hex: "#EC4899" },
    { name: "Esmeralda", hex: "#10B981" },
    { name: "Âmbar", hex: "#F59E0B" },
    { name: "Laranja", hex: "#F97316" },
    { name: "Cinza", hex: "#64748B" }
  ];

  personsModalContainer.innerHTML = `
    <div id="persons-modal-backdrop" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in overflow-y-auto">
      
      <div id="persons-modal-card" class="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 overflow-hidden my-4 max-h-[90vh] flex flex-col">
        
        <!-- Botão Fechar -->
        <button type="button" id="btn-close-persons-modal" class="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Fechar">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>

        <!-- Cabeçalho -->
        <div class="flex items-center gap-3 mb-5 shrink-0">
          <div class="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 flex items-center justify-center font-bold shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path>
            </svg>
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">
              Pessoas e Responsáveis
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Gerencie quem realizou cada despesa para separar gastos pessoais e de terceiros
            </p>
          </div>
        </div>

        <!-- Formulário de Cadastro / Edição -->
        <div class="p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/40 dark:bg-indigo-950/20 mb-4 shrink-0">
          <h3 id="person-form-title" class="text-xs font-bold text-indigo-900 dark:text-indigo-300 mb-2 flex items-center gap-1.5">
            <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
            </svg>
            <span>Cadastrar Nova Pessoa</span>
          </h3>

          <form id="form-manage-person" class="space-y-3">
            <input type="hidden" id="editing-person-id" value="" />

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nome do Responsável / Rótulo <span class="text-rose-500">*</span>
              </label>
              <input 
                type="text" 
                id="person-name-input" 
                required 
                maxlength="50" 
                placeholder="Ex: Maria, João, Colega de Trabalho"
                class="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 placeholder-slate-400"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Cor de Identificação
              </label>
              <div class="flex items-center gap-2 flex-wrap" id="person-color-palette">
                ${PRESET_COLORS.map((c, i) => `
                  <button 
                    type="button" 
                    data-color="${c.hex}" 
                    class="btn-color-swatch w-7 h-7 rounded-full border-2 ${i === 0 ? "border-slate-900 dark:border-white scale-110" : "border-transparent"} hover:scale-110 transition-transform cursor-pointer shadow-xs" 
                    style="background-color: ${c.hex};" 
                    title="${c.name}"
                  ></button>
                `).join("")}
                <input type="hidden" id="person-color-input" value="${PRESET_COLORS[0].hex}" />
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-1">
              <button 
                type="button" 
                id="btn-cancel-person-edit" 
                class="hidden px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                id="btn-save-person" 
                class="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span>Salvar Pessoa</span>
              </button>
            </div>
          </form>
        </div>

        <!-- Lista de Pessoas Cadastradas -->
        <div class="flex-1 overflow-y-auto pr-1 space-y-2">
          <div class="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 pb-1 border-b border-slate-200 dark:border-slate-800">
            <span>Pessoas Ativas (${personsList.filter(p => p.active !== false).length})</span>
            <span class="text-[11px] font-normal text-slate-500">Clique para editar</span>
          </div>

          ${personsList.map(person => {
            const isMe = person.id === "me";
            const isActive = person.active !== false;
            const expCount = (state.expenses || []).filter(e => (e.personId || "me") === person.id).length;

            return `
              <div class="p-3 rounded-lg border ${isActive ? "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" : "border-slate-200/50 dark:border-slate-800/40 bg-slate-50/50 dark:bg-slate-950/40 opacity-60"} flex items-center justify-between gap-2 transition-all hover:border-indigo-300 dark:hover:border-indigo-800">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs" style="background-color: ${person.color || '#6366F1'};"></div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <span class="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">${escapeHtml(person.name)}</span>
                      ${isMe ? `<span class="px-1.5 py-0.2 text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 rounded">Principal (Eu)</span>` : ""}
                      ${!isActive ? `<span class="px-1.5 py-0.2 text-[10px] font-medium bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded">Inativo</span>` : ""}
                    </div>
                    <span class="text-[11px] text-slate-500 dark:text-slate-400">
                      ${expCount === 0 ? "Nenhum gasto vinculado" : `${expCount} ${expCount === 1 ? "gasto vinculado" : "gastos vinculados"}`}
                    </span>
                  </div>
                </div>

                <div class="flex items-center gap-1 shrink-0">
                  ${!isMe ? `
                    <button 
                      type="button" 
                      data-edit-id="${person.id}" 
                      data-edit-name="${escapeHtml(person.name)}" 
                      data-edit-color="${person.color || '#6366F1'}"
                      class="btn-edit-person p-1.5 rounded-md text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Editar nome ou cor"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                      </svg>
                    </button>
                    <button 
                      type="button" 
                      data-delete-id="${person.id}" 
                      data-person-name="${escapeHtml(person.name)}"
                      data-is-active="${isActive}"
                      class="btn-delete-person p-1.5 rounded-md ${isActive ? "text-slate-500 hover:text-rose-600" : "text-emerald-600 hover:text-emerald-700"} hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="${isActive ? (expCount > 0 ? "Inativar pessoa" : "Excluir pessoa") : "Reativar pessoa"}"
                    >
                      ${isActive ? `
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                      ` : `
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
                        </svg>
                      `}
                    </button>
                  ` : `
                    <span class="text-[11px] text-slate-400 italic px-2">Padrão</span>
                  `}
                </div>
              </div>
            `;
          }).join("")}
        </div>

      </div>
    </div>
  `;

  // Eventos do Modal
  const backdrop = document.getElementById("persons-modal-backdrop");
  const card = document.getElementById("persons-modal-card");
  const btnClose = document.getElementById("btn-close-persons-modal");
  const form = document.getElementById("form-manage-person");
  const inputName = document.getElementById("person-name-input");
  const inputColor = document.getElementById("person-color-input");
  const inputEditId = document.getElementById("editing-person-id");
  const formTitle = document.getElementById("person-form-title");
  const btnCancel = document.getElementById("btn-cancel-person-edit");
  const btnSave = document.getElementById("btn-save-person");

  btnClose?.addEventListener("click", closePersonsModal);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) closePersonsModal();
  });

  // Seletor de Cores
  const swatches = document.querySelectorAll(".btn-color-swatch");
  swatches.forEach(sw => {
    sw.addEventListener("click", () => {
      const color = sw.getAttribute("data-color");
      if (inputColor) inputColor.value = color;
      swatches.forEach(s => {
        s.classList.remove("border-slate-900", "dark:border-white", "scale-110");
        s.classList.add("border-transparent");
      });
      sw.classList.add("border-slate-900", "dark:border-white", "scale-110");
      sw.classList.remove("border-transparent");
    });
  });

  // Cancelar Edição
  btnCancel?.addEventListener("click", () => {
    inputEditId.value = "";
    inputName.value = "";
    btnCancel.classList.add("hidden");
    btnSave.innerHTML = `<span>Salvar Pessoa</span>`;
    formTitle.innerHTML = `
      <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
      </svg>
      <span>Cadastrar Nova Pessoa</span>
    `;
  });

  // Salvar / Adicionar Pessoa
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = inputName.value.trim();
    const color = inputColor.value || "#6366F1";
    const editId = inputEditId.value;

    if (!name) {
      showToast("Informe o nome da pessoa.", "warning");
      return;
    }

    if (editId) {
      // Atualização
      const res = await updatePerson(userId, editId, { name, color });
      if (res.success) {
        showToast("Pessoa atualizada com sucesso!", "success");
        renderPersonsModal();
      } else {
        showToast(res.error || "Erro ao atualizar pessoa.", "error");
      }
    } else {
      // Nova Pessoa
      const res = await addPerson(userId, { name, color });
      if (res.success) {
        showToast(`Pessoa "${name}" cadastrada com sucesso!`, "success");
        renderPersonsModal();
      } else {
        showToast(res.error || "Erro ao cadastrar pessoa.", "error");
      }
    }
  });

  // Botões de Edição
  document.querySelectorAll(".btn-edit-person").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-edit-id");
      const name = btn.getAttribute("data-edit-name");
      const color = btn.getAttribute("data-edit-color");

      inputEditId.value = id;
      inputName.value = name;
      if (inputColor) inputColor.value = color;

      swatches.forEach(sw => {
        if (sw.getAttribute("data-color") === color) {
          sw.classList.add("border-slate-900", "dark:border-white", "scale-110");
          sw.classList.remove("border-transparent");
        } else {
          sw.classList.remove("border-slate-900", "dark:border-white", "scale-110");
          sw.classList.add("border-transparent");
        }
      });

      btnCancel.classList.remove("hidden");
      btnSave.innerHTML = `<span>Salvar Alterações</span>`;
      formTitle.innerHTML = `
        <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
        </svg>
        <span>Editar Pessoa</span>
      `;
      inputName.focus();
    });
  });

  // Botões de Exclusão / Inativação / Reativação
  document.querySelectorAll(".btn-delete-person").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-delete-id");
      const name = btn.getAttribute("data-person-name");
      const isActive = btn.getAttribute("data-is-active") === "true";

      if (!isActive) {
        // Reativação
        const res = await updatePerson(userId, id, { active: true });
        if (res.success) {
          showToast(`Pessoa "${name}" reativada com sucesso!`, "success");
          renderPersonsModal();
        }
        return;
      }

      showConfirmDialog({
        title: "Inativar ou Excluir Pessoa?",
        message: `Deseja inativar o responsável "${name}"? Os registros históricos e despesas passadas serão preservados integralmente.`,
        confirmText: "Sim, Inativar",
        cancelText: "Cancelar",
        type: "danger",
        onConfirm: async () => {
          const res = await deletePerson(userId, id);
          if (res.success) {
            showToast(`Pessoa "${name}" inativada com sucesso.`, "success");
            renderPersonsModal();
          } else {
            showToast(res.error || "Erro ao inativar pessoa.", "error");
          }
        }
      });
    });
  });
}
