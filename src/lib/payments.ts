import { auth } from "./firebase";

export interface PaymentInitialization {
  reference: string;
  planId: string;
  amountKobo: number;
  currency: "NGN";
  access_code: string;
  authorization_url: string;
}

export interface PaymentRecoveryResult {
  reference: string;
  status: "success" | "already_processed" | "pending" | "failed";
  errorCode?: string;
}

interface PaymentRecoveryResponse {
  results: PaymentRecoveryResult[];
}

interface PaymentApiErrorPayload {
  error?: unknown;
  errorCode?: unknown;
}

function getBackendApiBaseUrl(): string {
  const defaultBaseUrl = import.meta.env.DEV
    ? "http://localhost:5000"
    : "https://absucbthub.onrender.com";

  return (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    defaultBaseUrl
  ).replace(/\/$/, "");
}

async function requestPaymentApi<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again to continue.");

  const idToken = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${idToken}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Error("Couldn't reach the payment server. Check your connection and try again.");
  }

  let payload: PaymentApiErrorPayload & Record<string, unknown>;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The payment server returned an invalid response. Please try again.");
  }

  if (!response.ok) {
    throw new Error(
      typeof payload.error === "string"
        ? payload.error
        : `The payment request failed (${response.status}).`,
    );
  }

  return payload as T;
}

export function initializePayment(planId: string): Promise<PaymentInitialization> {
  return requestPaymentApi<PaymentInitialization>("/api/payments/initialize", {
    method: "POST",
    body: JSON.stringify({ planId }),
  });
}

export async function verifyPayment(reference: string): Promise<PaymentRecoveryResult> {
  return requestPaymentApi<PaymentRecoveryResult>(
    `/api/payments/verify/${encodeURIComponent(reference)}`,
  );
}

export function recoverPayments(reference?: string): Promise<PaymentRecoveryResponse> {
  return requestPaymentApi<PaymentRecoveryResponse>("/api/payments/recover", {
    method: "POST",
    body: JSON.stringify(reference ? { reference } : {}),
  });
}
