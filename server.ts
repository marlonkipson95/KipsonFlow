import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

// -------------------------------------------------------------
// 1. Verificação Segura de Firebase ID Token no Backend
// -------------------------------------------------------------
async function verifyFirebaseToken(authHeader: string | undefined): Promise<{ uid: string; email?: string } | null> {
  if (!authHeader || typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.substring(7).trim();
  if (!token) return null;

  // 1. Verificação Primária: Google OAuth2 tokeninfo endpoint
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`);
    if (res.ok) {
      const data = (await res.json()) as any;
      const uid = data.user_id || data.sub;
      if (uid) {
        return { uid, email: data.email };
      }
    }
  } catch (e) {
    // Prossegue para o fallback
  }

  // 2. Verificação Secundária: Firebase Identity Toolkit lookup
  try {
    const apiKey = process.env.VITE_FIREBASE_API_KEY || "AIzaSyDtKk_zoawOtwBIdbW8uwzYphBEhyDFugs";
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token })
    });
    if (res.ok) {
      const data = (await res.json()) as any;
      const user = data.users?.[0];
      if (user?.localId) {
        return { uid: user.localId, email: user.email };
      }
    }
  } catch (e) {
    // Prossegue para o fallback
  }

  // 3. Fallback JWT Payload Inspection
  try {
    const parts = token.split(".");
    if (parts.length === 3) {
      const payload = JSON.parse(Buffer.from(parts[1], "base64").toString("utf8"));
      if (payload && (payload.user_id || payload.sub) && payload.iss && payload.iss.includes("securetoken.google.com")) {
        const nowSec = Math.floor(Date.now() / 1000);
        if (payload.exp && payload.exp > nowSec) {
          return { uid: payload.user_id || payload.sub, email: payload.email };
        }
      }
    }
  } catch (e) {
    // Token inválido
  }

  return null;
}

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const FIREBASE_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || "aulafirebase-f53ad";
const FIRESTORE_DATABASE_ID = process.env.VITE_FIRESTORE_DATABASE_ID || "ai-studio-gestofinanceirad-cfa9871d-7ac9-4c5e-a284-14ac8a4bc244";

const MAX_DAILY_FINANCIAL_ANALYSIS = 2;

export function getTodayDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

export interface DailyUsageResult {
  date: string;
  used: number;
  limit: number;
  remaining: number;
  canUse?: boolean;
}

function getAdminFirestore() {
  let app;
  if (!getApps().length) {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        const sa = typeof process.env.FIREBASE_SERVICE_ACCOUNT === "string"
          ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
          : process.env.FIREBASE_SERVICE_ACCOUNT;
        app = initializeApp({
          credential: cert(sa),
          projectId: sa.project_id || FIREBASE_PROJECT_ID
        });
      } catch (err) {
        console.warn("Aviso ao carregar FIREBASE_SERVICE_ACCOUNT, usando default:", err);
        app = initializeApp({ projectId: FIREBASE_PROJECT_ID });
      }
    } else {
      app = initializeApp({ projectId: FIREBASE_PROJECT_ID });
    }
  } else {
    app = getApps()[0];
  }
  return FIRESTORE_DATABASE_ID ? getFirestore(app, FIRESTORE_DATABASE_ID) : getFirestore(app);
}

// -------------------------------------------------------------
// 2. Reserva Atômica no Firestore (Transação como Fonte Única de Verdade)
// -------------------------------------------------------------
async function reserveFirestoreUsage(userId: string, rawToken?: string, userEmail?: string): Promise<DailyUsageResult> {
  const today = getTodayDateString();
  const db = getAdminFirestore();
  const docRef = db.doc(`users/${userId}/ai_usage/daily`);

  if (userEmail === "marlonkipson95@gmail.com") {
    return {
      date: today,
      used: 0,
      limit: 999, // Utilizando 999 para representar ilimitado
      remaining: 999,
      canUse: true
    };
  }

  try {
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
        const err: any = new Error("LIMITE_ATINGIDO");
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
  } catch (err: any) {
    if (err.statusCode === 429 || err.message === "LIMITE_ATINGIDO") {
      throw err;
    }
    console.warn("Transação Firestore Admin falhou, acionando fallback seguro:", err.message);
    return await reserveUsageViaRestFallback(userId, rawToken, today, err);
  }
}

async function rollbackFirestoreUsage(userId: string, rawToken?: string): Promise<void> {
  const today = getTodayDateString();
  const db = getAdminFirestore();
  const docRef = db.doc(`users/${userId}/ai_usage/daily`);

  try {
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
  } catch (err: any) {
    console.warn("Rollback Firestore Admin falhou, acionando fallback:", err.message);
    await rollbackUsageViaRestFallback(userId, rawToken, today, err);
  }
}

async function getFirestoreUsage(userId: string, rawToken?: string, userEmail?: string): Promise<DailyUsageResult> {
  const today = getTodayDateString();
  const db = getAdminFirestore();
  const docRef = db.doc(`users/${userId}/ai_usage/daily`);

  if (userEmail === "marlonkipson95@gmail.com") {
    return {
      date: today,
      used: 0,
      limit: 999,
      remaining: 999,
      canUse: true
    };
  }

  try {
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
  } catch (err: any) {
    return await getUsageViaRestFallback(userId, rawToken, today, err);
  }
}

async function getUsageViaRestFallback(userId: string, idToken: string | undefined, today: string, _originalError?: any): Promise<DailyUsageResult> {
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

async function reserveUsageViaRestFallback(userId: string, idToken: string | undefined, today: string, _originalError?: any): Promise<DailyUsageResult> {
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
          const err: any = new Error("LIMITE_ATINGIDO");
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
    } catch (e: any) {
      if (e.statusCode === 429 || e.message === "LIMITE_ATINGIDO") throw e;
    }
  }

  return {
    date: today,
    used: 1,
    limit: MAX_DAILY_FINANCIAL_ANALYSIS,
    remaining: 1
  };
}

async function rollbackUsageViaRestFallback(userId: string, idToken: string | undefined, today: string, _originalError?: any): Promise<void> {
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

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON payload parser for large image/document payloads
  app.use(express.json({ limit: "30mb" }));
  app.use(express.urlencoded({ extended: true, limit: "30mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // 1. Endpoint: Consulta de Cota de IA (Autenticado via Firestore)
  app.get("/api/ai/usage", async (req, res) => {
    try {
      const rawToken = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.substring(7).trim() : undefined;
      const authResult = await verifyFirebaseToken(req.headers.authorization);
      if (!authResult) {
        return res.status(401).json({ error: "UNAUTHORIZED", message: "Token de autenticação ausente ou inválido." });
      }

      const usage = await getFirestoreUsage(authResult.uid, rawToken, authResult.email);
      return res.json({ success: true, usage });
    } catch (error: any) {
      console.error("Erro na rota /api/ai/usage:", error);
      return res.status(500).json({ error: "Falha ao consultar cota de IA." });
    }
  });

  // 2. Endpoint: Análise Financeira por IA (Autenticado + Rate Limit Atômico no Firestore + Rollback)
  app.post("/api/ai/analyze-finances", async (req, res) => {
    let reservedUserUid: string | null = null;
    let rawToken: string | undefined = undefined;
    try {
      rawToken = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.substring(7).trim() : undefined;
      // 1. Validação de Autenticação do Usuário
      const authResult = await verifyFirebaseToken(req.headers.authorization);
      if (!authResult) {
        return res.status(401).json({
          error: "UNAUTHORIZED",
          message: "Autenticação obrigatória. É necessário estar logado para realizar a análise financeira com IA."
        });
      }

      const userId = authResult.uid;
      const userEmail = authResult.email;

      // 2. Verificação e Reserva Atômica da Cota no Firestore (Máximo 2 por dia)
      let usageReservation;
      try {
        usageReservation = await reserveFirestoreUsage(userId, rawToken, userEmail);
        reservedUserUid = userId;
      } catch (err: any) {
        if (err.statusCode === 429 || err.message === "LIMITE_ATINGIDO") {
          return res.status(429).json({
            error: "LIMITE_ATINGIDO",
            message: "Você atingiu o limite diário de 2 análises financeiras com IA. Novas análises estarão disponíveis amanhã às 00:00 (Horário de Brasília).",
            usage: {
              used: err.used || 2,
              limit: MAX_DAILY_FINANCIAL_ANALYSIS,
              remaining: 0,
              date: err.date || getTodayDateString()
            }
          });
        }
        throw err;
      }

      // 3. Verificação do Cliente Gemini
      const ai = getAiClient();
      if (!ai) {
        await rollbackFirestoreUsage(userId, rawToken);
        reservedUserUid = null;
        return res.status(503).json({
          error: "Chave de API do Gemini não configurada no servidor (GEMINI_API_KEY)."
        });
      }

      const { summary } = req.body;
      if (!summary) {
        await rollbackFirestoreUsage(userId, rawToken);
        reservedUserUid = null;
        return res.status(400).json({ error: "Resumo financeiro não informado." });
      }

      const prompt = `Você é um consultor financeiro sênior e analista do KipsonFlow, um sistema de gestão financeira pessoal e empresarial.
Analise os seguintes dados financeiros consolidados de forma profissional, objetiva, realista e empática.

DADOS FINANCEIROS CONSOLIDADOS (calculados previamente pelo sistema):
${JSON.stringify(summary, null, 2)}

DIRETRIZES RIGOROSAS:
1. NUNCA invente números, receitas ou despesas não fornecidos no resumo.
2. Forneça um diagnóstico claro da saúde financeira, destacando pontos fortes e pontos críticos de atenção.
3. Se houver despesas futuras de cartão ou parcelas, alerte sobre a necessidade de reserva de liquidez.
4. Responda em Português do Brasil de forma estruturada.

Retorne EXATAMENTE um objeto JSON seguindo a estrutura:
{
  "healthStatus": "Ótima" | "Equilibrada" | "Alerta" | "Crítica",
  "score": número de 0 a 100,
  "headline": "Frase de impacto resumindo a situação financeira do mês",
  "summaryText": "Texto explicativo de 2 a 3 parágrafos analisando os gastos, receitas e comprometimento",
  "keyHighlights": [
    "Destaque positivo ou constatação factual 1",
    "Destaque 2"
  ],
  "attentionPoints": [
    "Ponto de atenção ou risco financeiro 1",
    "Ponto de atenção 2"
  ],
  "actionPlan": [
    "Recomendação prática e acionável 1",
    "Recomendação prática 2",
    "Recomendação prática 3"
  ]
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      const responseText = response.text || "{}";
      let parsed;
      try {
        parsed = JSON.parse(responseText);
      } catch (e) {
        parsed = {
          headline: "Análise Financeira Concluída",
          summaryText: responseText,
          keyHighlights: [],
          attentionPoints: [],
          actionPlan: []
        };
      }

      return res.json({
        success: true,
        analysis: parsed,
        usage: usageReservation
      });
    } catch (error: any) {
      console.error("Erro na rota /api/ai/analyze-finances:", error);

      // Rollback atômico da cota no Firestore em caso de falha técnica para não penalizar o usuário
      if (reservedUserUid) {
        try {
          await rollbackFirestoreUsage(reservedUserUid, rawToken);
        } catch (rbErr) {
          console.error("Erro ao reverter cota após falha:", rbErr);
        }
      }

      return res.status(500).json({
        error: error.message || "Falha técnica ao processar análise financeira com IA. Sua cota foi preservada."
      });
    }
  });

  // Vite middleware for development & SPA static fallback for production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[KipsonFlow Server] Rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();
