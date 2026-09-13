"use client"

"use client"

import { useParams, useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import { TopHeader } from "@/components/top-header"
import { useApplications } from "@/lib/applications-context"
import { Button } from "@/components/ui/button"
import { Bug, AppWindow, MoreHorizontal, ExternalLink, Wrench } from "lucide-react"
import { ApplicationMenu } from "@/components/applications/application-menu"
import { StatCard } from "@/components/stat-card"
import { SDKConnection } from "@/components/applications/sdk-connection"
import { RecentBugsTable } from "@/components/recent-bugs-table"
import { cn } from "@/lib/utils"

export default function ApplicationDetailPage() {
  const [bugCapsules, setBugCapsules] = useState<any[]>([])
  useEffect(() => {
    import("@/lib/api").then(m => m.getCapsules().then(setBugCapsules).catch(console.error))
  }, [])

  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { applications } = useApplications()
  
  const application = applications.find(a => a.id === params.id)
  
  if (!application) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <div>
          <h2 className="text-lg font-semibold">Application not found</h2>
          <p className="mt-2 text-sm text-muted-foreground">The application you're looking for doesn't exist or was removed.</p>
          <Button className="mt-4" onClick={() => router.push("/applications")}>
            Back to Applications
          </Button>
        </div>
      </div>
    )
  }

  // Filter mock bugs related to this application (mocking this with environment match for now)
  const appBugs = bugCapsules.filter((bug: any) => bug.source === application.environment)
  const criticalBugs = appBugs.filter((b: any) => b.status === "investigating").length
  const proposedBugs = appBugs.filter((b: any) => b.status === "fix_proposed").length
  const verifiedBugs = appBugs.filter((b: any) => b.status === "verified").length

  return (
    <>
      <TopHeader crumbs={[{ label: "Applications", href: "/applications" }, { label: application.name }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-md bg-secondary text-foreground">
                <AppWindow className="size-6" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground">{application.name}</h1>
                {application.description && (
                  <p className="mt-1 text-sm text-muted-foreground">{application.description}</p>
                )}
                <div className="mt-2 font-mono text-xs text-muted-foreground">{application.url}</div>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => router.push("/bugs")}>
                <Bug className="mr-2 size-4" />
                View Bug Capsules
              </Button>
              <div className="rounded-md border border-border bg-card">
                 <ApplicationMenu application={application} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-card px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Status:</span>
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "size-2.5 rounded-full",
                    application.status === "connected" ? "bg-status-success" : 
                    application.status === "setup_required" ? "bg-status-info" : "bg-muted-foreground"
                  )}
                />
                <span className="text-sm font-medium capitalize text-foreground">
                  {application.status.replace("_", " ")}
                </span>
              </div>
            </div>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Environment:</span>
              <span className="text-sm capitalize text-foreground">{application.environment}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Total Bugs" value={appBugs.length.toString()} delta="" icon={Bug} />
            <StatCard label="Critical" value={criticalBugs.toString()} delta="" icon={Bug} tone="critical" />
            <StatCard label="Fix Proposed" value={proposedBugs.toString()} delta="" icon={Wrench} tone="info" />
            <StatCard label="Verified" value={verifiedBugs.toString()} delta="" icon={Bug} tone="success" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-6 lg:col-span-2">
              <div className="rounded-lg border border-border bg-card">
                <div className="border-b border-border px-4 py-3">
                  <h3 className="text-sm font-semibold text-foreground">Recent Bug Capsules</h3>
                </div>
                <RecentBugsTable bugs={appBugs} />
              </div>
            </div>
            <div className="flex flex-col gap-6">
              <SDKConnection application={application} />
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
