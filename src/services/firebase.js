/**
 * Módulo de Integração com Firebase (Auth & Firestore) & Motor de Sincronização Multi-dispositivo
 * Desenvolvido em Vanilla JavaScript Modular com Garantia de Consistência e Persistência Offline-First
 */

import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile
} from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  writeBatch
} from "firebase/firestore";
import { firebaseConfig, isFirebaseConfigured, getFirebaseConfig } from "../firebaseconfig.js";
import { calculateInstallmentDate, getTodayDateString } from "../utils.js";
import { isDemoActive, isDemoUserId } from "./demoMode.js";

let app = null;
let auth = null;
let db = null;
let googleProvider = null;
let currentAuthUnsubscribe = null;

// Listeners ativos de sincronização por coleção
const activeCollectionUnsubscribes = new Map();

// Estado global do motor de sincronização
let syncEngineState = {
  status: "synced", // "synced" | "syncing" | "error" | "offline"
  pendingCount: 0,
  lastSyncTime: Date.now(),
  lastError: null
};
const syncStatusListeners = new Set();
let isQueueProcessing = false;
let autoRetryTimer = null;

/**
 * =========================================================================
 * MOTOR DE SINCRONIZAÇÃO RESILIENTE & FILA PERSISTENTE (OFFLINE-FIRST)
 * =========================================================================
 */

function getSyncQueueKey(userId) {
  return `finanflow_sync_queue_${userId || "default"}`;
}

export function getPendingQueue(userId) {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(getSyncQueueKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (e) {
    console.warn("Erro ao ler fila de sincronização:", e);
  }
  return [];
}

function savePendingQueue(userId, queue) {
  if (!userId) return;
  try {
    localStorage.setItem(getSyncQueueKey(userId), JSON.stringify(queue));
    notifySyncStatus({
      pendingCount: queue.length
    });
  } catch (e) {
    console.error("Erro ao salvar fila de sincronização:", e);
  }
}

export function enqueueOperation(userId, operation) {
  if (!userId || isDemoUserId(userId) || isDemoActive()) return;
  const queue = getPendingQueue(userId);
  const task = {
    id: "task_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6),
    userId,
    timestamp: Date.now(),
    attempts: 0,
    ...operation
  };
  queue.push(task);
  savePendingQueue(userId, queue);
  
  // Dispara processamento imediato se estiver online
  if (typeof navigator === "undefined" || navigator.onLine) {
    processSyncQueue(userId);
  } else {
    notifySyncStatus({ status: "offline", pendingCount: queue.length });
  }
}

export function removeQueueItems(userId, taskIds) {
  if (!userId || !Array.isArray(taskIds) || taskIds.length === 0) return;
  const set = new Set(taskIds);
  const queue = getPendingQueue(userId).filter(t => !set.has(t.id));
  savePendingQueue(userId, queue);
}

export function getSyncStatus(userId) {
  const queue = userId ? getPendingQueue(userId) : [];
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  return {
    ...syncEngineState,
    status: !isOnline ? "offline" : (queue.length > 0 && syncEngineState.status === "synced" ? "syncing" : syncEngineState.status),
    pendingCount: queue.length
  };
}

export function subscribeSyncStatus(callback) {
  syncStatusListeners.add(callback);
  callback(getSyncStatus());
  return () => syncStatusListeners.delete(callback);
}

function notifySyncStatus(partial) {
  syncEngineState = {
    ...syncEngineState,
    ...partial
  };
  const current = getSyncStatus();
  syncStatusListeners.forEach(cb => {
    try { cb(current); } catch (e) { console.warn("Erro no listener de status de sync:", e); }
  });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("finanflow_sync_status", { detail: current }));
  }
}

// Timeout de proteção para operações da fila do Firestore (25 segundos)
function withTimeout(promise, ms = 25000, operationName = "Operação") {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      const err = new Error(`Tempo limite local de comunicação com o Firestore (${operationName})`);
      err.code = "client-timeout";
      setTimeout(() => reject(err), ms);
    })
  ]);
}

/**
 * Processador da Fila Persistente de Sincronização
 */
export async function processSyncQueue(userId) {
  if (!userId) return { success: true, processed: 0 };
  if (isQueueProcessing) return { success: true, inProgress: true };

  // Se estiver offline, marca e não processa
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    notifySyncStatus({ status: "offline" });
    return { success: false, reason: "offline" };
  }

  // Se for usuário demo
  if (isDemoUserId(userId) || isDemoActive()) {
    const queue = getPendingQueue(userId);
    if (queue.length > 0) {
      savePendingQueue(userId, []);
    }
    notifySyncStatus({ status: "synced", pendingCount: 0, lastSyncTime: Date.now(), lastError: null });
    return { success: true, processed: queue.length };
  }

  if (!isFirebaseConfigured() || !db) {
    notifySyncStatus({ status: "synced", pendingCount: 0, lastSyncTime: Date.now(), lastError: null });
    return { success: true, processed: 0 };
  }

  // Verifica se o Firebase Auth já está pronto com a sessão do usuário
  if (auth && !auth.currentUser) {
    console.info("[SyncEngine] Aguardando autenticação completa do usuário para processar fila...");
    return { success: false, reason: "auth_pending" };
  }

  const queue = getPendingQueue(userId);
  if (queue.length === 0) {
    notifySyncStatus({ status: "synced", pendingCount: 0, lastSyncTime: Date.now(), lastError: null });
    return { success: true, processed: 0 };
  }

  isQueueProcessing = true;
  notifySyncStatus({ status: "syncing", pendingCount: queue.length });

  const successfulTaskIds = [];
  let lastError = null;

  try {
    for (const task of queue) {
      task.attempts = (task.attempts || 0) + 1;
      try {
        const colName = task.collectionName;
        const docId = task.docId;
        const op = task.op; // "set", "update", "delete", "batch_set", "batch_delete"

        if (op === "set" || op === "update") {
          const docRef = doc(db, "users", userId, colName, docId);
          await withTimeout(setDoc(docRef, {
            ...task.data,
            syncedAt: serverTimestamp()
          }, { merge: true }), 15000, `set ${colName}/${docId}`);
          successfulTaskIds.push(task.id);
        } else if (op === "delete") {
          const docRef = doc(db, "users", userId, colName, docId);
          await withTimeout(deleteDoc(docRef), 15000, `delete ${colName}/${docId}`);
          successfulTaskIds.push(task.id);
        } else if (op === "batch_set" && Array.isArray(task.items)) {
          const batchSize = 300;
          for (let i = 0; i < task.items.length; i += batchSize) {
            const chunk = task.items.slice(i, i + batchSize);
            const batch = writeBatch(db);
            chunk.forEach(item => {
              const docRef = doc(db, "users", userId, colName, item.id);
              batch.set(docRef, { ...item, syncedAt: serverTimestamp() }, { merge: true });
            });
            await withTimeout(batch.commit(), 15000, `batch_set ${colName}`);
          }
          successfulTaskIds.push(task.id);
        } else if (op === "batch_delete" && Array.isArray(task.docIds)) {
          const batchSize = 300;
          for (let i = 0; i < task.docIds.length; i += batchSize) {
            const chunk = task.docIds.slice(i, i + batchSize);
            const batch = writeBatch(db);
            chunk.forEach(id => {
              const docRef = doc(db, "users", userId, colName, id);
              batch.delete(docRef);
            });
            await withTimeout(batch.commit(), 15000, `batch_delete ${colName}`);
          }
          successfulTaskIds.push(task.id);
        } else {
          successfulTaskIds.push(task.id);
        }
      } catch (err) {
        const errCode = err?.code || "desconhecido";
        const errMsg = err?.message || String(err);
        console.warn(`[SyncEngine] Erro detalhado ao sincronizar item (${task.collectionName}/${task.docId}): [${errCode}] ${errMsg}`);
        lastError = `[${errCode}] ${errMsg}`;
        break;
      }
    }

    if (successfulTaskIds.length > 0) {
      removeQueueItems(userId, successfulTaskIds);
    }

    const remaining = getPendingQueue(userId);
    if (remaining.length === 0) {
      notifySyncStatus({
        status: "synced",
        pendingCount: 0,
        lastSyncTime: Date.now(),
        lastError: null
      });
    } else {
      notifySyncStatus({
        status: "error",
        pendingCount: remaining.length,
        lastError: lastError || "Falha parcial na sincronização"
      });
      scheduleAutoRetry(userId);
    }

    return {
      success: remaining.length === 0,
      processed: successfulTaskIds.length,
      remaining: remaining.length,
      error: lastError
    };
  } finally {
    isQueueProcessing = false;
  }
}

function scheduleAutoRetry(userId) {
  if (autoRetryTimer) clearTimeout(autoRetryTimer);
  autoRetryTimer = setTimeout(() => {
    if (typeof navigator !== "undefined" && navigator.onLine) {
      processSyncQueue(userId);
    }
  }, 10000);
}

// Listeners globais de conectividade de rede
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    console.log("[SyncEngine] Dispositivo reconectado à internet. Processando fila de sincronização...");
    const user = auth?.currentUser;
    if (user?.uid) {
      processSyncQueue(user.uid);
    }
  });

  window.addEventListener("offline", () => {
    console.log("[SyncEngine] Dispositivo desconectado da internet.");
    notifySyncStatus({ status: "offline" });
  });

  // Loop de segurança periódico a cada 25 segundos
  setInterval(() => {
    const user = auth?.currentUser;
    if (user?.uid && navigator.onLine) {
      const queue = getPendingQueue(user.uid);
      if (queue.length > 0 && !isQueueProcessing) {
        processSyncQueue(user.uid);
      }
    }
  }, 25000);
}

/**
 * Força a Sincronização Imediata de Todos os Módulos
 */
export async function forceSync(userId) {
  if (!userId) return { success: false, error: "Usuário não autenticado." };
  
  if (isDemoUserId(userId) || isDemoActive()) {
    notifySyncStatus({ status: "synced", pendingCount: 0, lastSyncTime: Date.now(), lastError: null });
    return { success: true, remaining: 0, message: "Modo Demonstração ativo (dados armazenados isoladamente no navegador)." };
  }

  notifySyncStatus({ status: "syncing" });
  
  // 1. Processa a fila pendente
  const queueRes = await processSyncQueue(userId);

  // 2. Sincronização de integridade: garante que todos os dados locais existentes
  // sejam espelhados para o Firestore via merge idempotente
  if (isFirebaseConfigured() && db && !isDemoUserId(userId) && !isDemoActive() && auth?.currentUser) {
    try {
      const localExpenses = (getLocalExpenses(userId).expenses || []);
      const localCards = (getLocalCards(userId).cards || []);
      const localBanks = (getLocalBanks(userId).banks || []);
      const localIncomes = (getLocalIncomes(userId).incomes || []);
      const localCategories = (getLocalCategories(userId).categories || []);
      const localInvoices = (getLocalCardInvoices(userId).invoices || []);
      const localTx = (getLocalBankTransactions(userId).transactions || []);

      const collectionsToSync = [
        { name: "expenses", items: localExpenses },
        { name: "cards", items: localCards },
        { name: "banks", items: localBanks },
        { name: "incomes", items: localIncomes },
        { name: "categories", items: localCategories },
        { name: "card_invoices", items: localInvoices },
        { name: "bank_transactions", items: localTx },
        { name: "persons", items: (getLocalPersons(userId).persons || []) }
      ];

      for (const col of collectionsToSync) {
        if (col.items.length > 0) {
          const batchSize = 100;
          for (let i = 0; i < col.items.length; i += batchSize) {
            const chunk = col.items.slice(i, i + batchSize);
            const batch = writeBatch(db);
            chunk.forEach(item => {
              if (item && item.id) {
                const docRef = doc(db, "users", userId, col.name, item.id);
                batch.set(docRef, { ...item, syncedAt: serverTimestamp() }, { merge: true });
              }
            });
            await withTimeout(batch.commit(), 15000, `forceSync ${col.name}`);
          }
        }
      }
    } catch (err) {
      console.warn("[SyncEngine] Aviso durante sincronização de integridade:", err);
    }
  }
  
  const remaining = getPendingQueue(userId).length;
  notifySyncStatus({
    status: remaining > 0 ? "error" : "synced",
    pendingCount: remaining,
    lastSyncTime: Date.now(),
    lastError: queueRes.error || null
  });

  return {
    success: remaining === 0,
    remaining,
    error: queueRes.error || null
  };
}

/**
 * Teste de Ping e Conexão de Escrita/Leitura com o Firestore
 */
export async function testFirestoreConnection(userId) {
  const activeConfig = getFirebaseConfig() || firebaseConfig;
  const dbId = activeConfig?.firestoreDatabaseId || "(default)";
  const projId = activeConfig?.projectId || "aulafirebase-f53ad";

  if (isDemoUserId(userId) || isDemoActive()) {
    return { 
      success: true, 
      isDemo: true,
      timestamp: Date.now(),
      databaseId: "(demo-isolado)",
      projectId: "kipsonflow-demo",
      uid: userId || "demo-user-default",
      documentPath: "local/demo/simulado",
      elapsedMs: 2
    };
  }

  if (!isFirebaseConfigured() || !db) {
    return { 
      success: false, 
      error: "Firebase não está configurado.",
      databaseId: dbId,
      projectId: projId
    };
  }
  if (!userId) {
    return { 
      success: false, 
      error: "Nenhum usuário logado para teste.",
      databaseId: dbId,
      projectId: projId
    };
  }
  if (auth && !auth.currentUser) {
    return { 
      success: false, 
      error: "Usuário não autenticado no Firebase Auth (auth.currentUser é nulo).",
      databaseId: dbId,
      projectId: projId,
      uid: userId
    };
  }
  const startTime = Date.now();
  try {
    const pingRef = doc(db, "users", userId, "_system", "ping");
    await withTimeout(setDoc(pingRef, {
      testTimestamp: serverTimestamp(),
      clientTime: new Date().toISOString(),
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "Web",
      databaseId: dbId,
      source: "diagnostics"
    }, { merge: true }), 15000, "ping");

    const elapsed = Date.now() - startTime;
    console.log(`[SyncEngine] FIRESTORE WRITE SUCCESS | Database: ${dbId} | Path: ${pingRef.path} | Tempo: ${elapsed}ms`);

    return { 
      success: true, 
      timestamp: Date.now(),
      databaseId: dbId,
      projectId: projId,
      uid: userId,
      documentPath: pingRef.path,
      elapsedMs: elapsed
    };
  } catch (err) {
    const errCode = err?.code || "desconhecido";
    const errMsg = err?.message || String(err);
    console.warn(`[SyncEngine] Teste de conexão com o Firestore [${errCode}]: ${errMsg}`);
    return { 
      success: false, 
      error: `[${errCode}] ${errMsg}`,
      databaseId: dbId,
      projectId: projId,
      uid: userId
    };
  }
}

