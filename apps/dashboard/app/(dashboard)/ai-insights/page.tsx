"use client"
import { useEffect, useState } from "react"

import { getCapsules } from "@/lib/api"
import { TopHeader } from "@/components/top-header"
import { Sparkles } from "lucide-react"

export default function AIInsightsPage() {
  const [bugCapsules, setBugCapsules] = useState<any[]>([])
  
  useEffect(() => {
    getCapsules().then(setBugCapsules).catch(console.error)
  }, [])
  const highConfidence = bugCapsules.filter((b) => (b as any).ai?.confidence === "High")

  return (
    <>
      <TopHeader crumbs={[{ label: "AI Insights" }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 p-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">AI Insights</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Root-cause hypotheses generated across your Bug Capsules this period.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {bugCapsules.map((bug) => (
              <div key={bug.id} className="rounded-lg border border-status-info/25 bg-status-info/[0.04] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-3.5 text-status-info" />
                    <span className="font-mono text-xs text-muted-foreground">{bug.id}</span>
                    <span className="text-sm font-medium text-foreground">{(bug.error?.message || bug.id)}</span>
                  </div>
                  <span className="rounded-md border border-status-info/30 bg-status-info/10 px-2 py-0.5 text-[11px] font-medium text-status-info">
                    {(bug as any).ai?.confidence} confidence
                  </span>
                </div>
                <p className="font-mono text-sm text-muted-foreground">{(bug as any).ai?.rootCause}</p>
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            {highConfidence.length} of {bugCapsules.length} capsules have a high-confidence hypothesis.
          </p>
        </div>
      </div>
    </>
  )
}
