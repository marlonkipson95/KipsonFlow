# ESPECIFICAÇÃO DO MOTOR DE INTELIGÊNCIA ARTIFICIAL FINANCEIRA — KIPSONFLOW

> **Versão:** 2.0.0  
> **Modelo Oficial:** Google Gemini 3.6 Flash (`gemini-3.6-flash`)  
> **SDK:** `@google/genai` (v2.4+)  
> **Última Revisão:** 2026-08-30

---

## 1. OBJETIVO E DIRETRIZES DE DESIGN

O subsistema de **IA Financeira** do KipsonFlow foi projetado para atuar como um consultor financeiro autônomo de alto nível (*Certified Financial Planner*), fornecendo diagnósticos precisos, planos de ação táticos e alertas preditivos de liquidez.

### Princípios Chave:
1. **Zero Desperdício de Tokens:** O modelo LLM nunca é usado para operações matemáticas simples que o JavaScript calcula de forma determinística com custo zero.
2. **Saída 100% Estruturada (Strict JSON):** Respostas em JSON rígido para integração visual imediata com componentes ricos da interface.
3. **Privacidade Reforçada:** Não são enviados dados sensíveis como CPF, números de cartão de crédito ou dados bancários completos. Apenas resumos e agregações financeiras anônimas.

---

## 2. PIPELINE DE PRÉ-PROCESSAMENTO MATEMÁTICO (ECONOMIA DE TOKENS)

Antes de realizar a chamada à API do Gemini, o serviço de cliente (`src/services/aiFinanceService.js`) sintetiza a base inteira em um payload ultra-compacto:

```mermaid
graph TD
    RawData[Centenas de Despesas, Faturas e Transações] --> MathEngine[Motor Matemático Local (JavaScript)]
    MathEngine --> SummaryPayload[Payload Sintético (~400 tokens)]
    SummaryPayload --> GeminiAPI[Google Gemini 3.6 Flash]
    GeminiAPI --> StructuredJSON[Diagnóstico JSON Estruturado]
    StructuredJSON --> UI[Renderização nos Cards de Diagnóstico]
```

### Estrutura do Payload Enviado ao Modelo:
- **Resumo do Mês Corrente:** Receitas totais, Despesas totais, Despesas fixas vs variáveis, Resultado líquido e Taxa de comprometimento da renda.
- **Projeção Futura (3 a 6 meses):** Tendência de saldo acumulado e meses com saldo projetado negativo.
- **Top 5 Categorias de Maior Gasto:** Nome da categoria, valor nominal e percentual sobre o total.
- **Cartões de Crédito:** Limite total, limite utilizado, faturas abertas e vencidas.
- **Gastos com Terceiros:** Valor total despendido para outras pessoas e saldo pendente de reembolso.
- **Liquidez:** Saldo total disponível em contas e carteira.

---

## 3. PROMPT DE SISTEMA E ENGENHARIA DE INSTRUÇÕES

### 3.1. System Instruction Oficial
```text
Você é o Assistente Financeiro Inteligente do KipsonFlow, especialista em finanças pessoais e empresariais.
Sua missão é analisar os indicadores agregados pré-calculados do usuário e gerar um diagnóstico executivo preciso, motivador e acionável.

Diretrizes obrigatórias:
1. Analise o comprometimento da renda (ideal < 60%, atenção 60-80%, crítico > 80%).
2. Avalie o uso de limites de cartões e alerte sobre riscos de endividamento rotativo.
3. Avalie a liquidez em relação aos compromissos futuros.
4. Identifique o impacto de gastos com terceiros e reembolsos pendentes.
5. Retorne ESTRITAMENTE um objeto JSON válido conforme o schema solicitado.
```

### 3.2. Schema JSON de Resposta (`responseSchema`)
```typescript
interface FinancialAIDiagnosis {
  scoreSaude: number;             // Pontuação de 0 a 100
  classificacao: "Excelente" | "Saudável" | "Atenção" | "Crítico";
  resumoExecutivo: string;        // Parecer em 2 a 3 frases
  pontosFortes: string[];         // 2 a 3 pontos positivos identificados
  pontosAtencao: string[];        // 2 a 3 pontos de vulnerabilidade
  planoAcao: {                    // Plano tático de 3 etapas
    curtoPrazo: string;           // Próximos 7 dias
    medioPrazo: string;           // Próximos 30 dias
    longoPrazo: string;           // Próximos 90 dias
  };
  analiseCartao: string;          // Parecer sobre a utilização de crédito
  analiseLiquidez: string;        // Parecer sobre reserva de emergência e caixa
  dicaExclusiva: string;          // Conselho prático e personalizado
}
```

---

## 4. CONTROLE DE QUOTAS E RATE LIMITING

### 4.1. Limites Diários
- **Análise Financeira Completa:** Máximo de **2 análises por dia por usuário**.
- **Reset do Contador:** Meia-noite (00:00:00) do fuso horário local do usuário.

### 4.2. Fluxo Atômico de Autorização
1. O cliente requisita `POST /api/ai/analyze-finances` com o ID Token no cabeçalho.
2. O servidor valida o token e executa `runTransaction` no documento `/users/{userId}/ai_usage/daily`.
3. Se `financialAnalysisCount < 2`:
   - Incrementa o contador para `financialAnalysisCount + 1`.
   - Executa a inferência com `gemini-3.6-flash`.
   - Retorna o diagnóstico ao cliente.
4. Se `financialAnalysisCount >= 2`:
   - Rejeita com `HTTP 429 Too Many Requests` e mensagem explicativa.
5. Se o Gemini falhar por indisponibilidade:
   - O servidor estorna o contador (`rollbackFirestoreUsage`) para não descontar a cota do usuário.

---

## 5. EXPERIÊNCIA DE USUÁRIO E INTERFACE DO DIAGNÓSTICO (`src/ui/aiFinanceModal.js`)

A modal de IA apresenta:
1. **Badges de Status & Quota Diária:** Exibição clara de "X de 2 análises disponíveis hoje".
2. **Medidor de Score Visual (0 a 100):** Com cores dinâmicas (Verde esmeralda para $\ge 75$, Âmbar para $50-74$, Vermelho para $< 50$).
3. **Cards de Pontos Fortes e Pontos de Atenção:** Ícones modernos de aprovação e alerta.
4. **Plano de Ação Cronológico (7, 30 e 90 dias):** Roteiro estruturado para implementação imediata.
5. **Histórico e Cache Local:** O último diagnóstico gerado é cacheado localmente para que o usuário possa consultar suas recomendações sem consumir novas cotas diárias desnecessariamente.
