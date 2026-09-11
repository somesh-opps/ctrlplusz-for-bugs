import Link from "next/link"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { SeverityBadge, SourceBadge, StatusDot } from "@/components/bug-badges"
import type { BugCapsule } from "@/lib/types"
import { getMockSeverity } from "@/lib/mock-data"
import { formatDistanceToNow } from "date-fns"

export function RecentBugsTable({ bugs }: { bugs: BugCapsule[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8" />
          <TableHead>Bug</TableHead>
          <TableHead>Source</TableHead>
          <TableHead>Environment</TableHead>
          <TableHead>Last Seen</TableHead>
          <TableHead>Severity</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bugs.map((bug) => {
          const severity = getMockSeverity(bug.id)
          const timestamp = formatDistanceToNow(bug.createdAt, { addSuffix: true })
          return (
            <TableRow key={bug.id} className="cursor-pointer">
              <TableCell>
                <StatusDot status={bug.status} />
              </TableCell>
              <TableCell>
                <Link href={`/bugs/${bug.id}`} className="block">
                  <span className="block font-mono text-xs text-muted-foreground">{bug.id}</span>
                  <span className="block text-sm font-medium text-foreground">{bug.error.name || bug.error.message}</span>
                </Link>
              </TableCell>
              <TableCell>
                <SourceBadge source={bug.source} />
              </TableCell>
              <TableCell className="text-sm capitalize text-muted-foreground">
                {bug.source === "production" ? "Production" : "Development"}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">{timestamp}</TableCell>
              <TableCell>
                <SeverityBadge severity={severity} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