/**
 * =========================================================================
 * INICIALIZAÇÃO & AUTENTICAÇÃO
 * =========================================================================
 */

export function initFirebase() {
  const activeConfig = getFirebaseConfig() || firebaseConfig;
  
  if (isFirebaseConfigured(activeConfig)) {
    try {
      if (!getApps().length) {
        app = initializeApp(activeConfig);
      } else {
        app = getApp();
      }
      auth = getAuth(app);
      
      const customDbId = activeConfig.firestoreDatabaseId;
      try {
        db = customDbId 
          ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true }, customDbId)
          : initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
      } catch (e) {
        db = customDbId ? getFirestore(app, customDbId) : getFirestore(app);
      }

      googleProvider = new GoogleAuthProvider();
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      
      // Trata retorno de signInWithRedirect no mobile
      getRedirectResult(auth).then(result => {
        if (result && result.user) {
          console.log("[Auth] Usuário autenticado com sucesso via Redirect:", result.user.email);
        }
      }).catch(err => {
        console.warn("[Auth] Aviso ao processar redirect:", err.message);
      });

      console.log("[Firebase] Inicializado com sucesso para o projeto:", activeConfig.projectId, "Database:", customDbId || "(default)");
      return { success: true, app, auth, db };
    } catch (error) {
      console.warn("Aviso ao inicializar Firebase:", error.message);
      return { success: false, error: error.message };
    }
  } else {
    console.info("Firebase não configurado ainda. Modo Demonstração/Local disponível.");
    return { success: false, isDemo: true };
  }
}

// Inicializa na carga do módulo
initFirebase();

export function reinitFirebaseWithConfig(newConfig) {
  try {
    app = initializeApp(newConfig, "custom-app-" + Date.now());
    auth = getAuth(app);
    const customDbId = newConfig?.firestoreDatabaseId || (getFirebaseConfig()?.firestoreDatabaseId);
    try {
      db = customDbId
        ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true }, customDbId)
        : initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
    } catch (e) {
      db = customDbId ? getFirestore(app, customDbId) : getFirestore(app);
    }
    googleProvider = new GoogleAuthProvider();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function loginWithEmail(email, password) {
  if (!isFirebaseConfigured() && !auth) {
    return mockLogin(email, password);
  }
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return { success: true, user: formatUser(userCredential.user) };
  } catch (error) {
    return { success: false, error: translateAuthError(error.code, error.message) };
  }
}

export async function registerWithEmail(arg1, arg2, arg3) {
  let email, password, name;
  if (typeof arg1 === "object" && arg1 !== null) {
    email = arg1.email;
    password = arg1.password;
    name = arg1.name;
  } else if (typeof arg1 === "string" && arg1.includes("@")) {
    email = arg1;
    password = arg2;
    name = arg3;
  } else {
    name = arg1;
    email = arg2;
    password = arg3;
  }

  if (!isFirebaseConfigured() && !auth) {
    return mockRegister(email, password, name);
  }
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    if (name) {
      await updateProfile(userCredential.user, { displayName: name });
    }
    return { success: true, user: formatUser(userCredential.user, name) };
  } catch (error) {
    return { success: false, error: translateAuthError(error.code, error.message) };
  }
}

export async function loginWithGoogle() {
  if (!isFirebaseConfigured() && !auth) {
    return mockGoogleLogin();
  }
  try {
    const userCredential = await signInWithPopup(auth, googleProvider);
    return { success: true, user: formatUser(userCredential.user) };
  } catch (error) {
    // Se no celular o popup foi bloqueado, tenta fluxo de redirect sem quebrar
    if (error.code === "auth/popup-blocked" || error.code === "auth/popup-closed-by-user" || error.code === "auth/cancelled-popup-request") {
      try {
        await signInWithRedirect(auth, googleProvider);
        return { success: true, pendingRedirect: true };
      } catch (redirErr) {
        return { success: false, error: translateAuthError(redirErr.code, redirErr.message) };
      }
    }
    return { success: false, error: translateAuthError(error.code, error.message) };
  }
}

export async function resetPassword(email) {
  if (!isFirebaseConfigured() && !auth) {
    return { success: true, message: "E-mail de redefinição simulado com sucesso (Modo Demo)." };
  }
  try {
    await sendPasswordResetEmail(auth, email);
    return { success: true, message: "E-mail de redefinição enviado com sucesso!" };
  } catch (error) {
    return { success: false, error: translateAuthError(error.code, error.message) };
  }
}

export async function logoutUser() {
  // Cancela todos os listeners de snapshot ativos
  activeCollectionUnsubscribes.forEach((unsub) => {
    try { unsub(); } catch (e) {}
  });
  activeCollectionUnsubscribes.clear();

  localStorage.removeItem("demo_current_user");

  if (auth) {
    try {
      await signOut(auth);
    } catch (error) {
      console.warn("Erro no signOut do Firebase:", error.message);
    }
  }

  notifySyncStatus({ status: "synced", pendingCount: 0 });
  return { success: true };
}

export function subscribeAuthState(callback) {
  if (!isFirebaseConfigured() && !auth) {
    const saved = localStorage.getItem("demo_current_user");
    if (saved) {
      try {
        const user = JSON.parse(saved);
        callback(user);
      } catch (e) {
        callback(null);
      }
    } else {
      callback(null);
    }
    return () => {};
  }

  if (currentAuthUnsubscribe) {
    currentAuthUnsubscribe();
  }

  currentAuthUnsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
    if (firebaseUser) {
      const user = formatUser(firebaseUser);
      callback(user);
      // Processa fila pendente assim que o login for confirmado
      processSyncQueue(user.uid);
    } else {
      callback(null);
    }
  });

  return currentAuthUnsubscribe;
}

/**
 * =========================================================================
 * MÓDULO DE DESPESAS (EXPENSES) - COM FILA & PERSISTÊNCIA DETERMINÍSTICA
 * =========================================================================
 */

function getLocalKey(userId) {
  return `financial_expenses_${userId || "default"}`;
}

