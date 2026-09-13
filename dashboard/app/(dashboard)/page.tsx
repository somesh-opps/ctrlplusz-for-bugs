"use client"

import { useState, useEffect } from "react"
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
import { Bug, CheckCircle2, ChevronDown, RefreshCw, ShieldCheck, Wrench } from "lucide-react"
import { cn } from "@/lib/utils"

const ranges = ["Last 24 hours", "Last 7 days", "Last 30 days"]

export default function OverviewPage() {
  const [range, setRange] = useState(ranges[0])
  const [refreshing, setRefreshing] = useState(false)
  const [capsules, setCapsules] = useState<any[]>([])
  const [greeting, setGreeting] = useState("Good evening")

  
  async function loadData() {
    try {
      const { getCapsules } = await import("@/lib/api")
      const data = await getCapsules()
      setCapsules(data)
    } catch (e) {
      console.error("Failed to load capsules", e)
    }
  }


  useEffect(() => {
    loadData()
    
    const hour = new Date().getHours()
    if (hour >= 5 && hour < 12) setGreeting("Good morning")
    else if (hour >= 12 && hour < 17) setGreeting("Good afternoon")
    else if (hour >= 17 && hour < 21) setGreeting("Good evening")
    else setGreeting("Good night")
  }, [])



  function handleRefresh() {
    setRefreshing(true)
    loadData().finally(() => setRefreshing(false))
  }

  
  const totalBugs = capsules.length
  const critical = capsules.filter(c => c.status === "investigating" || c.status === "detected").length
  const fixProposed = capsules.filter(c => c.status === "fix_proposed").length
  const verified = capsules.filter(c => c.status === "verified").length
  
  const activities = capsules.slice(0, 5).map(c => ({
    id: c.id,
    label: `Bug ${c.id.substring(0,8)} captured via ${c.source}`,
    timestamp: new Date(c.createdAt).toLocaleTimeString()
  }))

  return (
    <>
      <TopHeader crumbs={[{ label: "Overview" }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">{greeting}, Developer</h1>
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
            <StatCard label="Total Bugs" value={totalBugs} delta="Live data" icon={Bug} />
            <StatCard
              label="Critical"
              value={critical}
              delta="Live data"
              icon={CheckCircle2}
              tone="critical"
            />
            <StatCard
              label="Fix Proposed"
              value={fixProposed}
              delta="Live data"
              icon={Wrench}
              tone="info"
            />
            <StatCard
              label="Verified"
              value={verified}
              delta="Live data"
              icon={ShieldCheck}
              tone="success"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-lg border border-border bg-card lg:col-span-2">
              <div className="border-b border-border px-4 py-3">
                <h3 className="text-sm font-semibold text-foreground">Recent Bug Capsules</h3>
              </div>
              <RecentBugsTable bugs={capsules.slice(0, 4)} />
            </div>
            <ActivityPanel items={activities} />
          </div>
        </div>
      </div>
    </>
  )
}
