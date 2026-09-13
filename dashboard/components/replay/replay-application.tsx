import { cn } from "@/lib/utils"
import { AlertCircle, CircleDollarSign, Loader2, Wifi, WifiOff } from "lucide-react"

interface ReplayApplicationProps {
  /** -1 = before first event, 0..N = event at that index is current/past */
  eventIndex: number
}

export function ReplayApplication({ eventIndex }: ReplayApplicationProps) {
  const hasAmount = eventIndex >= 1
  const wasClicked = eventIndex >= 2
  const isRequesting = eventIndex >= 3
  const hasNetworkError = eventIndex >= 4
  const hasJsError = eventIndex >= 5

  return (
    <div className="flex flex-col gap-2">
      {/* Label above app */}
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
        Captured Application State
      </p>

      {/* Simulated browser chrome */}
      <div className="overflow-hidden rounded-lg border border-border shadow-sm">
        {/* Browser chrome bar */}
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-status-critical/60" />
            <span className="size-2.5 rounded-full bg-status-warning/60" />
            <span className="size-2.5 rounded-full bg-status-success/60" />
          </div>
          <div className="flex flex-1 items-center justify-center">
            <span className="rounded border border-border/60 bg-background/60 px-3 py-0.5 font-mono text-[11px] text-muted-foreground">
              payflow.app/payment
            </span>
          </div>
        </div>

        {/* App content */}
        <div className="min-h-[260px] bg-[oklch(0.18_0.004_248)] px-6 py-6">
          {/* App header */}
          <div className="mb-6 flex items-center justify-center gap-2">
            <CircleDollarSign className="size-4 text-primary" />
            <span className="text-sm font-semibold tracking-wider text-foreground">PAYFLOW</span>
          </div>

          {/* Payment card */}
          <div className="mx-auto max-w-[240px] rounded-lg border border-border bg-card p-5 shadow-sm">
            <h2 className="mb-4 text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Payment
            </h2>

            {/* Amount field */}
            <div className="mb-4">
              <label className="mb-1.5 block text-xs text-muted-foreground">Amount</label>
              <div
                className={cn(
                  "flex h-10 items-center rounded-md border px-3 font-mono text-base transition-all duration-300",
                  hasAmount
                    ? "border-primary/50 bg-primary/5 text-foreground"
                    : "border-border bg-background/60 text-muted-foreground/40",
                )}
              >
                {hasAmount ? "₹500" : ""}
                {!hasAmount && (
                  <span className="animate-pulse text-muted-foreground/30">|</span>
                )}
              </div>
            </div>

            {/* Balance */}
            <p className="mb-4 text-center text-[11px] text-muted-foreground">
              Balance: <span className="font-mono text-foreground">₹2000</span>
            </p>

            {/* Pay Now button */}
            <button
              disabled
              className={cn(
                "w-full rounded-md px-4 py-2 text-sm font-medium transition-all duration-300",
                hasJsError
                  ? "cursor-default border border-status-critical/50 bg-status-critical/15 text-status-critical"
                  : hasNetworkError
                  ? "cursor-default border border-status-critical/40 bg-status-critical/10 text-status-critical"
                  : wasClicked
                  ? "cursor-default bg-primary/70 text-primary-foreground opacity-80"
                  : "cursor-default border border-border bg-secondary text-foreground",
              )}
            >
              {hasNetworkError
                ? "Payment Failed"
                : wasClicked
                ? "Processing…"
                : "Pay Now"}
            </button>

            {/* Network status */}
            {isRequesting && !hasNetworkError && (
              <div className="mt-3 flex items-center gap-1.5 rounded-md border border-border bg-background/60 px-2.5 py-1.5">
                <Loader2 className="size-3 animate-spin text-muted-foreground" />
                <span className="font-mono text-[11px] text-muted-foreground">
                  POST /payment
                </span>
              </div>
            )}

            {/* Network error */}
            {hasNetworkError && !hasJsError && (
              <div className="mt-3 flex items-center gap-1.5 rounded-md border border-status-critical/30 bg-status-critical/10 px-2.5 py-1.5">
                <WifiOff className="size-3 text-status-critical" />
                <span className="font-mono text-[11px] text-status-critical">
                  HTTP 500 · Request failed
                </span>
              </div>
            )}

            {/* JS error */}
            {hasJsError && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center gap-1.5 rounded-md border border-status-critical/30 bg-status-critical/10 px-2.5 py-1.5">
                  <WifiOff className="size-3 text-status-critical" />
                  <span className="font-mono text-[11px] text-status-critical">
                    HTTP 500 · Request failed
                  </span>
                </div>
                <div className="flex items-start gap-1.5 rounded-md border border-status-critical/40 bg-status-critical/15 px-2.5 py-2">
                  <AlertCircle className="mt-0.5 size-3 shrink-0 text-status-critical" />
                  <div>
                    <p className="font-mono text-[10px] font-semibold text-status-critical">
                      TypeError
                    </p>
                    <p className="font-mono text-[10px] text-status-critical/80">
                      paymentAmount is undefined
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
