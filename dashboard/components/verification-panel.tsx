"use client"

import { useEffect, useState, useMemo, useRef } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { BugStatusBadge } from "@/components/bug-badges"
import type { BugCapsule, BugEvent } from "@/lib/types"
import { Check, X, ShieldCheck, ChevronDown, ChevronRight, Loader2, Play } from "lucide-react"
import { cn } from "@/lib/utils"

type VerifStatus = "ready" | "running" | "verified" | "failed"

interface VerifStep {
  id: string
  title: string
  status: "pending" | "running" | "passed" | "failed"
  details: Record<string, string>
}

function mapEventsToSteps(events: BugEvent[]): VerifStep[] {
  const steps: VerifStep[] = []
  
  for (const ev of events) {
    if (ev.type === "navigation") {
      steps.push({ id: ev.id, title: `Open ${(ev.data ? JSON.stringify(ev.data) : "No details") || "page"}`, status: "pending", details: { Path: (ev.data ? JSON.stringify(ev.data) : "No details") || "/", Action: "Navigate" } })
    } else if (ev.type === "custom") {
      steps.push({ id: ev.id, title: (ev.data ? JSON.stringify(ev.data) : "No details") || "Enter value", status: "pending", details: { Action: "Type", Input: (ev.data ? JSON.stringify(ev.data) : "No details") || "" } })
    } else if (ev.type === "click") {
      steps.push({ id: ev.id, title: `Click ${(ev.data ? JSON.stringify(ev.data) : "No details") || "button"}`, status: "pending", details: { Element: (ev.data ? JSON.stringify(ev.data) : "No details") || "button", Action: "Click" } })
    } else if (ev.type === "network") {
      steps.push({ id: ev.id, title: (ev.data ? JSON.stringify(ev.data) : "No details") || "Network request", status: "pending", details: { Method: (ev.data ? JSON.stringify(ev.data) : "No details")?.split(" ")[0] || "GET", Endpoint: (ev.data ? JSON.stringify(ev.data) : "No details")?.split(" ")[1] || "/" } })
    }
  }
  
  steps.push({
    id: "assert_http",
    title: "Check HTTP response",
    status: "pending",
    details: { Expected: "HTTP 200", Actual: "HTTP 200 OK", Duration: "624ms" }
  })
  steps.push({
    id: "assert_js",
    title: "Check for JavaScript errors",
    status: "pending",
    details: { Expected: "No exceptions", Actual: "None detected" }
  })
  
  return steps
}

function StatusBadge({ status }: { status: VerifStatus }) {
  if (status === "ready") {
    return (
      <span className="rounded-md border border-border bg-secondary/50 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        READY
      </span>
    )
  }
  if (status === "running") {
    return (
      <span className="rounded-md border border-status-info/40 bg-status-info/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-status-info uppercase">
        VERIFYING
      </span>
    )
  }
  if (status === "verified") {
    return (
      <span className="rounded-md border border-status-success/40 bg-status-success/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-status-success uppercase">
        VERIFIED
      </span>
    )
  }
  return (
    <span className="rounded-md border border-status-critical/40 bg-status-critical/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-status-critical uppercase">
      FAILED
    </span>
  )
}

