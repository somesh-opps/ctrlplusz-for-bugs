import { ArrowRight } from "lucide-react"

export function HowItWorks() {
  const steps = [
    "APPLICATION",
    "BUG REPLAY SDK",
    "CAPTURED EVENTS",
    "BUG CAPSULE",
    "AI ANALYSIS",
    "REPLAY",
    "FIX & VERIFY"
  ]

  return (
    <div className="mt-8 rounded-lg border border-border bg-card p-6">
      <h3 className="mb-6 text-sm font-semibold text-foreground">How BUG REPLAY works</h3>
      
      <div className="flex flex-wrap items-center gap-y-4">
        {steps.map((step, index) => (
          <div key={step} className="flex items-center">
            <div className="rounded-md border border-border bg-secondary/50 px-3 py-1.5 text-[10px] font-medium tracking-wider text-muted-foreground">
              {step}
            </div>
            {index < steps.length - 1 && (
              <ArrowRight className="mx-2 size-3 text-muted-foreground/50" />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
