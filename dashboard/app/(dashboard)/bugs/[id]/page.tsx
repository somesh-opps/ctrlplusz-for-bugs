"use client"

import { useParams, useRouter } from "next/navigation"
import { useRef, useState, useEffect } from "react"
import { useCredits } from "@/components/credit-context"
import { TopHeader } from "@/components/top-header"
import { BugHeader } from "@/components/bug-header"
import { BugSummary } from "@/components/bug-summary"
import { FailureTimeline } from "@/components/failure-timeline"
import { ErrorCard, EnvironmentCard, NetworkCard, StateCard } from "@/components/bug-info-cards"
import { AIAnalysis } from "@/components/ai-analysis"
import { CodeViewer } from "@/components/code-viewer"
import { RelatedBugs } from "@/components/related-bugs"
import { LifecycleStepper } from "@/components/lifecycle-stepper"
import { ReplayPanel } from "@/components/replay-panel"
import { VerificationPanel } from "@/components/verification-panel"
import { BugMetadata } from "@/components/bug-metadata"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import type { BugStatus, AIAnalysis as AIAnalysisType, CodeContext, GitContext } from "@/lib/types"
import { BugOff, Check, Code2, Play, Sparkles, ShieldCheck, Terminal } from "lucide-react"
import { getCapsule } from "@/lib/api"

export default function BugDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [bug, setBug] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState(false)

  useEffect(() => {
    getCapsule(params.id).then(data => {
      setBug(data)
      if (data) setStatus(data.status)
      setLoading(false)
    }).catch(e => {
      console.error(e)
      if (e.message === "401") {
        setAuthError(true)
      }
      setLoading(false)
    })
  }, [params.id])

  const [status, setStatus] = useState<BugStatus>("detected")

  const [replayOpen, setReplayOpen] = useState(false)
  const [verifyOpen, setVerifyOpen] = useState(false)
  const [aiVisible, setAiVisible] = useState(false)
  const [analyzeKey, setAnalyzeKey] = useState(0)
  
  const { credits, costs } = useCredits()

  const codeRef = useRef<HTMLDivElement>(null)
  const aiRef = useRef<HTMLDivElement>(null)


  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading capsule...</div>
  }

  if (authError) {
    return (
      <div className="p-8 text-center text-red-500 font-medium">
        Your session has expired. Please sign in again.
      </div>
    )
  }

  if (!bug) {
    return (
      <>
        <TopHeader crumbs={[{ label: "Bug Capsules", href: "/bugs" }, { label: params.id }]} />
        <div className="flex flex-1 items-center justify-center p-6">
          <Empty className="border border-dashed border-border py-16">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BugOff />
              </EmptyMedia>
              <EmptyTitle>Bug Capsule not found</EmptyTitle>
              <EmptyDescription>
                {`"${params.id}"`} doesn&apos;t match any captured failure. It may have been resolved or removed.
              </EmptyDescription>
            </EmptyHeader>
            <Button variant="outline" size="sm" onClick={() => router.push("/bugs")}>
              Back to Bug Capsules
            </Button>
          </Empty>
        </div>
      </>
    )
  }

  function handleAnalyzeClick() {
    if (!aiVisible) {
      setAiVisible(true)
    } else {
      setAnalyzeKey((k) => k + 1)
    }
    setTimeout(() => {
      aiRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }, 80)
  }

  const isDev = bug.source === "development"
  const vscodeAvailable = false
  const aiData = bug.ai as AIAnalysisType
  const codeData = bug.codeContext as CodeContext
  const gitData = bug.gitContext as GitContext
  const relatedBugs: any[] = []

  return (
    <>
      <TopHeader crumbs={[{ label: "Bug Capsules", href: "/bugs" }, { label: bug.id }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <BugHeader bug={{ ...bug, status }} />
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="outline" onClick={() => setReplayOpen(true)}>
                <Play data-icon="inline-start" />
                Replay Failure
              </Button>
              <Button variant="outline" onClick={() => {
                const isFreeAction = aiData && !aiVisible;
                if (!isFreeAction && (!costs || (credits ?? 0) < costs.root_cause)) {
                  router.push("/settings")
                } else {
                  handleAnalyzeClick()
                }
              }}>
                {(!aiData || aiVisible) && (!costs || (credits ?? 0) < costs.root_cause) ? <span className="mr-2">🔒</span> : <Sparkles data-icon="inline-start" />}
                {(!aiData || aiVisible) && (!costs || (credits ?? 0) < costs.root_cause) 
                  ? `AI Analyze — ${costs?.root_cause || 1} credit${(costs?.root_cause || 1) > 1 ? 's' : ''}` 
                  : (aiVisible ? "Re-analyze" : (aiData ? "View AI Analysis" : "Analyze with AI"))}
              </Button>
              {isDev && vscodeAvailable && (
                <Button variant="outline">
                  <Terminal data-icon="inline-start" />
                  Open in VS Code
                </Button>
              )}
              <Button
                onClick={() => setVerifyOpen(true)}
                variant={status === "verified" ? "outline" : "default"}
                className={status !== "verified" ? "bg-status-success text-white hover:bg-status-success/90" : ""}
              >
                {status === "verified" ? (
                  <>
                    <span className="mr-1">↻</span> Re-verify
                  </>
                ) : (
                  <>
                    <Check className="mr-1 size-4" /> Verify Fix
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card px-5 py-4">
            <LifecycleStepper status={status} />
          </div>

          <BugSummary ai={aiData} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-4 lg:col-span-2">
              <h3 className="mb-4 text-sm font-semibold text-foreground">Failure Timeline</h3>
              <FailureTimeline events={bug.events} />
            </div>
            <div className="flex flex-col gap-4">
              <ErrorCard error={{ name: bug.error?.name || "Unknown Error", message: bug.error?.message || "No message available", stack: bug.error?.stack }} />
              <EnvironmentCard
                browser={bug.environment?.userAgent || "Unknown"}
                os={bug.environment?.platform || "Unknown"}
                environment={isDev ? "Development" : "Production"}
                sessionId={bug.sessionId}
              />
              <NetworkCard network={bug.network?.[0]} />
              <StateCard state={bug.state || {}} />
            </div>
          </div>

          {aiVisible && (
            <div ref={aiRef}>
              <AIAnalysis
                key={analyzeKey}
                bug={bug}
                onViewCode={() =>
                  codeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
              />
            </div>
          )}

          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Code2 className="size-4" />
            Source Context
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <CodeViewer ref={codeRef} code={codeData} git={gitData} />
            </div>
            <BugMetadata bug={{ ...bug, status }} />
          </div>

          <RelatedBugs
            currentId={bug.id}
            currentTitle={bug.error?.name || "Unknown Error" || bug.error?.message || "No message available"}
            currentSource={bug.source}
            related={relatedBugs}
            sharedCause={relatedBugs.length > 0 && aiData ? aiData.rootCause : undefined}
          />

          {status === "verified" && (
            <div className="rounded-lg border border-border bg-card p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">Verification History</h3>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-status-success">
                    <Check className="size-3.5" /> Verification passed
                  </span>
                  <span className="text-muted-foreground">Today · Just now</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ReplayPanel bugId={bug.id} events={bug.events} />
      <VerificationPanel
        bug={bug}
        open={verifyOpen}
        onOpenChange={setVerifyOpen}
        onVerified={() => setStatus("verified")}
      />
    </>
  )
}