export function saveLocalExpensesSafe(userId, expensesList) {
  try {
    const queue = getPendingQueue(userId);
    const deletedDocIds = new Set(queue.filter(q => q.op === "delete" || q.op === "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
    const queueDocIds = new Set(queue.filter(q => q.op !== "delete" && q.op !== "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));

    const rawLocal = localStorage.getItem(getLocalKey(userId));
    let localPending = [];
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          localPending = parsed.filter(item => item && item.id && !deletedDocIds.has(item.id) && (item.syncStatus === "pending" || queueDocIds.has(item.id)));
        }
      } catch (e) {}
    }

    const seenIds = new Set();
    const deduplicated = [];

    (expensesList || []).forEach(item => {
      if (!item || !item.id) return;
      if (deletedDocIds.has(item.id)) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localPending.forEach(item => {
      if (!item || !item.id) return;
      if (deletedDocIds.has(item.id)) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localStorage.setItem(getLocalKey(userId), JSON.stringify(deduplicated));
    window.dispatchEvent(new StorageEvent("storage", { key: getLocalKey(userId) }));
    return { success: true, count: deduplicated.length };
  } catch (e) {
    console.error("Erro ao salvar despesas localmente:", e);
    return { success: false, error: e.message };
  }
}

export function updateLocalExpensesSyncStatus(userId, ids, syncStatus) {
  try {
    const raw = localStorage.getItem(getLocalKey(userId));
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    
    const idSet = new Set(ids);
    let changed = false;
    const updated = parsed.map(item => {
      if (item && item.id && idSet.has(item.id)) {
        changed = true;
        return { ...item, syncStatus };
      }
      return item;
    });

    if (changed) {
      localStorage.setItem(getLocalKey(userId), JSON.stringify(updated));
    }
  } catch (e) {
    console.warn("Erro ao atualizar syncStatus local:", e);
  }
}

export function getLocalExpenses(userId) {
  try {
    const raw = localStorage.getItem(getLocalKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seenIds = new Set();
        const deduplicated = [];
        parsed.forEach(item => {
          if (!item || !item.id) return;
          if (seenIds.has(item.id)) return;
          seenIds.add(item.id);
          deduplicated.push(item);
        });
        return { success: true, expenses: deduplicated };
      }
    }
    if (userId && (userId.startsWith("demo-") || userId === "demo-user-default")) {
      const initial = getSampleExpenses();
      localStorage.setItem(getLocalKey(userId), JSON.stringify(initial));
      return { success: true, expenses: initial };
    }
    return { success: true, expenses: [] };
  } catch (e) {
    return { success: false, expenses: [], error: e.message };
  }
}

export async function fetchExpenses(userId) {
  if (!isFirebaseConfigured() || !db) {
    return getLocalExpenses(userId);
  }
  try {
    const expensesRef = collection(db, "users", userId, "expenses");
    const q = query(expensesRef, orderBy("date", "desc"));
    const snapshot = await withTimeout(getDocs(q));
    const expenses = [];
    snapshot.forEach((docSnap) => {
      expenses.push({ id: docSnap.id, ...docSnap.data() });
    });
    saveLocalExpensesSafe(userId, expenses);
    return { success: true, expenses };
  } catch (error) {
    console.warn("Aviso ao buscar despesas no Firestore, usando cache local:", error);
    return getLocalExpenses(userId);
  }
}

export function subscribeExpenses(userId, callback) {
  if (!isFirebaseConfigured() || !db || isDemoUserId(userId) || isDemoActive()) {
    const data = getLocalExpenses(userId);
    callback(data.expenses || []);
    const handler = (e) => {
      if (e.key === getLocalKey(userId)) {
        const updated = getLocalExpenses(userId);
        callback(updated.expenses || []);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  try {
    const expensesRef = collection(db, "users", userId, "expenses");
    const q = query(expensesRef, orderBy("date", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const expenses = [];
      snapshot.forEach((docSnap) => {
        expenses.push({ id: docSnap.id, ...docSnap.data() });
      });
      saveLocalExpensesSafe(userId, expenses);
      callback(expenses);
      notifySyncStatus({ lastSyncTime: Date.now() });
    }, (error) => {
      console.warn("Snapshot de despesas falhou, usando cache local:", error);
      const data = getLocalExpenses(userId);
      callback(data.expenses || []);
      notifySyncStatus({ status: "error", lastError: error.message });
    });

    activeCollectionUnsubscribes.set("expenses", unsub);
    return unsub;
  } catch (error) {
    console.error("Erro ao criar listener de despesas:", error);
    const data = getLocalExpenses(userId);
    callback(data.expenses || []);
    return () => {};
  }
}

export async function addExpense(userId, expenseData) {
  const tipoLancamento = expenseData.tipoLancamento || (expenseData.isFixed ? "recorrente" : (expenseData.numeroParcelas > 1 ? "parcelada" : "unica"));
  const isFixed = tipoLancamento === "recorrente" || Boolean(expenseData.isFixed === true || expenseData.isFixed === "Sim" || expenseData.isFixed === "true");
  
  if (tipoLancamento === "parcelada" && parseInt(expenseData.numeroParcelas, 10) > 1) {
    const totalAmount = parseFloat(expenseData.amount) || 0;
    const numParcelas = parseInt(expenseData.numeroParcelas, 10);
    const idParcelamento = expenseData.idParcelamento || ("parc_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6));
    const baseDate = expenseData.date || expenseData.primeiraParcela || getTodayDateString();
    
    const rawValorParcela = Math.floor((totalAmount / numParcelas) * 100) / 100;
    const remainder = parseFloat((totalAmount - (rawValorParcela * numParcelas)).toFixed(2));

    const parcelasToCreate = [];
    for (let i = 0; i < numParcelas; i++) {
      const parcelaNum = i + 1;
      const installmentDate = calculateInstallmentDate(baseDate, i);
      const currentParcelaValor = i === 0 ? parseFloat((rawValorParcela + remainder).toFixed(2)) : rawValorParcela;
      
      const parcelaId = "exp_" + Date.now() + "_" + i + "_" + Math.random().toString(36).substr(2, 6);
      const parcelaDoc = {
        id: parcelaId,
        date: installmentDate,
        description: expenseData.description.trim(),
        amount: currentParcelaValor,
        category: expenseData.category || "Outros",
        status: i === 0 ? (expenseData.status || "Pendente") : "Pendente",
        paymentMethod: expenseData.paymentMethod || "Cartão de crédito",
        cardId: expenseData.cardId || null,
        cardName: expenseData.cardName || null,
        cardBank: expenseData.cardBank || null,
        tipoLancamento: "parcelada",
        isFixed: false,
        numeroParcelas: numParcelas,
        parcelaAtual: parcelaNum,
        valorParcela: currentParcelaValor,
        valorTotal: totalAmount,
        idParcelamento: idParcelamento,
        notes: expenseData.notes || "",
        syncStatus: "pending",
        updatedAt: new Date().toISOString()
      };
      parcelasToCreate.push(parcelaDoc);
    }

    // 1. Salva no cache local imediato
    let current = getLocalExpenses(userId).expenses || [];
    const updatedLocal = [...parcelasToCreate, ...current];
    saveLocalExpensesSafe(userId, updatedLocal);

    // 2. Registra na Fila Persistente
    enqueueOperation(userId, {
      collectionName: "expenses",
      op: "batch_set",
      items: parcelasToCreate
    });

    return { 
      success: true, 
      count: parcelasToCreate.length, 
      expenses: parcelasToCreate, 
      expense: parcelasToCreate[0] 
    };
  }

  // Caso Recorrente ou Única
  const uniqueId = "exp_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const cleanExpense = {
    id: uniqueId,
    date: expenseData.date,
    description: expenseData.description.trim(),
    amount: parseFloat(expenseData.amount) || 0,
    category: expenseData.category || "Outros",
    status: expenseData.status || "Pago",
    paymentMethod: expenseData.paymentMethod || "Pix",
    cardId: expenseData.cardId || null,
    cardName: expenseData.cardName || null,
    cardBank: expenseData.cardBank || null,
    tipoLancamento: tipoLancamento,
    isFixed: isFixed,
    periodicity: isFixed ? (expenseData.periodicity || expenseData.periodicidade || "Mensal") : "",
    dueDay: (isFixed && (expenseData.dueDay || expenseData.diaVencimento)) ? parseInt(expenseData.dueDay || expenseData.diaVencimento, 10) : null,
    startDate: isFixed ? (expenseData.startDate || expenseData.dataInicio || expenseData.date || "") : "",
    endDate: isFixed ? (expenseData.endDate || expenseData.dataFinal || "") : "",
    idRecorrencia: isFixed ? (expenseData.idRecorrencia || ("rec_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6))) : null,
    statusRecorrencia: isFixed ? (expenseData.statusRecorrencia || "ativa") : null,
    numeroParcelas: null,
    parcelaAtual: null,
    valorParcela: null,
    idParcelamento: null,
    notes: expenseData.notes || "",
    syncStatus: "pending",
    updatedAt: new Date().toISOString()
  };

  // 1. Salva no cache local
  let current = getLocalExpenses(userId).expenses || [];
  const updatedLocal = [cleanExpense, ...current];
  saveLocalExpensesSafe(userId, updatedLocal);

  // 2. Registra na fila persistente
  enqueueOperation(userId, {
    collectionName: "expenses",
    docId: uniqueId,
    op: "set",
    data: cleanExpense
  });

  return { success: true, id: uniqueId, expense: cleanExpense };
}

export async function addMultipleExpenses(userId, expensesList) {
  if (!Array.isArray(expensesList) || expensesList.length === 0) {
    return { success: true, count: 0 };
  }

  const cleanExpenses = expensesList.map(expenseData => {
    const tipoLancamento = expenseData.tipoLancamento || (expenseData.isFixed || expenseData.despesaFixa === "Sim" ? "recorrente" : (expenseData.numeroParcelas > 1 ? "parcelada" : "unica"));
    const isFixed = tipoLancamento === "recorrente" || Boolean(expenseData.isFixed === true || expenseData.isFixed === "Sim" || expenseData.isFixed === "true" || expenseData.despesaFixa === "Sim");
    
    return {
      id: expenseData.id || ("exp_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6)),
      date: expenseData.date || getTodayDateString(),
      description: (expenseData.description || "Sem descrição").trim(),
      amount: parseFloat(expenseData.amount) || 0,
      category: expenseData.category || "Outros",
      status: expenseData.status || "Pendente",
      paymentMethod: expenseData.paymentMethod || expenseData.formaPagamento || "Outro",
      cardId: expenseData.cardId || null,
      cardName: expenseData.cardName || null,
      cardBank: expenseData.cardBank || null,
      tipoLancamento: tipoLancamento,
      isFixed: isFixed,
      periodicity: isFixed ? (expenseData.periodicity || expenseData.periodicidade || "Mensal") : "",
      dueDay: expenseData.dueDay ? parseInt(expenseData.dueDay, 10) : (expenseData.diaVencimento ? parseInt(expenseData.diaVencimento, 10) : null),
      startDate: isFixed ? (expenseData.startDate || expenseData.dataInicio || expenseData.date || "") : "",
      endDate: isFixed ? (expenseData.endDate || expenseData.dataFinal || "") : "",
      idRecorrencia: expenseData.idRecorrencia || (isFixed ? "rec_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6) : null),
      statusRecorrencia: isFixed ? (expenseData.statusRecorrencia || "ativa") : null,
      numeroParcelas: expenseData.numeroParcelas ? parseInt(expenseData.numeroParcelas, 10) : null,
      parcelaAtual: expenseData.parcelaAtual ? parseInt(expenseData.parcelaAtual, 10) : null,
      valorParcela: expenseData.valorParcela ? parseFloat(expenseData.valorParcela) : null,
      valorTotal: expenseData.valorTotal ? parseFloat(expenseData.valorTotal) : null,
      idParcelamento: expenseData.idParcelamento || null,
      notes: expenseData.notes || expenseData.observacoes || "",
      updatedAt: new Date().toISOString()
    };
  });

  // Salva no cache local
  let current = getLocalExpenses(userId).expenses || [];
  const updated = [...cleanExpenses, ...current];
  saveLocalExpensesSafe(userId, updated);

  // Enfileira
  enqueueOperation(userId, {
    collectionName: "expenses",
    op: "batch_set",
    items: cleanExpenses
  });

  return { success: true, count: cleanExpenses.length, expenses: cleanExpenses };
}

export async function updateExpense(userId, expenseId, expenseData) {
  const targetId = expenseData.originalId || expenseId;
  const isProjectedId = typeof targetId === "string" && targetId.startsWith("proj_");

  const tipoLancamento = expenseData.tipoLancamento || (expenseData.isFixed ? "recorrente" : (expenseData.numeroParcelas > 1 ? "parcelada" : "unica"));
  const isFixed = tipoLancamento === "recorrente" || Boolean(expenseData.isFixed === true || expenseData.isFixed === "Sim" || expenseData.isFixed === "true");
  
  const cleanExpense = {
    id: targetId,
    date: expenseData.date,
    description: (expenseData.description || "Sem descrição").trim(),
    amount: parseFloat(expenseData.amount) || 0,
    category: expenseData.category || "Outros",
    status: expenseData.status || "Pendente",
    paymentMethod: expenseData.paymentMethod || "Pix",
    cardId: expenseData.cardId || null,
    cardName: expenseData.cardName || null,
    cardBank: expenseData.cardBank || null,
    tipoLancamento: tipoLancamento,
    isFixed: isFixed,
    periodicity: isFixed ? (expenseData.periodicity || expenseData.periodicidade || "Mensal") : "",
    dueDay: (isFixed && (expenseData.dueDay || expenseData.diaVencimento)) ? parseInt(expenseData.dueDay || expenseData.diaVencimento, 10) : null,
    startDate: isFixed ? (expenseData.startDate || expenseData.dataInicio || expenseData.date || "") : "",
    endDate: isFixed ? (expenseData.endDate || expenseData.dataFinal || "") : "",
    idRecorrencia: expenseData.idRecorrencia || (isFixed ? ("rec_" + Date.now()) : null),
    statusRecorrencia: isFixed ? (expenseData.statusRecorrencia || "ativa") : null,
    numeroParcelas: expenseData.numeroParcelas ? parseInt(expenseData.numeroParcelas, 10) : null,
    parcelaAtual: expenseData.parcelaAtual ? parseInt(expenseData.parcelaAtual, 10) : null,
    valorParcela: expenseData.valorParcela ? parseFloat(expenseData.valorParcela) : (tipoLancamento === "parcelada" ? parseFloat(expenseData.amount) : null),
    valorTotal: expenseData.valorTotal ? parseFloat(expenseData.valorTotal) : null,
    idParcelamento: expenseData.idParcelamento || null,
    notes: expenseData.notes || "",
    updatedAt: new Date().toISOString()
  };

  // Atualiza localmente
  let list = getLocalExpenses(userId).expenses || [];
  const index = list.findIndex(i => i.id === targetId);
  if (index !== -1) {
    list[index] = { ...list[index], ...cleanExpense };
    saveLocalExpensesSafe(userId, list);
  }

  // Se não for ID apenas projetado, enfileira no Firestore
  if (!isProjectedId) {
    enqueueOperation(userId, {
      collectionName: "expenses",
      docId: targetId,
      op: "update",
      data: cleanExpense
    });
  }

  return { success: true, id: targetId, expense: { id: targetId, ...cleanExpense } };
}

export async function updateInstallmentSeries(userId, idParcelamento, fromParcelaNum, updateData) {
  if (!idParcelamento) return { success: false, error: "ID de parcelamento inválido" };

  let list = getLocalExpenses(userId).expenses || [];
  const updatedItems = [];
  
  list = list.map(item => {
    if (item.idParcelamento === idParcelamento && item.parcelaAtual >= fromParcelaNum) {
      const updatedDoc = {
        ...item,
        description: updateData.description !== undefined ? updateData.description : item.description,
        category: updateData.category !== undefined ? updateData.category : item.category,
        paymentMethod: updateData.paymentMethod !== undefined ? updateData.paymentMethod : item.paymentMethod,
        notes: updateData.notes !== undefined ? updateData.notes : item.notes,
        amount: updateData.amount !== undefined ? parseFloat(updateData.amount) : item.amount,
        valorParcela: updateData.amount !== undefined ? parseFloat(updateData.amount) : item.valorParcela,
        updatedAt: new Date().toISOString()
      };
      updatedItems.push(updatedDoc);
      return updatedDoc;
    }
    return item;
  });

  saveLocalExpensesSafe(userId, list);

  if (updatedItems.length > 0) {
    enqueueOperation(userId, {
      collectionName: "expenses",
      op: "batch_set",
      items: updatedItems
    });
  }

  return { success: true, count: updatedItems.length };
}

export async function deleteInstallmentSeries(userId, idParcelamento) {
  if (!idParcelamento) return { success: false, error: "ID de parcelamento inválido" };

  let list = getLocalExpenses(userId).expenses || [];
  const toDeleteIds = list.filter(item => item.idParcelamento === idParcelamento).map(item => item.id);
  list = list.filter(item => item.idParcelamento !== idParcelamento);
  saveLocalExpensesSafe(userId, list);

  if (toDeleteIds.length > 0) {
    enqueueOperation(userId, {
      collectionName: "expenses",
      op: "batch_delete",
      docIds: toDeleteIds
    });
  }

  return { success: true, count: toDeleteIds.length };
}

export async function updateRecurrenceStatus(userId, expenseId, idRecorrencia, newStatus) {
  if (!newStatus) return { success: false, error: "Status inválido" };

  let list = getLocalExpenses(userId).expenses || [];
  const updatedItems = [];
  list = list.map(item => {
    if (item.id === expenseId || (idRecorrencia && item.idRecorrencia === idRecorrencia)) {
      const updated = { ...item, statusRecorrencia: newStatus, updatedAt: new Date().toISOString() };
      updatedItems.push(updated);
      return updated;
    }
    return item;
  });

  saveLocalExpensesSafe(userId, list);

  if (updatedItems.length > 0) {
    enqueueOperation(userId, {
      collectionName: "expenses",
      op: "batch_set",
      items: updatedItems
    });
  }

  return { success: true };
}

export async function deleteExpense(userId, expenseId) {
  if (!expenseId) return { success: false, error: "ID inválido." };

  const currentQueue = getPendingQueue(userId);
  const cleanedQueue = currentQueue.filter(t => !(t.docId === expenseId && (t.op === "set" || t.op === "update")));
  savePendingQueue(userId, cleanedQueue);

  let list = getLocalExpenses(userId).expenses || [];
  list = list.filter(item => item.id !== expenseId);
  localStorage.setItem(getLocalKey(userId), JSON.stringify(list));
  window.dispatchEvent(new StorageEvent("storage", { key: getLocalKey(userId) }));

  enqueueOperation(userId, {
    collectionName: "expenses",
    docId: expenseId,
    op: "delete"
  });

  return { success: true, id: expenseId };
}

export function seedDemoExpensesIfEmpty(userId) {
  const existing = localStorage.getItem(getLocalKey(userId));
  if (!existing) {
    localStorage.setItem(getLocalKey(userId), JSON.stringify(getSampleExpenses()));
  }
}

export function getSampleExpenses() {
  return [
    {
      id: "exp_sample_1",
      date: "2026-08-01",
      description: "Aluguel & Condomínio Residencial",
      amount: 1850.00,
      category: "Moradia",
      status: "Pago",
      paymentMethod: "Pix",
      tipoLancamento: "recorrente",
      isFixed: true,
      periodicity: "Mensal",
      dueDay: 5,
      notes: "Pagamento mensal fixo",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_sample_2",
      date: "2026-08-05",
      description: "Supermercado Mensal",
      amount: 620.50,
      category: "Alimentação",
      status: "Pago",
      paymentMethod: "Cartão de débito",
      tipoLancamento: "unica",
      isFixed: false,
      notes: "Compras do mês",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "exp_sample_3",
      date: "2026-08-10",
      description: "Notebook Profissional (Parcela 02/10)",
      amount: 350.00,
      category: "Educação/Trabalho",
      status: "Pendente",
      paymentMethod: "Cartão de crédito",
      tipoLancamento: "parcelada",
      isFixed: false,
      numeroParcelas: 10,
      parcelaAtual: 2,
      valorParcela: 350.00,
      valorTotal: 3500.00,
      idParcelamento: "parc_sample_nb",
      notes: "Cartão Principal",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];
}

/**
 * =========================================================================
 * MÓDULO DE CARTÕES DE CRÉDITO (CARDS) - ESCOPO POR UID & FILA
 * =========================================================================
 */

function getLocalCardsKey(userId) {
  return `financial_cards_${userId || "default"}`;
}

export function saveLocalCardsSafe(userId, cardsList) {
  try {
    const queue = getPendingQueue(userId);
    const deletedDocIds = new Set(queue.filter(q => q.op === "delete" || q.op === "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
    const queueDocIds = new Set(queue.filter(q => q.op !== "delete" && q.op !== "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));

    const rawLocal = localStorage.getItem(getLocalCardsKey(userId));
    let localPending = [];
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          localPending = parsed.filter(item => item && item.id && !deletedDocIds.has(item.id) && (item.syncStatus === "pending" || queueDocIds.has(item.id)));
        }
      } catch (e) {}
    }

    const seenIds = new Set();
    const deduplicated = [];

    (cardsList || []).forEach(item => {
      if (!item || !item.id) return;
      if (deletedDocIds.has(item.id)) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localPending.forEach(item => {
      if (!item || !item.id) return;
      if (deletedDocIds.has(item.id)) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localStorage.setItem(getLocalCardsKey(userId), JSON.stringify(deduplicated));
    window.dispatchEvent(new StorageEvent("storage", { key: getLocalCardsKey(userId) }));
    return { success: true, count: deduplicated.length };
  } catch (e) {
    console.error("Erro ao salvar cartões localmente:", e);
    return { success: false, error: e.message };
  }
}

export function getLocalCards(userId) {
  try {
    const raw = localStorage.getItem(getLocalCardsKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seenIds = new Set();
        const deduplicated = [];
        parsed.forEach(item => {
          if (!item || !item.id) return;
          if (seenIds.has(item.id)) return;
          seenIds.add(item.id);
          deduplicated.push(item);
        });
        return { success: true, cards: deduplicated };
      }
    }
    if (userId && (userId.startsWith("demo-") || userId === "demo-user-default")) {
      const initial = getSampleCards();
      localStorage.setItem(getLocalCardsKey(userId), JSON.stringify(initial));
      return { success: true, cards: initial };
    }
    return { success: true, cards: [] };
  } catch (e) {
    return { success: false, cards: [], error: e.message };
  }
}

export async function fetchCards(userId) {
  if (!isFirebaseConfigured() || !db) {
    return getLocalCards(userId);
  }
  try {
    const cardsRef = collection(db, "users", userId, "cards");
    const q = query(cardsRef, orderBy("name", "asc"));
    const snapshot = await withTimeout(getDocs(q));
    const cards = [];
    snapshot.forEach((docSnap) => {
      cards.push({ id: docSnap.id, ...docSnap.data() });
    });
    saveLocalCardsSafe(userId, cards);
    return { success: true, cards };
  } catch (error) {
    console.warn("Aviso ao buscar cartões no Firestore, usando cache local:", error);
    return getLocalCards(userId);
  }
}

export function subscribeCards(userId, callback) {
  if (!isFirebaseConfigured() || !db || isDemoUserId(userId) || isDemoActive()) {
    const data = getLocalCards(userId);
    callback(data.cards || []);
    const handler = (e) => {
      if (e.key === getLocalCardsKey(userId)) {
        const updated = getLocalCards(userId);
        callback(updated.cards || []);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  try {
    const cardsRef = collection(db, "users", userId, "cards");
    const q = query(cardsRef, orderBy("name", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const cards = [];
      snapshot.forEach((docSnap) => {
        cards.push({ id: docSnap.id, ...docSnap.data() });
      });
      saveLocalCardsSafe(userId, cards);
      callback(cards);
      notifySyncStatus({ lastSyncTime: Date.now() });
    }, (error) => {
      console.warn("Snapshot de cartões falhou, usando cache local:", error);
      const data = getLocalCards(userId);
      callback(data.cards || []);
      notifySyncStatus({ status: "error", lastError: error.message });
    });

    activeCollectionUnsubscribes.set("cards", unsub);
    return unsub;
  } catch (error) {
    console.error("Erro ao criar listener de cartões:", error);
    const data = getLocalCards(userId);
    callback(data.cards || []);
    return () => {};
  }
}

export async function addCard(userId, cardData) {
  const uniqueId = "card_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const cleanCard = {
    id: uniqueId,
    name: (cardData.name || "Cartão").trim(),
    bank: (cardData.bank || "Outro").trim(),
    brand: cardData.brand || "Mastercard",
    limit: parseFloat(cardData.limit) || 0,
    closingDay: parseInt(cardData.closingDay || cardData.fechamento, 10) || 1,
    dueDay: parseInt(cardData.dueDay || cardData.vencimento, 10) || 10,
    color: cardData.color || "#3B82F6",
    notes: (cardData.notes || "").trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Salva no cache local
  let current = getLocalCards(userId).cards || [];
  const updatedLocal = [cleanCard, ...current];
  saveLocalCardsSafe(userId, updatedLocal);

  // Enfileira
  enqueueOperation(userId, {
    collectionName: "cards",
    docId: uniqueId,
    op: "set",
    data: cleanCard
  });

  return { success: true, id: uniqueId, card: cleanCard };
}

export async function updateCard(userId, cardId, cardData) {
  if (!cardId) return { success: false, error: "ID do cartão inválido." };

  const cleanCard = {
    updatedAt: new Date().toISOString()
  };

  if (cardData.name !== undefined) cleanCard.name = String(cardData.name).trim();
  if (cardData.bank !== undefined) cleanCard.bank = String(cardData.bank).trim();
  if (cardData.brand !== undefined) cleanCard.brand = cardData.brand;
  if (cardData.limit !== undefined) cleanCard.limit = parseFloat(cardData.limit) || 0;
  if (cardData.closingDay !== undefined) cleanCard.closingDay = parseInt(cardData.closingDay, 10);
  if (cardData.dueDay !== undefined) cleanCard.dueDay = parseInt(cardData.dueDay, 10);
  if (cardData.color !== undefined) cleanCard.color = cardData.color;
  if (cardData.notes !== undefined) cleanCard.notes = String(cardData.notes).trim();

  // Atualiza localmente
  let list = getLocalCards(userId).cards || [];
  const index = list.findIndex(c => c.id === cardId);
  if (index !== -1) {
    list[index] = { ...list[index], ...cleanCard, id: cardId };
    saveLocalCardsSafe(userId, list);
  }

  // Enfileira
  enqueueOperation(userId, {
    collectionName: "cards",
    docId: cardId,
    op: "update",
    data: cleanCard
  });

  return { success: true, id: cardId, card: { id: cardId, ...cleanCard } };
}

export async function deleteCard(userId, cardId) {
  if (!cardId) return { success: false, error: "ID do cartão inválido." };

  const currentQueue = getPendingQueue(userId);
  const cleanedQueue = currentQueue.filter(t => !(t.docId === cardId && (t.op === "set" || t.op === "update")));
  savePendingQueue(userId, cleanedQueue);

  let list = getLocalCards(userId).cards || [];
  list = list.filter(c => c.id !== cardId);
  localStorage.setItem(getLocalCardsKey(userId), JSON.stringify(list));
  window.dispatchEvent(new StorageEvent("storage", { key: getLocalCardsKey(userId) }));

  enqueueOperation(userId, {
    collectionName: "cards",
    docId: cardId,
    op: "delete"
  });

  return { success: true, id: cardId };
}

export function seedDemoCardsIfEmpty(userId) {
  const existing = localStorage.getItem(getLocalCardsKey(userId));
  if (!existing) {
    localStorage.setItem(getLocalCardsKey(userId), JSON.stringify(getSampleCards()));
  }
}

export function getSampleCards() {
  return [
    {
      id: "card_sample_1",
      name: "Nubank Ultravioleta",
      bank: "Nubank",
      brand: "Mastercard",
      limit: 12000.00,
      closingDay: 25,
      dueDay: 5,
      color: "#8B5CF6",
      createdAt: new Date().toISOString()
    },
    {
      id: "card_sample_2",
      name: "Itaú Platinum",
      bank: "Itaú",
      brand: "Visa",
      limit: 8500.00,
      closingDay: 15,
      dueDay: 22,
      color: "#F97316",
      createdAt: new Date().toISOString()
    }
  ];
}

/**
 * =========================================================================
 * MÓDULO DE GANHOS & SALÁRIOS (INCOMES) - ESCOPO POR UID & FILA
 * =========================================================================
 */

function getLocalIncomesKey(userId) {
  return `financial_incomes_${userId || "default"}`;
}

export function saveLocalIncomesSafe(userId, incomesList) {
  try {
    const queue = getPendingQueue(userId);
    const deletedDocIds = new Set(queue.filter(q => q.op === "delete" || q.op === "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
    const queueDocIds = new Set(queue.filter(q => q.op !== "delete" && q.op !== "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));

    const rawLocal = localStorage.getItem(getLocalIncomesKey(userId));
    let localPending = [];
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          localPending = parsed.filter(item => item && item.id && !deletedDocIds.has(item.id) && (item.syncStatus === "pending" || queueDocIds.has(item.id)));
        }
      } catch (e) {}
    }

    const seenIds = new Set();
    const deduplicated = [];

    (incomesList || []).forEach(item => {
      if (!item || !item.id) return;
      if (deletedDocIds.has(item.id)) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localPending.forEach(item => {
      if (!item || !item.id) return;
      if (deletedDocIds.has(item.id)) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localStorage.setItem(getLocalIncomesKey(userId), JSON.stringify(deduplicated));
    window.dispatchEvent(new StorageEvent("storage", { key: getLocalIncomesKey(userId) }));
    return { success: true, count: deduplicated.length };
  } catch (e) {
    console.error("Erro ao salvar ganhos localmente:", e);
    return { success: false, error: e.message };
  }
}

export function getLocalIncomes(userId) {
  try {
    const raw = localStorage.getItem(getLocalIncomesKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seenIds = new Set();
        const deduplicated = [];
        parsed.forEach(item => {
          if (!item || !item.id) return;
          if (seenIds.has(item.id)) return;
          seenIds.add(item.id);
          deduplicated.push(item);
        });
        return { success: true, incomes: deduplicated };
      }
    }
    if (userId && (userId.startsWith("demo-") || userId === "demo-user-default")) {
      const initial = getSampleIncomes();
      localStorage.setItem(getLocalIncomesKey(userId), JSON.stringify(initial));
      return { success: true, incomes: initial };
    }
    return { success: true, incomes: [] };
  } catch (e) {
    return { success: false, incomes: [], error: e.message };
  }
}

export async function fetchIncomes(userId) {
  if (!isFirebaseConfigured() || !db) {
    return getLocalIncomes(userId);
  }
  try {
    const incRef = collection(db, "users", userId, "incomes");
    const q = query(incRef, orderBy("name", "asc"));
    const snapshot = await withTimeout(getDocs(q));
    const incomes = [];
    snapshot.forEach((docSnap) => {
      incomes.push({ id: docSnap.id, ...docSnap.data() });
    });
    saveLocalIncomesSafe(userId, incomes);
    return { success: true, incomes };
  } catch (error) {
    console.warn("Aviso ao buscar ganhos no Firestore, usando cache local:", error);
    return getLocalIncomes(userId);
  }
}

export function subscribeIncomes(userId, callback) {
  if (!isFirebaseConfigured() || !db || isDemoUserId(userId) || isDemoActive()) {
    const data = getLocalIncomes(userId);
    callback(data.incomes || []);
    const handler = (e) => {
      if (e.key === getLocalIncomesKey(userId)) {
        const updated = getLocalIncomes(userId);
        callback(updated.incomes || []);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  try {
    const incRef = collection(db, "users", userId, "incomes");
    const q = query(incRef, orderBy("name", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const incomes = [];
      snapshot.forEach((docSnap) => {
        incomes.push({ id: docSnap.id, ...docSnap.data() });
      });
      saveLocalIncomesSafe(userId, incomes);
      callback(incomes);
      notifySyncStatus({ lastSyncTime: Date.now() });
    }, (error) => {
      console.warn("Snapshot de ganhos falhou, usando cache local:", error);
      const data = getLocalIncomes(userId);
      callback(data.incomes || []);
      notifySyncStatus({ status: "error", lastError: error.message });
    });

    activeCollectionUnsubscribes.set("incomes", unsub);
    return unsub;
  } catch (error) {
    console.error("Erro ao criar listener de ganhos:", error);
    const data = getLocalIncomes(userId);
    callback(data.incomes || []);
    return () => {};
  }
}

export async function addIncome(userId, incomeData) {
  const uniqueId = "inc_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const cleanIncome = {
    id: uniqueId,
    name: (incomeData.name || incomeData.description || "").trim(),
    type: incomeData.type || "Salário",
    regime: incomeData.regime || "Outros",
    grossAmount: parseFloat(incomeData.grossAmount) || 0,
    netAmount: parseFloat(incomeData.netAmount) || parseFloat(incomeData.grossAmount) || 0,
    paymentDay: incomeData.paymentDay ? parseInt(incomeData.paymentDay, 10) : null,
    frequency: incomeData.frequency || "Mensal",
    daysOfWeek: Array.isArray(incomeData.daysOfWeek) ? incomeData.daysOfWeek : null,
    weeksOfMonth: Array.isArray(incomeData.weeksOfMonth) ? incomeData.weeksOfMonth : null,
    durationCount: incomeData.durationCount ? parseInt(incomeData.durationCount, 10) : null,
    durationUnit: incomeData.durationUnit || null,
    startDate: incomeData.startDate || new Date().toISOString().split("T")[0],
    endDate: incomeData.endDate || null,
    isRecurring: incomeData.isRecurring !== undefined ? Boolean(incomeData.isRecurring) : true,
    notes: (incomeData.notes || "").trim(),
    cltDetails: incomeData.cltDetails || null,
    pjDetails: incomeData.pjDetails || null,
    bankDestinationType: incomeData.bankDestinationType || "single",
    destinationBankId: incomeData.destinationBankId || null,
    splits: Array.isArray(incomeData.splits) ? incomeData.splits : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (!cleanIncome.name) {
    return { success: false, error: "A descrição do ganho é obrigatória." };
  }

  // 1. Salva no cache local
  let current = getLocalIncomes(userId).incomes || [];
  const updatedLocal = [cleanIncome, ...current.filter(i => i.id !== uniqueId)];
  saveLocalIncomesSafe(userId, updatedLocal);

  // 2. Enfileira no motor de sincronização
  enqueueOperation(userId, {
    collectionName: "incomes",
    docId: uniqueId,
    op: "set",
    data: cleanIncome
  });

  return { success: true, id: uniqueId, income: cleanIncome };
}

export async function updateIncome(userId, incomeId, incomeData) {
  if (!incomeId) return { success: false, error: "ID do ganho inválido." };

  const cleanIncome = {
    updatedAt: new Date().toISOString()
  };

  if (incomeData.name !== undefined) cleanIncome.name = String(incomeData.name).trim();
  if (incomeData.type !== undefined) cleanIncome.type = incomeData.type;
  if (incomeData.regime !== undefined) cleanIncome.regime = incomeData.regime;
  if (incomeData.grossAmount !== undefined) cleanIncome.grossAmount = parseFloat(incomeData.grossAmount) || 0;
  if (incomeData.netAmount !== undefined) cleanIncome.netAmount = parseFloat(incomeData.netAmount) || parseFloat(incomeData.grossAmount) || 0;
  if (incomeData.paymentDay !== undefined) cleanIncome.paymentDay = incomeData.paymentDay ? parseInt(incomeData.paymentDay, 10) : null;
  if (incomeData.frequency !== undefined) cleanIncome.frequency = incomeData.frequency;
  if (incomeData.daysOfWeek !== undefined) cleanIncome.daysOfWeek = Array.isArray(incomeData.daysOfWeek) ? incomeData.daysOfWeek : null;
  if (incomeData.weeksOfMonth !== undefined) cleanIncome.weeksOfMonth = Array.isArray(incomeData.weeksOfMonth) ? incomeData.weeksOfMonth : null;
  if (incomeData.durationCount !== undefined) cleanIncome.durationCount = incomeData.durationCount ? parseInt(incomeData.durationCount, 10) : null;
  if (incomeData.durationUnit !== undefined) cleanIncome.durationUnit = incomeData.durationUnit || null;
  if (incomeData.startDate !== undefined) cleanIncome.startDate = incomeData.startDate;
  if (incomeData.endDate !== undefined) cleanIncome.endDate = incomeData.endDate || null;
  if (incomeData.isRecurring !== undefined) cleanIncome.isRecurring = Boolean(incomeData.isRecurring);
  if (incomeData.notes !== undefined) cleanIncome.notes = String(incomeData.notes).trim();
  if (incomeData.cltDetails !== undefined) cleanIncome.cltDetails = incomeData.cltDetails;
  if (incomeData.pjDetails !== undefined) cleanIncome.pjDetails = incomeData.pjDetails;
  if (incomeData.bankDestinationType !== undefined) cleanIncome.bankDestinationType = incomeData.bankDestinationType;
  if (incomeData.destinationBankId !== undefined) cleanIncome.destinationBankId = incomeData.destinationBankId;
  if (incomeData.splits !== undefined) cleanIncome.splits = incomeData.splits;

  // Atualiza localmente
  let list = getLocalIncomes(userId).incomes || [];
  const index = list.findIndex(i => i.id === incomeId);
  if (index !== -1) {
    list[index] = { ...list[index], ...cleanIncome, id: incomeId };
    saveLocalIncomesSafe(userId, list);
  }

  // Enfileira
  enqueueOperation(userId, {
    collectionName: "incomes",
    docId: incomeId,
    op: "update",
    data: cleanIncome
  });

  return { success: true, id: incomeId, income: { id: incomeId, ...cleanIncome } };
}

export async function deleteIncome(userId, incomeId) {
  if (!incomeId) return { success: false, error: "ID do ganho inválido." };

  const currentQueue = getPendingQueue(userId);
  const cleanedQueue = currentQueue.filter(t => !(t.docId === incomeId && (t.op === "set" || t.op === "update")));
  savePendingQueue(userId, cleanedQueue);

  let list = getLocalIncomes(userId).incomes || [];
  list = list.filter(i => i.id !== incomeId);
  localStorage.setItem(getLocalIncomesKey(userId), JSON.stringify(list));
  window.dispatchEvent(new StorageEvent("storage", { key: getLocalIncomesKey(userId) }));

  enqueueOperation(userId, {
    collectionName: "incomes",
    docId: incomeId,
    op: "delete"
  });

  return { success: true, id: incomeId };
}

export function seedDemoIncomesIfEmpty(userId) {
  const existing = localStorage.getItem(getLocalIncomesKey(userId));
  if (!existing) {
    localStorage.setItem(getLocalIncomesKey(userId), JSON.stringify(getSampleIncomes()));
  }
}

export function getSampleIncomes() {
  return [
    {
      id: "inc_sample_1",
      name: "Salário CLT Principal",
      type: "Salário",
      regime: "CLT",
      grossAmount: 6500.00,
      netAmount: 5120.40,
      frequency: "Mensal",
      startDate: "2026-01-01",
      endDate: null,
      isRecurring: true,
      notes: "Salário mensal com 13º e férias",
      createdAt: new Date().toISOString()
    }
  ];
}

/**
 * =========================================================================
 * MÓDULO DE CATEGORIAS (CATEGORIES) - ESCOPO POR UID & FILA
 * =========================================================================
 */

function getLocalCategoriesKey(userId) {
  return `financial_categories_${userId || "default"}`;
}

export function saveLocalCategoriesSafe(userId, categoriesList) {
  try {
    const rawLocal = localStorage.getItem(getLocalCategoriesKey(userId));
    let localPending = [];
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          const queue = getPendingQueue(userId);
          const deletedDocIds = new Set(queue.filter(q => q.op === "delete" || q.op === "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
          const queueDocIds = new Set(queue.filter(q => q.op !== "delete" && q.op !== "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
          localPending = parsed.filter(item => item && item.id && !deletedDocIds.has(item.id) && (item.syncStatus === "pending" || queueDocIds.has(item.id)));
        }
      } catch (e) {}
    }

    const seenNames = new Set();
    const deduplicated = [];

    (categoriesList || []).forEach(cat => {
      if (!cat) return;
      const name = (cat.name || cat.id || "").trim();
      if (!name) return;
      const lower = name.toLowerCase();
      if (seenNames.has(lower)) return;
      seenNames.add(lower);
      deduplicated.push({
        id: cat.id || ("cat_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6)),
        name: name,
        color: cat.color || "#6366F1",
        icon: cat.icon || "tag",
        bgLight: cat.bgLight || "bg-indigo-50 text-indigo-700 border-indigo-200",
        isCustom: true,
        createdAt: cat.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    });

    localPending.forEach(cat => {
      if (!cat) return;
      const name = (cat.name || cat.id || "").trim();
      if (!name) return;
      const lower = name.toLowerCase();
      if (seenNames.has(lower)) return;
      seenNames.add(lower);
      deduplicated.push({
        id: cat.id || ("cat_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6)),
        name: name,
        color: cat.color || "#6366F1",
        icon: cat.icon || "tag",
        bgLight: cat.bgLight || "bg-indigo-50 text-indigo-700 border-indigo-200",
        isCustom: true,
        createdAt: cat.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    });

    localStorage.setItem(getLocalCategoriesKey(userId), JSON.stringify(deduplicated));
    window.dispatchEvent(new StorageEvent("storage", { key: getLocalCategoriesKey(userId) }));
    return { success: true, count: deduplicated.length };
  } catch (e) {
    console.error("Erro ao salvar categorias localmente:", e);
    return { success: false, error: e.message };
  }
}

export function getLocalCategories(userId) {
  try {
    const raw = localStorage.getItem(getLocalCategoriesKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return { success: true, categories: parsed };
      }
    }
    return { success: true, categories: [] };
  } catch (e) {
    return { success: false, categories: [], error: e.message };
  }
}

export async function fetchCategories(userId) {
  if (!isFirebaseConfigured() || !db) {
    return getLocalCategories(userId);
  }
  try {
    const catRef = collection(db, "users", userId, "categories");
    const q = query(catRef, orderBy("name", "asc"));
    const snapshot = await withTimeout(getDocs(q));
    const categories = [];
    snapshot.forEach(docSnap => {
      categories.push({ id: docSnap.id, ...docSnap.data() });
    });
    saveLocalCategoriesSafe(userId, categories);
    return { success: true, categories };
  } catch (error) {
    console.warn("Aviso ao buscar categorias no Firestore, usando cache local:", error);
    return getLocalCategories(userId);
  }
}

export function subscribeCategories(userId, callback) {
  if (!isFirebaseConfigured() || !db || isDemoUserId(userId) || isDemoActive()) {
    const data = getLocalCategories(userId);
    callback(data.categories || []);
    const handler = (e) => {
      if (e.key === getLocalCategoriesKey(userId)) {
        const updated = getLocalCategories(userId);
        callback(updated.categories || []);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  try {
    const catRef = collection(db, "users", userId, "categories");
    const q = query(catRef, orderBy("name", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const categories = [];
      snapshot.forEach(docSnap => {
        categories.push({ id: docSnap.id, ...docSnap.data() });
      });
      saveLocalCategoriesSafe(userId, categories);
      callback(categories);
      notifySyncStatus({ lastSyncTime: Date.now() });
    }, (error) => {
      console.warn("Snapshot de categorias falhou, usando cache local:", error);
      const data = getLocalCategories(userId);
      callback(data.categories || []);
      notifySyncStatus({ status: "error", lastError: error.message });
    });

    activeCollectionUnsubscribes.set("categories", unsub);
    return unsub;
  } catch (error) {
    console.error("Erro ao criar listener de categorias:", error);
    const data = getLocalCategories(userId);
    callback(data.categories || []);
    return () => {};
  }
}

export async function addCategory(userId, categoryData) {
  const name = (categoryData.name || "").trim();
  if (!name) {
    return { success: false, error: "O nome da categoria é obrigatório." };
  }

  const uniqueId = "cat_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const cleanCategory = {
    id: uniqueId,
    name: name,
    color: categoryData.color || "#6366F1",
    icon: categoryData.icon || "tag",
    bgLight: categoryData.bgLight || "bg-indigo-50 text-indigo-700 border-indigo-200",
    isCustom: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  let current = getLocalCategories(userId).categories || [];
  if (current.some(c => c.name.toLowerCase() === name.toLowerCase())) {
    return { success: false, error: `A categoria "${name}" já existe.` };
  }
  const updatedLocal = [...current, cleanCategory];
  saveLocalCategoriesSafe(userId, updatedLocal);

  enqueueOperation(userId, {
    collectionName: "categories",
    docId: uniqueId,
    op: "set",
    data: cleanCategory
  });

  return { success: true, id: uniqueId, category: cleanCategory };
}

export async function updateCategory(userId, categoryId, categoryData) {
  if (!categoryId) return { success: false, error: "ID da categoria inválido." };
  const name = (categoryData.name || "").trim();
  if (!name) return { success: false, error: "O nome da categoria não pode ser vazio." };

  const updates = {
    name: name,
    updatedAt: new Date().toISOString()
  };
  if (categoryData.color) updates.color = categoryData.color;
  if (categoryData.icon) updates.icon = categoryData.icon;
  if (categoryData.bgLight) updates.bgLight = categoryData.bgLight;

  let current = getLocalCategories(userId).categories || [];
  const index = current.findIndex(c => c.id === categoryId);
  if (index !== -1) {
    current[index] = { ...current[index], ...updates };
    saveLocalCategoriesSafe(userId, current);
  }

  enqueueOperation(userId, {
    collectionName: "categories",
    docId: categoryId,
    op: "update",
    data: updates
  });

  return { success: true, id: categoryId, category: { id: categoryId, ...updates } };
}

export async function deleteCategory(userId, categoryId) {
  if (!categoryId) return { success: false, error: "ID inválido." };

  const currentQueue = getPendingQueue(userId);
  const cleanedQueue = currentQueue.filter(t => !(t.docId === categoryId && (t.op === "set" || t.op === "update")));
  savePendingQueue(userId, cleanedQueue);

  let current = getLocalCategories(userId).categories || [];
  current = current.filter(c => c.id !== categoryId);
  localStorage.setItem(getLocalCategoriesKey(userId), JSON.stringify(current));
  window.dispatchEvent(new StorageEvent("storage", { key: getLocalCategoriesKey(userId) }));

  enqueueOperation(userId, {
    collectionName: "categories",
    docId: categoryId,
    op: "delete"
  });

  return { success: true, id: categoryId };
}

/**
 * =========================================================================
 * MÓDULO DE FATURAS DE CARTÃO (CARD INVOICES) - ESCOPO POR UID & FILA
 * =========================================================================
 */

function getLocalCardInvoicesKey(userId) {
  return `financial_card_invoices_${userId || "default"}`;
}

export function saveLocalCardInvoicesSafe(userId, invoicesList) {
  try {
    const rawLocal = localStorage.getItem(getLocalCardInvoicesKey(userId));
    let localPending = [];
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          const queue = getPendingQueue(userId);
          const queueDocIds = new Set(queue.map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
          localPending = parsed.filter(item => item && item.id && (item.syncStatus === "pending" || queueDocIds.has(item.id)));
        }
      } catch (e) {}
    }

    const seenIds = new Set();
    const deduplicated = [];

    (invoicesList || []).forEach(inv => {
      if (!inv || !inv.id) return;
      if (seenIds.has(inv.id)) return;
      seenIds.add(inv.id);
      deduplicated.push(inv);
    });

    localPending.forEach(inv => {
      if (!inv || !inv.id) return;
      if (seenIds.has(inv.id)) return;
      seenIds.add(inv.id);
      deduplicated.push(inv);
    });

    localStorage.setItem(getLocalCardInvoicesKey(userId), JSON.stringify(deduplicated));
    window.dispatchEvent(new StorageEvent("storage", { key: getLocalCardInvoicesKey(userId) }));
    return { success: true, count: deduplicated.length };
  } catch (e) {
    console.error("Erro ao salvar faturas localmente:", e);
    return { success: false, error: e.message };
  }
}

export function getLocalCardInvoices(userId) {
  try {
    const raw = localStorage.getItem(getLocalCardInvoicesKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return { success: true, invoices: parsed };
      }
    }
    return { success: true, invoices: [] };
  } catch (e) {
    return { success: false, invoices: [], error: e.message };
  }
}

export async function fetchCardInvoices(userId) {
  if (!isFirebaseConfigured() || !db) {
    return getLocalCardInvoices(userId);
  }
  try {
    const invRef = collection(db, "users", userId, "cardInvoices");
    const snapshot = await withTimeout(getDocs(invRef));
    const invoices = [];
    snapshot.forEach(docSnap => {
      invoices.push({ id: docSnap.id, ...docSnap.data() });
    });
    saveLocalCardInvoicesSafe(userId, invoices);
    return { success: true, invoices };
  } catch (error) {
    console.warn("Aviso ao buscar faturas no Firestore, usando cache local:", error);
    return getLocalCardInvoices(userId);
  }
}

export function subscribeCardInvoices(userId, callback) {
  if (!isFirebaseConfigured() || !db || isDemoUserId(userId) || isDemoActive()) {
    const data = getLocalCardInvoices(userId);
    callback(data.invoices || []);
    const handler = (e) => {
      if (e.key === getLocalCardInvoicesKey(userId)) {
        const updated = getLocalCardInvoices(userId);
        callback(updated.invoices || []);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  try {
    const invRef = collection(db, "users", userId, "cardInvoices");
    const unsub = onSnapshot(invRef, (snapshot) => {
      const invoices = [];
      snapshot.forEach(docSnap => {
        invoices.push({ id: docSnap.id, ...docSnap.data() });
      });
      saveLocalCardInvoicesSafe(userId, invoices);
      callback(invoices);
      notifySyncStatus({ lastSyncTime: Date.now() });
    }, (error) => {
      console.warn("Snapshot de faturas falhou, usando cache local:", error);
      const data = getLocalCardInvoices(userId);
      callback(data.invoices || []);
      notifySyncStatus({ status: "error", lastError: error.message });
    });

    activeCollectionUnsubscribes.set("cardInvoices", unsub);
    return unsub;
  } catch (error) {
    console.error("Erro ao criar listener de faturas:", error);
    const data = getLocalCardInvoices(userId);
    callback(data.invoices || []);
    return () => {};
  }
}

export async function updateCardInvoice(userId, invoiceId, invoiceData) {
  if (!invoiceId) return { success: false, error: "ID da fatura inválido." };

  const cleanInvoice = {
    id: invoiceId,
    ...invoiceData,
    updatedAt: new Date().toISOString()
  };

  let list = getLocalCardInvoices(userId).invoices || [];
  const index = list.findIndex(i => i.id === invoiceId);
  if (index !== -1) {
    list[index] = { ...list[index], ...cleanInvoice };
  } else {
    list.push(cleanInvoice);
  }
  saveLocalCardInvoicesSafe(userId, list);

  enqueueOperation(userId, {
    collectionName: "cardInvoices",
    docId: invoiceId,
    op: "set",
    data: cleanInvoice
  });

  return { success: true, id: invoiceId, invoice: cleanInvoice };
}

export async function addInvoicePayment(userId, { cardId, invoiceId, amount, date, notes = "", bankId = null, paymentMethod = "PIX" }) {
  const payAmt = parseFloat(amount);
  if (isNaN(payAmt) || payAmt <= 0) {
    return { success: false, error: "O valor do pagamento deve ser maior que zero." };
  }
  if (!cardId || !invoiceId) {
    return { success: false, error: "Cartão ou fatura não informados." };
  }

  const paymentRecord = {
    id: "pay_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6),
    amount: payAmt,
    date: date || new Date().toISOString().split("T")[0],
    notes: notes || "",
    bankId: bankId || null,
    paymentMethod: paymentMethod || "PIX",
    createdAt: new Date().toISOString()
  };

  let list = getLocalCardInvoices(userId).invoices || [];
  let invoice = list.find(i => i.id === invoiceId) || {
    id: invoiceId,
    cardId: cardId,
    payments: [],
    status: "ABERTA",
    amountPaid: 0
  };

  const payments = Array.isArray(invoice.payments) ? [...invoice.payments, paymentRecord] : [paymentRecord];
  const totalPaid = payments.reduce((acc, p) => acc + (parseFloat(p.amount) || 0), 0);

  const updatedInvoice = {
    ...invoice,
    cardId,
    payments,
    amountPaid: totalPaid,
    status: totalPaid > 0 ? "PAGA" : (invoice.status || "ABERTA"),
    updatedAt: new Date().toISOString()
  };

  await updateCardInvoice(userId, invoiceId, updatedInvoice);

  // Se informou banco de débito, registra saída no extrato bancário
  if (bankId) {
    await addBankTransaction(userId, {
      bankId: bankId,
      type: "EXPENSE",
      amount: payAmt,
      date: paymentRecord.date,
      description: `Pagamento de Fatura (${notes || 'Cartão'})`,
      category: "Cartão de Crédito",
      origin: "FATURA_CARTAO",
      referenceId: `${invoiceId}_${paymentRecord.id}`,
      notes: notes || `Fatura ID: ${invoiceId}`
    });
  }

  return { success: true, payment: paymentRecord, invoice: updatedInvoice };
}

export async function deleteInvoicePayment(userId, { cardId, invoiceId, paymentId }) {
  if (!invoiceId || !paymentId) return { success: false, error: "Parâmetros inválidos." };

  let list = getLocalCardInvoices(userId).invoices || [];
  const invoice = list.find(i => i.id === invoiceId);
  if (!invoice) return { success: false, error: "Fatura não encontrada." };

  const payments = (invoice.payments || []).filter(p => p.id !== paymentId);
  const totalPaid = payments.reduce((acc, p) => acc + (parseFloat(p.amount) || 0), 0);

  const updatedInvoice = {
    ...invoice,
    payments,
    amountPaid: totalPaid,
    status: totalPaid > 0 ? "PAGA" : "ABERTA",
    updatedAt: new Date().toISOString()
  };

  await updateCardInvoice(userId, invoiceId, updatedInvoice);
  return { success: true, invoice: updatedInvoice };
}

/**
 * =========================================================================
 * MÓDULO DE CONTAS BANCÁRIAS (BANKS) & TRANSAÇÕES (BANK TRANSACTIONS)
 * =========================================================================
 */

function getLocalBanksKey(userId) {
  return `financial_banks_${userId || "default"}`;
}

export function saveLocalBanksSafe(userId, banksList) {
  try {
    const queue = getPendingQueue(userId);
    const deletedDocIds = new Set(queue.filter(q => q.op === "delete" || q.op === "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
    const queueDocIds = new Set(queue.filter(q => q.op !== "delete" && q.op !== "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));

    const rawLocal = localStorage.getItem(getLocalBanksKey(userId));
    let localPending = [];
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          localPending = parsed.filter(item => item && item.id && !deletedDocIds.has(item.id) && (item.syncStatus === "pending" || queueDocIds.has(item.id)));
        }
      } catch (e) {}
    }

    const seenIds = new Set();
    const deduplicated = [];

    (banksList || []).forEach(item => {
      if (!item || !item.id) return;
      if (deletedDocIds.has(item.id)) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localPending.forEach(item => {
      if (!item || !item.id) return;
      if (deletedDocIds.has(item.id)) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localStorage.setItem(getLocalBanksKey(userId), JSON.stringify(deduplicated));
    window.dispatchEvent(new StorageEvent("storage", { key: getLocalBanksKey(userId) }));
    return { success: true, count: deduplicated.length };
  } catch (e) {
    console.error("Erro ao salvar bancos localmente:", e);
    return { success: false, error: e.message };
  }
}

export function getLocalBanks(userId) {
  try {
    const raw = localStorage.getItem(getLocalBanksKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seenIds = new Set();
        const deduplicated = [];
        parsed.forEach(item => {
          if (!item || !item.id) return;
          if (seenIds.has(item.id)) return;
          seenIds.add(item.id);
          deduplicated.push(item);
        });
        return { success: true, banks: deduplicated };
      }
    }
    if (userId && (userId.startsWith("demo-") || userId === "demo-user-default")) {
      const initial = getSampleBanks();
      localStorage.setItem(getLocalBanksKey(userId), JSON.stringify(initial));
      return { success: true, banks: initial };
    }
    return { success: true, banks: [] };
  } catch (e) {
    return { success: false, banks: [], error: e.message };
  }
}

export async function fetchBanks(userId) {
  if (!isFirebaseConfigured() || !db) {
    return getLocalBanks(userId);
  }
  try {
    const banksRef = collection(db, "users", userId, "banks");
    const q = query(banksRef, orderBy("name", "asc"));
    const snapshot = await withTimeout(getDocs(q));
    const banks = [];
    snapshot.forEach(docSnap => {
      banks.push({ id: docSnap.id, ...docSnap.data() });
    });
    saveLocalBanksSafe(userId, banks);
    return { success: true, banks };
  } catch (error) {
    console.warn("Aviso ao buscar contas bancárias no Firestore, usando cache local:", error);
    return getLocalBanks(userId);
  }
}

export function subscribeBanks(userId, callback) {
  if (!isFirebaseConfigured() || !db || isDemoUserId(userId) || isDemoActive()) {
    const data = getLocalBanks(userId);
    callback(data.banks || []);
    const handler = (e) => {
      if (e.key === getLocalBanksKey(userId)) {
        const updated = getLocalBanks(userId);
        callback(updated.banks || []);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  try {
    const banksRef = collection(db, "users", userId, "banks");
    const q = query(banksRef, orderBy("name", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const banks = [];
      snapshot.forEach(docSnap => {
        banks.push({ id: docSnap.id, ...docSnap.data() });
      });
      saveLocalBanksSafe(userId, banks);
      callback(banks);
      notifySyncStatus({ lastSyncTime: Date.now() });
    }, (error) => {
      console.warn("Snapshot de bancos falhou, usando cache local:", error);
      const data = getLocalBanks(userId);
      callback(data.banks || []);
      notifySyncStatus({ status: "error", lastError: error.message });
    });

    activeCollectionUnsubscribes.set("banks", unsub);
    return unsub;
  } catch (error) {
    console.error("Erro ao criar listener de bancos:", error);
    const data = getLocalBanks(userId);
    callback(data.banks || []);
    return () => {};
  }
}

export async function addBank(userId, bankData) {
  const uniqueId = "bank_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const cleanBank = {
    id: uniqueId,
    name: (bankData.name || "Conta Bancária").trim(),
    bankName: (bankData.bankName || bankData.name || "Outro").trim(),
    accountType: bankData.accountType || "Conta Corrente",
    initialBalance: parseFloat(bankData.initialBalance) || 0,
    agency: (bankData.agency || "").trim(),
    accountNumber: (bankData.accountNumber || "").trim(),
    pixKey: (bankData.pixKey || "").trim(),
    pixKeyType: bankData.pixKeyType || "",
    color: bankData.color || "#3B82F6",
    notes: (bankData.notes || "").trim(),
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  let current = getLocalBanks(userId).banks || [];
  const updatedLocal = [cleanBank, ...current];
  saveLocalBanksSafe(userId, updatedLocal);

  enqueueOperation(userId, {
    collectionName: "banks",
    docId: uniqueId,
    op: "set",
    data: cleanBank
  });

  return { success: true, id: uniqueId, bank: cleanBank };
}

export async function updateBank(userId, bankId, bankData) {
  if (!bankId) return { success: false, error: "ID da conta inválido." };

  const cleanBank = {
    updatedAt: new Date().toISOString()
  };

  if (bankData.name !== undefined) cleanBank.name = String(bankData.name).trim();
  if (bankData.bankName !== undefined) cleanBank.bankName = String(bankData.bankName).trim();
  if (bankData.accountType !== undefined) cleanBank.accountType = bankData.accountType;
  if (bankData.initialBalance !== undefined) cleanBank.initialBalance = parseFloat(bankData.initialBalance) || 0;
  if (bankData.agency !== undefined) cleanBank.agency = String(bankData.agency).trim();
  if (bankData.accountNumber !== undefined) cleanBank.accountNumber = String(bankData.accountNumber).trim();
  if (bankData.pixKey !== undefined) cleanBank.pixKey = String(bankData.pixKey).trim();
  if (bankData.pixKeyType !== undefined) cleanBank.pixKeyType = bankData.pixKeyType;
  if (bankData.color !== undefined) cleanBank.color = bankData.color;
  if (bankData.notes !== undefined) cleanBank.notes = String(bankData.notes).trim();
  if (bankData.isArchived !== undefined) cleanBank.isArchived = Boolean(bankData.isArchived);

  let list = getLocalBanks(userId).banks || [];
  const index = list.findIndex(b => b.id === bankId);
  if (index !== -1) {
    list[index] = { ...list[index], ...cleanBank, id: bankId };
    saveLocalBanksSafe(userId, list);
  }

  enqueueOperation(userId, {
    collectionName: "banks",
    docId: bankId,
    op: "update",
    data: cleanBank
  });

  return { success: true, id: bankId, bank: { id: bankId, ...cleanBank } };
}

export async function deleteBank(userId, bankId) {
  if (!bankId) return { success: false, error: "ID da conta inválido." };

  const currentQueue = getPendingQueue(userId);
  const cleanedQueue = currentQueue.filter(t => !(t.docId === bankId && (t.op === "set" || t.op === "update")));
  savePendingQueue(userId, cleanedQueue);

  let list = getLocalBanks(userId).banks || [];
  list = list.filter(b => b.id !== bankId);
  localStorage.setItem(getLocalBanksKey(userId), JSON.stringify(list));
  window.dispatchEvent(new StorageEvent("storage", { key: getLocalBanksKey(userId) }));

  enqueueOperation(userId, {
    collectionName: "banks",
    docId: bankId,
    op: "delete"
  });

  return { success: true, id: bankId };
}

export function getSampleBanks() {
  return [
    {
      id: "bank_sample_1",
      name: "Nubank Conta",
      bankName: "Nubank",
      accountType: "Conta Corrente",
      initialBalance: 2450.00,
      color: "#8B5CF6",
      createdAt: new Date().toISOString()
    },
    {
      id: "bank_sample_2",
      name: "Itaú Uniclass",
      bankName: "Itaú",
      accountType: "Conta Corrente",
      initialBalance: 1200.00,
      color: "#F97316",
      createdAt: new Date().toISOString()
    },
    {
      id: "bank_sample_3",
      name: "Carteira (Dinheiro em Espécie)",
      bankName: "Carteira/Dinheiro",
      accountType: "Carteira/Dinheiro",
      initialBalance: 320.00,
      color: "#10B981",
      createdAt: new Date().toISOString()
    }
  ];
}

// Transações Bancárias (Bank Transactions)
function getLocalBankTransactionsKey(userId) {
  return `financial_bank_transactions_${userId || "default"}`;
}

export function saveLocalBankTransactionsSafe(userId, txList) {
  try {
    const rawLocal = localStorage.getItem(getLocalBankTransactionsKey(userId));
    let localPending = [];
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          const queue = getPendingQueue(userId);
          const deletedDocIds = new Set(queue.filter(q => q.op === "delete" || q.op === "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
          const queueDocIds = new Set(queue.filter(q => q.op !== "delete" && q.op !== "batch_delete").map(q => q.docId || (q.items ? q.items.map(i => i.id) : [])).flat().filter(Boolean));
          localPending = parsed.filter(item => item && item.id && !deletedDocIds.has(item.id) && (item.syncStatus === "pending" || queueDocIds.has(item.id)));
        }
      } catch (e) {}
    }

    const seenIds = new Set();
    const deduplicated = [];

    (txList || []).forEach(item => {
      if (!item || !item.id) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localPending.forEach(item => {
      if (!item || !item.id) return;
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      deduplicated.push(item);
    });

    localStorage.setItem(getLocalBankTransactionsKey(userId), JSON.stringify(deduplicated));
    window.dispatchEvent(new StorageEvent("storage", { key: getLocalBankTransactionsKey(userId) }));
    return { success: true, count: deduplicated.length };
  } catch (e) {
    console.error("Erro ao salvar transações localmente:", e);
    return { success: false, error: e.message };
  }
}

export function getLocalBankTransactions(userId) {
  try {
    const raw = localStorage.getItem(getLocalBankTransactionsKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return { success: true, transactions: parsed };
      }
    }
    return { success: true, transactions: [] };
  } catch (e) {
    return { success: false, transactions: [], error: e.message };
  }
}

export async function fetchBankTransactions(userId) {
  if (!isFirebaseConfigured() || !db) {
    return getLocalBankTransactions(userId);
  }
  try {
    const txRef = collection(db, "users", userId, "bankTransactions");
    const q = query(txRef, orderBy("date", "desc"));
    const snapshot = await withTimeout(getDocs(q));
    const transactions = [];
    snapshot.forEach(docSnap => {
      transactions.push({ id: docSnap.id, ...docSnap.data() });
    });
    saveLocalBankTransactionsSafe(userId, transactions);
    return { success: true, transactions };
  } catch (error) {
    console.warn("Aviso ao buscar transações no Firestore, usando cache local:", error);
    return getLocalBankTransactions(userId);
  }
}

export function subscribeBankTransactions(userId, callback) {
  if (!isFirebaseConfigured() || !db || isDemoUserId(userId) || isDemoActive()) {
    const data = getLocalBankTransactions(userId);
    callback(data.transactions || []);
    const handler = (e) => {
      if (e.key === getLocalBankTransactionsKey(userId)) {
        const updated = getLocalBankTransactions(userId);
        callback(updated.transactions || []);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  try {
    const txRef = collection(db, "users", userId, "bankTransactions");
    const q = query(txRef, orderBy("date", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const transactions = [];
      snapshot.forEach(docSnap => {
        transactions.push({ id: docSnap.id, ...docSnap.data() });
      });
      saveLocalBankTransactionsSafe(userId, transactions);
      callback(transactions);
      notifySyncStatus({ lastSyncTime: Date.now() });
    }, (error) => {
      console.warn("Snapshot de transações falhou, usando cache local:", error);
      const data = getLocalBankTransactions(userId);
      callback(data.transactions || []);
      notifySyncStatus({ status: "error", lastError: error.message });
    });

    activeCollectionUnsubscribes.set("bankTransactions", unsub);
    return unsub;
  } catch (error) {
    console.error("Erro ao criar listener de transações:", error);
    const data = getLocalBankTransactions(userId);
    callback(data.transactions || []);
    return () => {};
  }
}

export async function addBankTransaction(userId, txData) {
  const uniqueId = "tx_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const cleanTx = {
    id: uniqueId,
    bankId: txData.bankId,
    destinationBankId: txData.destinationBankId || null,
    type: txData.type || "EXPENSE", // "INCOME" | "EXPENSE"
    amount: parseFloat(txData.amount) || 0,
    date: txData.date || new Date().toISOString().split("T")[0],
    description: (txData.description || "").trim(),
    category: txData.category || "Outros",
    origin: txData.origin || "MANUAL",
    referenceId: txData.referenceId || null,
    notes: (txData.notes || "").trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  let current = getLocalBankTransactions(userId).transactions || [];
  const updatedLocal = [cleanTx, ...current];
  saveLocalBankTransactionsSafe(userId, updatedLocal);

  enqueueOperation(userId, {
    collectionName: "bankTransactions",
    docId: uniqueId,
    op: "set",
    data: cleanTx
  });

  return { success: true, id: uniqueId, transaction: cleanTx };
}

export async function deleteBankTransaction(userId, txId) {
  if (!txId) return { success: false, error: "ID da transação inválido." };

  const currentQueue = getPendingQueue(userId);
  const cleanedQueue = currentQueue.filter(t => !(t.docId === txId && (t.op === "set" || t.op === "update")));
  savePendingQueue(userId, cleanedQueue);

  let list = getLocalBankTransactions(userId).transactions || [];
  list = list.filter(t => t.id !== txId);
  localStorage.setItem(getLocalBankTransactionsKey(userId), JSON.stringify(list));
  window.dispatchEvent(new StorageEvent("storage", { key: getLocalBankTransactionsKey(userId) }));

  enqueueOperation(userId, {
    collectionName: "bankTransactions",
    docId: txId,
    op: "delete"
  });

  return { success: true, id: txId };
}

export async function transferBetweenBanks(userId, { sourceBankId, destinationBankId, amount, date, description, notes }) {
  const amt = parseFloat(amount);
  if (isNaN(amt) || amt <= 0) {
    return { success: false, error: "O valor da transferência deve ser maior que zero." };
  }
  if (!sourceBankId || !destinationBankId) {
    return { success: false, error: "Selecione as contas de origem e destino." };
  }
  if (sourceBankId === destinationBankId) {
    return { success: false, error: "A conta de origem e destino devem ser diferentes." };
  }

  const transferGroupKey = "trf_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const txDate = date || new Date().toISOString().split("T")[0];

  // 1. Débito na origem
  await addBankTransaction(userId, {
    bankId: sourceBankId,
    destinationBankId: destinationBankId,
    type: "EXPENSE",
    amount: amt,
    date: txDate,
    description: description || `Transferência para outra conta`,
    category: "Transferência",
    origin: "TRANSFERENCIA",
    referenceId: `${transferGroupKey}_out`,
    notes: notes || ""
  });

  // 2. Crédito no destino
  await addBankTransaction(userId, {
    bankId: destinationBankId,
    destinationBankId: sourceBankId,
    type: "INCOME",
    amount: amt,
    date: txDate,
    description: description || `Transferência recebida`,
    category: "Transferência",
    origin: "TRANSFERENCIA",
    referenceId: `${transferGroupKey}_in`,
    notes: notes || ""
  });

  return { success: true, transferGroupKey };
}

export async function withdrawToCash(userId, { sourceBankId, amount, date, notes }) {
  const amt = parseFloat(amount);
  if (isNaN(amt) || amt <= 0) {
    return { success: false, error: "O valor do saque deve ser maior que zero." };
  }
  if (!sourceBankId) {
    return { success: false, error: "Selecione o banco de origem para o saque." };
  }

  let banks = getLocalBanks(userId).banks || [];
  let cashBank = banks.find(b => b.accountType === "Carteira/Dinheiro" || b.name.toLowerCase().includes("carteira") || b.name.toLowerCase().includes("dinheiro"));
  if (!cashBank) {
    const res = await addBank(userId, {
      name: "Carteira (Dinheiro em Espécie)",
      bankName: "Carteira/Dinheiro",
      accountType: "Carteira/Dinheiro",
      initialBalance: 0,
      color: "#10B981"
    });
    cashBank = res.bank;
  }

  const withdrawKey = "wdr_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const txDate = date || new Date().toISOString().split("T")[0];

  // 1. Saída do banco
  await addBankTransaction(userId, {
    bankId: sourceBankId,
    destinationBankId: cashBank.id,
    type: "EXPENSE",
    amount: amt,
    date: txDate,
    description: "Saque em dinheiro",
    category: "Saque",
    origin: "SAQUE",
    referenceId: `${withdrawKey}_out`,
    notes: notes || ""
  });

  // 2. Entrada na carteira
  await addBankTransaction(userId, {
    bankId: cashBank.id,
    destinationBankId: sourceBankId,
    type: "INCOME",
    amount: amt,
    date: txDate,
    description: "Saque recebido em dinheiro",
    category: "Saque",
    origin: "SAQUE",
    referenceId: `${withdrawKey}_in`,
    notes: notes || ""
  });

  return { success: true, withdrawKey };
}

export async function executePixPayment(userId, { pixType, bankId, amount, date, description, expenseIds = [], cardId = null, invoiceId = null, recipientName = "", notes = "" }) {
  const amt = parseFloat(amount);
  if (isNaN(amt) || amt <= 0) {
    return { success: false, error: "O valor do PIX deve ser maior que zero." };
  }
  if (!bankId) {
    return { success: false, error: "Selecione a conta bancária para o PIX." };
  }

  const txDate = date || new Date().toISOString().split("T")[0];
  const pixKey = "pix_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);

  if (pixType === "RECEIVED") {
    await addBankTransaction(userId, {
      bankId: bankId,
      type: "INCOME",
      amount: amt,
      date: txDate,
      description: description || (recipientName ? `PIX recebido de ${recipientName}` : "PIX recebido"),
      category: "PIX",
      origin: "PIX",
      referenceId: pixKey,
      notes: notes || ""
    });
    return { success: true };
  }

  if (pixType === "EXPENSE_LINKED" && Array.isArray(expenseIds) && expenseIds.length > 0) {
    for (const expId of expenseIds) {
      await updateExpense(userId, expId, {
        status: "Pago",
        paymentMethod: "Pix",
        paymentDate: txDate,
        bankId: bankId
      });
    }

    await addBankTransaction(userId, {
      bankId: bankId,
      type: "EXPENSE",
      amount: amt,
      date: txDate,
      description: description || `Pagamento PIX (${expenseIds.length} despesa${expenseIds.length > 1 ? 's' : ''})`,
      category: "Despesas",
      origin: "DESPESA",
      referenceId: `${pixKey}_exp_${expenseIds.join('_')}`,
      notes: notes || `Despesas vinculadas: ${expenseIds.join(', ')}`
    });

    return { success: true, expenseIds };
  }

  if (pixType === "INVOICE_LINKED" && invoiceId && cardId) {
    const res = await addInvoicePayment(userId, {
      cardId,
      invoiceId,
      amount: amt,
      date: txDate,
      notes: notes || (description || "Pagamento de Fatura por PIX"),
      bankId: bankId,
      paymentMethod: "PIX"
    });
    return res;
  }

  await addBankTransaction(userId, {
    bankId: bankId,
    type: "EXPENSE",
    amount: amt,
    date: txDate,
    description: description || (recipientName ? `PIX para ${recipientName}` : "PIX enviado"),
    category: "PIX",
    origin: "PIX",
    referenceId: pixKey,
    notes: notes || ""
  });

  return { success: true };
}

export async function executeCashPayment(userId, { expenseIds = [], amount, date, description, notes = "" }) {
  const amt = parseFloat(amount);
  if (isNaN(amt) || amt <= 0) {
    return { success: false, error: "O valor do pagamento em dinheiro deve ser maior que zero." };
  }

  let banks = getLocalBanks(userId).banks || [];
  let cashBank = banks.find(b => b.accountType === "Carteira/Dinheiro" || b.name.toLowerCase().includes("carteira") || b.name.toLowerCase().includes("dinheiro"));
  if (!cashBank) {
    const res = await addBank(userId, {
      name: "Carteira (Dinheiro em Espécie)",
      bankName: "Carteira/Dinheiro",
      accountType: "Carteira/Dinheiro",
      initialBalance: 0,
      color: "#10B981"
    });
    cashBank = res.bank;
  }

  const txDate = date || new Date().toISOString().split("T")[0];
  const cashKey = "csh_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);

  if (Array.isArray(expenseIds) && expenseIds.length > 0) {
    for (const expId of expenseIds) {
      await updateExpense(userId, expId, {
        status: "Pago",
        paymentMethod: "Dinheiro",
        paymentDate: txDate,
        bankId: cashBank.id
      });
    }
  }

  await addBankTransaction(userId, {
    bankId: cashBank.id,
    type: "EXPENSE",
    amount: amt,
    date: txDate,
    description: description || `Pagamento em dinheiro (${expenseIds.length} despesa${expenseIds.length > 1 ? 's' : ''})`,
    category: "Dinheiro",
    origin: "DESPESA",
    referenceId: cashKey,
    notes: notes || ""
  });

  return { success: true };
}

export async function creditIncomeToBanks(userId, { income, yearMonth, date }) {
  if (!income || !income.id) {
    return { success: false, error: "Dados de renda inválidos." };
  }

  const targetYM = yearMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
  const payDay = income.paymentDay ? String(income.paymentDay).padStart(2, "0") : (income.startDate ? String(parseInt(income.startDate.split("-")[2], 10) || 5).padStart(2, "0") : "05");
  const txDate = date || `${targetYM}-${payDay}`;
  const netAmount = parseFloat(income.netAmount) || 0;

  if (netAmount <= 0) {
    return { success: false, error: "O valor líquido do ganho é zero." };
  }

  const destType = income.bankDestinationType || "single";

  if (destType === "split" && Array.isArray(income.splits) && income.splits.length > 0) {
    let sumSplits = 0;
    const results = [];

    for (let i = 0; i < income.splits.length; i++) {
      const split = income.splits[i];
      const sAmt = parseFloat(split.amount) || 0;
      if (sAmt > 0 && split.bankId) {
        sumSplits += sAmt;
        const refId = `INCOME_${income.id}_${split.bankId}_${targetYM}_${i}`;
        const res = await addBankTransaction(userId, {
          bankId: split.bankId,
          type: "INCOME",
          amount: sAmt,
          date: txDate,
          description: `Salário/Ganho: ${income.name} (${targetYM})`,
          category: "Salário",
          origin: "SALARIO",
          referenceId: refId,
          notes: `Divisão de salário - Parcela de ${income.name}`
        });
        results.push(res);
      }
    }
    return { success: true, count: results.length, total: sumSplits };
  } else {
    let targetBankId = income.destinationBankId;
    if (!targetBankId) {
      const banks = getLocalBanks(userId).banks || [];
      if (banks.length > 0) {
        targetBankId = banks[0].id;
      }
    }

    if (!targetBankId) {
      return { success: false, error: "Nenhuma conta bancária disponível para crédito." };
    }

    const refId = `INCOME_${income.id}_${targetBankId}_${targetYM}`;
    const res = await addBankTransaction(userId, {
      bankId: targetBankId,
      type: "INCOME",
      amount: netAmount,
      date: txDate,
      description: `Salário/Ganho: ${income.name} (${targetYM})`,
      category: "Salário",
      origin: "SALARIO",
      referenceId: refId,
      notes: `Crédito de salário integral de ${income.name}`
    });

    return res;
  }
}

/**
 * =========================================================================
 * AUXILIARES DE FORMATAÇÃO E MOCK PARA MODO DEMO
 * =========================================================================
 */

function formatUser(firebaseUser, customName = null) {
  if (!firebaseUser) return null;
  return {
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: customName || firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split("@")[0] : "Usuário"),
    photoURL: firebaseUser.photoURL || null,
    isAnonymous: firebaseUser.isAnonymous || false
  };
}

function mockLogin(email, password) {
  const user = {
    uid: "demo-user-" + btoa(email).substr(0, 10),
    email: email,
    displayName: email.split("@")[0],
    isDemo: true
  };
  localStorage.setItem("demo_current_user", JSON.stringify(user));
  return { success: true, user };
}

function mockRegister(email, password, name) {
  const user = {
    uid: "demo-user-" + btoa(email).substr(0, 10),
    email: email,
    displayName: name || email.split("@")[0],
    isDemo: true
  };
  localStorage.setItem("demo_current_user", JSON.stringify(user));
  return { success: true, user };
}

function mockGoogleLogin() {
  const user = {
    uid: "demo-google-user",
    email: "usuario.demo@gmail.com",
    displayName: "Usuário Demo Google",
    photoURL: "https://lh3.googleusercontent.com/a/default-user=s96-c",
    isDemo: true
  };
  localStorage.setItem("demo_current_user", JSON.stringify(user));
  return { success: true, user };
}

function translateAuthError(code, message) {
  switch (code) {
    case "auth/invalid-email":
      return "O endereço de e-mail informado é inválido.";
    case "auth/user-disabled":
      return "Esta conta de usuário foi desativada.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "E-mail ou senha incorretos.";
    case "auth/email-already-in-use":
      return "Já existe uma conta cadastrada com este e-mail.";
    case "auth/weak-password":
      return "A senha é muito fraca. Utilize no mínimo 6 caracteres.";
    case "auth/popup-closed-by-user":
      return "A janela de login com Google foi fechada antes da autenticação.";
    case "auth/popup-blocked":
      return "O navegador bloqueou a janela pop-up do Google. Permita pop-ups ou tente novamente.";
    case "auth/network-request-failed":
      return "Falha de conexão com a internet. Verifique sua rede.";
    case "auth/too-many-requests":
      return "Muitas tentativas sem sucesso. Aguarde alguns instantes.";
    default:
      return message || "Ocorreu um erro na autenticação.";
  }
}

/**
 * =========================================================================
 * MÓDULO DE PESSOAS / RÓTULOS (PERSONS) - GERENCIAMENTO DINÂMICO
 * =========================================================================
 */

function getLocalPersonsKey(userId) {
  return `financial_persons_${userId || "default"}`;
}

export const DEFAULT_PERSON = {
  id: "me",
  name: "Eu",
  isDefault: true,
  active: true,
  createdAt: "2020-01-01T00:00:00.000Z"
};

export function getLocalPersons(userId) {
  try {
    const raw = localStorage.getItem(getLocalPersonsKey(userId));
    let parsed = [];
    if (raw) {
      parsed = JSON.parse(raw);
    }
    if (!Array.isArray(parsed)) parsed = [];

    // Garante que a pessoa padrão "Eu" sempre exista no topo
    const hasMe = parsed.some(p => p && p.id === "me");
    if (!hasMe) {
      parsed = [DEFAULT_PERSON, ...parsed];
    } else {
      // Garante que "me" tenha isDefault e active
      parsed = parsed.map(p => p.id === "me" ? { ...DEFAULT_PERSON, ...p, isDefault: true, active: true } : p);
    }

    return { success: true, persons: parsed };
  } catch (e) {
    return { success: true, persons: [DEFAULT_PERSON] };
  }
}

export function saveLocalPersonsSafe(userId, personsList) {
  try {
    const key = getLocalPersonsKey(userId);
    let list = Array.isArray(personsList) ? personsList : [];
    
    // Deduplica por id único
    const seen = new Set();
    const cleanList = [];
    
    // Sempre garante "Eu"
    const hasMe = list.some(p => p && p.id === "me");
    if (!hasMe) {
      cleanList.push(DEFAULT_PERSON);
      seen.add("me");
    }

    list.forEach(p => {
      if (!p || !p.id) return;
      if (seen.has(p.id)) return;
      seen.add(p.id);
      if (p.id === "me") {
        cleanList.push({ ...DEFAULT_PERSON, ...p, isDefault: true, active: true });
      } else {
        cleanList.push({
          id: p.id,
          name: (p.name || "").trim(),
          active: p.active !== false,
          color: p.color || "#6366F1",
          createdAt: p.createdAt || new Date().toISOString(),
          updatedAt: p.updatedAt || new Date().toISOString()
        });
      }
    });

    localStorage.setItem(key, JSON.stringify(cleanList));
    window.dispatchEvent(new StorageEvent("storage", { key }));
    return { success: true, count: cleanList.length, persons: cleanList };
  } catch (e) {
    console.error("Erro ao salvar pessoas localmente:", e);
    return { success: false, error: e.message };
  }
}

export function subscribePersons(userId, callback) {
  if (!isFirebaseConfigured() || !db || isDemoUserId(userId) || isDemoActive()) {
    const data = getLocalPersons(userId);
    callback(data.persons || [DEFAULT_PERSON]);
    const handler = (e) => {
      if (e.key === getLocalPersonsKey(userId)) {
        const updated = getLocalPersons(userId);
        callback(updated.persons || [DEFAULT_PERSON]);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  try {
    const personsRef = collection(db, "users", userId, "persons");
    const q = query(personsRef, orderBy("name", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const persons = [];
      snapshot.forEach((docSnap) => {
        persons.push({ id: docSnap.id, ...docSnap.data() });
      });
      const saved = saveLocalPersonsSafe(userId, persons);
      callback(saved.persons || [DEFAULT_PERSON]);
      notifySyncStatus({ lastSyncTime: Date.now() });
    }, (error) => {
      console.warn("Snapshot de pessoas falhou, usando cache local:", error);
      const data = getLocalPersons(userId);
      callback(data.persons || [DEFAULT_PERSON]);
      notifySyncStatus({ status: "error", lastError: error.message });
    });

    activeCollectionUnsubscribes.set("persons", unsub);
    return unsub;
  } catch (error) {
    console.error("Erro ao criar listener de pessoas:", error);
    const data = getLocalPersons(userId);
    callback(data.persons || [DEFAULT_PERSON]);
    return () => {};
  }
}

export async function addPerson(userId, personData) {
  const name = (personData.name || "").trim();
  if (!name) return { success: false, error: "Nome da pessoa é obrigatório." };

  const uniqueId = "person_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
  const cleanPerson = {
    id: uniqueId,
    name: name,
    active: true,
    color: personData.color || "#3B82F6",
    notes: (personData.notes || "").trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Salva no cache local
  let current = getLocalPersons(userId).persons || [DEFAULT_PERSON];
  const updatedLocal = [...current, cleanPerson];
  saveLocalPersonsSafe(userId, updatedLocal);

  // Enfileira sincronização
  enqueueOperation(userId, {
    collectionName: "persons",
    docId: uniqueId,
    op: "set",
    data: cleanPerson
  });

  return { success: true, id: uniqueId, person: cleanPerson };
}

export async function updatePerson(userId, personId, personData) {
  if (!personId) return { success: false, error: "ID da pessoa inválido." };
  if (personId === "me" && personData.active === false) {
    return { success: false, error: "A categoria 'Eu' não pode ser inativada." };
  }

  const cleanPerson = {
    updatedAt: new Date().toISOString()
  };

  if (personData.name !== undefined) cleanPerson.name = String(personData.name).trim();
  if (personData.active !== undefined) cleanPerson.active = Boolean(personData.active);
  if (personData.color !== undefined) cleanPerson.color = personData.color;
  if (personData.notes !== undefined) cleanPerson.notes = String(personData.notes).trim();

  // Atualiza localmente
  let list = getLocalPersons(userId).persons || [DEFAULT_PERSON];
  const index = list.findIndex(p => p.id === personId);
  if (index !== -1) {
    list[index] = { ...list[index], ...cleanPerson, id: personId };
    saveLocalPersonsSafe(userId, list);
  }

  // Enfileira sincronização
  enqueueOperation(userId, {
    collectionName: "persons",
    docId: personId,
    op: "update",
    data: cleanPerson
  });

  return { success: true, person: list[index] || cleanPerson };
}

export async function deletePerson(userId, personId) {
  if (!personId || personId === "me") {
    return { success: false, error: "A categoria 'Eu' não pode ser excluída." };
  }

  // Verifica se há despesas ou movimentações vinculadas para inativação lógica
  const localExpenses = (getLocalExpenses(userId).expenses || []);
  const hasHistory = localExpenses.some(e => e.personId === personId);

  if (hasHistory) {
    // Inativação lógica segura para preservar todo o histórico financeiro
    return updatePerson(userId, personId, { active: false });
  }

  // Se não tem histórico, remove do cache e enfileira exclusão
  let list = getLocalPersons(userId).persons || [DEFAULT_PERSON];
  list = list.filter(p => p.id !== personId);
  saveLocalPersonsSafe(userId, list);

  enqueueOperation(userId, {
    collectionName: "persons",
    docId: personId,
    op: "delete"
  });

  return { success: true, deleted: true };
}

/**
 * Vincula um PIX / Pagamento Recebido a uma Despesa de Terceiro
 */
export async function linkPixTransferToExpense(userId, { expenseId, bankTransactionId, amountReceived }) {
  if (!userId || !expenseId) return { success: false, error: "Parâmetros inválidos." };

  const parsedAmount = parseFloat(amountReceived) || 0;
  if (parsedAmount <= 0) return { success: false, error: "Valor de pagamento deve ser maior que zero." };

  // 1. Busca a despesa
  const expensesList = (getLocalExpenses(userId).expenses || []);
  const expense = expensesList.find(e => e.id === expenseId);
  if (!expense) return { success: false, error: "Despesa não encontrada." };

  const totalExpense = parseFloat(expense.amount) || 0;
  const currentReimbursed = parseFloat(expense.reimbursedAmount) || 0;
  const newReimbursed = Math.min(totalExpense, currentReimbursed + parsedAmount);
  const remaining = Math.max(0, totalExpense - newReimbursed);

  let newStatus = "pending";
  if (remaining <= 0.001) {
    newStatus = "settled"; // Quitado
  } else if (newReimbursed > 0) {
    newStatus = "partial"; // Parcial
  }

  const linkedIds = Array.isArray(expense.linkedTransferIds) ? [...expense.linkedTransferIds] : [];
  if (bankTransactionId && !linkedIds.includes(bankTransactionId)) {
    linkedIds.push(bankTransactionId);
  }

  const updatedExpenseData = {
    reimbursedAmount: newReimbursed,
    reimbursementStatus: newStatus,
    linkedTransferIds: linkedIds,
    updatedAt: new Date().toISOString()
  };

  // Se a despesa foi 100% quitada pelo terceiro, podemos marcar status da despesa como 'Pago' se desejado ou manter o controle do cartão
  await updateExpense(userId, expenseId, updatedExpenseData);

  // 2. Se houver transação bancária vinculada, atualiza também a transação
  if (bankTransactionId) {
    const txList = (getLocalBankTransactions(userId).transactions || []);
    const tx = txList.find(t => t.id === bankTransactionId);
    if (tx) {
      const expLinks = Array.isArray(tx.linkedExpenseIds) ? [...tx.linkedExpenseIds] : [];
      if (!expLinks.includes(expenseId)) {
        expLinks.push(expenseId);
      }
      await updateBankTransaction(userId, bankTransactionId, {
        linkedExpenseIds: expLinks,
        personId: expense.personId || "me",
        notes: (tx.notes ? tx.notes + " | " : "") + `Vinculado à despesa ${expense.description || ""}`
      });
    }
  }

  return {
    success: true,
    totalExpense,
    reimbursedAmount: newReimbursed,
    remainingAmount: remaining,
    reimbursementStatus: newStatus
  };
}

export function getFirebaseAuth() {
  return auth;
}

export function getFirebaseDb() {
  return db;
}


