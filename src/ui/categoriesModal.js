/**
 * Modal de Gerenciamento de Categorias Personalizadas - FinanFlow (Vanilla JS)
 * Suporte a CRUD simples: Criar, Editar, Excluir categorias por usuário (UID)
 */

import { state } from "../state.js";
import { 
  addCategory, 
  updateCategory, 
  deleteCategory 
} from "../services/firebase.js";
import { 
  CATEGORIES, 
  showToast, 
  escapeHtml 
} from "../utils.js";
import { showConfirmDialog } from "./confirmModal.js";

let categoriesModalContainer = null;

export function closeCategoriesModal() {
  const container = document.getElementById("modal-categories-container");
  if (container) {
    container.innerHTML = "";
  }
  if (categoriesModalContainer) {
    categoriesModalContainer.innerHTML = "";
  }
}

export function initCategoriesModal() {
  categoriesModalContainer = document.getElementById("modal-categories-container");
  if (!categoriesModalContainer) {
    categoriesModalContainer = document.createElement("div");
    categoriesModalContainer.id = "modal-categories-container";
    document.body.appendChild(categoriesModalContainer);
  }

  window.addEventListener("open_categories_modal", () => {
    renderCategoriesModal();
  });
}

export function openCategoriesModal() {
  renderCategoriesModal();
}

