"use client"

import { useMemo, useState } from "react"
import { TopHeader } from "@/components/top-header"
import { BugTable } from "@/components/bug-table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { bugCapsules } from "@/lib/mock-data"
import { ArrowUpDown, Calendar, Search } from "lucide-react"

const tabs = [
  { value: "all", label: "All" },
  { value: "production", label: "Production" },
  { value: "development", label: "Development" },
  { value: "verified", label: "Verified" },
]

export default function BugCapsulesPage() {
  const [tab, setTab] = useState("all")
  const [query, setQuery] = useState("")
  const [severity, setSeverity] = useState("all")

  const filtered = useMemo(() => {
    return bugCapsules.filter((bug) => {
      if (tab === "production" && bug.source !== "production") return false
      if (tab === "development" && bug.source !== "development") return false
      if (tab === "verified" && bug.status !== "verified") return false
      if (severity !== "all" && bug.severity !== severity) return false
      if (query && !bug.title.toLowerCase().includes(query.toLowerCase()) && !bug.id.toLowerCase().includes(query.toLowerCase()))
        return false
      return true
    })
  }, [tab, query, severity])

  return (
    <>
      <TopHeader crumbs={[{ label: "Bug Capsules" }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 p-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Bug Capsules</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Every failure captured as a replayable evidence package.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                {tabs.map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>
                    {t.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search bugs"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="h-8 w-48 pl-8 text-sm"
                />
              </div>
              <Select value={severity} onValueChange={(val) => setSeverity(val || "all")}>
                <SelectTrigger size="sm" className="w-36">
                  <SelectValue placeholder="Severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All severities</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm">
                <Calendar data-icon="inline-start" />
                Date range
              </Button>
              <Button variant="outline" size="sm">
                <ArrowUpDown data-icon="inline-start" />
                Sort
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card">
            <BugTable bugs={filtered} />
          </div>
        </div>
      </div>
    </>
  )
}
