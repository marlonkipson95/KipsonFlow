// src/services/aiUsageService.js
// Gerenciamento e controle de exibição de limites de uso de IA (autoridade no backend)

import { getFirebaseAuth, getFirebaseDb } from "./firebase.js";
import { doc, getDoc } from "firebase/firestore";

export const AI_LIMITS = {
  financialAnalysisPerDay: 2
};

class AiUsageService {
  constructor() {
    this.memoryUsage = {
      date: this.getTodayDateString(),
      financialAnalysis: 0
    };
    this.listeners = new Set();
  }

  getTodayDateString() {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());
    } catch {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const day = String(now.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    }
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (err) {
        console.error("Erro no listener de AI Usage:", err);
      }
    }
  }

  getCurrentUserId() {
    const auth = getFirebaseAuth();
    return auth?.currentUser?.uid || "anonymous";
  }

  async getUsage() {
    const today = this.getTodayDateString();
    const userId = this.getCurrentUserId();
    const auth = getFirebaseAuth();
    const db = getFirebaseDb();

    // Se o dia mudou, reseta o estado local
    if (this.memoryUsage.date !== today) {
      this.memoryUsage = { date: today, financialAnalysis: 0 };
    }

    if (!auth?.currentUser || !db) {
      return { ...this.memoryUsage };
    }

    // 1. Tenta consultar cota atualizada do endpoint autenticado do backend
    try {
      const idToken = await auth.currentUser.getIdToken(false);
      const res = await fetch("/api/ai/usage", {
        headers: {
          Authorization: `Bearer ${idToken}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.usage) {
          this.memoryUsage = {
            date: data.usage.date || today,
            financialAnalysis: Number(data.usage.used ?? 0)
          };
          return { ...this.memoryUsage };
        }
      }
    } catch {
      // Falha de rede para o endpoint: prossegue para leitura do Firestore
    }

    // 2. Consulta Firestore (Leitura permitida pelas security rules)
    try {
      const usageRef = doc(db, "users", userId, "ai_usage", "daily");
      const snap = await getDoc(usageRef);

      if (snap.exists()) {
        const data = snap.data();
        if (data.date === today) {
          this.memoryUsage = {
            date: today,
            financialAnalysis: Math.max(this.memoryUsage.financialAnalysis, Number(data.financialAnalysis || 0))
          };
          return { ...this.memoryUsage };
        }
      }
    } catch {
      // Uso de cache local em caso de erro transitório de rede
    }

    return { ...this.memoryUsage };
  }

  setUsageFromServer(serverUsage) {
    if (!serverUsage) return;
    const today = this.getTodayDateString();
    this.memoryUsage = {
      date: serverUsage.date || today,
      financialAnalysis: Number(serverUsage.used ?? serverUsage.financialAnalysis ?? this.memoryUsage.financialAnalysis)
    };
    this.notify();
  }

  async canUseFinancialAnalysis() {
    const usage = await this.getUsage();
    return usage.financialAnalysis < AI_LIMITS.financialAnalysisPerDay;
  }

  getRemainingStatus(usage) {
    const analysisRemaining = Math.max(0, AI_LIMITS.financialAnalysisPerDay - (usage.financialAnalysis || 0));

    return {
      analysisLimit: AI_LIMITS.financialAnalysisPerDay,
      analysisUsed: usage.financialAnalysis || 0,
      analysisRemaining,
      analysisCanUse: analysisRemaining > 0,
      analysisBadgeText: analysisRemaining > 0 ? `✨ Análises com IA: ${analysisRemaining}/${AI_LIMITS.financialAnalysisPerDay} disponíveis` : `🔒 Limite diário atingido (0/${AI_LIMITS.financialAnalysisPerDay})`
    };
  }
}

export const aiUsageService = new AiUsageService();



