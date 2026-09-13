import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Product } from "../../../shared/catalog";

export type CartLine = { product: Product; quantity: number };

type CartContextValue = {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  add: (product: Product, quantity?: number) => void;
  update: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function readCart(): CartLine[] {
  try {
    const raw = localStorage.getItem("bytecart-cart");
    return raw ? (JSON.parse(raw) as CartLine[]) : [];
  } catch {
    return [];
  }
}

function store(next: CartLine[]) {
  try { localStorage.setItem("bytecart-cart", JSON.stringify(next)); } catch { /* Storage is optional. */ }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(readCart);
  const add = useCallback((product: Product, quantity = 1) => setLines((current) => {
    const existing = current.find((line) => line.product.id === product.id);
    const next = existing ? current.map((line) => line.product.id === product.id ? { ...line, quantity: line.quantity + quantity } : line) : [...current, { product, quantity }];
    store(next);
    return next;
  }), []);
  const update = useCallback((productId: string, quantity: number) => setLines((current) => {
    const next = quantity < 1 ? current.filter((line) => line.product.id !== productId) : current.map((line) => line.product.id === productId ? { ...line, quantity } : line);
    store(next);
    return next;
  }), []);
  const remove = useCallback((productId: string) => setLines((current) => {
    const next = current.filter((line) => line.product.id !== productId);
    store(next);
    return next;
  }), []);
  const clear = useCallback(() => { setLines([]); store([]); }, []);
  const value = useMemo<CartContextValue>(() => ({ lines, itemCount: lines.reduce((sum, line) => sum + line.quantity, 0), subtotal: lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0), add, update, remove, clear }), [lines, add, update, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}

export function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}
