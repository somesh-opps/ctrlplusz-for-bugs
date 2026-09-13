import { useMemo } from "react";
import { Link } from "wouter";
import { ArrowLeft, RotateCcw, Terminal, XCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";

export default function PaymentFailed() {
  const failure = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("bytecart-failure") ?? "null") as {
        orderId?: string;
        requestId?: string;
        message?: string;
      } | null;
    } catch {
      return null;
    }
  }, []);

  const { data: order } = trpc.store.order.useQuery(
    { id: failure?.orderId ?? "missing" },
    { enabled: Boolean(failure?.orderId) }
  );

  const displayRequestId = order?.requestId ?? failure?.requestId ?? "PAY-DEMO";

  return (
    <div className="mx-auto flex min-h-[650px] max-w-[1380px] items-center justify-center px-5 py-20 lg:px-10">
      <div className="w-full max-w-[650px] text-center">
        <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-[#f8e3df] text-[#ac6859]">
          <XCircle className="h-12 w-12 stroke-[1.75]" />
        </div>

        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.22em] text-[#ac6859]">
          Payment Error
        </p>
        <h1 className="text-5xl font-semibold tracking-[-0.08em]">
          Payment Failed
        </h1>
        <p className="mx-auto mt-5 max-w-[420px] text-sm leading-6 text-[#7b857f]">
          We couldn't complete your payment. Please try again. Your order was not charged, and your items are still waiting in your cart.
        </p>

        <div className="mx-auto mt-8 flex max-w-[420px] items-center justify-between rounded-2xl border border-[#e6d0ca] bg-[#fff9f7] px-5 py-4 text-left">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a47a70]">
              Reference ID
            </p>
            <p className="mt-1 text-sm font-bold tracking-[0.02em] font-mono">
              {displayRequestId}
            </p>
          </div>
          <span className="rounded-full bg-[#f8e3df] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#ac6859]">
            Not charged
          </span>
        </div>

        <div className="mx-auto mt-6 flex max-w-[520px] items-start gap-3 rounded-2xl bg-[#e8e8fb] p-4 text-left">
          <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-[#6875d1]" />
          <p className="text-xs leading-5 text-[#505b9f]">
            <strong>Demo signal preserved.</strong> A genuine backend runtime error was logged to the VS Code terminal for Ctrl+Z for Bugs to capture. Raw stack traces stay out of the customer experience.
          </p>
        </div>

        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/checkout"
            className="inline-flex h-12 items-center justify-center gap-3 rounded-full bg-[#1d2623] px-7 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#303b36]"
          >
            Try Again <RotateCcw className="h-4 w-4 text-[#dff06b]" />
          </Link>
          <Link
            href="/cart"
            className="inline-flex h-12 items-center justify-center gap-3 rounded-full border border-[#cfd5ce] bg-white px-7 text-sm font-bold text-[#1d2623] transition hover:border-[#1d2623]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to cart
          </Link>
        </div>

        <p className="mt-7 text-[11px] text-[#9aa39d]">
          Order status: {order?.paymentStatus ?? "failed"}
        </p>
      </div>
    </div>
  );
}
