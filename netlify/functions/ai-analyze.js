import { GoogleGenAI } from "@google/genai";
import { verifyFirebaseToken } from "./utils/firebaseAuth.js";
import {
  reserveFirestoreUsage,
  rollbackFirestoreUsage,
  getTodayDateString,
  MAX_DAILY_FINANCIAL_ANALYSIS
} from "./utils/firestoreRateLimiter.js";

export async function handler(event) {
  try {
    if (event.httpMethod !== "POST") {
      return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
    }

  // 1. Validação de Autenticação
  const authHeader = event.headers?.authorization || event.headers?.Authorization;
  const rawToken = authHeader && typeof authHeader === "string" && authHeader.startsWith("Bearer ")
    ? authHeader.substring(7).trim()
    : undefined;

  const authUser = await verifyFirebaseToken(authHeader);

  if (!authUser) {
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "UNAUTHORIZED",
        message: "Autenticação obrigatória. Faça login para usar a análise financeira com IA."
      })
    };
  }

  const userId = authUser.uid;
  const userEmail = authUser.email;
  let usageReservation = null;

  // 2. Reserva de Cota no Firestore via Transação Atômica
  try {
    usageReservation = await reserveFirestoreUsage(userId, rawToken, userEmail);
  } catch (rateErr) {
    if (rateErr.statusCode === 429 || rateErr.message === "LIMITE_ATINGIDO") {
      return {
        statusCode: 429,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "LIMITE_ATINGIDO",
          message: "Limite diário de 2 análises financeiras atingido. Renovação diária às 00:00 (Brasília).",
          usage: {
            used: rateErr.used || 2,
            limit: MAX_DAILY_FINANCIAL_ANALYSIS,
            remaining: 0,
            date: rateErr.date || getTodayDateString()
          }
        })
      };
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    await rollbackFirestoreUsage(userId, rawToken);
    return {
      statusCode: 503,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Chave de API do Gemini não configurada (GEMINI_API_KEY)." })
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const { summary } = JSON.parse(event.body || "{}");

    if (!summary) {
      await rollbackFirestoreUsage(userId, rawToken);
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Resumo financeiro não informado." })
      };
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
  "score": 0 a 100,
  "headline": "Frase de impacto resumindo a situação financeira do mês",
  "summaryText": "Texto explicativo de 2 a 3 parágrafos analisando os gastos, receitas e comprometimento",
  "keyHighlights": ["Destaque 1", "Destaque 2"],
  "attentionPoints": ["Ponto 1", "Ponto 2"],
  "actionPlan": ["Recomendação 1", "Recomendação 2", "Recomendação 3"]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const responseText = response.text || "{}";
    let parsed = JSON.parse(responseText);

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ success: true, analysis: parsed, usage: usageReservation })
    };
  } catch (error) {
    if (usageReservation && usageReservation.limit !== "Ilimitado") {
      // Tenta rollback apenas se a reserva foi feita para um usuário comum
      const authHeader = event.headers?.authorization || event.headers?.Authorization;
      const rawToken = authHeader ? authHeader.substring(7).trim() : undefined;
      const authUser = await verifyFirebaseToken(authHeader).catch(() => null);
      if (authUser) {
        await rollbackFirestoreUsage(authUser.uid, rawToken).catch(() => {});
      }
    }
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: error.message || "Falha técnica ao processar análise financeira.", stack: error.stack })
    };
  }
}

