/**
 * Configuração Segura do Firebase
 * As credenciais são lidas a partir das variáveis de ambiente protegidas (import.meta.env)
 */

export const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || "AIzaSyDtKk_zoawOtwBIdbW8uwzYphBEhyDFugs",
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || "aulafirebase-f53ad.firebaseapp.com",
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || "aulafirebase-f53ad",
  firestoreDatabaseId: import.meta.env?.VITE_FIRESTORE_DATABASE_ID || "ai-studio-gestofinanceirad-cfa9871d-7ac9-4c5e-a284-14ac8a4bc244",
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || "aulafirebase-f53ad.firebasestorage.app",
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "21212708276",
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || "1:21212708276:web:8180afb9fcf51936ba46e1",
  measurementId: import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID || "G-C7LZ26TMHF"
};

/**
 * Verifica se as credenciais do Firebase estão válidas e configuradas
 */
export function isFirebaseConfigured(customConfig = null) {
  const config = customConfig || getFirebaseConfig();
  return Boolean(
    config &&
    config.apiKey &&
    config.apiKey !== "SUA_API_KEY_AQUI" &&
    config.projectId &&
    config.projectId !== "seu-projeto"
  );
}

/**
 * Retorna as credenciais ativas do Firebase
 */
export function getFirebaseConfig() {
  return firebaseConfig;
}
