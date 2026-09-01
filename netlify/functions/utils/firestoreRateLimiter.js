import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const FIREBASE_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || "aulafirebase-f53ad";
const FIRESTORE_DATABASE_ID = process.env.VITE_FIRESTORE_DATABASE_ID || "ai-studio-gestofinanceirad-cfa9871d-7ac9-4c5e-a284-14ac8a4bc244";

export const MAX_DAILY_FINANCIAL_ANALYSIS = 2;

export function getTodayDateString() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function getAdminFirestore() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT não configurado. Forçando fallback REST.");
  }

  let app;
  if (!getApps().length) {
    try {
      const sa = typeof process.env.FIREBASE_SERVICE_ACCOUNT === "string"
        ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
        : process.env.FIREBASE_SERVICE_ACCOUNT;
      app = initializeApp({
        credential: cert(sa),
        projectId: sa.project_id || FIREBASE_PROJECT_ID
      });
    } catch (err) {
      console.warn("Aviso ao carregar FIREBASE_SERVICE_ACCOUNT:", err);
      throw new Error("FIREBASE_SERVICE_ACCOUNT inválido.");
    }
  } else {
    app = getApps()[0];
  }
  return FIRESTORE_DATABASE_ID ? getFirestore(app, FIRESTORE_DATABASE_ID) : getFirestore(app);
}

export async function reserveFirestoreUsage(userId, rawToken, userEmail) {
  const today = getTodayDateString();

  if (userEmail === "marlonkipson95@gmail.com") {
    return {
      date: today,
      used: 0,
      limit: "Ilimitado",
      remaining: 999,
      canUse: true
    };
  }

  try {
    const db = getAdminFirestore();
    const docRef = db.doc(`users/${userId}/ai_usage/daily`);

    const result = await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(docRef);
      let currentUsed = 0;

      if (snap.exists) {
        const data = snap.data() || {};
        if (data.date === today) {
          currentUsed = Number(data.financialAnalysis || 0);
        }
      }

      if (currentUsed >= MAX_DAILY_FINANCIAL_ANALYSIS) {
        const err = new Error("LIMITE_ATINGIDO");
        err.statusCode = 429;
        err.used = currentUsed;
        err.limit = MAX_DAILY_FINANCIAL_ANALYSIS;
        err.remaining = 0;
        err.date = today;
        throw err;
      }

      const nextCount = currentUsed + 1;
      transaction.set(
        docRef,
        {
          date: today,
          financialAnalysis: nextCount,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );

      return {
        date: today,
        used: nextCount,
        limit: MAX_DAILY_FINANCIAL_ANALYSIS,
        remaining: Math.max(0, MAX_DAILY_FINANCIAL_ANALYSIS - nextCount)
      };
    });

    return result;
  } catch (err) {
    if (err.statusCode === 429 || err.message === "LIMITE_ATINGIDO") {
      throw err;
    }
    console.warn("Transação Firestore Admin falhou no Netlify Function, acionando fallback:", err.message);
    return await reserveUsageViaRestFallback(userId, rawToken, today, err);
  }
}

export async function rollbackFirestoreUsage(userId, rawToken) {
  const today = getTodayDateString();

  try {
    const db = getAdminFirestore();
    const docRef = db.doc(`users/${userId}/ai_usage/daily`);

    await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists) return;

      const data = snap.data() || {};
      if (data.date === today && Number(data.financialAnalysis || 0) > 0) {
        const nextCount = Number(data.financialAnalysis) - 1;
        transaction.set(
          docRef,
          {
            date: today,
            financialAnalysis: nextCount,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        );
      }
    });
  } catch (err) {
    console.warn("Rollback Firestore Admin falhou no Netlify Function, acionando fallback:", err.message);
    await rollbackUsageViaRestFallback(userId, rawToken, today, err);
  }
}

export async function getFirestoreUsage(userId, rawToken, userEmail) {
  const today = getTodayDateString();

  if (userEmail === "marlonkipson95@gmail.com") {
    return {
      date: today,
      used: 0,
      limit: "Ilimitado",
      remaining: 999,
      canUse: true
    };
  }

  try {
    const db = getAdminFirestore();
    const docRef = db.doc(`users/${userId}/ai_usage/daily`);

    const snap = await docRef.get();
    let currentUsed = 0;

    if (snap.exists) {
      const data = snap.data() || {};
      if (data.date === today) {
        currentUsed = Number(data.financialAnalysis || 0);
      }
    }

    const remaining = Math.max(0, MAX_DAILY_FINANCIAL_ANALYSIS - currentUsed);
    return {
      date: today,
      used: currentUsed,
      limit: MAX_DAILY_FINANCIAL_ANALYSIS,
      remaining,
      canUse: remaining > 0
    };
  } catch (err) {
    return await getUsageViaRestFallback(userId, rawToken, today, err);
  }
}