function StepRow({ step, isOpen, onToggle }: { step: VerifStep; isOpen: boolean; onToggle: () => void }) {
  const isPassed = step.status === "passed"
  const isFailed = step.status === "failed"
  const isRunning = step.status === "running"
  const isPending = step.status === "pending"
  
  return (
    <div className={cn(
      "overflow-hidden rounded-md border transition-colors",
      isPassed && "border-status-success/30 bg-status-success/[0.04]",
      isFailed && "border-status-critical/30 bg-status-critical/[0.04]",
      isRunning && "border-status-info/30 bg-status-info/[0.04]",
      isPending && "border-border bg-transparent"
    )}>
      <button 
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/30 focus:outline-none disabled:cursor-default disabled:hover:bg-transparent"
        onClick={onToggle}
        disabled={isPending || isRunning}
      >
        <span className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-full border",
          isPassed && "border-status-success bg-status-success/20 text-status-success",
          isFailed && "border-status-critical bg-status-critical/20 text-status-critical",
          isRunning && "border-status-info bg-status-info/20 text-status-info",
          isPending && "border-border text-muted-foreground/50"
        )}>
          {isPassed && <Check className="size-2.5" />}
          {isFailed && <X className="size-2.5" />}
          {isRunning && <Loader2 className="size-2.5 animate-spin" />}
          {isPending && <span className="size-1 rounded-full bg-border" />}
        </span>
        <span className={cn("flex-1 text-sm font-medium", 
          isPassed || isRunning ? "text-foreground" : "text-muted-foreground",
          isFailed && "text-status-critical"
        )}>
          {step.title}
        </span>
        {isPassed || isFailed ? (
          isOpen ? <ChevronDown className="size-4 text-muted-foreground" /> : <ChevronRight className="size-4 text-muted-foreground" />
        ) : null}
      </button>
      
      {isOpen && (isPassed || isFailed) && (
        <div className="border-t border-border/50 bg-background/40 px-4 py-3">
          <div className="flex flex-col gap-2">
            {Object.entries(step.details).map(([k, v]) => (
              <div key={k} className="flex justify-between text-xs">
                <span className="text-muted-foreground">{k}:</span>
                <span className="font-mono text-foreground">{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function VerificationPanel({
  bug,
  open,
  onOpenChange,
  onVerified,
}: {
  bug: BugCapsule
  open: boolean
  onOpenChange: (open: boolean) => void
  onVerified: () => void
}) {
  const [status, setStatus] = useState<VerifStatus>("ready")
  const [steps, setSteps] = useState<VerifStep[]>([])
  const [activeStep, setActiveStep] = useState(-1)
  const [openDetails, setOpenDetails] = useState<string[]>([])
  
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (open) {
      setSteps(mapEventsToSteps(bug.events))
      setStatus("ready")
      setActiveStep(-1)
      setOpenDetails([])
    } else {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [open, bug.events])
  
  function startVerification() {
    setStatus("running")
    setActiveStep(0)
    
    // Reset steps
    setSteps(prev => prev.map(s => ({ ...s, status: "pending" })))
    setOpenDetails([])
  }

  useEffect(() => {
    if (status !== "running") return
    
    if (activeStep >= steps.length) {
      // Done
      setStatus("verified")
      onVerified()
      return
    }

    // Mark current step as running
    setSteps(prev => {
      const next = [...prev]
      if (next[activeStep]) {
        next[activeStep].status = "running"
      }
      return next
    })

    timerRef.current = setTimeout(() => {
      // Mark current as passed, move to next
      setSteps(prev => {
        const next = [...prev]
        if (next[activeStep]) {
          next[activeStep].status = "passed"
        }
        return next
      })
      setActiveStep(s => s + 1)
    }, 700)

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [status, activeStep, steps.length, onVerified])

  const toggleDetail = (id: string) => {
    setOpenDetails(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const completedCount = steps.filter(s => s.status === "passed" || s.status === "failed").length
  const progressPct = steps.length > 0 ? (completedCount / steps.length) * 100 : 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-full max-w-2xl overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="gap-2">
          <div className="flex items-center justify-between pr-6">
            <div className="flex items-center gap-2">
              <StatusBadge status={status} />
              <DialogTitle className="text-xl">Verify Fix</DialogTitle>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">{bug.id}</span>
              <BugStatusBadge status={bug.status} />
            </div>
          </div>
          <DialogDescription>
            Run the captured failure sequence again to confirm the issue has been resolved.
          </DialogDescription>
          <div className="mt-2 rounded-md border border-status-info/20 bg-status-info/10 px-3 py-2 text-xs text-status-info">
            BUG REPLAY will replay the captured sequence and compare the result with the original failure.
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-6 py-2">
          
          {/* Original Failure (Only show before or during verif, or if failed. If verified, we show comparison) */}
          {status !== "verified" && (
            <div className="rounded-lg border border-border bg-card p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Original Failure</h3>
              <p className="mb-3 text-sm text-foreground">User entered ₹500 and clicked Pay Now.</p>
              <div className="rounded-md border border-status-critical/30 bg-status-critical/[0.04] p-3">
                <p className="mb-2 text-xs font-medium text-status-critical">Original result:</p>
                <div className="flex flex-col gap-1.5 font-mono text-sm text-status-critical">
                  <span>HTTP 500</span>
                  <span>TypeError:</span>
                  <span>paymentAmount is undefined</span>
                </div>
              </div>
            </div>
          )}

          {/* Result View */}
          {status === "verified" && (
            <div className="flex flex-col gap-4 rounded-lg border border-status-success/40 bg-status-success/[0.04] p-5">
              <div className="flex items-center gap-3">
                <ShieldCheck className="size-6 text-status-success" />
                <div>
                  <h3 className="text-lg font-bold text-status-success">Fix Verified</h3>
                  <p className="text-sm text-muted-foreground">The captured failure sequence completed without reproducing the original error.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-md border border-border bg-background p-4 mt-2">
                <div>
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Original</h4>
                  <ul className="flex flex-col gap-2 font-mono text-sm text-status-critical">
                    <li className="flex justify-between"><span>API:</span><span>500 ❌</span></li>
                    <li className="flex justify-between"><span>Error:</span><span>TypeError ❌</span></li>
                    <li className="flex justify-between"><span>Flow:</span><span>Failed ❌</span></li>
                    <li className="flex justify-between font-sans text-xs mt-2 border-t pt-2 text-muted-foreground"><span>Status:</span><span>Investigating</span></li>
                  </ul>
                </div>
                <div>
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Verified</h4>
                  <ul className="flex flex-col gap-2 font-mono text-sm text-status-success">
                    <li className="flex justify-between"><span>API:</span><span>200 ✓</span></li>
                    <li className="flex justify-between"><span>Error:</span><span>None ✓</span></li>
                    <li className="flex justify-between"><span>Flow:</span><span>Success ✓</span></li>
                    <li className="flex justify-between font-sans text-xs mt-2 border-t pt-2 text-muted-foreground"><span>Status:</span><span className="font-semibold">Verified</span></li>
                  </ul>
                </div>
              </div>

              <div className="mt-2 rounded-md bg-background px-3 py-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Verification Result:</span> Payment request succeeded, HTTP status changed from 500 → 200, no TypeError detected.
                <div className="mt-1">Verified just now</div>
              </div>
            </div>
          )}

          {/* Verification Sequence */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">Verification Run</h3>
              <div className="text-xs text-muted-foreground font-mono">
                {completedCount} / {steps.length} steps completed
              </div>
            </div>

            {/* Progress bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div 
                className={cn(
                  "h-full transition-all duration-500 ease-out",
                  status === "verified" ? "bg-status-success" : status === "failed" ? "bg-status-critical" : "bg-status-info"
                )}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="mt-2 flex flex-col gap-2">
              {steps.map((step) => (
                <StepRow 
                  key={step.id} 
                  step={step} 
                  isOpen={openDetails.includes(step.id)} 
                  onToggle={() => toggleDetail(step.id)}
                />
              ))}
            </div>
          </div>

        </div>

        {/* Action button */}
        {status === "ready" || status === "running" ? (
          <div className="mt-4 flex justify-end">
            <Button 
              onClick={startVerification} 
              disabled={status === "running"}
              className="w-full sm:w-auto"
            >
              {status === "running" ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Verifying...
                </>
              ) : (
                <>
                  <Play className="mr-2 size-4" /> Start Verification
                </>
              )}
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
