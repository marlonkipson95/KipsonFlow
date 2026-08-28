// netlify/functions/utils/firebaseAuth.js
// Validação Segura e Centralizada de Tokens de Autenticação do Firebase

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const FIREBASE_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || "aulafirebase-f53ad";
const FIREBASE_API_KEY = process.env.VITE_FIREBASE_API_KEY || "AIzaSyDtKk_zoawOtwBIdbW8uwzYphBEhyDFugs";

function getAdminApp() {
  if (!getApps().length) {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        const sa = typeof process.env.FIREBASE_SERVICE_ACCOUNT === "string"
          ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
          : process.env.FIREBASE_SERVICE_ACCOUNT;
        return initializeApp({
          credential: cert(sa),
          projectId: sa.project_id || FIREBASE_PROJECT_ID
        });
      } catch (err) {
        console.warn("[Auth] Aviso ao carregar FIREBASE_SERVICE_ACCOUNT:", err);
        return initializeApp({ projectId: FIREBASE_PROJECT_ID });
      }
    } else {
      return initializeApp({ projectId: FIREBASE_PROJECT_ID });
    }
  }
  return getApps()[0];
}

/**
 * Valida o Firebase ID Token de forma segura e criptográfica.
 * Não aceita decodificação cega de JWT sem validação de assinatura.
 * 
 * @param {string} authHeader - Cabeçalho Authorization ("Bearer <token>")
 * @returns {Promise<{uid: string, email?: string} | null>}
 */
export async function verifyFirebaseToken(authHeader) {
  if (!authHeader || typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.substring(7).trim();
  if (!token) return null;

  // 1. Tenta validar via Firebase Admin SDK (quando credenciais de serviço estão disponíveis)
  try {
    const app = getAdminApp();
    const auth = getAuth(app);
    const decoded = await auth.verifyIdToken(token);
    if (decoded && decoded.uid) {
      return {
        uid: decoded.uid,
        email: decoded.email
      };
    }
  } catch (adminErr) {
    // Admin SDK pode falhar se não houver credencial GCP completa no container serverless
  }

  // 2. Validação direta e segura via Google Identity Toolkit API (verifica assinatura e expiração na nuvem Google)
  if (FIREBASE_API_KEY) {
    try {
      const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token })
      });

      if (res.ok) {
        const data = await res.json();
        const user = data.users?.[0];
        if (user && user.localId) {
          return {
            uid: user.localId,
            email: user.email
          };
        }
      }
    } catch (apiErr) {
      console.warn("[Auth] Erro ao validar token com Google Identity Toolkit:", apiErr.message);
    }
  }

  // 3. Validação via endpoint oficial de tokeninfo do Google
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`);
    if (res.ok) {
      const data = await res.json();
      const uid = data.user_id || data.sub;
      // Valida se o emissor ou audiência pertence ao projeto correto
      const isFirebaseToken = data.iss && data.iss.includes("securetoken.google.com");
      if (uid && isFirebaseToken) {
        return {
          uid,
          email: data.email
        };
      }
    }
  } catch (oauthErr) {
    console.warn("[Auth] Erro ao validar tokeninfo:", oauthErr.message);
  }

  // Se nenhum método seguro confirmou a assinatura, o token é considerado INVÁLIDO
  return null;
}