async function getUsageViaRestFallback(userId, idToken, today, _originalError) {
  if (idToken) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/users/${encodeURIComponent(userId)}/ai_usage/daily`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      if (res.ok) {
        const doc = await res.json();
        const dateVal = doc.fields?.date?.stringValue;
        const countVal = Number(doc.fields?.financialAnalysis?.integerValue || 0);
        const used = dateVal === today ? countVal : 0;
        const remaining = Math.max(0, MAX_DAILY_FINANCIAL_ANALYSIS - used);
        return {
          date: today,
          used,
          limit: MAX_DAILY_FINANCIAL_ANALYSIS,
          remaining,
          canUse: remaining > 0
        };
      } else if (res.status === 404) {
        return {
          date: today,
          used: 0,
          limit: MAX_DAILY_FINANCIAL_ANALYSIS,
          remaining: MAX_DAILY_FINANCIAL_ANALYSIS,
          canUse: true
        };
      }
    } catch (restErr) {
      console.warn("Erro ao consultar Firestore via REST:", restErr);
    }
  }
  return {
    date: today,
    used: 0,
    limit: MAX_DAILY_FINANCIAL_ANALYSIS,
    remaining: MAX_DAILY_FINANCIAL_ANALYSIS,
    canUse: true
  };
}

async function reserveUsageViaRestFallback(userId, idToken, today, _originalError) {
  if (idToken) {
    try {
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;
      const txRes = await fetch(`${baseUrl}:beginTransaction`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({ options: { readWrite: {} } })
      });
      if (txRes.ok) {
        const { transaction } = await txRes.json();
        const docUrl = `${baseUrl}/users/${encodeURIComponent(userId)}/ai_usage/daily?transaction=${encodeURIComponent(transaction)}`;
        const docRes = await fetch(docUrl, {
          headers: { "Authorization": `Bearer ${idToken}` }
        });
        let currentUsed = 0;
        if (docRes.ok) {
          const docData = await docRes.json();
          if (docData.fields?.date?.stringValue === today) {
            currentUsed = Number(docData.fields?.financialAnalysis?.integerValue || 0);
          }
        }
        if (currentUsed >= MAX_DAILY_FINANCIAL_ANALYSIS) {
          await fetch(`${baseUrl}:rollback`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${idToken}`
            },
            body: JSON.stringify({ transaction })
          }).catch(() => {});
          const err = new Error("LIMITE_ATINGIDO");
          err.statusCode = 429;
          err.used = currentUsed;
          err.limit = MAX_DAILY_FINANCIAL_ANALYSIS;
          err.remaining = 0;
          err.date = today;
          throw err;
        }

        const nextCount = currentUsed + 1;
        const commitRes = await fetch(`${baseUrl}:commit`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${idToken}`
          },
          body: JSON.stringify({
            transaction,
            writes: [
              {
                update: {
                  name: `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/users/${userId}/ai_usage/daily`,
                  fields: {
                    date: { stringValue: today },
                    financialAnalysis: { integerValue: String(nextCount) },
                    updatedAt: { stringValue: new Date().toISOString() }
                  }
                }
              }
            ]
          })
        });

        if (commitRes.ok) {
          return {
            date: today,
            used: nextCount,
            limit: MAX_DAILY_FINANCIAL_ANALYSIS,
            remaining: Math.max(0, MAX_DAILY_FINANCIAL_ANALYSIS - nextCount)
          };
        }
      }
    } catch (e) {
      if (e.statusCode === 429 || e.message === "LIMITE_ATINGIDO") throw e;
    }
  }

  const failErr = new Error("Não foi possível verificar a cota diária de IA no banco de dados. Tente novamente em instantes.");
  failErr.statusCode = 503;
  throw failErr;
}

async function rollbackUsageViaRestFallback(userId, idToken, today, _originalError) {
  if (idToken) {
    try {
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;
      const txRes = await fetch(`${baseUrl}:beginTransaction`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({ options: { readWrite: {} } })
      });
      if (txRes.ok) {
        const { transaction } = await txRes.json();
        const docUrl = `${baseUrl}/users/${encodeURIComponent(userId)}/ai_usage/daily?transaction=${encodeURIComponent(transaction)}`;
        const docRes = await fetch(docUrl, {
          headers: { "Authorization": `Bearer ${idToken}` }
        });
        if (docRes.ok) {
          const docData = await docRes.json();
          if (docData.fields?.date?.stringValue === today) {
            const count = Number(docData.fields?.financialAnalysis?.integerValue || 0);
            if (count > 0) {
              const nextCount = count - 1;
              await fetch(`${baseUrl}:commit`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Authorization": `Bearer ${idToken}`
                },
                body: JSON.stringify({
                  transaction,
                  writes: [
                    {
                      update: {
                        name: `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/users/${userId}/ai_usage/daily`,
                        fields: {
                          date: { stringValue: today },
                          financialAnalysis: { integerValue: String(nextCount) },
                          updatedAt: { stringValue: new Date().toISOString() }
                        }
                      }
                    }
                  ]
                })
              });
              return;
            }
          }
        }
        await fetch(`${baseUrl}:rollback`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${idToken}`
          },
          body: JSON.stringify({ transaction })
        }).catch(() => {});
      }
    } catch {
      // Ignora erro em rollback fallback
    }
  }
}
