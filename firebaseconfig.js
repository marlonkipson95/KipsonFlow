/**
 * Configuração Segura do Firebase
 * As credenciais são lidas a partir das variáveis de ambiente protegidas (import.meta.env)
 */

export const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || "AIzaSyDtKk_zoawOtwBIdbW8uwzYphBEhyDFugs",
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || "aulafirebase-f53ad.firebaseapp.com",
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || "aulafirebase-f53ad",
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || "aulafirebase-f53ad.firebasestorage.app",
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "21212708276",
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || "1:21212708276:web:8180afb9fcf51936ba46e1",
  measurementId: import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID || "G-C7LZ26TMHF"
};

export function getFirebaseConfig() {
  const saved = typeof localStorage !== "undefined" ? localStorage.getItem("custom_firebase_config") : null;
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.apiKey && parsed.projectId) {
        return parsed;
      }
    } catch (e) {}
  }
  return firebaseConfig;
}

export function isFirebaseConfigured(config = null) {
  const cfg = config || getFirebaseConfig() || firebaseConfig;
  return Boolean(
    cfg &&
    cfg.apiKey &&
    cfg.apiKey !== "SUA_API_KEY_AQUI" &&
    cfg.projectId &&
    cfg.projectId !== "seu-projeto"
  );
}
