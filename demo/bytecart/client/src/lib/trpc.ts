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
};

const API_BASE = "http://127.0.0.1:8001";

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const errorJson = await response.json();
      errorMessage = errorJson.error || errorJson.detail || errorMessage;
    } catch {
      // Keep status code message if json parse fails
    }
    throw new Error(errorMessage);
  }

  return response.json() as Promise<T>;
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
      setError(err instanceof Error ? err : new Error(String(err)));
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
          const errorObj = err instanceof Error ? err : new Error(String(err));
          setError(errorObj);
          setIsLoading(false);
          callbacks?.onError?.(errorObj);
          // Dispatch unhandled event for BugReplay SDK to capture
          window.dispatchEvent(new PromiseRejectionEvent("unhandledrejection", {
            promise: Promise.reject(errorObj),
            reason: errorObj
          }));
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
        useMutation<{ orderId: string; cardLast4: string; reproduceBug: boolean }, PaymentResult>((input) =>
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
