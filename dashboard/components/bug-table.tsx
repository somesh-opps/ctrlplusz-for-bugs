import { ErrorSummary } from "@/components/error-summary"
"use client"

import Link from "next/link"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { BugStatusBadge, SeverityBadge, SourceBadge } from "@/components/bug-badges"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { SearchX } from "lucide-react"
import type { BugCapsule } from "@/lib/types"
import { formatDistanceToNow } from "date-fns"

export function BugTable({ bugs }: { bugs: BugCapsule[] }) {
  if (bugs.length === 0) {
    return (
      <Empty className="border border-dashed border-border py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchX />
          </EmptyMedia>
          <EmptyTitle>No bugs found</EmptyTitle>
          <EmptyDescription>Try adjusting your filters or search terms.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-32">Status</TableHead>
          <TableHead>Bug</TableHead>
          <TableHead>Source</TableHead>
          <TableHead>Severity</TableHead>
          <TableHead>Last Seen</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bugs.map((bug) => {
          const severity = bug.status === "investigating" ? "critical" : bug.status === "fix_proposed" ? "high" : "low"
          const timestamp = formatDistanceToNow(bug.createdAt, { addSuffix: true })
          return (
            <TableRow key={bug.id} className="group cursor-pointer">
              <TableCell>
                <BugStatusBadge status={bug.status} />
              </TableCell>
              <TableCell>
                <Link href={`/bugs/${bug.id}`} className="block">
                  <span className="block font-mono text-xs text-muted-foreground group-hover:text-foreground">
                    {bug.id}
                  </span>
                  <ErrorSummary error={bug.error} />
                </Link>
              </TableCell>
              <TableCell>
                <SourceBadge source={bug.source} />
              </TableCell>
              <TableCell>
                <SeverityBadge severity={severity} />
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">{timestamp}</TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