export function renderCategoriesModal() {
  if (!categoriesModalContainer) {
    initCategoriesModal();
  }

  const userId = state.currentUser?.uid || "demo_user";
  const customCategories = state.categories || [];
  const standardCategories = CATEGORIES || [];

  categoriesModalContainer.innerHTML = `
    <div id="cat-modal-backdrop" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in overflow-y-auto">
      
      <div id="cat-modal-card" class="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 overflow-hidden my-4 max-h-[90vh] flex flex-col">
        
        <!-- Botão Fechar -->
        <button type="button" id="btn-close-cat-modal" class="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Fechar">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>

        <!-- Cabeçalho -->
        <div class="flex items-center gap-3 mb-5 shrink-0">
          <div class="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 flex items-center justify-center font-bold shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"></path>
            </svg>
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">
              Categorias de Despesas
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Crie, edite e personalize suas próprias categorias de gastos
            </p>
          </div>
        </div>

        <!-- Formulário de Criação / Edição Rápida -->
        <div class="p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/40 dark:bg-indigo-950/20 mb-4 shrink-0">
          <h3 id="cat-form-title" class="text-xs font-bold text-indigo-900 dark:text-indigo-300 mb-2 flex items-center gap-1.5">
            <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
            </svg>
            <span>Criar Nova Categoria</span>
          </h3>

          <form id="form-manage-category" class="space-y-3">
            <input type="hidden" id="editing-cat-id" value="" />

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nome da Categoria <span class="text-rose-500">*</span>
              </label>
              <input 
                type="text" 
                id="input-cat-name" 
                required 
                placeholder="Ex.: Alimentação, Viagens, Estudos, Pet..." 
                class="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
            </div>

            <div class="flex items-center justify-end gap-2 pt-1">
              <button 
                type="button" 
                id="btn-cancel-cat-edit" 
                class="hidden px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar Edição
              </button>
              <button 
                type="submit" 
                id="btn-save-cat" 
                class="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span id="btn-save-cat-text">Salvar Categoria</span>
              </button>
            </div>
          </form>
        </div>

        <!-- Lista de Categorias com Scroll -->
        <div class="overflow-y-auto pr-1 flex-1 space-y-4 text-left">
          
          <!-- Suas Categorias Personalizadas -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Suas Categorias Personalizadas (${customCategories.length})
              </h4>
            </div>

            ${customCategories.length === 0 ? `
              <div class="p-4 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                Você ainda não criou categorias personalizadas. Crie uma acima para começar!
              </div>
            ` : `
              <div class="space-y-2">
                ${customCategories.map(cat => `
                  <div class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                    <div class="flex items-center gap-2.5">
                      <span class="w-3 h-3 rounded-full bg-indigo-500"></span>
                      <span class="text-sm font-semibold text-slate-900 dark:text-white">${escapeHtml(cat.name)}</span>
                      <span class="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-medium">Personalizada</span>
                    </div>

                    <div class="flex items-center gap-1.5">
                      <button 
                        type="button" 
                        class="btn-edit-cat p-1.5 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer" 
                        data-id="${cat.id}" 
                        data-name="${escapeHtml(cat.name)}"
                        title="Editar Categoria"
                      >
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                        </svg>
                      </button>

                      <button 
                        type="button" 
                        class="btn-delete-cat p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer" 
                        data-id="${cat.id}" 
                        data-name="${escapeHtml(cat.name)}"
                        title="Excluir Categoria"
                      >
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                      </button>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <!-- Categorias Padrão do Sistema -->
          <div class="pt-2">
            <h4 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
              Categorias Padrão do Sistema (${standardCategories.length})
            </h4>
            <div class="flex flex-wrap gap-1.5">
              ${standardCategories.map(sc => `
                <span class="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  ${sc.name}
                </span>
              `).join('')}
            </div>
          </div>

        </div>

        <!-- Rodapé com Fechar -->
        <div class="flex items-center justify-end pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <button type="button" id="btn-close-cat-footer" class="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer">
            Fechar
          </button>
        </div>

      </div>

    </div>
  `;

  // Bindings
  const btnClose = categoriesModalContainer.querySelector("#btn-close-cat-modal");
  const btnCloseFooter = categoriesModalContainer.querySelector("#btn-close-cat-footer");
  const form = categoriesModalContainer.querySelector("#form-manage-category");
  const inputCatName = categoriesModalContainer.querySelector("#input-cat-name");
  const editingCatId = categoriesModalContainer.querySelector("#editing-cat-id");
  const catFormTitle = categoriesModalContainer.querySelector("#cat-form-title");
  const btnCancelEdit = categoriesModalContainer.querySelector("#btn-cancel-cat-edit");
  const btnSaveText = categoriesModalContainer.querySelector("#btn-save-cat-text");

  const close = () => {
    closeCategoriesModal();
    window.removeEventListener("keydown", handleEsc);
  };

  const handleEsc = (e) => {
    if (e.key === "Escape") close();
  };
  window.addEventListener("keydown", handleEsc);

  if (btnClose) btnClose.addEventListener("click", close);
  if (btnCloseFooter) btnCloseFooter.addEventListener("click", close);

  // Cancelar modo de edição
  if (btnCancelEdit) {
    btnCancelEdit.addEventListener("click", () => {
      editingCatId.value = "";
      inputCatName.value = "";
      catFormTitle.innerHTML = `
        <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
        </svg>
        <span>Criar Nova Categoria</span>
      `;
      btnSaveText.textContent = "Salvar Categoria";
      btnCancelEdit.classList.add("hidden");
    });
  }

  // Editar Categoria
  categoriesModalContainer.querySelectorAll(".btn-edit-cat").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const name = btn.getAttribute("data-name");
      editingCatId.value = id;
      inputCatName.value = name;
      inputCatName.focus();
      catFormTitle.innerHTML = `
        <svg class="w-4 h-4 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
        </svg>
        <span>Editar Categoria: <strong>${escapeHtml(name)}</strong></span>
      `;
      btnSaveText.textContent = "Atualizar Categoria";
      btnCancelEdit.classList.remove("hidden");
    });
  });

  // Excluir Categoria
  categoriesModalContainer.querySelectorAll(".btn-delete-cat").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const name = btn.getAttribute("data-name");

      showConfirmDialog({
        title: "Excluir Categoria",
        message: `Deseja realmente excluir a categoria "${name}"?`,
        details: "Os lançamentos já cadastrados com esta categoria não serão apagados.",
        confirmText: "Excluir Categoria",
        cancelText: "Cancelar",
        danger: true,
        onConfirm: async () => {
          const res = await deleteCategory(userId, id);
          if (res.success) {
            showToast(`Categoria "${name}" excluída com sucesso!`, "success");
            // Atualiza estado local de categorias
            const updated = (state.categories || []).filter(c => c.id !== id);
            state.setCategories(updated);
            renderCategoriesModal();
          } else {
            showToast("Erro ao excluir categoria: " + (res.error || "Tente novamente"), "error");
          }
        }
      });
    });
  });

  // Submissão do Formulário
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = inputCatName.value.trim();
      const catId = editingCatId.value;

      if (!name) {
        showToast("Informe o nome da categoria.", "warning");
        return;
      }

      if (catId) {
        // Edição
        const res = await updateCategory(userId, catId, { name });
        if (res.success) {
          showToast(`Categoria atualizada para "${name}"!`, "success");
          const updated = (state.categories || []).map(c => c.id === catId ? { ...c, name } : c);
          state.setCategories(updated);
          renderCategoriesModal();
        } else {
          showToast("Erro ao atualizar categoria: " + (res.error || "Tente novamente"), "error");
        }
      } else {
        // Criação
        const res = await addCategory(userId, { name });
        if (res.success) {
          showToast(`Categoria "${name}" criada com sucesso!`, "success");
          const updated = [...(state.categories || []), res.category];
          state.setCategories(updated);
          renderCategoriesModal();
        } else {
          showToast("Erro ao criar categoria: " + (res.error || "Tente novamente"), "error");
        }
      }
    });
  }
}
