import { useState, useEffect, useCallback, useRef } from "react";
import type { Product } from "@shared/catalog";

export type DemoOrder = {
  id: string;
  items: { productId: string; quantity: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  customer: { email: string; name: string };
  shipping: Record<string, string>;
  paymentStatus: "pending" | "processing" | "succeeded" | "failed";
  orderStatus: "pending" | "confirmed" | "cancelled";
  createdAt: string;
  paymentId?: string;
  requestId?: string;
};

export type PaymentResult = {
  success: boolean;
  order: DemoOrder;
  requestId: string;
  paymentIntent?: {
    id: string;
    status: string;
  };
};

const API_BASE = "http://127.0.0.1:8001";

export function sanitizeUserFacingError(rawMessage?: unknown): string {
  if (!rawMessage) {
    return "We couldn't complete your payment. Please try again.";
  }

  let str = "";
  if (typeof rawMessage === "object" && rawMessage !== null) {
    const obj = rawMessage as Record<string, any>;
    str = String(obj.message || obj.detail || obj.error || "");
  } else {
    str = String(rawMessage);
  }

  // Check if string exposes backend details, python exceptions, key errors, or stack traces
  const hasInternalLeak =
    str.includes("KeyError") ||
    str.includes("'payment'") ||
    str.includes("Traceback") ||
    str.includes("File \"") ||
    str.includes("line ") ||
    str.includes("Exception") ||
    str.includes("TypeError") ||
    str.includes("ReferenceError") ||
    str.includes("Internal Server Error") ||
    str.includes("500") ||
    str.includes("[object Object]");

  if (hasInternalLeak || !str.trim()) {
    return "We couldn't complete your payment. Please try again.";
  }

  return str;
}

export interface SafeApiError extends Error {
  status?: number;
  code?: string;
  requestId?: string;
  userFacingMessage: string;
}

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${url}`, {
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...options?.headers,
      },
      ...options,
    });
  } catch (networkError) {
    console.error("[ByteCart] Network or connection error:", networkError);
    const safeError = new Error("We couldn't reach the payment server. Please check your connection and try again.") as SafeApiError;
    safeError.userFacingMessage = "We couldn't complete your payment. Please try again.";
    safeError.code = "NETWORK_ERROR";
    throw safeError;
  }

  if (!response.ok) {
    let parsedJson: any = null;
    try {
      parsedJson = await response.json();
    } catch {
      // Non-JSON or malformed error response body
    }

    let candidateMessage = "We couldn't complete your payment. Please try again.";
    let code: string | undefined = undefined;
    let requestId: string | undefined = undefined;

    if (parsedJson) {
      requestId = parsedJson.requestId;
      if (typeof parsedJson.error === "object" && parsedJson.error !== null) {
        code = parsedJson.error.code;
        candidateMessage = parsedJson.error.message || candidateMessage;
      } else if (typeof parsedJson.error === "string") {
        candidateMessage = parsedJson.error;
      } else if (typeof parsedJson.detail === "string") {
        candidateMessage = parsedJson.detail;
      }
    }

    const safeMessage = sanitizeUserFacingError(candidateMessage);
    const apiError = new Error(safeMessage) as SafeApiError;
    apiError.status = response.status;
    apiError.code = code;
    apiError.requestId = requestId;
    apiError.userFacingMessage = safeMessage;

    throw apiError;
  }

  try {
    return (await response.json()) as T;
  } catch (parseError) {
    console.error("[ByteCart] Failed to parse JSON response:", parseError);
    const safeError = new Error("Invalid response received from server. Please try again.") as SafeApiError;
    safeError.userFacingMessage = "We couldn't complete your payment. Please try again.";
    throw safeError;
  }
}

function useQuery<T>(queryKey: string, queryFn: () => Promise<T>, options?: { enabled?: boolean }) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [isLoading, setIsLoading] = useState<boolean>(options?.enabled ?? true);
  const [error, setError] = useState<Error | null>(null);
  const isEnabled = options?.enabled ?? true;

  const refetch = useCallback(async () => {
    if (!isEnabled) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const result = await queryFn();
      setData(result);
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      const safeError = new Error(sanitizeUserFacingError(rawMessage));
      setError(safeError);
    } finally {
      setIsLoading(false);
    }
  }, [isEnabled, queryKey]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, isLoading, error, refetch };
}

function useMutation<TInput, TOutput>(mutationFn: (input: TInput) => Promise<TOutput>) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<TOutput | undefined>(undefined);
  const mutationFnRef = useRef(mutationFn);
  mutationFnRef.current = mutationFn;

  const mutate = useCallback(
    (
      input: TInput,
      callbacks?: {
        onSuccess?: (data: TOutput) => void;
        onError?: (error: Error) => void;
      }
    ) => {
      setIsLoading(true);
      setError(null);
      mutationFnRef
        .current(input)
        .then((result) => {
          setData(result);
          setIsLoading(false);
          callbacks?.onSuccess?.(result);
        })
        .catch((err) => {
          const rawMessage = err instanceof Error ? err.message : String(err);
          const safeMessage = sanitizeUserFacingError(rawMessage);
          const safeError = (err instanceof Error ? err : new Error(safeMessage)) as SafeApiError;
          safeError.message = safeMessage;
          safeError.userFacingMessage = safeMessage;

          setError(safeError);
          setIsLoading(false);
          callbacks?.onError?.(safeError);

          // Dispatch unhandled event for BugReplay SDK to capture without throwing uncaught runtime exception
          try {
            const rejected = Promise.reject(safeError);
            rejected.catch(() => {});
            window.dispatchEvent(
              new PromiseRejectionEvent("unhandledrejection", {
                promise: rejected,
                reason: safeError,
              })
            );
          } catch {
            // Ignore dispatch errors if unsupported
          }
        });
    },
    []
  );

  return { mutate, isLoading, isPending: isLoading, error, data };
}

export const trpc = {
  store: {
    products: {
      useQuery: () =>
        useQuery<Product[]>("products", () => apiRequest<Product[]>("/api/products")),
    },
    product: {
      useQuery: ({ id }: { id: string }) =>
        useQuery<Product | undefined>(`product-${id}`, () =>
          id ? apiRequest<Product>(`/api/products/${id}`) : Promise.resolve(undefined)
        ),
    },
    addToCart: {
      useMutation: () =>
        useMutation<{ productId: string; quantity: number }, { success: boolean; productId: string; quantity: number }>((input) =>
          apiRequest<{ success: boolean; productId: string; quantity: number }>("/api/cart", {
            method: "POST",
            body: JSON.stringify(input),
          })
        ),
    },
    checkout: {
      useMutation: () =>
        useMutation<
          {
            items: { productId: string; quantity: number }[];
            coupon?: string;
            customer: { email: string; name: string };
            shipping: { address: string; city: string; state: string; postalCode: string; country: string };
          },
          DemoOrder
        >((input) =>
          apiRequest<DemoOrder>("/api/checkout", {
            method: "POST",
            body: JSON.stringify(input),
          })
        ),
    },
    payment: {
      useMutation: () =>
        useMutation<{ orderId: string; cardLast4: string; reproduceBug?: boolean }, PaymentResult>((input) =>
          apiRequest<PaymentResult>("/api/payment", {
            method: "POST",
            body: JSON.stringify(input),
          })
        ),
    },
    order: {
      useQuery: ({ id }: { id: string }, options?: { enabled?: boolean }) =>
        useQuery<DemoOrder | undefined>(
          `order-${id}`,
          () => (id && id !== "missing" ? apiRequest<DemoOrder>(`/api/orders/${id}`) : Promise.resolve(undefined)),
          options
        ),
    },
    reset: {
      useMutation: () =>
        useMutation<void, { success: boolean }>(() =>
          apiRequest<{ success: boolean }>("/api/demo/reset", {
            method: "POST",
          })
        ),
    },
  },
};
