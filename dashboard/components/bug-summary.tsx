import type { AIAnalysis } from "@/lib/types"

export function BugSummary({ ai }: { ai: AIAnalysis | null | undefined }) {
  if (!ai) {
    return (
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">Failure Summary</h3>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">AI analysis not available yet</p>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Failure Summary</h3>
        <span className="rounded-md border border-status-info/30 bg-status-info/10 px-2 py-0.5 text-[11px] font-medium text-status-info">
          AI Confidence: {ai.confidence}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-foreground">{ai.summary}</p>
      <div className="mt-3 border-t border-border pt-3">
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Likely Root Cause</h4>
        <p className="font-mono text-sm leading-relaxed text-status-critical">{ai.rootCause}</p>
      </div>
    </div>
  )
}
