import Link from "next/link"
import { SourceBadge } from "@/components/bug-badges"
import type { RelatedBug } from "@/lib/types"
import { ArrowLeftRight, Sparkles } from "lucide-react"

export function RelatedBugs({
  currentId,
  currentTitle,
  currentSource,
  related,
  sharedCause,
}: {
  currentId: string
  currentTitle: string
  currentSource: RelatedBug["source"]
  related: RelatedBug[]
  sharedCause?: string
}) {
  if (related.length === 0) return null

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="mb-4 text-sm font-semibold text-foreground">Related Bug Capsules</h3>

      <div className="flex flex-col gap-2">
        {related.map((rel) => (
          <div key={rel.id} className="flex flex-col gap-2">
            <BugRow id={rel.id} source={rel.source} title={rel.title} />
            <div className="flex items-center justify-center text-muted-foreground/40">
              <ArrowLeftRight className="size-3.5" />
            </div>
            <BugRow id={currentId} source={currentSource} title={currentTitle} highlighted />
          </div>
        ))}
      </div>

      {sharedCause && (
        <div className="mt-4 rounded-md border border-status-info/25 bg-status-info/[0.05] p-3">
          <h4 className="mb-1 text-xs font-medium uppercase tracking-wide text-status-info">
            Possible shared root cause
          </h4>
          <p className="font-mono text-sm text-foreground">{sharedCause}</p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Sparkles className="size-3 text-status-info" />
            AI detected a possible relationship based on shared error evidence.
          </p>
        </div>
      )}
    </div>
  )
}

function BugRow({
  id,
  source,
  title,
  highlighted,
}: {
  id: string
  source: RelatedBug["source"]
  title: string
  highlighted?: boolean
}) {
  return (
    <Link
      href={`/bugs/${id}`}
      className={`flex items-center justify-between rounded-md border px-3 py-2 transition-colors hover:bg-secondary/40 ${
        highlighted ? "border-status-critical/25 bg-status-critical/[0.04]" : "border-border"
      }`}
    >
      <div>
        <span className="block font-mono text-xs text-muted-foreground">{id}</span>
        <span className="block text-sm font-medium text-foreground">{title}</span>
      </div>
      <SourceBadge source={source} />
    </Link>
  )
}
