import { BugStatusBadge, SourceBadge } from "@/components/bug-badges"
import type { BugCapsule } from "@/lib/types"
import { formatDistanceToNow } from "date-fns"

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-mono text-foreground">{children}</span>
    </div>
  )
}

export function BugMetadata({
  bug,
  application = "PayFlow",
}: {
  bug: BugCapsule
  application?: string
}) {
  const timestamp = formatDistanceToNow(bug.createdAt, { addSuffix: true })
  
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Bug Capsule Metadata
      </h3>
      <dl className="flex flex-col gap-2">
        <MetaRow label="Bug Capsule ID">
          <span className="font-mono font-medium text-foreground">{bug.id}</span>
        </MetaRow>
        <MetaRow label="Source">
          <SourceBadge source={bug.source} />
        </MetaRow>
        <MetaRow label="Captured">
          <span>{timestamp}</span>
        </MetaRow>
        <MetaRow label="Status">
          <BugStatusBadge status={bug.status} />
        </MetaRow>
        <MetaRow label="Application">
          <span>{application}</span>
        </MetaRow>
        <MetaRow label="Session">
          <span>{bug.sessionId}</span>
        </MetaRow>
        <MetaRow label="Environment">
          <span className="capitalize">{bug.source}</span>
        </MetaRow>
      </dl>
    </div>
  )
}
