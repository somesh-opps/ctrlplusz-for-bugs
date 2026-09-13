import { cn } from "@/lib/utils"
import type { BugStatus } from "@/lib/types"
import { Check } from "lucide-react"

const steps: { key: BugStatus; label: string }[] = [
  { key: "detected", label: "Detected" },
  { key: "investigating", label: "Investigating" },
  { key: "fix_proposed", label: "Fix Proposed" },
  { key: "fixed", label: "Fixed" },
  { key: "verified", label: "Verified" },
]

export function LifecycleStepper({ status }: { status: BugStatus }) {
  const currentIndex = steps.findIndex((s) => s.key === status)

  return (
    <div className="flex items-center">
      {steps.map((step, i) => {
        const done = i < currentIndex
        const current = i === currentIndex
        return (
          <div key={step.key} className="flex items-center">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={cn(
                  "flex size-5 items-center justify-center rounded-full border text-[10px] font-medium",
                  done && "border-status-success bg-status-success/15 text-status-success",
                  current && "border-status-info bg-status-info/15 text-status-info",
                  !done && !current && "border-border bg-secondary text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3" /> : i + 1}
              </div>
              <span
                className={cn(
                  "whitespace-nowrap text-[11px]",
                  current ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                {step.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={cn("mx-2 h-px w-8 shrink-0 sm:w-12", done ? "bg-status-success" : "bg-border")} />
            )}
          </div>
        )
      })}
    </div>
  )
}
