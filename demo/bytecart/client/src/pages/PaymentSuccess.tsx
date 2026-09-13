import { useEffect, useMemo } from "react";
import { Link } from "wouter";
import { ArrowRight, Check, PackageCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useCart, formatINR } from "@/lib/cart";

export default function PaymentSuccess() {
  const { clear } = useCart();
  const orderInfo = useMemo(() => { try { return JSON.parse(sessionStorage.getItem("bytecart-order") ?? "null") as { orderId?: string } | null; } catch { return null; } }, []);
  const { data: order } = trpc.store.order.useQuery({ id: orderInfo?.orderId ?? "missing" }, { enabled: Boolean(orderInfo?.orderId) });
  useEffect(() => { clear(); }, [clear]);
  return <div className="mx-auto flex min-h-[650px] max-w-[1380px] items-center justify-center px-5 py-20 lg:px-10"><div className="w-full max-w-[660px] text-center"><div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-[#e8f0d7] text-[#668242]"><Check className="h-10 w-10" /></div><p className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#6f8849]">Payment successful</p><h1 className="text-5xl font-semibold tracking-[-0.08em]">You’re all set.</h1><p className="mx-auto mt-5 max-w-[380px] text-sm leading-6 text-[#7b857f]">Your ByteCart order is confirmed. We’ll get your setup on its way soon.</p><div className="mx-auto mt-9 grid max-w-[500px] gap-3 sm:grid-cols-2"><div className="rounded-2xl border border-[#dfe6d2] bg-[#f8fbf3] p-5 text-left"><PackageCheck className="mb-5 h-5 w-5 text-[#77924d]" /><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#899b6f]">Order number</p><p className="mt-2 text-sm font-bold">{order?.id ?? orderInfo?.orderId ?? "BC-DEMO"}</p></div><div className="rounded-2xl border border-[#dfe6d2] bg-[#f8fbf3] p-5 text-left"><p className="mb-5 text-2xl font-semibold tracking-[-0.05em] text-[#668242]">{order ? formatINR(order.total) : "—"}</p><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#899b6f]">Paid in demo mode</p><p className="mt-2 text-sm font-bold">No charge was made</p></div></div><div className="mt-9 flex justify-center"><Link href="/" className="inline-flex h-12 items-center justify-center gap-3 rounded-full bg-[#1d2623] px-6 text-sm font-bold text-white transition hover:-translate-y-0.5">Keep exploring <ArrowRight className="h-4 w-4 text-[#dff06b]" /></Link></div><p className="mt-7 text-[11px] text-[#9aa39d]">A confirmation email would be sent to {order?.customer.email ?? "your email"} in a real store.</p></div></div>;
}
