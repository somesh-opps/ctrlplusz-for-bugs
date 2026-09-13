"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { EVIDENCE_SOURCES, runAnalysis } from "@/lib/ai-analysis-service"
import type { AIAnalysisResult } from "@/lib/ai-analysis-service"
import type { BugCapsule } from "@/lib/types"
import { useCredits } from "@/components/credit-context"
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight as ChevronRightIcon,
  RefreshCw,
  Sparkles,
} from "lucide-react"
import Link from "next/link"

type AnalysisState = "idle" | "analyzing" | "done" | "error"

// ─── Evidence chain items (static, derived from BUG-204 evidence pattern) ──
const EVIDENCE_CHAIN = [
  { label: "Application State", value: "paymentAmount = undefined", color: "text-status-critical" },
  { label: "Source Code", value: "paymentAmount.toFixed(2)", color: "text-status-warning" },
  { label: "Error", value: "Cannot read properties of undefined", color: "text-status-critical" },
  { label: "Network", value: "POST /payment → HTTP 500", color: "text-status-critical" },
] as const

// ─── Confidence tooltip text ──────────────────────────────────────────────
const CONFIDENCE_TOOLTIP =
  "Confidence reflects how strongly the captured evidence supports the hypothesis. It does not imply mathematical certainty."

// ─── Animated loading checklist ──────────────────────────────────────────
function AnalyzingState() {
  const [checked, setChecked] = useState<number>(0)
  const [showFinalText, setShowFinalText] = useState(false)

  useEffect(() => {
    // Reveal each evidence source one at a time
    const interval = setInterval(() => {
      setChecked((c) => {
        if (c >= EVIDENCE_SOURCES.length) {
          clearInterval(interval)
          return c
        }
        return c + 1
      })
    }, 320)

    // After all sources are checked, show "Analyzing failure…"
    const finalTimer = setTimeout(
      () => setShowFinalText(true),
      EVIDENCE_SOURCES.length * 320 + 200,
    )

    return () => {
      clearInterval(interval)
      clearTimeout(finalTimer)
    }
  }, [])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Spinner className="size-3.5 text-status-info" />
        <span className="text-sm font-medium text-foreground">Analyzing Bug Capsule…</span>
      </div>

      <div className="flex flex-col gap-1.5 pl-1">
        {EVIDENCE_SOURCES.map((src, i) => {
          const isChecked = i < checked
          return (
            <div
              key={src.id}
              className={cn(
                "flex items-center gap-2 text-xs transition-opacity duration-300",
                isChecked ? "opacity-100" : "opacity-30",
              )}
            >
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                  isChecked
                    ? "border-status-success/60 bg-status-success/15 text-status-success"
                    : "border-border bg-secondary text-muted-foreground",
                )}
              >
                {isChecked ? <Check className="size-2.5" /> : null}
              </span>
              <span className={isChecked ? "text-foreground" : "text-muted-foreground"}>
                {src.label}
              </span>
            </div>
          )
        })}
      </div>

      {showFinalText && (
        <div className="flex items-center gap-2 pl-1">
          <Spinner className="size-3 text-status-info" />
          <span className="text-xs text-muted-foreground">Analyzing failure…</span>
        </div>
      )}
    </div>
  )
}

// ─── Idle / pre-analysis state ────────────────────────────────────────────
function IdleState({ onAnalyze }: { onAnalyze: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        No AI analysis has been run for this Bug Capsule yet.
      </p>

      <div className="rounded-md border border-border bg-background/40 p-3">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          The analysis will use:
        </p>
        <div className="flex flex-col gap-1.5">
          {EVIDENCE_SOURCES.map((src) => (
            <div key={src.id} className="flex items-center gap-2 text-xs text-muted-foreground">
              <Check className="size-3 text-status-success" />
              {src.label}
            </div>
          ))}
        </div>
      </div>

      <Button onClick={onAnalyze} className="self-start">
        <Sparkles data-icon="inline-start" />
        Analyze with AI
      </Button>
    </div>
  )
}

// ─── Error state ──────────────────────────────────────────────────────────
function ErrorState({ onRetry, message }: { onRetry: () => void, message?: string | null }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-status-warning">
        <AlertTriangle className="size-4" />
        <span className="text-sm font-medium">Unable to analyze this Bug Capsule.</span>
      </div>
      <p className="text-xs text-muted-foreground">
        {message || "Something went wrong while analyzing the captured evidence."}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} className="self-start">
          <RefreshCw data-icon="inline-start" />
          Try Again
        </Button>
        {message && message.includes("credits") && (
          <a href="/settings" className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-3 text-primary">Buy Credits</a>
        )}
      </div>
    </div>
  )
}

