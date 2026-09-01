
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
      throw rateErr;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      if (usageReservation && usageReservation.limit !== "Ilimitado") {
        await rollbackFirestoreUsage(userId, rawToken).catch(() => {});
      }
      return {
        statusCode: 503,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Chave de API do Gemini não configurada (GEMINI_API_KEY)." })
      };
    }

    // Processamento da IA
    const { summary } = JSON.parse(event.body || "{}");

    if (!summary) {
      if (usageReservation && usageReservation.limit !== "Ilimitado") {
        await rollbackFirestoreUsage(userId, rawToken).catch(() => {});
      }
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Resumo financeiro não informado." })
      }
    }

    // Se o summary for vazio (sem movimentações), retorna erro amigável para evitar timeout/alucinação da IA
    if (summary.totalIncome === 0 && summary.totalExpenses === 0) {
      if (usageReservation && usageReservation.limit !== "Ilimitado") {
        await rollbackFirestoreUsage(userId, rawToken).catch(() => {});
      }
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Sua conta ainda não possui receitas ou despesas cadastradas para análise. Adicione alguns lançamentos primeiro!" })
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

Retorne EXATAMENTE um objeto JSON com essas chaves e seus respectivos tipos, sem nenhum texto adicional.`;

    // Chamada nativa via fetch (REST API) para evitar problemas de dependência (esbuild) no Netlify
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`;
    
    const response = await fetch(geminiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              healthStatus: { type: "STRING", description: "Deve ser exatamente: 'Ótima', 'Equilibrada', 'Alerta', ou 'Crítica'" },
              score: { type: "INTEGER", description: "Nota de 0 a 100" },
              headline: { type: "STRING", description: "Frase curta de impacto" },
              summaryText: { type: "STRING", description: "1 parágrafo EXTREMAMENTE CURTO e direto analisando a situação." },
              keyHighlights: { type: "ARRAY", items: { type: "STRING" }, description: "Lista de destaques positivos" },
              attentionPoints: { type: "ARRAY", items: { type: "STRING" }, description: "Lista de alertas ou pontos fracos" },
              actionPlan: { type: "ARRAY", items: { type: "STRING" }, description: "Ações sugeridas" }
            },
            required: ["healthStatus", "score", "headline", "summaryText", "keyHighlights", "attentionPoints", "actionPlan"]
          },
          maxOutputTokens: 2048,
          temperature: 0.4
        },
        safetySettings: [
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
        ]
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(`Erro na API do Gemini: ${response.status} - ${JSON.stringify(errData)}`);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    const responseText = candidate?.content?.parts?.[0]?.text || "{}";
    const finishReason = candidate?.finishReason || "UNKNOWN";
    
    // Extração robusta: encontra o primeiro '{' e o último '}'
    const firstBrace = responseText.indexOf('{');
    const lastBrace = responseText.lastIndexOf('}');
    
    let cleanText = "{}";
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace >= firstBrace) {
      cleanText = responseText.substring(firstBrace, lastBrace + 1);
    } else {
      throw new Error(`[Corte: ${finishReason}] A IA retornou um formato inválido: ${responseText}`);
    }

    let parsed = JSON.parse(cleanText);

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ success: true, analysis: parsed, usage: usageReservation })
    };

  } catch (error) {
    console.error("Erro fatal no ai-analyze:", error);
    const authHeader = event.headers?.authorization || event.headers?.Authorization;
    const rawToken = authHeader ? authHeader.substring(7).trim() : undefined;
    
    try {
      const authUser = await verifyFirebaseToken(authHeader).catch(() => null);
      if (authUser && usageReservation && usageReservation.limit !== "Ilimitado") {
        await rollbackFirestoreUsage(authUser.uid, rawToken).catch(() => {});
      }
    } catch (e) { /* Ignora */ }

    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        error: error.message || "Falha técnica ao processar análise financeira.", 
        stack: error.stack 
      })
    };
  }
}
