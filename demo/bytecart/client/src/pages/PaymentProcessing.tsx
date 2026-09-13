import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Check, CreditCard, LoaderCircle, ShieldCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";

export function processPaymentResponse(response: any) {
  // INTENTIONAL FRONTEND RUNTIME BUG FOR CTRL+Z FOR BUGS:
  // The server returns `response.paymentIntent`, but this handler incorrectly accesses `response.payment.id`
  const paymentId = response.payment.id;
  return paymentId;
}

export default function PaymentProcessing() {
  const [, navigate] = useLocation();
  const payment = trpc.store.payment.useMutation();
  const started = useRef(false);
  const [active, setActive] = useState(1);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let info: { orderId: string; cardLast4: string; reproduceBug?: boolean } | null = null;
    try {
      info = JSON.parse(sessionStorage.getItem("bytecart-payment") ?? "null");
    } catch {
      info = null;
    }
    if (!info?.orderId) {
      navigate("/checkout");
      return;
    }

    const stepTimer = window.setTimeout(() => setActive(2), 500);

    payment.mutate(
      { orderId: info.orderId, cardLast4: info.cardLast4, reproduceBug: false },
      {
        onSuccess: (result) => {
          // Trigger the intentional frontend bug on the next event loop turn
          // This ensures the error bubbles as an unhandled window exception
          setTimeout(() => {
            const paymentId = processPaymentResponse(result);
            try {
              sessionStorage.setItem(
                "bytecart-order",
                JSON.stringify({ orderId: result.order.id, requestId: result.requestId, paymentId })
              );
            } catch {
              /* optional storage */
            }
            navigate("/payment-success");
          }, 0);
        },
        onError: (err) => {
          setTimeout(() => {
            throw err;
          }, 0);
        },
      }
    );

    return () => window.clearTimeout(stepTimer);
  }, [navigate]);

  const steps = [
    { icon: CreditCard, label: "Securely preparing your order" },
    {
      icon: LoaderCircle,
      label:
        active > 1 ? "Connecting to demo payment service" : "Waiting for payment service",
    },
    { icon: ShieldCheck, label: "Confirming your ByteCart order" },
  ];

  return (
    <div className="mx-auto flex min-h-[620px] max-w-[1380px] items-center justify-center px-5 py-20 lg:px-10">
      <div className="w-full max-w-[580px] text-center">
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-[#e8e8fb] text-[#6976d4]">
          <LoaderCircle className="h-9 w-9 animate-spin" />
        </div>
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#859087]">
          Please hold
        </p>
        <h1 className="text-4xl font-semibold tracking-[-0.07em]">
          Making a little magic.
        </h1>
        <p className="mx-auto mt-4 max-w-[360px] text-sm leading-6 text-[#7b857f]">
          We’re processing your demo payment. This usually takes just a moment.
        </p>
        <div className="mt-12 overflow-hidden rounded-[24px] bg-[#1d2623] p-6 text-left text-white">
          <div className="mb-6 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#dff06b]">
              Payment processing
            </span>
            <span className="text-[10px] font-semibold text-[#718078]">DEMO MODE</span>
          </div>
          <div className="space-y-5">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const done = active > index + 1;
              const current = active === index + 1;
              return (
                <div key={step.label} className="flex items-center gap-4">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full ${
                      done
                        ? "bg-[#dff06b] text-[#1d2623]"
                        : current
                        ? "bg-[#8994ef] text-[#1d2623]"
                        : "bg-white/10 text-[#718078]"
                    }`}
                  >
                    {done ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Icon
                        className={`h-4 w-4 ${
                          current && index === 1 ? "animate-spin" : ""
                        }`}
                      />
                    )}
                  </span>
                  <span
                    className={`text-sm ${
                      current || done ? "font-semibold text-white" : "text-[#718078]"
                    }`}
                  >
                    {step.label}
                  </span>
                  {current && (
                    <span className="ml-auto h-1.5 w-1.5 animate-pulse rounded-full bg-[#dff06b]" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <p className="mt-6 text-[11px] text-[#9aa39d]">
          Your card details are never sent to a real payment provider.
        </p>
      </div>
    </div>
  );
}
