"use client"

import { useState } from "react"
import { TopHeader } from "@/components/top-header"
import { StatCard } from "@/components/stat-card"
import { RecentBugsTable } from "@/components/recent-bugs-table"
import { ActivityPanel } from "@/components/activity-panel"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { bugCapsules, kpiStats, recentActivity } from "@/lib/mock-data"
import { Bug, CheckCircle2, ChevronDown, RefreshCw, ShieldCheck, Wrench } from "lucide-react"
import { cn } from "@/lib/utils"

const ranges = ["Last 24 hours", "Last 7 days", "Last 30 days"]

export default function OverviewPage() {
  const [range, setRange] = useState(ranges[0])
  const [refreshing, setRefreshing] = useState(false)

  function handleRefresh() {
    setRefreshing(true)
    setTimeout(() => setRefreshing(false), 700)
  }

  return (
    <>
      <TopHeader crumbs={[{ label: "Overview" }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">Good evening, Developer</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Here&apos;s what&apos;s happening across your software failures.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline" size="sm">
                      {range}
                      <ChevronDown data-icon="inline-end" />
                    </Button>
                  }
                />
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    {ranges.map((r) => (
                      <DropdownMenuItem key={r} onClick={() => setRange(r)}>
                        {r}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" size="sm" onClick={handleRefresh}>
                <RefreshCw data-icon="inline-start" className={cn(refreshing && "animate-spin")} />
                Refresh
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Total Bugs" value={kpiStats.totalBugs.value} delta={kpiStats.totalBugs.delta} icon={Bug} />
            <StatCard
              label="Critical"
              value={kpiStats.critical.value}
              delta={kpiStats.critical.delta}
              icon={CheckCircle2}
              tone="critical"
            />
            <StatCard
              label="Fix Proposed"
              value={kpiStats.fixProposed.value}
              delta={kpiStats.fixProposed.delta}
              icon={Wrench}
              tone="info"
            />
            <StatCard
              label="Verified"
              value={kpiStats.verified.value}
              delta={kpiStats.verified.delta}
              icon={ShieldCheck}
              tone="success"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-lg border border-border bg-card lg:col-span-2">
              <div className="border-b border-border px-4 py-3">
                <h3 className="text-sm font-semibold text-foreground">Recent Bug Capsules</h3>
              </div>
              <RecentBugsTable bugs={bugCapsules.slice(0, 4)} />
            </div>
            <ActivityPanel items={recentActivity} />
          </div>
        </div>
      </div>
    </>
  )
}
