import { verifyFirebaseToken } from "./utils/firebaseAuth.js";
import { getFirestoreUsage } from "./utils/firestoreRateLimiter.js";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  const authHeader = event.headers?.authorization || event.headers?.Authorization;
  const rawToken = authHeader && typeof authHeader === "string" && authHeader.startsWith("Bearer ")
    ? authHeader.substring(7).trim()
    : undefined;

  const authUser = await verifyFirebaseToken(authHeader);

  if (!authUser) {
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "UNAUTHORIZED", message: "Token de autenticação ausente ou inválido." })
    };
  }

  const usage = await getFirestoreUsage(authUser.uid, rawToken, authUser.email);

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      success: true,
      usage
    })
  };
}