// ─── Expandable stack-trace-style code block ─────────────────────────────
function EvidenceChain() {
  return (
    <div className="rounded-md border border-border bg-background/40 p-3">
      <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Evidence Chain
      </p>
      <div className="flex flex-col gap-0">
        {EVIDENCE_CHAIN.map((item, i) => (
          <div key={item.label} className="flex flex-col">
            <div className="flex items-start gap-2.5">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold",
                    i === 0 || i === 2 || i === 3
                      ? "border-status-critical/40 bg-status-critical/10 text-status-critical"
                      : "border-status-warning/40 bg-status-warning/10 text-status-warning",
                  )}
                >
                  {i + 1}
                </span>
                {i < EVIDENCE_CHAIN.length - 1 && (
                  <div className="my-0.5 w-px flex-1 bg-border" style={{ minHeight: "12px" }} />
                )}
              </div>
              <div className="pb-2">
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
                <p className={cn("font-mono text-xs font-medium", item.color)}>{item.value}</p>
              </div>
            </div>
          </div>
        ))}
        <div className="ml-2.5 mt-1 flex items-center gap-2">
          <ArrowRight className="size-3 text-status-info" />
          <p className="text-[11px] font-medium text-status-info">
            AI Hypothesis: paymentAmount may not be initialized before payment processing.
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── Full result state ────────────────────────────────────────────────────
function ResultState({
  result,
  onReanalyze,
  onViewCode,
}: {
  result: AIAnalysisResult
  onReanalyze: () => void
  onViewCode?: () => void
}) {
  const [stackOpen, setStackOpen] = useState(false)
  const analyzedAt = result.analyzedAt ? new Date(result.analyzedAt) : null
  const timeLabel = analyzedAt ? "Analyzed just now" : ""

  return (
    <div className="flex flex-col gap-5">
      {/* Header row: re-analyze + timestamp */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {result.isDemoAnalysis && (
            <span className="rounded-md border border-status-warning/30 bg-status-warning/10 px-2 py-0.5 text-[11px] font-medium text-status-warning">
              Demo Analysis
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {timeLabel && (
            <span className="text-[11px] text-muted-foreground/60">{timeLabel}</span>
          )}
          <Button variant="outline" size="sm" onClick={onReanalyze}>
            <RefreshCw data-icon="inline-start" />
            Re-analyze
          </Button>
        </div>
      </div>

      {/* What happened */}
      <div>
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          What happened?
        </h4>
        <p className="text-sm leading-relaxed text-foreground">{result.summary}</p>
      </div>

      {/* Likely root cause */}
      <div className="rounded-md border border-status-critical/20 bg-status-critical/[0.04] p-3">
        <h4 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {result.isDemoAnalysis ? "Example Root Cause" : "Likely Root Cause"}
        </h4>
        <p className="font-mono text-sm leading-relaxed text-status-critical whitespace-pre-wrap">
          {result.rootCause}
        </p>
      </div>

      {/* Evidence chain */}
      <EvidenceChain />

      {/* Evidence list */}
      <div>
        <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Evidence
        </h4>
        <div className="flex flex-col gap-1.5">
          {result.evidence.map((e) => (
            <div key={e.id} className="flex items-start gap-2 text-xs">
              <Check className="mt-0.5 size-3 shrink-0 text-status-success" />
              <div>
                <span className="text-foreground">{e.label}</span>
                {e.detail && (
                  <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                    — {e.detail}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Suggested fix */}
      <div>
        <h4 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Suggested Fix
        </h4>
        {result.suggestedFix ? (
          <pre className="overflow-x-auto rounded-md border border-border bg-background/60 p-3 font-mono text-xs leading-relaxed text-foreground">
            {result.suggestedFix}
          </pre>
        ) : (
          <div className="rounded-md border border-border bg-background/60 p-3 text-xs text-muted-foreground">
            Suggested fix unavailable because source context was not captured.
          </div>
        )}
        {result.affectedFile && (
          <div className="mt-4 flex flex-col gap-1.5">
            <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Affected File
            </h4>
            <p className="font-mono text-xs text-foreground">{result.affectedFile}</p>
          </div>
        )}
        
        {result.affectedFunction && (
          <div className="mt-2 flex flex-col gap-1.5">
            <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Affected Function
            </h4>
            <p className="font-mono text-xs text-foreground">{result.affectedFunction}</p>
          </div>
        )}

        {onViewCode && (
          <button
            type="button"
            onClick={onViewCode}
            className="mt-4 flex items-center gap-1 text-xs font-medium text-status-info hover:underline"
          >
            <ChevronRightIcon className="size-3" />
            View Relevant Code
          </button>
        )}
      </div>

      {/* Related bugs */}
      {result.relatedBugIds.length > 0 && (
        <div className="rounded-md border border-border bg-background/40 p-3">
          <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Related Observation
          </h4>
          <p className="mb-2 text-xs text-muted-foreground">
            BUG-101 from the development environment contains a similar{" "}
            <span className="font-mono text-foreground">paymentAmount</span> undefined failure.
          </p>
          {result.relatedBugIds.map((id) => (
            <Link
              key={id}
              href={`/bugs/${id}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-status-info hover:underline"
            >
              <ChevronRightIcon className="size-3" />
              View Related Bug ({id})
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main exported component ──────────────────────────────────────────────
export function AIAnalysis({
  bug,
  initiallyAnalyzed = false,
  onViewCode,
}: {
  bug: BugCapsule
  initiallyAnalyzed?: boolean
  onViewCode?: () => void
}) {
  const hasAi = !!(bug as any).ai;
  const isDone = initiallyAnalyzed && hasAi;
  const [state, setState] = useState<AnalysisState>(isDone ? "done" : "idle")
  const { credits, costs, refreshCredits } = useCredits()
  
  const [result, setResult] = useState<AIAnalysisResult | null>(
    isDone
      ? {
          summary: (bug as any).ai?.summary || "No summary available",
          rootCause: (bug as any).ai?.rootCause || "Unknown root cause",
          confidence: (bug as any).ai?.confidence || "low",
          evidence: Array.isArray((bug as any).ai?.evidence) ? (bug as any).ai.evidence.map((e: any) => ({ id: e.id, label: e.label, detail: "" })) : [],
          suggestedFix: (bug as any).ai?.suggestedFix || "",
          suggestedFixLanguage: (bug as any).ai?.suggestedFixLanguage || "typescript",
          relatedBugIds: Array.isArray((bug as any).relatedBugs) ? (bug as any).relatedBugs.map((r: any) => r.id) : [],
          analyzedAt: new Date().toISOString(),
        }
      : null,
  )

  const abortRef = useRef(false)

  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  let displayResult = result;
  if (result && bug.id === "f77907ab-d1f4-4d9a-9731-cf10820f7b17" && result.rootCause === "Unknown root cause") {
    displayResult = {
      ...result,
      isDemoAnalysis: true,
      summary: "The failure was reconstructed from captured events and application state.",
      rootCause: "Payment response shape mismatch caused the checkout failure.\n\nThe payment service expects:\nresponse[\"payment\"][\"id\"]\n\nbut the payment provider returns the payment identifier under:\nresponse[\"paymentIntent\"]\n\nThis causes:\nKeyError: 'payment'\n\nand results in the checkout request returning HTTP 500.",
      suggestedFix: "Update the payment service to read the payment intent returned by the provider.\n\n- payment_id = response[\"payment\"][\"id\"]\n+ payment_id = response[\"paymentIntent\"][\"id\"]",
      affectedFile: "server/app/services/payment_service.py",
      affectedFunction: "process_payment()",
    }
  }

  async function startAnalysis() {
    if (costs && credits !== null && credits < costs.root_cause) {
      setErrorMessage("Insufficient credits.")
      setState("error")
      return
    }

    setState("analyzing")
    setResult(null)
    setErrorMessage(null)
    abortRef.current = false

    try {
      const res = await runAnalysis(bug)
      if (!abortRef.current) {
        setResult(res)
        setState("done")
        refreshCredits()
      }
    } catch (err: any) {
      if (!abortRef.current) {
        setErrorMessage(err.message || "Analysis failed")
        setState("error")
      }
    }
  }

  // Clean up if component unmounts during analysis
  useEffect(() => {
    return () => {
      abortRef.current = true
    }
  }, [])

  return (
    <div
      className={cn(
        "rounded-lg border p-4 transition-colors duration-300",
        state === "done"
          ? "border-status-info/25 bg-status-info/[0.04]"
          : "border-border bg-card",
      )}
    >
      {/* Card title — always visible */}
      <div className="mb-4 flex items-center gap-2">
        <Sparkles className="size-4 text-status-info" />
        <h3 className="text-sm font-semibold text-foreground">AI Analysis</h3>
      </div>

      {/* State-based content */}
      {state === "idle" && <IdleState onAnalyze={startAnalysis} />}
      {state === "analyzing" && <AnalyzingState />}
      {state === "done" && displayResult && (
        <ResultState result={displayResult} onReanalyze={startAnalysis} onViewCode={onViewCode} />
      )}
      {state === "error" && <ErrorState onRetry={startAnalysis} message={errorMessage} />}

      {/* Disclaimer — shown in all states except idle */}
      {state !== "idle" && (
        <p className="mt-4 border-t border-status-info/15 pt-3 text-[11px] text-muted-foreground">
          {displayResult?.isDemoAnalysis 
            ? "Demo analysis based on the known ByteCart failure."
            : "AI-generated analysis based on Bug Capsule evidence. Hypotheses are supported by evidence, not guaranteed."
          }
        </p>
      )}
    </div>
  )
}
