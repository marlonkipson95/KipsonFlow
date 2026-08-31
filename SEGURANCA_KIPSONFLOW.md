# DIRETRIZES DE SEGURANÇA E PROTEÇÃO DE DADOS — KIPSONFLOW

> **Versão:** 2.0.0  
> **Status:** APROVADO E VIGENTE  
> **Última Revisão:** 2026-08-30

---

## 1. CAMADAS DE DEFESA EM PROFUNDIDADE

O **KipsonFlow** adota o modelo de Segurança em Profundidade (*Defense in Depth*), estruturado em 5 barreiras intransponíveis:

```mermaid
graph TD
    Client[1. Sanitização & Validação no Cliente (HTML Escaping, Tipagem)] --> Transport[2. Criptografia em Trânsito (HTTPS / TLS 1.3)]
    Transport --> AuthLayer[3. Autenticação & Token JWT (Firebase Auth / Admin SDK)]
    AuthLayer --> Rules[4. Regras de Segurança no Banco (Cloud Firestore Security Rules)]
    Rules --> AtomicTransactions[5. Atomicidade & Rate Limiting Backend (Transactions & Service Account)]
```

---

## 2. AUTENTICAÇÃO E GESTÃO DE SESSÃO

### 2.1. Provedores Criptograficamente Seguros
- A autenticação primária é delegada ao **Firebase Authentication**, eliminando armazenamento local de senhas em texto puro ou hashes vulneráveis.
- O fluxo de login com Google OAuth utiliza pop-ups seguros com validação de origem (*Origin Validation*) e prevenção de CSRF (*Cross-Site Request Forgery*).

### 2.2. Prevenção de Manipulação de UID
- O identificador de usuário (`userId` / `UID`) **nunca é aceito cegamente a partir do corpo (body) de requisições HTTP**.
- Em chamadas à API de IA (`/api/ai/*`), o cliente deve enviar o cabeçalho:
  ```http
  Authorization: Bearer <FIREBASE_ID_TOKEN>
  ```
- O backend extrai o UID autenticado exclusivamente através da verificação criptográfica do token JWT:
  ```typescript
  const decodedToken = await admin.auth().verifyIdToken(idToken);
  const userId = decodedToken.uid; // UID autêntico e inviolável
  ```

---

## 3. ISOLAMENTO MULTI-TENANT NO CLOUD FIRESTORE

### 3.1. Estrutura Canônica de Caminhos
Nenhum dado é gravado em coleções globais abertas. Todas as entidades pertencem exclusivamente ao espaço de nomes do usuário proprietário:

$$\text{Caminho Seguro} \longrightarrow \text{/users/}\{userId\}/\text{\{collectionName\}}/\text{\{docId\}}$$

### 3.2. Regras de Segurança Oficiais (`firestore.rules`)
```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    
    // 1. Compatibilidade com estrutura legada /dados/{userId}
    match /dados/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;

      match /{allSubcollections=**} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }

    // 2. Estrutura oficial de produção /users/{userId}
    match /users/{userId} {
      // O usuário só acessa seu próprio documento raiz
      allow read, write: if request.auth != null && request.auth.uid == userId;

      // SUBCOLEÇÃO CRÍTICA ai_usage: LEITURA PERMITIDA, ESCRITA BLOQUEADA
      // Garante que o cliente NÃO possa resetar ou burlar o contador de IA
      match /ai_usage/{docId} {
        allow read: if request.auth != null && request.auth.uid == userId;
        allow write: if false;
      }

      // Demais subcoleções operacionais (expenses, cards, banks, etc.)
      match /{subCol}/{docId} {
        allow read: if request.auth != null && request.auth.uid == userId;
        allow write: if request.auth != null && request.auth.uid == userId && subCol != 'ai_usage';

        match /{nestedSubCol}/{nestedDocId} {
          allow read: if request.auth != null && request.auth.uid == userId;
          allow write: if request.auth != null && request.auth.uid == userId && subCol != 'ai_usage';
        }
      }
    }

    // 3. Fallback de segurança: qualquer caminho não especificado é rejeitado
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

---

## 4. PROTEÇÃO DO CONSUMO DE IA E TRANSAÇÕES ATÔMICAS

### 4.1. Bloqueio de Escrita no Cliente (`allow write: if false`)
Como demonstrado na regra de segurança acima, qualquer tentativa de um usuário forjar uma requisição REST ou via SDK Web para sobrescrever `/users/{userId}/ai_usage/daily` resultará em erro imediato `PERMISSION_DENIED (HTTP 403)`.

### 4.2. Transação Atômica no Servidor (`runTransaction`)
O incremento e validação do limite diário ocorrem em uma transação atômica executada com permissões de Administrador (`firebase-admin`):

```typescript
await db.runTransaction(async (transaction) => {
  const usageDoc = await transaction.get(usageRef);
  const data = usageDoc.data() || {};
  const currentCount = (data.date === today) ? (data.financialAnalysisCount || 0) : 0;

  if (currentCount >= MAX_DAILY_FINANCIAL_ANALYSIS) {
    throw new Error("RATE_LIMIT_EXCEEDED");
  }

  transaction.set(usageRef, {
    date: today,
    financialAnalysisCount: currentCount + 1,
    maxFinancialAnalysis: MAX_DAILY_FINANCIAL_ANALYSIS,
    lastUpdated: new Date().toISOString()
  }, { merge: true });
});
```

### 4.3. Rollback de Falha
Caso o modelo Gemini falhe durante a inferência (ex: indisponibilidade do Google), o backend executa o estorno do contador atômico, impedindo que o usuário perca sua cota diária por instabilidades de terceiros.

---

## 5. SANITIZAÇÃO DE ENTRADAS E MITIGAÇÃO DE XSS

1. **Escape de Caracteres Especiais:** Todas as variáveis de texto inseridas no DOM via *Template Literals* são encapsuladas pela função de segurança `escapeHtml()`:
   ```javascript
   export function escapeHtml(str) {
     if (typeof str !== "string") return str ?? "";
     return str
       .replace(/&/g, "&amp;")
       .replace(/</g, "&lt;")
       .replace(/>/g, "&gt;")
       .replace(/"/g, "&quot;")
       .replace(/'/g, "&#039;");
   }
   ```
2. **Prevenção de Injeção em Exportação CSV:** Fórmulas maliciosas do Excel iniciadas com `=`, `+`, `-`, ou `@` são devidamente envolvidas em aspas com delimitadores rígidos e codificação UTF-8 BOM (`\uFEFF`).

---

## 6. MODO DEMO: ISOLAMENTO TOTAL E ZERO ESCREVIVÊNCIA

- O Modo Demonstração (`isDemoActive()`) intercepta todas as chamadas de banco de dados no frontend.
- Nenhum token Firebase é gerado para o usuário demo e nenhuma chamada de rede é disparada para o Firestore de produção, eliminando qualquer risco de poluição de dados reais.
